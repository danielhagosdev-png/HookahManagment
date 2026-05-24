// Audit Log — manager only, read-only.
//
//   GET /api/audit    — filterable: ?table_name= &employee_id= &date_from= &date_to= &action=

const express = require('express');
const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireRole('manager'));

router.get('/', async (req, res, next) => {
  try {
    const { table_name, employee_id, date_from, date_to, action } = req.query;
    const conds = [];
    const params = [];
    let i = 1;

    if (table_name)   { conds.push(`a.table_name = $${i++}`);                  params.push(table_name); }
    if (employee_id)  { conds.push(`a.employee_id = $${i++}`);                 params.push(parseInt(employee_id, 10)); }
    if (action)       { conds.push(`a.action = $${i++}`);                      params.push(action.toUpperCase()); }
    if (date_from)    { conds.push(`a.changed_at >= $${i++}`);                 params.push(date_from); }
    if (date_to)      { conds.push(`a.changed_at < ($${i++}::date + interval '1 day')`); params.push(date_to); }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const page  = Math.max(1, parseInt(req.query.page  || '1',  10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '50', 10)));
    const offset = (page - 1) * limit;

    const [{ rows }, { rows: countRows }] = await Promise.all([
      query(
        `SELECT a.id, a.action, a.table_name, a.record_id,
                a.old_values, a.new_values, a.changed_at,
                s.name AS employee_name, s.role AS employee_role
           FROM audit_log a
           LEFT JOIN staff s ON s.id = a.employee_id
           ${where}
          ORDER BY a.changed_at DESC
          LIMIT $${i} OFFSET $${i + 1}`,
        [...params, limit, offset],
      ),
      query(`SELECT COUNT(*)::int AS total FROM audit_log a ${where}`, params),
    ]);

    const total = countRows[0].total;
    res.json({ data: rows, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (err) { next(err); }
});

module.exports = router;
