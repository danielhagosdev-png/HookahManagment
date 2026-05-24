// Call-Waiter feature.
//
//   POST /api/call-waiter                     — public: guests press "Call Waiter"
//   GET  /api/call-waiter                     — staff: list requests (optional ?status=)
//   PUT  /api/call-waiter/:id/acknowledge     — staff: mark acknowledged
//   PUT  /api/call-waiter/:id/complete        — staff: mark completed

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { emitWaiterCall } = require('../socket');

const router = express.Router();

const CallSchema = z.object({
  table_number: z.string().trim().min(1).max(30),
  message: z.string().trim().max(300).optional(),
});

// Public — no auth. Guests tap "Call Waiter" from the /call page.
router.post('/', async (req, res, next) => {
  try {
    const { table_number, message } = CallSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO call_waiter_requests (table_number, message)
       VALUES ($1, $2)
       RETURNING id, table_number, message, status, created_at`,
      [table_number, message || 'Service needed'],
    );
    const request = rows[0];

    // Broadcast to all connected staff.
    const io = req.app.get('io');
    emitWaiterCall(io, request);

    res.status(201).json({ ok: true, id: request.id });
  } catch (err) { next(err); }
});

// All routes below require staff login.
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { status, date } = req.query;
    const conditions = [];
    const params = [];
    let i = 1;

    if (status) { conditions.push(`r.status = $${i++}`); params.push(status); }
    if (date)   { conditions.push(`r.created_at::date = $${i++}`); params.push(date); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT r.id, r.table_number, r.message, r.status,
              r.created_at, r.acknowledged_at, r.completed_at,
              s.name AS acknowledged_by_name
         FROM call_waiter_requests r
         LEFT JOIN staff s ON s.id = r.acknowledged_by
         ${where}
        ORDER BY r.created_at DESC
        LIMIT 200`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.put('/:id/acknowledge', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const { rows } = await query(
      `UPDATE call_waiter_requests
          SET status = 'acknowledged',
              acknowledged_at = NOW(),
              acknowledged_by = $1
        WHERE id = $2 AND status = 'pending'
        RETURNING id, table_number, message, status, created_at, acknowledged_at`,
      [req.user.id, id],
    );
    if (rows.length === 0) throw httpError(404, 'Request not found or already acknowledged');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.put('/:id/complete', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const { rows } = await query(
      `UPDATE call_waiter_requests
          SET status = 'completed', completed_at = NOW()
        WHERE id = $1 AND status IN ('pending','acknowledged')
        RETURNING id, table_number, message, status, created_at, completed_at`,
      [id],
    );
    if (rows.length === 0) throw httpError(404, 'Request not found or already completed');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
