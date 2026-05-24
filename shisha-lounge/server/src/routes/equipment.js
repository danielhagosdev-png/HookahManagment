// Equipment Tracking — manager-only writes, all staff can read.
//
//   GET    /api/equipment          — list with optional ?type= ?status= filters
//   POST   /api/equipment          — create
//   PATCH  /api/equipment/:id      — update (status, table assignment, notes)
//   DELETE /api/equipment/:id      — delete (manager)

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');

const router = express.Router();
router.use(requireAuth);

const TYPES = ['pipe','base','bowl','hmd','tongs','coal_screen','other'];
const STATUSES = ['clean','in_use','maintenance','broken'];

router.get('/', async (req, res, next) => {
  try {
    const { type, status } = req.query;
    const conds = [];
    const params = [];
    let i = 1;
    if (type)   { conds.push(`e.type = $${i++}`);   params.push(type); }
    if (status) { conds.push(`e.status = $${i++}`); params.push(status); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const { rows } = await query(
      `SELECT e.id, e.type, e.name, e.status, e.current_table, e.notes,
              e.created_at, e.updated_at,
              t.label AS table_label
         FROM equipment e
         LEFT JOIN tables t ON t.id = e.current_table
         ${where}
        ORDER BY e.type ASC, e.name ASC`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const CreateSchema = z.object({
  type:          z.enum(TYPES),
  name:          z.string().trim().min(1).max(100),
  status:        z.enum(STATUSES).optional(),
  current_table: z.number().int().positive().nullable().optional(),
  notes:         z.string().trim().max(500).nullable().optional(),
});

router.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const b = CreateSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO equipment (type, name, status, current_table, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, type, name, status, current_table, notes, created_at, updated_at`,
      [b.type, b.name, b.status || 'clean', b.current_table || null, b.notes || null],
    );
    await logAudit(query, {
      employeeId: req.user.id, action: 'INSERT', tableName: 'equipment',
      recordId: rows[0].id, newValues: rows[0],
    });
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

const UpdateSchema = z.object({
  type:          z.enum(TYPES).optional(),
  name:          z.string().trim().min(1).max(100).optional(),
  status:        z.enum(STATUSES).optional(),
  current_table: z.number().int().positive().nullable().optional(),
  notes:         z.string().trim().max(500).nullable().optional(),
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
    for (const k of ['type','name','status','current_table','notes']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    sets.push(`updated_at = NOW()`);
    params.push(id);

    const { rows } = await query(
      `UPDATE equipment SET ${sets.join(', ')}
        WHERE id = $${i}
        RETURNING id, type, name, status, current_table, notes, updated_at`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Equipment not found');
    await logAudit(query, {
      employeeId: req.user.id, action: 'UPDATE', tableName: 'equipment',
      recordId: id, newValues: b,
    });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`DELETE FROM equipment WHERE id = $1 RETURNING id`, [id]);
    if (rows.length === 0) throw httpError(404, 'Equipment not found');
    await logAudit(query, {
      employeeId: req.user.id, action: 'DELETE', tableName: 'equipment', recordId: id,
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
