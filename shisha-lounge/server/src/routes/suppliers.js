// Suppliers — CRUD for the manager/admin.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth);
router.use(requireRole('manager'));

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, contact_person, phone, email, address, notes, is_active,
              created_at, updated_at
         FROM suppliers
        ORDER BY is_active DESC, name ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const Schema = z.object({
  name:           z.string().trim().min(1).max(120),
  contact_person: z.string().trim().max(120).nullable().optional(),
  phone:          z.string().trim().max(40).nullable().optional(),
  email:          z.string().trim().email().max(120).nullable().optional(),
  address:        z.string().trim().max(500).nullable().optional(),
  notes:          z.string().trim().max(1000).nullable().optional(),
  is_active:      z.boolean().optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const b = Schema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO suppliers (name, contact_person, phone, email, address, notes, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, TRUE))
       RETURNING id, name, contact_person, phone, email, address, notes, is_active, created_at, updated_at`,
      [b.name, b.contact_person ?? null, b.phone ?? null, b.email ?? null,
       b.address ?? null, b.notes ?? null, b.is_active ?? null],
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
    for (const k of ['name','contact_person','phone','email','address','notes','is_active']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    params.push(id);
    const { rows } = await query(
      `UPDATE suppliers SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, name, contact_person, phone, email, address, notes, is_active, created_at, updated_at`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Supplier not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `UPDATE suppliers SET is_active = FALSE WHERE id = $1 RETURNING id, is_active`,
      [id],
    );
    if (rows.length === 0) throw httpError(404, 'Supplier not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
