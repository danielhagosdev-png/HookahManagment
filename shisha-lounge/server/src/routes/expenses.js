// Expenses — rent, utilities, salary, etc. Money stored in cents.

const express = require('express');
const { z } = require('zod');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');

const router = express.Router();
router.use(requireAuth);
router.use(requireRole('manager'));

const CATS = ['rent','utilities','inventory','salary','maintenance','marketing','other'];

router.get('/', async (req, res, next) => {
  try {
    const month = (req.query.month || '').toString();
    const cat   = (req.query.category || '').toString();
    const params = [];
    const wheres = [];
    if (month) {
      if (!/^\d{4}-\d{2}$/.test(month)) throw httpError(400, 'month must be YYYY-MM');
      wheres.push(`to_char(expense_date, 'YYYY-MM') = $${params.length + 1}`);
      params.push(month);
    }
    if (cat) {
      if (!CATS.includes(cat)) throw httpError(400, 'Invalid category');
      wheres.push(`category = $${params.length + 1}`);
      params.push(cat);
    }
    const whereSql = wheres.length ? `WHERE ${wheres.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT e.id, e.description, e.amount_cents, e.category, e.expense_date, e.notes,
              e.created_at, s.name AS recorded_by_name
         FROM expenses e
         LEFT JOIN staff s ON s.id = e.recorded_by
         ${whereSql}
        ORDER BY e.expense_date DESC, e.id DESC
        LIMIT 500`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

const Schema = z.object({
  description:  z.string().trim().min(1).max(500),
  amount_cents: z.number().int().min(0).max(100_000_000),
  category:     z.enum(CATS),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes:        z.string().trim().max(1000).nullable().optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const b = Schema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO expenses (description, amount_cents, category, expense_date, notes, recorded_by)
       VALUES ($1, $2, $3, COALESCE($4, CURRENT_DATE), $5, $6)
       RETURNING *`,
      [b.description, b.amount_cents, b.category, b.expense_date ?? null,
       b.notes ?? null, req.user.id],
    );
    await logAudit(query, { employeeId: req.user.id, action: 'CREATE', tableName: 'expenses', recordId: rows[0].id, newValues: b });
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
    for (const k of ['description','amount_cents','category','expense_date','notes']) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    params.push(id);
    const { rows: oldExpRows } = await query(`SELECT * FROM expenses WHERE id = $1`, [id]);
    const { rows } = await query(
      `UPDATE expenses SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Expense not found');
    await logAudit(query, { employeeId: req.user.id, action: 'UPDATE', tableName: 'expenses', recordId: id, oldValues: oldExpRows[0] || null, newValues: b });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rowCount } = await query(`DELETE FROM expenses WHERE id = $1`, [id]);
    if (rowCount === 0) throw httpError(404, 'Expense not found');
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;
