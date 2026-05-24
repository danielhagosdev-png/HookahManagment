// Reservations.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth);
router.use(requireRole('manager'));

router.get('/', async (req, res, next) => {
  try {
    const date = (req.query.date || '').toString();
    const params = [];
    let where = '';
    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw httpError(400, 'date must be YYYY-MM-DD');
      where = `WHERE r.reservation_date = $1`;
      params.push(date);
    }
    const { rows } = await query(
      `SELECT r.id, r.reservation_date, r.reservation_time, r.party_size, r.status, r.notes,
              r.customer_name, r.customer_phone, r.customer_id,
              c.name AS customer_name_resolved, c.phone AS customer_phone_resolved,
              t.id AS table_id, t.label AS table_label
         FROM reservations r
         LEFT JOIN customers c ON c.id = r.customer_id
         LEFT JOIN tables    t ON t.id = r.table_id
         ${where}
        ORDER BY r.reservation_date ASC, r.reservation_time ASC
        LIMIT 500`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/today', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT r.id, r.reservation_date, r.reservation_time, r.party_size, r.status, r.notes,
              COALESCE(c.name, r.customer_name) AS customer_name,
              COALESCE(c.phone, r.customer_phone) AS customer_phone,
              t.label AS table_label
         FROM reservations r
         LEFT JOIN customers c ON c.id = r.customer_id
         LEFT JOIN tables    t ON t.id = r.table_id
        WHERE r.reservation_date = CURRENT_DATE
          AND r.status IN ('confirmed','seated')
        ORDER BY r.reservation_time ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const Schema = z.object({
  customer_id:      z.number().int().positive().nullable().optional(),
  customer_name:    z.string().trim().min(1).max(120).nullable().optional(),
  customer_phone:   z.string().trim().max(40).nullable().optional(),
  table_id:         z.number().int().positive().nullable().optional(),
  reservation_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservation_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  party_size:       z.number().int().positive().max(50),
  notes:            z.string().trim().max(1000).nullable().optional(),
  status:           z.enum(['confirmed','seated','cancelled','no_show','completed']).optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const b = Schema.parse(req.body);
    if (!b.customer_id && !b.customer_name) {
      throw httpError(400, 'Need a customer_id or a customer_name');
    }
    const { rows } = await query(
      `INSERT INTO reservations
         (customer_id, customer_name, customer_phone, table_id,
          reservation_date, reservation_time, party_size, notes, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9, 'confirmed'))
       RETURNING *`,
      [
        b.customer_id ?? null, b.customer_name ?? null, b.customer_phone ?? null,
        b.table_id ?? null, b.reservation_date, b.reservation_time,
        b.party_size, b.notes ?? null, b.status ?? null,
      ],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = Schema.partial().parse(req.body);
    if (Object.keys(b).length === 0) throw httpError(400, 'No fields to update');
    const sets = [];
    const params = [];
    let i = 1;
    for (const k of [
      'customer_id','customer_name','customer_phone','table_id',
      'reservation_date','reservation_time','party_size','notes','status',
    ]) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    params.push(id);
    const { rows } = await query(
      `UPDATE reservations SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Reservation not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `UPDATE reservations SET status = 'cancelled' WHERE id = $1 RETURNING id, status`,
      [id],
    );
    if (rows.length === 0) throw httpError(404, 'Reservation not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
