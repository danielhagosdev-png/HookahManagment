// Vendor Deliveries — manager-only.
//
//   GET    /api/deliveries          — list (optional ?status= ?supplier_id=)
//   POST   /api/deliveries          — create scheduled delivery
//   PATCH  /api/deliveries/:id      — update (status, received info, items)
//   DELETE /api/deliveries/:id      — cancel / delete

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');

const router = express.Router();
router.use(requireAuth, requireRole('manager'));

router.get('/', async (req, res, next) => {
  try {
    const { status, supplier_id } = req.query;
    const conds = [];
    const params = [];
    let i = 1;
    if (status)      { conds.push(`d.status = $${i++}`);      params.push(status); }
    if (supplier_id) { conds.push(`d.supplier_id = $${i++}`); params.push(parseInt(supplier_id, 10)); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const { rows } = await query(
      `SELECT d.id, d.supplier_id, d.supplier_name, d.expected_date,
              d.received_date, d.received_by, d.items, d.status, d.notes,
              d.created_at, d.updated_at,
              s.name AS supplier_name_fk,
              st.name AS received_by_name
         FROM vendor_deliveries d
         LEFT JOIN suppliers s ON s.id = d.supplier_id
         LEFT JOIN staff st ON st.id = d.received_by
         ${where}
        ORDER BY d.expected_date DESC`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const ItemEntrySchema = z.object({
  name:     z.string().trim().min(1).max(120),
  quantity: z.number().positive(),
  unit:     z.string().trim().max(20).optional(),
  received: z.boolean().optional(),
});

const CreateSchema = z.object({
  supplier_id:   z.number().int().positive().optional().nullable(),
  supplier_name: z.string().trim().max(120).optional(),
  expected_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  items:         z.array(ItemEntrySchema).min(1),
  notes:         z.string().trim().max(1000).optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const b = CreateSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO vendor_deliveries (supplier_id, supplier_name, expected_date, items, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [b.supplier_id || null, b.supplier_name || '', b.expected_date, JSON.stringify(b.items), b.notes || null],
    );
    await logAudit(query, {
      employeeId: req.user.id, action: 'INSERT', tableName: 'vendor_deliveries',
      recordId: rows[0].id, newValues: { supplier: b.supplier_name, expected: b.expected_date },
    });
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

const UpdateSchema = z.object({
  supplier_id:   z.number().int().positive().nullable().optional(),
  supplier_name: z.string().trim().max(120).optional(),
  expected_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  received_date: z.string().optional().nullable().transform((v) => v === '' ? null : v),
  received_by:   z.number().int().positive().optional().nullable(),
  items:         z.array(ItemEntrySchema).optional(),
  status:        z.enum(['scheduled','received','partial','cancelled']).optional(),
  notes:         z.string().trim().max(1000).nullable().optional(),
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = UpdateSchema.parse(req.body);
    if (Object.keys(b).length === 0) throw httpError(400, 'No fields to update');

    const sets = [];
    const params = [];
    let i = 1;
    const fieldMap = {
      supplier_id: 'supplier_id', supplier_name: 'supplier_name',
      expected_date: 'expected_date', received_date: 'received_date',
      received_by: 'received_by', status: 'status', notes: 'notes',
    };
    for (const [k, col] of Object.entries(fieldMap)) {
      if (b[k] !== undefined) { sets.push(`${col} = $${i++}`); params.push(b[k]); }
    }
    if (b.items !== undefined) { sets.push(`items = $${i++}`); params.push(JSON.stringify(b.items)); }
    sets.push(`updated_at = NOW()`);
    params.push(id);

    const { rows } = await query(
      `UPDATE vendor_deliveries SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Delivery not found');
    await logAudit(query, {
      employeeId: req.user.id, action: 'UPDATE', tableName: 'vendor_deliveries',
      recordId: id, newValues: b,
    });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`DELETE FROM vendor_deliveries WHERE id = $1 RETURNING id`, [id]);
    if (rows.length === 0) throw httpError(404, 'Delivery not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
