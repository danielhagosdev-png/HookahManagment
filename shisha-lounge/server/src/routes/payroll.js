// Payroll — generates from attendance, supports hourly and monthly pay types.

const express = require('express');
const { z } = require('zod');

const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');

const router = express.Router();
router.use(requireAuth);
router.use(requireRole('manager'));

// ── GET /api/payroll ──────────────────────────────────────────────────────────
// Query params: period_start, period_end (both YYYY-MM-DD)

router.get('/', async (req, res, next) => {
  try {
    const { period_start, period_end } = req.query;
    const params = [];
    let where = '';
    if (period_start && period_end) {
      where = 'WHERE p.pay_period_start = $1 AND p.pay_period_end = $2';
      params.push(period_start, period_end);
    }
    const { rows } = await query(
      `SELECT p.id, p.staff_id, s.name AS staff_name, s.role,
              p.pay_type, p.salary_amount,
              p.pay_period_start, p.pay_period_end,
              p.total_seconds, p.hourly_rate_cents, p.gross_pay_cents,
              p.status, p.paid_at, p.created_at
         FROM payroll p
         JOIN staff s ON s.id = p.staff_id
         ${where}
        ORDER BY p.pay_period_start DESC, s.name ASC
        LIMIT 500`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /api/payroll/periods ──────────────────────────────────────────────────
// Returns distinct pay periods for the dropdown.

router.get('/periods', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT DISTINCT pay_period_start, pay_period_end
         FROM payroll
        ORDER BY pay_period_start DESC
        LIMIT 100`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /api/payroll/:id ──────────────────────────────────────────────────────

router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `SELECT p.*, s.name AS staff_name, s.role, s.email, s.phone
         FROM payroll p
         JOIN staff s ON s.id = p.staff_id
        WHERE p.id = $1`,
      [id],
    );
    if (rows.length === 0) throw httpError(404, 'Payroll record not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ── POST /api/payroll/generate ────────────────────────────────────────────────

const GenSchema = z.object({
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).refine((d) => d.period_end >= d.period_start, { message: 'period_end must be >= period_start' });

router.post('/generate', async (req, res, next) => {
  try {
    const { period_start, period_end } = GenSchema.parse({
      period_start: req.body.period_start,
      period_end:   req.body.period_end,
    });

    const created = await withTransaction(async (client) => {
      // All active (non-terminated) staff with their pay config.
      const { rows: staff } = await client.query(
        `SELECT s.id, s.name, s.pay_type, s.salary_amount, s.hourly_rate_cents
           FROM staff s
          WHERE s.employment_status <> 'terminated'
            AND s.is_active = TRUE`,
      );

      // Attendance seconds per staff member for the period (only completed shifts).
      const { rows: attendance } = await client.query(
        `SELECT a.staff_id,
                COALESCE(SUM(
                  CASE
                    WHEN a.clocked_out_at IS NOT NULL
                    THEN EXTRACT(EPOCH FROM (a.clocked_out_at - a.clocked_in_at))
                    ELSE 0
                  END
                ), 0)::int AS total_seconds
           FROM attendance a
          WHERE a.clocked_in_at::date >= $1::date
            AND a.clocked_in_at::date <= $2::date
          GROUP BY a.staff_id`,
        [period_start, period_end],
      );

      const secondsByStaff = {};
      for (const row of attendance) secondsByStaff[row.staff_id] = Number(row.total_seconds);

      const out = [];
      for (const s of staff) {
        const totalSeconds = secondsByStaff[s.id] || 0;

        const payType  = s.pay_type || 'hourly';
        // salary_amount is canonical; fall back to hourly_rate_cents for old rows.
        const rateAmt  = s.salary_amount != null ? Number(s.salary_amount) : (s.hourly_rate_cents ? s.hourly_rate_cents / 100 : 0);
        const rateCents = Math.round(rateAmt * 100);

        let grossCents;
        if (payType === 'monthly') {
          grossCents = rateCents;   // full salary regardless of hours
        } else {
          const hours = totalSeconds / 3600;
          grossCents = Math.round(rateCents * hours);
        }

        const { rows: ins } = await client.query(
          `INSERT INTO payroll
             (staff_id, pay_period_start, pay_period_end,
              total_seconds, hourly_rate_cents, gross_pay_cents,
              pay_type, salary_amount, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'draft')
           ON CONFLICT (staff_id, pay_period_start, pay_period_end)
           DO UPDATE SET
             total_seconds     = EXCLUDED.total_seconds,
             hourly_rate_cents = EXCLUDED.hourly_rate_cents,
             gross_pay_cents   = EXCLUDED.gross_pay_cents,
             pay_type          = EXCLUDED.pay_type,
             salary_amount     = EXCLUDED.salary_amount
           RETURNING *`,
          [s.id, period_start, period_end, totalSeconds, rateCents, grossCents, payType, rateAmt],
        );
        out.push({ ...ins[0], staff_name: s.name });
        await logAudit(query, { employeeId: req.user.id, action: 'PAYROLL_GENERATE', tableName: 'payroll', recordId: ins[0].id, newValues: { staff_id: s.id, gross_pay_cents: grossCents, period_start, period_end } });
      }
      return out;
    });

    res.status(201).json({ generated: created.length, rows: created });
  } catch (err) { next(err); }
});

// ── PUT /api/payroll/:id ──────────────────────────────────────────────────────

const UpdateSchema = z.object({
  status:          z.enum(['draft', 'paid', 'cancelled']).optional(),
  gross_pay_cents: z.number().int().min(0).optional(),
}).refine((d) => Object.keys(d).length > 0, { message: 'Nothing to update' });

router.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const b = UpdateSchema.parse(req.body);

    const { rows: existing } = await query(`SELECT id, status FROM payroll WHERE id = $1`, [id]);
    if (existing.length === 0) throw httpError(404, 'Payroll record not found');
    if (existing[0].status !== 'draft' && b.gross_pay_cents !== undefined) {
      throw httpError(400, 'Can only adjust gross pay on draft records');
    }

    const sets  = [];
    const params = [];
    let i = 1;

    if (b.status !== undefined) {
      sets.push(`status = $${i++}`);
      params.push(b.status);
      if (b.status === 'paid') sets.push(`paid_at = NOW()`);
    }
    if (b.gross_pay_cents !== undefined) {
      sets.push(`gross_pay_cents = $${i++}`);
      params.push(b.gross_pay_cents);
    }

    params.push(id);
    const { rows } = await query(
      `UPDATE payroll SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, status, paid_at, gross_pay_cents, pay_type, salary_amount`,
      params,
    );
    if (b.status === 'paid') {
      await logAudit(query, { employeeId: req.user.id, action: 'PAYROLL_PAID', tableName: 'payroll', recordId: id, newValues: { status: 'paid' } });
    }
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
