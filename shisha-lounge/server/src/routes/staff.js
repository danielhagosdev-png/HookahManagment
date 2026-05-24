// Staff / Employees management.
//   /active            — any authed user (for login dropdown)
//   /                  — manager or admin: list all
//   POST, PATCH, GET   — manager or admin
//   DELETE (terminate) — admin only
//
// Table is still called `staff` but the admin UI calls them "employees".

const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');

const { query } = require('../db');
const config = require('../config');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');

const router = express.Router();

const ROLES = ['admin', 'manager', 'staff', 'waiter', 'hookah_master', 'cleaner'];
const STATUSES = ['active', 'on_leave', 'terminated'];

// Columns safe to return everywhere — never pin_hash.
const SAFE_COLS = `
  id, name, role, is_active, email, phone, address, photo_url, hire_date,
  hourly_rate_cents, pay_type, salary_amount, default_day_off,
  emergency_contact, employment_status,
  created_at, updated_at
`;

// Login dropdown — any authenticated user (no auth check yet; matches old behavior)
router.get('/active', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, role
         FROM staff
        WHERE is_active = TRUE AND employment_status = 'active'
        ORDER BY role DESC, name ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.use(requireAuth);
router.use(requireRole('manager', 'admin'));

router.get('/', async (req, res, next) => {
  try {
    // No ?limit= param → flat array for backwards compatibility with all existing callers.
    if (!req.query.limit) {
      const { rows } = await query(`SELECT ${SAFE_COLS} FROM staff ORDER BY is_active DESC, name ASC`);
      res.json(rows);
      return;
    }

    const page  = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10)));
    const offset = (page - 1) * limit;

    const [{ rows }, { rows: countRows }] = await Promise.all([
      query(`SELECT ${SAFE_COLS} FROM staff ORDER BY is_active DESC, name ASC LIMIT $1 OFFSET $2`, [limit, offset]),
      query(`SELECT COUNT(*)::int AS total FROM staff`),
    ]);
    const total = countRows[0].total;
    res.json({ data: rows, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(`SELECT ${SAFE_COLS} FROM staff WHERE id = $1`, [id]);
    if (rows.length === 0) throw httpError(404, 'Employee not found');
    const employee = rows[0];

    const { rows: docs } = await query(
      `SELECT id, doc_type, file_url, original_name, size_bytes, uploaded_at
         FROM employee_documents WHERE staff_id = $1 ORDER BY uploaded_at DESC`,
      [id],
    );
    res.json({ ...employee, documents: docs });
  } catch (err) { next(err); }
});

const CreateSchema = z.object({
  name:              z.string().trim().min(1).max(120),
  role:              z.enum(ROLES),
  pin:               z.string().regex(/^\d{4,8}$/, 'PIN must be 4–8 digits'),
  email:             z.string().trim().email().max(120).nullable().optional(),
  phone:             z.string().trim().max(40).nullable().optional(),
  address:           z.string().trim().max(500).nullable().optional(),
  hire_date:         z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  hourly_rate_cents: z.number().int().min(0).max(1_000_000).nullable().optional(),
  pay_type:          z.enum(['hourly', 'monthly']).optional(),
  salary_amount:     z.number().min(0).nullable().optional(),
  default_day_off:   z.number().int().min(0).max(6).nullable().optional(),
  emergency_contact: z.string().trim().max(120).nullable().optional(),
  employment_status: z.enum(STATUSES).optional(),
});

router.post('/', async (req, res, next) => {
  try {
    const b = CreateSchema.parse(req.body);
    const pinHash = await bcrypt.hash(b.pin, config.bcryptRounds);
    const { rows } = await query(
      `INSERT INTO staff
         (name, role, pin_hash, email, phone, address, hire_date,
          hourly_rate_cents, pay_type, salary_amount, default_day_off,
          emergency_contact, employment_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
               COALESCE($9, 'hourly'), $10, $11,
               $12, COALESCE($13, 'active'))
       RETURNING ${SAFE_COLS}`,
      [
        b.name, b.role, pinHash, b.email ?? null, b.phone ?? null,
        b.address ?? null, b.hire_date ?? null, b.hourly_rate_cents ?? null,
        b.pay_type ?? null, b.salary_amount ?? null, b.default_day_off ?? null,
        b.emergency_contact ?? null, b.employment_status ?? null,
      ],
    );
    await logAudit(query, { employeeId: req.user?.id, action: 'CREATE', tableName: 'staff', recordId: rows[0].id, newValues: { name: b.name, role: b.role } });
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

const UpdateSchema = CreateSchema.partial().extend({
  is_active: z.boolean().optional(),
}).refine((v) => Object.keys(v).length > 0, { message: 'No fields to update' });

router.patch('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const b = UpdateSchema.parse(req.body);

    // You can't deactivate or demote yourself.
    if (id === req.user.id) {
      if (b.is_active === false || b.employment_status === 'terminated') {
        throw httpError(400, 'You cannot deactivate yourself.');
      }
      if (b.role && b.role !== req.user.role && req.user.role === 'admin') {
        throw httpError(400, 'You cannot change your own role.');
      }
    }

    const sets = [];
    const params = [];
    let i = 1;
    const COLS = [
      'name', 'role', 'email', 'phone', 'address', 'hire_date',
      'hourly_rate_cents', 'pay_type', 'salary_amount', 'default_day_off',
      'emergency_contact', 'employment_status', 'is_active',
    ];
    for (const k of COLS) {
      if (b[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(b[k]); }
    }
    if (b.pin !== undefined) {
      const pinHash = await bcrypt.hash(b.pin, config.bcryptRounds);
      sets.push(`pin_hash = $${i++}`);
      params.push(pinHash);
    }
    if (sets.length === 0) throw httpError(400, 'No fields to update');
    params.push(id);

    const { rows: oldRows } = await query(`SELECT ${SAFE_COLS} FROM staff WHERE id = $1`, [id]);
    const { rows } = await query(
      `UPDATE staff SET ${sets.join(', ')} WHERE id = $${i} RETURNING ${SAFE_COLS}`,
      params,
    );
    if (rows.length === 0) throw httpError(404, 'Employee not found');
    await logAudit(query, { employeeId: req.user.id, action: 'UPDATE', tableName: 'staff', recordId: id, oldValues: oldRows[0] || null, newValues: b });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// "Delete" = terminate. Admin only.
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    if (id === req.user.id) throw httpError(400, 'You cannot terminate yourself.');
    const { rows } = await query(
      `UPDATE staff
          SET employment_status = 'terminated', is_active = FALSE
        WHERE id = $1
        RETURNING ${SAFE_COLS}`,
      [id],
    );
    if (rows.length === 0) throw httpError(404, 'Employee not found');
    await logAudit(query, { employeeId: req.user.id, action: 'TERMINATE', tableName: 'staff', recordId: id, newValues: { employment_status: 'terminated' } });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
