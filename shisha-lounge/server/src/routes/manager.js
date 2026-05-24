// Manager-only routes.
//
//   GET  /api/manager/loyalty-settings
//   PUT  /api/manager/loyalty-settings
//   GET  /api/manager/loyalty              — paginated customer loyalty table
//   GET  /api/manager/loyalty/export       — CSV download
//   GET  /api/manager/new-customers        — date-range new-customer report
//   GET  /api/manager/new-customers-summary — today + this-month counts

const express = require('express');
const { z }   = require('zod');

const { query }              = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { DEFAULT_BRACKETS }   = require('../utils/loyalty');

const router = express.Router();
router.use(requireAuth, requireRole('manager'));

// ── GET /api/manager/loyalty-settings ────────────────────────────────────────

router.get('/loyalty-settings', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT key, value FROM lounge_settings
        WHERE key IN ('points_brackets','points_for_free_hookah','free_hookah_item_id')`,
    );
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    res.json({
      points_brackets:        map.points_brackets        ? JSON.parse(map.points_brackets)        : DEFAULT_BRACKETS,
      points_for_free_hookah: map.points_for_free_hookah ? parseInt(map.points_for_free_hookah, 10) : 20,
      free_hookah_item_id:    map.free_hookah_item_id    ? parseInt(map.free_hookah_item_id, 10)   : null,
    });
  } catch (err) { next(err); }
});

// ── PUT /api/manager/loyalty-settings ────────────────────────────────────────

const BracketSchema = z.object({
  min:             z.number().min(0),
  max:             z.number().nullable(),
  points:          z.number().int().min(0),
  overflow_per_20: z.number().int().min(0).optional(),
});

const LoyaltySchema = z.object({
  points_brackets:        z.array(BracketSchema).min(1),
  points_for_free_hookah: z.number().int().min(1),
  free_hookah_item_id:    z.number().int().positive().nullable().optional(),
});

router.put('/loyalty-settings', async (req, res, next) => {
  try {
    const b = LoyaltySchema.parse(req.body);
    const upsert = (key, value) => query(
      `INSERT INTO lounge_settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, String(value)],
    );
    await Promise.all([
      upsert('points_brackets',        JSON.stringify(b.points_brackets)),
      upsert('points_for_free_hookah', b.points_for_free_hookah),
      upsert('free_hookah_item_id',    b.free_hookah_item_id ?? ''),
    ]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Loyalty table helpers ─────────────────────────────────────────────────────

const ALLOWED_SORT = new Set([
  'name', 'loyalty_points', 'total_spent_cents', 'visits_count', 'last_visit', 'created_at',
]);

function buildLoyaltyQuery(search, sortBy, sortOrder, forExport) {
  const safeSortBy    = ALLOWED_SORT.has(sortBy) ? sortBy : 'loyalty_points';
  const safeSortOrder = sortOrder === 'asc' ? 'ASC' : 'DESC';

  // visits_count and last_visit are computed so they need special ORDER BY handling.
  const orderExpr = safeSortBy === 'visits_count'
    ? `visits_count ${safeSortOrder}`
    : safeSortBy === 'last_visit'
    ? `last_visit ${safeSortOrder} NULLS LAST`
    : `c.${safeSortBy} ${safeSortOrder}`;

  const whereClause = search
    ? `WHERE (lower(c.name) LIKE $1 OR c.phone LIKE $1 OR lower(c.email) LIKE $1)`
    : '';

  const limitClause = forExport ? '' : 'LIMIT $__LIMIT__ OFFSET $__OFFSET__';

  return `
    SELECT c.id, c.name, c.phone, c.email,
           c.loyalty_points, c.total_spent_cents, c.created_at,
           COUNT(DISTINCT o.id)::int          AS visits_count,
           MAX(o.closed_at)                   AS last_visit
      FROM customers c
      LEFT JOIN orders o
             ON o.customer_id = c.id AND o.status = 'closed' AND o.payment_status = 'paid'
      ${whereClause}
      GROUP BY c.id
      ORDER BY ${orderExpr}
      ${limitClause}
  `;
}

// ── GET /api/manager/loyalty ──────────────────────────────────────────────────

router.get('/loyalty', async (req, res, next) => {
  try {
    const search    = (req.query.search || '').toString().trim().toLowerCase();
    const sortBy    = (req.query.sort_by    || 'loyalty_points').toString();
    const sortOrder = (req.query.sort_order || 'desc').toString();
    const page      = Math.max(1, parseInt(req.query.page  || '1',  10));
    const limit     = Math.min(100, Math.max(1, parseInt(req.query.limit || '50', 10)));
    const offset    = (page - 1) * limit;
    const like      = search ? `%${search}%` : null;

    const dataQuery  = buildLoyaltyQuery(search, sortBy, sortOrder, false)
      .replace('$__LIMIT__',  String(search ? 3 : 2))
      .replace('$__OFFSET__', String(search ? 4 : 3));

    const countQuery = `
      SELECT COUNT(*)::int AS total FROM customers c
      ${search ? 'WHERE (lower(c.name) LIKE $1 OR c.phone LIKE $1 OR lower(c.email) LIKE $1)' : ''}
    `;

    const dataParams  = search ? [like, limit, offset] : [limit, offset];
    const countParams = search ? [like] : [];

    const [{ rows }, { rows: countRows }] = await Promise.all([
      query(dataQuery,  dataParams),
      query(countQuery, countParams),
    ]);

    const total = countRows[0].total;
    res.json({
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) { next(err); }
});

// ── GET /api/manager/loyalty/export ──────────────────────────────────────────

router.get('/loyalty/export', async (req, res, next) => {
  try {
    const search    = (req.query.search || '').toString().trim().toLowerCase();
    const sortBy    = (req.query.sort_by    || 'loyalty_points').toString();
    const sortOrder = (req.query.sort_order || 'desc').toString();
    const like      = search ? `%${search}%` : null;

    const sql    = buildLoyaltyQuery(search, sortBy, sortOrder, true);
    const params = search ? [like] : [];
    const { rows } = await query(sql, params);

    const header = 'ID,Name,Phone,Email,Points,Total Spent ($),Visits,Last Visit,Joined\n';
    const csvRows = rows.map((r) => [
      r.id,
      `"${(r.name   || '').replace(/"/g, '""')}"`,
      `"${(r.phone  || '').replace(/"/g, '""')}"`,
      `"${(r.email  || '').replace(/"/g, '""')}"`,
      r.loyalty_points,
      ((r.total_spent_cents || 0) / 100).toFixed(2),
      r.visits_count,
      r.last_visit  ? new Date(r.last_visit).toISOString().slice(0, 10)  : '',
      r.created_at  ? new Date(r.created_at).toISOString().slice(0, 10) : '',
    ].join(','));

    const csv = header + csvRows.join('\n');
    const filename = `loyalty-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) { next(err); }
});

// ── GET /api/manager/new-customers ───────────────────────────────────────────

router.get('/new-customers', async (req, res, next) => {
  try {
    const start = req.query.start_date || new Date().toISOString().slice(0, 8) + '01';
    const end   = req.query.end_date   || new Date().toISOString().slice(0, 10);

    const { rows } = await query(
      `SELECT id, name, phone, email, created_at
         FROM customers
        WHERE created_at::date BETWEEN $1::date AND $2::date
        ORDER BY created_at DESC`,
      [start, end],
    );

    res.json({ count: rows.length, customers: rows });
  } catch (err) { next(err); }
});

// ── GET /api/manager/new-customers-summary ───────────────────────────────────

router.get('/new-customers-summary', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT
         COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)                    AS today,
         COUNT(*) FILTER (WHERE created_at >= date_trunc('month', CURRENT_DATE))    AS this_month
       FROM customers`,
    );
    res.json({
      today:      Number(rows[0].today),
      this_month: Number(rows[0].this_month),
    });
  } catch (err) { next(err); }
});

module.exports = router;
