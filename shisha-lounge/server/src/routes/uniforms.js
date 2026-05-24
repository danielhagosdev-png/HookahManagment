// Uniform Items — mounted at /api/staff so routes become /api/staff/:staffId/uniforms
//
//   GET    /api/staff/:staffId/uniforms
//   POST   /api/staff/:staffId/uniforms
//   PATCH  /api/staff/:staffId/uniforms/:uid
//   DELETE /api/staff/:staffId/uniforms/:uid

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();
router.use(requireAuth, requireRole('manager'));

router.get('/:staffId/uniforms', async (req, res, next) => {
  try {
    const staffId = parseInt(req.params.staffId, 10);
    if (!Number.isInteger(staffId) || staffId <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `SELECT id, employee_id, item_name, size, issued_date, returned_date, condition
         FROM uniform_items
        WHERE employee_id = $1
        ORDER BY issued_date DESC`,
      [staffId],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const CreateSchema = z.object({
  item_name:     z.string().trim().min(1).max(100),
  size:          z.string().trim().max(20).optional(),
  issued_date:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  condition:     z.enum(['new','good','worn','damaged']).optional(),
});

router.post('/:staffId/uniforms', async (req, res, next) => {
  try {
    const staffId = parseInt(req.params.staffId, 10);
    if (!Number.isInteger(staffId) || staffId <= 0) throw httpError(400, 'Invalid id');
    const b = CreateSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO uniform_items (employee_id, item_name, size, issued_date, condition)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [staffId, b.item_name, b.size || null,
       b.issued_date || new Date().toISOString().split('T')[0],
       b.condition || 'new'],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

const UpdateSchema = z.object({
  item_name:     z.string().trim().min(1).max(100).optional(),
  size:          z.string().trim().max(20).nullable().optional(),
  issued_date:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  returned_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  condition:     z.enum(['new','good','worn','damaged']).optional(),
});

router.patch('/:staffId/uniforms/:uid', async (req, res, next) => {
  try {
    const staffId = parseInt(req.params.staffId, 10);
    const uid = parseInt(req.params.uid, 10);
    if (!Number.isInteger(staffId) || !Number.isInteger(uid)) throw httpError(400, 'Invalid id');

    const b = UpdateSchema.parse(req.body);
    if (Object.keys(b).length === 0) throw httpError(400, 'No fields to update');

    const sets = [];
    const params = [];
    let i = 1;
    for (const k of ['item_name','size','issued_date','returned_date','condition']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    params.push(uid, staffId);

    const { rows } = await query(
      `UPDATE uniform_items SET ${sets.join(', ')} WHERE id = $${i++} AND employee_id = $${i} RETURNING *`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Uniform item not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:staffId/uniforms/:uid', async (req, res, next) => {
  try {
    const staffId = parseInt(req.params.staffId, 10);
    const uid = parseInt(req.params.uid, 10);
    if (!Number.isInteger(staffId) || !Number.isInteger(uid)) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `DELETE FROM uniform_items WHERE id = $1 AND employee_id = $2 RETURNING id`,
      [uid, staffId],
    );
    if (rows.length === 0) throw httpError(404, 'Uniform item not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
