// Feedback management — manager view of all customer feedback.
//
//   GET /api/feedback              — list with optional filters
//   PUT /api/feedback/:id/status   — update read/resolved status

const express = require('express');
const { z }   = require('zod');

const { query }   = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth, requireRole('manager'));

router.get('/', async (req, res, next) => {
  try {
    const { type, status, date_from, date_to } = req.query;
    const conds  = [];
    const params = [];
    let i = 1;
    if (type)      { conds.push(`f.type = $${i++}`);                                          params.push(type); }
    if (status)    { conds.push(`f.status = $${i++}`);                                        params.push(status); }
    if (date_from) { conds.push(`f.created_at >= $${i++}`);                                   params.push(date_from); }
    if (date_to)   { conds.push(`f.created_at < ($${i++}::date + interval '1 day')`);         params.push(date_to); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const { rows } = await query(
      `SELECT f.id, f.type, f.rating, f.comment, f.status, f.created_at,
              f.session_id,
              c.name  AS customer_name,
              c.phone AS customer_phone
         FROM customer_feedback f
         LEFT JOIN customers c ON c.id = f.customer_id
         ${where}
        ORDER BY f.created_at DESC
        LIMIT 200`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.put('/:id/status', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { status } = z.object({
      status: z.enum(['new', 'read', 'resolved']),
    }).parse(req.body);

    const { rows } = await query(
      `UPDATE customer_feedback SET status = $1 WHERE id = $2
       RETURNING id, type, status, rating, comment, created_at`,
      [status, id],
    );
    if (rows.length === 0) throw httpError(404, 'Feedback not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
