// Washroom cleaning module.
//
//   GET    /api/washrooms                     — list
//   POST   /api/washrooms                     — create
//   PUT    /api/washrooms/:id                 — update
//   DELETE /api/washrooms/:id                 — soft-delete
//   GET    /api/washrooms/status              — live status per washroom
//   POST   /api/washroom-assignments          — assign employee to washroom
//   GET    /api/washroom-assignments          — list (?date=YYYY-MM-DD)
//   DELETE /api/washroom-assignments/:id      — remove
//   GET    /api/washroom/my-duties            — today's washrooms for logged-in employee
//   POST   /api/washroom-cleaning-logs        — log a cleaning
//   GET    /api/washroom-cleaning-logs        — list (?date=&washroom_id=)
//   GET    /api/washroom-requests             — manager view
//   PUT    /api/washroom-requests/:id/status  — update request status
//   (public) POST /api/public/washroom-request — customer facing (in public.js)

const express = require('express');
const { z }   = require('zod');

const { query }                    = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError }                = require('../middleware/error');
const { sendManagerAlert }         = require('../utils/notifications');

// ── Washrooms router ──────────────────────────────────────────────────────────

const washroomsRouter = express.Router();
washroomsRouter.use(requireAuth);

washroomsRouter.get('/', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, location, is_active, created_at
         FROM washrooms WHERE is_active = TRUE ORDER BY id ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

washroomsRouter.get('/status', async (_req, res, next) => {
  try {
    const { rows: settings } = await query(
      `SELECT key, value FROM lounge_settings
        WHERE key IN ('washroom_clean_interval_minutes','washroom_alert_delay_minutes','notify_washroom')`,
    );
    const cfg = Object.fromEntries(settings.map((r) => [r.key, r.value]));
    const intervalMins = parseInt(cfg.washroom_clean_interval_minutes ?? '120', 10);
    const alertDelay   = parseInt(cfg.washroom_alert_delay_minutes    ?? '30',  10);

    const { rows: washrooms } = await query(
      `SELECT w.id, w.name, w.location
         FROM washrooms w WHERE w.is_active = TRUE ORDER BY w.id ASC`,
    );

    // Last cleaning per washroom.
    const { rows: lastCleans } = await query(
      `SELECT DISTINCT ON (washroom_id)
              washroom_id, cleaned_at, s.name AS cleaned_by_name
         FROM washroom_cleaning_logs wcl
         LEFT JOIN staff s ON s.id = wcl.staff_id
        ORDER BY washroom_id, cleaned_at DESC`,
    );
    const lastByWashroom = Object.fromEntries(lastCleans.map((r) => [r.washroom_id, r]));

    // Assignments for today.
    const today = new Date().toISOString().slice(0, 10);
    const { rows: assigns } = await query(
      `SELECT wa.washroom_id, s.name
         FROM washroom_assignments wa
         JOIN staff s ON s.id = wa.staff_id
        WHERE wa.shift_date = $1`,
      [today],
    );
    const assignsByWashroom = {};
    for (const a of assigns) {
      if (!assignsByWashroom[a.washroom_id]) assignsByWashroom[a.washroom_id] = [];
      assignsByWashroom[a.washroom_id].push(a.name);
    }

    const now = Date.now();
    const result = [];

    for (const w of washrooms) {
      const last = lastByWashroom[w.id];
      const lastAt   = last ? new Date(last.cleaned_at) : null;
      const minsSince = lastAt ? Math.floor((now - lastAt.getTime()) / 60000) : null;

      let status = 'dirty';
      if (minsSince === null) {
        status = 'dirty';
      } else if (minsSince < 60) {
        status = 'clean';
      } else if (minsSince < intervalMins) {
        status = 'warning';
      } else {
        status = 'dirty';
      }

      const nextDueAt = lastAt
        ? new Date(lastAt.getTime() + intervalMins * 60000)
        : new Date();

      // Trigger alert if overdue by alertDelay.
      if (cfg.notify_washroom === 'true' && minsSince !== null && minsSince > intervalMins + alertDelay) {
        const employees = (assignsByWashroom[w.id] || []).join(', ') || 'unassigned';
        sendManagerAlert(
          `🚽 Washroom "${w.name}" has not been cleaned in ${minsSince} minutes. Assigned: ${employees}`,
          'washroom',
        ).catch(() => {});
      }

      result.push({
        id:                    w.id,
        name:                  w.name,
        location:              w.location,
        last_cleaned_at:       lastAt?.toISOString() || null,
        last_cleaned_by:       last?.cleaned_by_name || null,
        minutes_since_last_clean: minsSince,
        status,
        next_clean_due_at:     nextDueAt.toISOString(),
        assigned_employees_today: assignsByWashroom[w.id] || [],
      });
    }

    res.json(result);
  } catch (err) { next(err); }
});

washroomsRouter.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const b = z.object({
      name:     z.string().trim().min(1).max(100),
      location: z.string().trim().max(100).optional(),
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO washrooms (name, location) VALUES ($1, $2)
       RETURNING id, name, location, is_active`,
      [b.name, b.location ?? null],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

washroomsRouter.put('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = z.object({
      name:      z.string().trim().min(1).max(100).optional(),
      location:  z.string().trim().max(100).nullable().optional(),
      is_active: z.boolean().optional(),
    }).parse(req.body);
    const sets = []; const params = []; let i = 1;
    if (b.name      !== undefined) { sets.push(`name = $${i++}`);      params.push(b.name); }
    if (b.location  !== undefined) { sets.push(`location = $${i++}`);  params.push(b.location); }
    if (b.is_active !== undefined) { sets.push(`is_active = $${i++}`); params.push(b.is_active); }
    if (!sets.length) throw httpError(400, 'Nothing to update');
    params.push(id);
    const { rows } = await query(
      `UPDATE washrooms SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, name, location, is_active`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Washroom not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

washroomsRouter.delete('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await query(`UPDATE washrooms SET is_active = FALSE WHERE id = $1`, [id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Assignments router ────────────────────────────────────────────────────────

const assignmentsRouter = express.Router();
assignmentsRouter.use(requireAuth, requireRole('manager'));

assignmentsRouter.get('/', async (req, res, next) => {
  try {
    const date = (req.query.date || new Date().toISOString().slice(0, 10)).toString();
    const { rows } = await query(
      `SELECT wa.id, wa.staff_id, s.name AS staff_name,
              wa.washroom_id, w.name AS washroom_name, wa.shift_date
         FROM washroom_assignments wa
         JOIN staff     s ON s.id = wa.staff_id
         JOIN washrooms w ON w.id = wa.washroom_id
        WHERE wa.shift_date = $1
        ORDER BY w.name ASC, s.name ASC`,
      [date],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

assignmentsRouter.post('/', async (req, res, next) => {
  try {
    const b = z.object({
      staff_id:    z.number().int().positive(),
      washroom_id: z.number().int().positive(),
      shift_date:  z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO washroom_assignments (staff_id, washroom_id, shift_date)
       VALUES ($1, $2, $3)
       ON CONFLICT (staff_id, washroom_id, shift_date) DO NOTHING
       RETURNING id, staff_id, washroom_id, shift_date`,
      [b.staff_id, b.washroom_id, b.shift_date],
    );
    res.status(201).json(rows[0] || { ok: true, message: 'Already assigned' });
  } catch (err) { next(err); }
});

assignmentsRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await query(`DELETE FROM washroom_assignments WHERE id = $1`, [id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── My duties router (employee) ───────────────────────────────────────────────

const myDutiesRouter = express.Router();
myDutiesRouter.use(requireAuth);

myDutiesRouter.get('/', async (req, res, next) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const { rows } = await query(
      `SELECT w.id, w.name, w.location
         FROM washroom_assignments wa
         JOIN washrooms w ON w.id = wa.washroom_id
        WHERE wa.staff_id = $1 AND wa.shift_date = $2 AND w.is_active = TRUE`,
      [req.user.id, today],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── Cleaning logs router ──────────────────────────────────────────────────────

const logsRouter = express.Router();
logsRouter.use(requireAuth);

logsRouter.get('/', requireRole('manager'), async (req, res, next) => {
  try {
    const { date, washroom_id } = req.query;
    const conds = []; const params = []; let i = 1;
    if (date)        { conds.push(`wcl.cleaned_at::date = $${i++}`);  params.push(date); }
    if (washroom_id) { conds.push(`wcl.washroom_id = $${i++}`);       params.push(parseInt(washroom_id, 10)); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT wcl.id, wcl.cleaned_at, wcl.checklist_items, wcl.notes,
              wcl.washroom_id, w.name AS washroom_name,
              wcl.staff_id, s.name AS staff_name
         FROM washroom_cleaning_logs wcl
         JOIN washrooms w ON w.id = wcl.washroom_id
         LEFT JOIN staff s ON s.id = wcl.staff_id
         ${where}
        ORDER BY wcl.cleaned_at DESC
        LIMIT 500`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

logsRouter.post('/', async (req, res, next) => {
  try {
    const b = z.object({
      washroom_id:     z.number().int().positive(),
      checklist_items: z.array(z.string()).optional(),
      notes:           z.string().trim().max(500).optional(),
    }).parse(req.body);

    // Validate employee is assigned to this washroom today.
    const today = new Date().toISOString().slice(0, 10);
    const { rows: duty } = await query(
      `SELECT 1 FROM washroom_assignments
        WHERE staff_id = $1 AND washroom_id = $2 AND shift_date = $3`,
      [req.user.id, b.washroom_id, today],
    );
    if (!duty.length) {
      throw httpError(403, 'You are not assigned to this washroom today.');
    }

    const { rows } = await query(
      `INSERT INTO washroom_cleaning_logs (washroom_id, staff_id, checklist_items, notes)
       VALUES ($1, $2, $3, $4)
       RETURNING id, washroom_id, staff_id, cleaned_at, checklist_items, notes`,
      [
        b.washroom_id, req.user.id,
        b.checklist_items ? JSON.stringify(b.checklist_items) : null,
        b.notes ?? null,
      ],
    );

    // Notify socket: washroom cleaned.
    const io = req.app.get('io');
    if (io) io.to('managers').emit('washroom_cleaned', { log: rows[0] });

    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// ── Washroom requests router (manager view) ───────────────────────────────────

const requestsRouter = express.Router();
requestsRouter.use(requireAuth, requireRole('manager'));

requestsRouter.get('/', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT wr.id, wr.washroom_id, w.name AS washroom_name,
              wr.table_number, wr.message, wr.status, wr.created_at
         FROM washroom_requests wr
         LEFT JOIN washrooms w ON w.id = wr.washroom_id
        ORDER BY wr.created_at DESC
        LIMIT 200`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

requestsRouter.put('/:id/status', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = z.object({
      status: z.enum(['pending','acknowledged','completed']),
    }).parse(req.body);
    const { rows } = await query(
      `UPDATE washroom_requests SET status = $1 WHERE id = $2
       RETURNING id, status`,
      [status, id],
    );
    if (!rows.length) throw httpError(404, 'Request not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = {
  washroomsRouter,
  assignmentsRouter,
  myDutiesRouter,
  logsRouter,
  requestsRouter,
};
