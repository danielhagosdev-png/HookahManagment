// Incident Log — all staff can create; managers can see all & update status.
//
//   GET    /api/incidents             — list (manager: all; staff: own)
//   POST   /api/incidents             — create
//   PATCH  /api/incidents/:id         — update (manager: any field; staff: own open only)
//   DELETE /api/incidents/:id         — manager only

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');
const { sendManagerAlert } = require('../utils/notifications');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const isManager = ['manager','admin'].includes(req.user.role);
    const { status, severity } = req.query;
    const conds = [];
    const params = [];
    let i = 1;

    if (!isManager) { conds.push(`i.reported_by = $${i++}`); params.push(req.user.id); }
    if (status)   { conds.push(`i.status = $${i++}`);   params.push(status); }
    if (severity) { conds.push(`i.severity = $${i++}`); params.push(severity); }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT i.id, i.table_number, i.customer_name, i.description,
              i.severity, i.status, i.created_at, i.resolved_at,
              s.name AS reported_by_name
         FROM incidents i
         LEFT JOIN staff s ON s.id = i.reported_by
         ${where}
        ORDER BY i.created_at DESC
        LIMIT 500`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const CreateSchema = z.object({
  table_number:  z.string().trim().max(30).optional(),
  customer_name: z.string().trim().max(120).optional(),
  description:   z.string().trim().min(3).max(2000),
  severity:      z.enum(['low','medium','high']).optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const b = CreateSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO incidents (reported_by, table_number, customer_name, description, severity)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.user.id, b.table_number || null, b.customer_name || null,
       b.description, b.severity || 'low'],
    );
    await logAudit(query, {
      employeeId: req.user.id, action: 'INSERT', tableName: 'incidents',
      recordId: rows[0].id, newValues: { severity: b.severity, description: b.description.slice(0,80) },
    });
    if (b.severity === 'high') {
      sendManagerAlert(
        `🚨 High severity incident reported: ${b.description.slice(0, 200)} (Table: ${b.table_number || 'N/A'})`,
        'incident',
      ).catch(() => {});
    }
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

const UpdateSchema = z.object({
  table_number:  z.string().trim().max(30).nullable().optional(),
  customer_name: z.string().trim().max(120).nullable().optional(),
  description:   z.string().trim().min(3).max(2000).optional(),
  severity:      z.enum(['low','medium','high']).optional(),
  status:        z.enum(['open','resolved']).optional(),
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const isManager = ['manager','admin'].includes(req.user.role);
    // Staff can only edit their own open incidents.
    if (!isManager) {
      const { rows: check } = await query(
        `SELECT 1 FROM incidents WHERE id = $1 AND reported_by = $2 AND status = 'open'`,
        [id, req.user.id],
      );
      if (check.length === 0) throw httpError(403, 'Cannot edit this incident');
    }

    const b = UpdateSchema.parse(req.body);
    if (Object.keys(b).length === 0) throw httpError(400, 'No fields to update');

    const sets = [];
    const params = [];
    let i = 1;
    for (const k of ['table_number','customer_name','description','severity','status']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    if (b.status === 'resolved') { sets.push(`resolved_at = NOW()`); }
    params.push(id);

    const { rows } = await query(
      `UPDATE incidents SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Incident not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`DELETE FROM incidents WHERE id = $1 RETURNING id`, [id]);
    if (rows.length === 0) throw httpError(404, 'Incident not found');
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
