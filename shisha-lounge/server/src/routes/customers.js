// Customers — loyalty CRM.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');

const router = express.Router();
router.use(requireAuth);
// Note: individual routes set their own role requirements.
// Manager-only routes explicitly use requireRole('manager').
// The /search route is accessible to all authenticated staff.

// ── GET /search — waiter phone/name lookup ────────────────────────────────────
router.get('/search', async (req, res, next) => {
  try {
    const q = (req.query.q || '').toString().trim();
    if (!q) return res.json([]);
    const { rows } = await query(
      `SELECT id, name, phone, email, loyalty_points
         FROM customers
        WHERE phone LIKE $1 OR lower(name) LIKE $1
        LIMIT 10`,
      [`%${q.toLowerCase()}%`],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/', requireRole('manager'), async (req, res, next) => {
  try {
    const q = (req.query.q || '').toString().trim();
    const params = [];
    let where = '';
    if (q) {
      where = `WHERE lower(name) LIKE $1 OR phone LIKE $1 OR lower(email) LIKE $1`;
      params.push(`%${q.toLowerCase()}%`);
    }
    const { rows } = await query(
      `SELECT id, name, phone, email, birthday, notes, loyalty_points,
              total_spent_cents, created_at, updated_at
         FROM customers
         ${where}
        ORDER BY name ASC
        LIMIT 500`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`SELECT * FROM customers WHERE id = $1`, [id]);
    if (rows.length === 0) throw httpError(404, 'Customer not found');
    // Visit history via reservations
    const { rows: visits } = await query(
      `SELECT id, reservation_date, reservation_time, party_size, status
         FROM reservations
        WHERE customer_id = $1
        ORDER BY reservation_date DESC, reservation_time DESC
        LIMIT 50`,
      [id],
    );
    res.json({ ...rows[0], visits });
  } catch (err) { next(err); }
});

const Schema = z.object({
  name:           z.string().trim().min(1).max(120),
  phone:          z.string().trim().max(40).nullable().optional(),
  email:          z.string().trim().email().max(120).nullable().optional(),
  birthday:       z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes:          z.string().trim().max(2000).nullable().optional(),
  loyalty_points: z.number().int().min(0).max(1_000_000).optional(),
});

router.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const b = Schema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO customers (name, phone, email, birthday, notes, loyalty_points)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6, 0))
       RETURNING id, name, phone, email, birthday, notes, loyalty_points, created_at, updated_at`,
      [b.name, b.phone ?? null, b.email ?? null, b.birthday ?? null,
       b.notes ?? null, b.loyalty_points ?? null],
    );
    await logAudit(query, { employeeId: req.user.id, action: 'CREATE', tableName: 'customers', recordId: rows[0].id, newValues: { name: b.name, phone: b.phone, email: b.email } });
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

router.patch('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = Schema.partial().parse(req.body);
    if (Object.keys(b).length === 0) throw httpError(400, 'No fields to update');
    const sets = [];
    const params = [];
    let i = 1;
    for (const k of ['name','phone','email','birthday','notes','loyalty_points']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    params.push(id);
    const { rows: oldCustRows } = await query(
      `SELECT id, name, phone, email, birthday, notes, loyalty_points FROM customers WHERE id = $1`,
      [id],
    );
    const { rows } = await query(
      `UPDATE customers SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, name, phone, email, birthday, notes, loyalty_points, created_at, updated_at`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Customer not found');
    await logAudit(query, { employeeId: req.user.id, action: 'UPDATE', tableName: 'customers', recordId: id, oldValues: oldCustRows[0] || null, newValues: b });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ── POST /:id/adjust-points — manager manual point adjustment ─────────────────
router.post('/:id/adjust-points', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { points_change, reason } = z.object({
      points_change: z.number().int(),
      reason: z.string().trim().max(200).optional().default('Manual adjustment'),
    }).parse(req.body);

    const { rows } = await query(
      `UPDATE customers
          SET loyalty_points = GREATEST(0, loyalty_points + $1)
        WHERE id = $2
        RETURNING id, name, loyalty_points`,
      [points_change, id],
    );
    if (rows.length === 0) throw httpError(404, 'Customer not found');

    await query(
      `INSERT INTO loyalty_transactions (customer_id, points_change, description)
       VALUES ($1, $2, $3)`,
      [id, points_change, reason || 'Manual adjustment'],
    );

    await logAudit(query, {
      employeeId: req.user.id,
      action: 'LOYALTY_ADJUST',
      tableName: 'customers',
      recordId: id,
      newValues: { points_change, reason },
    });

    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
