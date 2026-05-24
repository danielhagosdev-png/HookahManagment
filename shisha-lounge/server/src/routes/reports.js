// Reports — revenue and performance summaries.
//
// Every staff member can call /me/* to see their own numbers. Manager-only
// routes give the full breakdown across all staff.

const express = require('express');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');

const router = express.Router();

router.use(requireAuth);

// Allowed window keywords map to SQL intervals.
const WINDOWS = {
  today: "date_trunc('day', NOW())",
  week:  "date_trunc('week', NOW())",
  month: "date_trunc('month', NOW())",
  all:   "TIMESTAMP 'epoch'",
};

function windowSql(req) {
  const w = (req.query.window || 'today').toString();
  if (!WINDOWS[w]) throw httpError(400, `Invalid window. Use one of: ${Object.keys(WINDOWS).join(', ')}`);
  return { sql: WINDOWS[w], label: w };
}

// ---- /me — what the signed-in waiter served --------------------------

router.get('/me/summary', async (req, res, next) => {
  try {
    const { sql, label } = windowSql(req);

    // Tabs I personally opened, that have been closed within the window.
    // (Tips: we attribute to the staff who OPENED the tab; "closed_by" is
    // who collected payment, which may be the manager.)
    const { rows: summary } = await query(
      `SELECT
          COUNT(*) FILTER (WHERE o.status = 'closed') AS closed_tabs,
          COUNT(*) FILTER (WHERE o.status = 'open')   AS open_tabs,
          COALESCE(SUM(CASE WHEN o.status = 'closed' THEN o.total_cents END), 0)::int AS total_cents,
          COALESCE(SUM(CASE WHEN o.status = 'closed' THEN o.subtotal_cents END), 0)::int AS subtotal_cents,
          COALESCE(SUM(CASE WHEN o.status = 'closed' THEN o.tax_cents END), 0)::int AS tax_cents
         FROM orders o
        WHERE o.opened_by = $1
          AND o.opened_at >= ${sql}`,
      [req.user.id],
    );
    res.json({ window: label, ...summary[0] });
  } catch (err) { next(err); }
});

router.get('/me/tabs', async (req, res, next) => {
  try {
    const { sql } = windowSql(req);
    const { rows } = await query(
      `SELECT o.id, o.table_id, t.label AS table_label,
              o.status, o.opened_at, o.closed_at,
              o.subtotal_cents, o.tax_cents, o.total_cents,
              (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id AND oi.status <> 'voided') AS item_count
         FROM orders o
         JOIN tables t ON t.id = o.table_id
        WHERE o.opened_by = $1
          AND o.opened_at >= ${sql}
        ORDER BY o.opened_at DESC
        LIMIT 200`,
      [req.user.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ---- Manager-only -----------------------------------------------------

router.use(requireRole('manager'));

// Headline figures across the whole lounge for the window.
router.get('/summary', async (req, res, next) => {
  try {
    const { sql, label } = windowSql(req);
    const { rows: totals } = await query(
      `SELECT
          COUNT(*) FILTER (WHERE o.status = 'closed') AS closed_tabs,
          COUNT(*) FILTER (WHERE o.status = 'open')   AS open_tabs,
          COUNT(*) FILTER (WHERE o.status = 'voided') AS voided_tabs,
          COALESCE(SUM(CASE WHEN o.status = 'closed' THEN o.total_cents END), 0)::int AS total_cents,
          COALESCE(SUM(CASE WHEN o.status = 'closed' THEN o.subtotal_cents END), 0)::int AS subtotal_cents,
          COALESCE(SUM(CASE WHEN o.status = 'closed' THEN o.tax_cents END), 0)::int AS tax_cents
         FROM orders o
        WHERE o.opened_at >= ${sql}`,
    );
    res.json({ window: label, ...totals[0] });
  } catch (err) { next(err); }
});

// Revenue per server (only counts closed tabs).
router.get('/by-server', async (req, res, next) => {
  try {
    const { sql, label } = windowSql(req);
    const { rows } = await query(
      `SELECT s.id, s.name, s.role,
              COUNT(o.*) AS closed_tabs,
              COALESCE(SUM(o.total_cents), 0)::int AS total_cents,
              COALESCE(SUM(o.subtotal_cents), 0)::int AS subtotal_cents
         FROM staff s
         LEFT JOIN orders o
           ON o.opened_by = s.id
          AND o.status = 'closed'
          AND o.opened_at >= ${sql}
        WHERE s.is_active = TRUE
        GROUP BY s.id, s.name, s.role
        ORDER BY total_cents DESC, s.name ASC`,
    );
    res.json({ window: label, rows });
  } catch (err) { next(err); }
});

// Most-ordered items in the window (across closed AND open tabs, ignoring voided).
router.get('/top-items', async (req, res, next) => {
  try {
    const { sql, label } = windowSql(req);
    const limit = Math.min(parseInt(req.query.limit, 10) || 10, 100);
    const { rows } = await query(
      `SELECT oi.menu_item_id, oi.name_snapshot AS name, oi.is_shisha_snapshot AS is_shisha,
              SUM(oi.quantity)::int AS quantity_sold,
              SUM(oi.quantity * oi.unit_price_cents)::int AS revenue_cents
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
        WHERE oi.status <> 'voided'
          AND o.opened_at >= ${sql}
        GROUP BY oi.menu_item_id, oi.name_snapshot, oi.is_shisha_snapshot
        ORDER BY quantity_sold DESC
        LIMIT $1`,
      [limit],
    );
    res.json({ window: label, rows });
  } catch (err) { next(err); }
});

// Recent closed tabs with the server attribution — useful for reconciliation.
router.get('/recent-tabs', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 500);
    const { rows } = await query(
      `SELECT o.id, t.label AS table_label,
              s_open.name AS opened_by_name,
              s_close.name AS closed_by_name,
              o.total_cents, o.subtotal_cents, o.tax_cents,
              o.opened_at, o.closed_at
         FROM orders o
         JOIN tables t ON t.id = o.table_id
         JOIN staff s_open ON s_open.id = o.opened_by
         LEFT JOIN staff s_close ON s_close.id = o.closed_by
        WHERE o.status = 'closed'
        ORDER BY o.closed_at DESC
        LIMIT $1`,
      [limit],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /api/reports/waiter-performance ──────────────────────────────────────
// Query: ?start=YYYY-MM-DD&end=YYYY-MM-DD (default: current Mon–Sun)

router.get('/waiter-performance', requireRole('manager'), async (req, res, next) => {
  try {
    // Default to current week Mon–Sun.
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0=Sun
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now); monday.setDate(now.getDate() + mondayOffset);
    const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
    const fmt = (d) => d.toISOString().slice(0, 10);

    const start = req.query.start || fmt(monday);
    const end   = req.query.end   || fmt(sunday);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
      throw httpError(400, 'Invalid date format. Use YYYY-MM-DD');
    }

    // Revenue is summed at order level first to avoid multiplication from
    // the order_items join (each order would otherwise be counted once per item).
    const { rows } = await query(
      `SELECT
          s.id                               AS waiter_id,
          s.name                             AS waiter_name,
          COUNT(DISTINCT o.id)::int          AS tables_served,
          COALESCE(SUM(o.item_count), 0)::int AS orders_taken,
          COALESCE(SUM(o.revenue), 0)::int   AS total_revenue_cents
         FROM staff s
         JOIN (
           SELECT
             o.id,
             o.opened_by,
             GREATEST(o.final_total_cents, o.total_cents) AS revenue,
             COUNT(oi.id)::int AS item_count
           FROM orders o
           LEFT JOIN order_items oi
             ON oi.order_id = o.id AND oi.status <> 'voided'
           WHERE o.status = 'closed'
             AND o.opened_at::date >= $1::date
             AND o.opened_at::date <= $2::date
           GROUP BY o.id
         ) o ON o.opened_by = s.id
        WHERE s.role IN ('waiter','staff')
          AND s.is_active = TRUE
        GROUP BY s.id, s.name
        HAVING COUNT(DISTINCT o.id) > 0
        ORDER BY tables_served DESC, total_revenue_cents DESC`,
      [start, end],
    );

    res.json({ start, end, rows });
  } catch (err) { next(err); }
});

// ── GET /api/reports/salary ────────────────────────────────────────────────────
// Monthly salary breakdown. Query params: year (default current year).

router.get('/salary', requireRole('manager'), async (req, res, next) => {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();

    const { rows } = await query(
      `SELECT
          TO_CHAR(p.pay_period_start, 'YYYY-MM')          AS month,
          TO_CHAR(p.pay_period_start, 'Month YYYY')       AS month_label,
          s.id   AS staff_id,
          s.name AS staff_name,
          s.role,
          p.pay_type,
          p.salary_amount,
          ROUND(SUM(p.total_seconds) / 3600.0, 2)         AS total_hours,
          SUM(p.gross_pay_cents)::int                      AS gross_pay_cents,
          MAX(p.status)                                    AS status
         FROM payroll p
         JOIN staff   s ON s.id = p.staff_id
        WHERE EXTRACT(YEAR FROM p.pay_period_start) = $1
        GROUP BY month, month_label, s.id, s.name, s.role, p.pay_type, p.salary_amount
        ORDER BY month ASC, s.name ASC`,
      [year],
    );

    // Group by month and compute per-month totals + grand total.
    const monthMap = {};
    let grandTotalCents = 0;

    for (const row of rows) {
      if (!monthMap[row.month]) {
        monthMap[row.month] = { month: row.month, label: row.month_label.trim(), employees: [], subtotal_cents: 0 };
      }
      monthMap[row.month].employees.push(row);
      monthMap[row.month].subtotal_cents += Number(row.gross_pay_cents);
      grandTotalCents += Number(row.gross_pay_cents);
    }

    res.json({
      year,
      months: Object.values(monthMap),
      grand_total_cents: grandTotalCents,
    });
  } catch (err) { next(err); }
});

// ── GET /api/reports/daily-summary ───────────────────────────────────────────

router.get('/daily-summary', requireRole('manager'), async (req, res, next) => {
  try {
    const date = (req.query.date || new Date().toISOString().slice(0, 10)).toString();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw httpError(400, 'Invalid date');

    const [
      revenue,
      payBreakdown,
      topFlavors,
      staffHours,
      newCustomers,
      complaints,
      redemptions,
    ] = await Promise.all([

      // Total revenue, tax, tips
      query(
        `SELECT
           COALESCE(SUM(final_total_cents), 0)::int  AS total_revenue,
           COALESCE(SUM(hst_tax_cents),     0)::int  AS total_tax,
           COALESCE(SUM(tip_cents),         0)::int  AS total_tips,
           COUNT(*)::int                             AS sessions_count
           FROM orders
          WHERE status = 'closed' AND closed_at::date = $1::date`,
        [date],
      ),

      // Payment method breakdown
      query(
        `SELECT payment_method, COUNT(*)::int AS cnt,
                COALESCE(SUM(final_total_cents), 0)::int AS total
           FROM orders
          WHERE status = 'closed' AND closed_at::date = $1::date
            AND payment_method IS NOT NULL
          GROUP BY payment_method`,
        [date],
      ),

      // Top 5 shisha flavors sold
      query(
        `SELECT oi.name_snapshot AS name,
                SUM(oi.quantity)::int AS qty_sold
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
          WHERE oi.is_shisha_snapshot = TRUE
            AND oi.status <> 'voided'
            AND o.opened_at::date = $1::date
          GROUP BY oi.name_snapshot
          ORDER BY qty_sold DESC
          LIMIT 5`,
        [date],
      ),

      // Staff hours and pay
      query(
        `SELECT s.name, s.role,
                COALESCE(s.hourly_rate_cents, 0) AS hourly_rate_cents,
                COALESCE(s.pay_type, 'hourly')   AS pay_type,
                SUM(EXTRACT(EPOCH FROM
                  (COALESCE(a.clocked_out_at, NOW()) - a.clocked_in_at)
                ) / 3600)::numeric(8,2)           AS hours_worked
           FROM attendance a
           JOIN staff s ON s.id = a.staff_id
          WHERE a.clocked_in_at::date = $1::date
          GROUP BY s.id, s.name, s.role, s.hourly_rate_cents, s.pay_type
          ORDER BY s.name ASC`,
        [date],
      ),

      // New customers today
      query(
        `SELECT COUNT(*)::int AS cnt FROM customers WHERE created_at::date = $1::date`,
        [date],
      ),

      // Complaints (rating < 3)
      query(
        `SELECT cf.rating, cf.comment, cf.type,
                COALESCE(c.name, 'Guest') AS customer_name,
                cf.created_at
           FROM customer_feedback cf
           LEFT JOIN customers c ON c.id = cf.customer_id
          WHERE cf.rating < 3 AND cf.created_at::date = $1::date
          ORDER BY cf.rating ASC`,
        [date],
      ),

      // Redemptions
      query(
        `SELECT COUNT(*)::int AS cnt,
                COALESCE(SUM(points_used), 0)::int AS points_total
           FROM redemptions
          WHERE created_at::date = $1::date AND status = 'applied'`,
        [date],
      ),
    ]);

    const rev = revenue.rows[0];
    res.json({
      date,
      total_revenue:    rev.total_revenue,
      total_tax:        rev.total_tax,
      total_tips:       rev.total_tips,
      sessions_count:   rev.sessions_count,
      payment_breakdown: payBreakdown.rows,
      top_flavors:       topFlavors.rows,
      staff_hours:       staffHours.rows.map((s) => ({
        ...s,
        gross_pay_cents: s.pay_type === 'hourly'
          ? Math.round(parseFloat(s.hours_worked) * s.hourly_rate_cents)
          : null,
      })),
      new_customers:   newCustomers.rows[0].cnt,
      complaints:       complaints.rows,
      redemptions:      redemptions.rows[0],
    });
  } catch (err) { next(err); }
});

module.exports = router;
