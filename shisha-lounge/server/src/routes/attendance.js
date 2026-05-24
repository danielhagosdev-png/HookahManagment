// Attendance — clock in / clock out for staff shifts.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const localOnly = require('../middleware/localOnly');

const router = express.Router();

router.use(requireAuth);

// Current shift for the signed-in user (or null).
router.get('/me/current', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, clocked_in_at, clocked_out_at, notes
         FROM attendance
        WHERE staff_id = $1 AND clocked_out_at IS NULL
        ORDER BY clocked_in_at DESC
        LIMIT 1`,
      [req.user.id],
    );
    res.json(rows[0] || null);
  } catch (err) { next(err); }
});

// History of my shifts (most recent first).
router.get('/me', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 30, 200);
    const { rows } = await query(
      `SELECT id, clocked_in_at, clocked_out_at,
              EXTRACT(EPOCH FROM (COALESCE(clocked_out_at, NOW()) - clocked_in_at))::int AS seconds,
              notes
         FROM attendance
        WHERE staff_id = $1
        ORDER BY clocked_in_at DESC
        LIMIT $2`,
      [req.user.id, limit],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const ClockInSchema = z.object({
  notes: z.string().trim().max(200).optional(),
});

router.post('/clock-in', localOnly, async (req, res, next) => {
  try {
    const { notes } = ClockInSchema.parse(req.body || {});
    // The partial unique index will reject a second open shift.
    try {
      const { rows } = await query(
        `INSERT INTO attendance (staff_id, notes)
         VALUES ($1, $2)
         RETURNING id, clocked_in_at, clocked_out_at, notes`,
        [req.user.id, notes || null],
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        throw httpError(409, 'You are already clocked in.');
      }
      throw err;
    }
  } catch (err) { next(err); }
});

router.post('/clock-out', localOnly, async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE attendance
          SET clocked_out_at = NOW()
        WHERE staff_id = $1 AND clocked_out_at IS NULL
        RETURNING id, clocked_in_at, clocked_out_at,
                  EXTRACT(EPOCH FROM (clocked_out_at - clocked_in_at))::int AS seconds`,
      [req.user.id],
    );
    if (rows.length === 0) throw httpError(409, 'You are not currently clocked in.');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ---- Manager-only -----------------------------------------------------

// Everyone currently clocked in.
router.get('/active', requireRole('manager'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.id, a.clocked_in_at, s.id AS staff_id, s.name, s.role,
              EXTRACT(EPOCH FROM (NOW() - a.clocked_in_at))::int AS seconds
         FROM attendance a
         JOIN staff s ON s.id = a.staff_id
        WHERE a.clocked_out_at IS NULL
        ORDER BY a.clocked_in_at ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Full attendance list for any staff member (manager view).
router.get('/staff/:staffId', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.staffId, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const limit = Math.min(parseInt(req.query.limit, 10) || 60, 500);
    const { rows } = await query(
      `SELECT a.id, a.clocked_in_at, a.clocked_out_at, a.notes,
              EXTRACT(EPOCH FROM (COALESCE(a.clocked_out_at, NOW()) - a.clocked_in_at))::int AS seconds,
              s.name AS staff_name
         FROM attendance a
         JOIN staff s ON s.id = a.staff_id
        WHERE a.staff_id = $1
        ORDER BY a.clocked_in_at DESC
        LIMIT $2`,
      [id, limit],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /api/attendance/daily ─────────────────────────────────────────────────
// Returns all active employees with their status for a given date.
// Query: ?date=YYYY-MM-DD  (default today)
//        &employee_id=N    (optional, filter to one employee)

router.get('/daily', requireRole('manager'), async (req, res, next) => {
  try {
    const date = (req.query.date || new Date().toISOString().slice(0, 10)).toString();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw httpError(400, 'Invalid date format');

    const empFilter = req.query.employee_id ? parseInt(req.query.employee_id, 10) : null;

    // Weekday for the date (0=Sun … 6=Sat) — matches default_day_off values.
    const weekday = new Date(date + 'T12:00:00Z').getUTCDay();

    const empParams = empFilter ? [empFilter] : [];
    const empWhere  = empFilter ? 'AND s.id = $1' : '';
    const { rows: employees } = await query(
      `SELECT s.id, s.name, s.role, s.default_day_off
         FROM staff s
        WHERE s.is_active = TRUE AND s.employment_status <> 'terminated'
          ${empWhere}
        ORDER BY s.name ASC`,
      empParams,
    );

    if (employees.length === 0) return res.json([]);

    const empIds = employees.map((e) => e.id);

    // Attendance records for the date (first clock-in, last clock-out).
    const { rows: attRows } = await query(
      `SELECT staff_id,
              MIN(clocked_in_at)  AS first_in,
              MAX(clocked_out_at) AS last_out
         FROM attendance
        WHERE staff_id = ANY($1::int[])
          AND clocked_in_at::date = $2::date
        GROUP BY staff_id`,
      [empIds, date],
    );
    const attByStaff = {};
    for (const r of attRows) attByStaff[r.staff_id] = r;

    // Approved leaves covering the date.
    const { rows: leaveRows } = await query(
      `SELECT staff_id
         FROM leave_requests
        WHERE staff_id = ANY($1::int[])
          AND status = 'approved'
          AND start_date <= $2::date
          AND end_date   >= $2::date`,
      [empIds, date],
    );
    const onLeave = new Set(leaveRows.map((r) => r.staff_id));

    const result = employees.map((emp) => {
      const att = attByStaff[emp.id];
      let status;
      if (att) {
        status = 'Present';
      } else if (onLeave.has(emp.id)) {
        status = 'Leave';
      } else if (emp.default_day_off !== null && emp.default_day_off === weekday) {
        status = 'Day Off';
      } else {
        status = 'Absent';
      }
      return {
        id:              emp.id,
        name:            emp.name,
        role:            emp.role,
        default_day_off: emp.default_day_off,
        clock_in:        att?.first_in  || null,
        clock_out:       att?.last_out  || null,
        status,
      };
    });

    res.json(result);
  } catch (err) { next(err); }
});

module.exports = router;
