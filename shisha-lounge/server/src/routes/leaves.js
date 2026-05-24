// Leave requests — employees submit, manager/admin approves.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth);

// My own list
router.get('/me', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, start_date, end_date, reason, status, created_at, reviewed_at
         FROM leave_requests
        WHERE staff_id = $1
        ORDER BY created_at DESC`,
      [req.user.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Submit a new request (anyone can)
const CreateSchema = z.object({
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason:     z.string().trim().max(500).optional(),
}).refine((d) => d.end_date >= d.start_date, { message: 'end_date must be >= start_date' });

router.post('/', async (req, res, next) => {
  try {
    const b = CreateSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO leave_requests (staff_id, start_date, end_date, reason)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.user.id, b.start_date, b.end_date, b.reason ?? null],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// Manager/admin views all
router.get('/', requireRole('manager'), async (req, res, next) => {
  try {
    const status = (req.query.status || '').toString();
    const params = [];
    let where = '';
    if (status) {
      if (!['pending','approved','rejected','cancelled'].includes(status)) {
        throw httpError(400, 'Invalid status filter');
      }
      where = 'WHERE l.status = $1';
      params.push(status);
    }
    const { rows } = await query(
      `SELECT l.id, l.staff_id, s.name AS staff_name, s.role,
              l.start_date, l.end_date, l.reason, l.status,
              l.created_at, l.reviewed_at, l.reviewed_by,
              r.name AS reviewed_by_name
         FROM leave_requests l
         JOIN staff s ON s.id = l.staff_id
         LEFT JOIN staff r ON r.id = l.reviewed_by
         ${where}
        ORDER BY l.created_at DESC
        LIMIT 500`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

async function review(req, res, next, status) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `UPDATE leave_requests
          SET status = $1, reviewed_by = $2, reviewed_at = NOW()
        WHERE id = $3 AND status = 'pending'
        RETURNING *`,
      [status, req.user.id, id],
    );
    if (rows.length === 0) throw httpError(404, 'Pending request not found');

    // If approved, optionally flip employment_status to on_leave for the
    // window (only if the request covers today).
    if (status === 'approved') {
      await query(
        `UPDATE staff SET employment_status = 'on_leave'
          WHERE id = (SELECT staff_id FROM leave_requests WHERE id = $1)
            AND $2 BETWEEN (SELECT start_date FROM leave_requests WHERE id = $1)
                       AND (SELECT end_date   FROM leave_requests WHERE id = $1)`,
        [id, new Date().toISOString().slice(0, 10)],
      );
    }
    res.json(rows[0]);
  } catch (err) { next(err); }
}

router.put('/:id/approve', requireRole('manager'), (req, res, next) => review(req, res, next, 'approved'));
router.put('/:id/reject',  requireRole('manager'), (req, res, next) => review(req, res, next, 'rejected'));

module.exports = router;
