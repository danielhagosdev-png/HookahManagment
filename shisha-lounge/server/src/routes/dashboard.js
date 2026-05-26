// Admin dashboard — one endpoint returning all the summary widgets.

const express = require('express');

const { query } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const cache = require('../utils/cache');

const router = express.Router();
router.use(requireAuth);
router.use(requireRole('manager'));

router.get('/', async (_req, res, next) => {
  try {
    const cached = cache.get('dashboard');
    if (cached) { res.json(cached); return; }

    // Run all summary queries in parallel for snappiness.
    const [
      empCount,
      attendanceToday,
      lowStock,
      brokenCount,
      needsRepairCount,
      expensesToday,
      revenueToday,
      upcomingRes,
      revenue7,
    ] = await Promise.all([
      query(`SELECT COUNT(*)::int AS c FROM staff WHERE is_active = TRUE AND employment_status <> 'terminated'`),
      query(`SELECT COUNT(*)::int AS c FROM attendance WHERE clocked_out_at IS NULL AND clocked_in_at::date = CURRENT_DATE`),
      query(`SELECT COUNT(*)::int AS c FROM inventory_items WHERE current_stock <= reorder_threshold`),
      query(`SELECT COUNT(*)::int AS c FROM inventory_items WHERE condition = 'broken'`),
      query(`SELECT COUNT(*)::int AS c FROM inventory_items WHERE condition = 'needs_repair'`),
      query(`SELECT COALESCE(SUM(amount_cents),0)::int AS total FROM expenses WHERE expense_date = CURRENT_DATE`),
      query(`SELECT COALESCE(SUM(total_cents),0)::int AS total FROM orders WHERE status = 'closed' AND closed_at::date = CURRENT_DATE`),
      query(
        `SELECT r.id, r.reservation_time, r.party_size, r.status,
                COALESCE(c.name, r.customer_name) AS customer_name,
                t.label AS table_label
           FROM reservations r
           LEFT JOIN customers c ON c.id = r.customer_id
           LEFT JOIN tables    t ON t.id = r.table_id
          WHERE r.reservation_date = CURRENT_DATE
            AND r.status IN ('confirmed','seated')
          ORDER BY r.reservation_time ASC
          LIMIT 10`,
      ),
      // Last 7 days revenue series, oldest first
      query(
        `WITH days AS (
            SELECT (CURRENT_DATE - i) AS d
              FROM generate_series(0,6) AS g(i)
         )
         SELECT to_char(d.d, 'YYYY-MM-DD') AS day,
                COALESCE(SUM(o.total_cents) FILTER (WHERE o.status = 'closed' AND o.closed_at::date = d.d), 0)::int AS total_cents
           FROM days d
           LEFT JOIN orders o ON o.closed_at::date = d.d AND o.status = 'closed'
          GROUP BY d.d
          ORDER BY d.d ASC`,
      ),
    ]);

    const payload = {
      employees:          empCount.rows[0].c,
      attendance_today:   attendanceToday.rows[0].c,
      low_stock:          lowStock.rows[0].c,
      equipment_broken:   brokenCount.rows[0].c,
      equipment_needs_repair: needsRepairCount.rows[0].c,
      expenses_today:     expensesToday.rows[0].total,
      revenue_today:      revenueToday.rows[0].total,
      upcoming_reservations: upcomingRes.rows,
      revenue_7_days:     revenue7.rows,
    };
    cache.set('dashboard', payload, 15);
    res.json(payload);
  } catch (err) { next(err); }
});

// ── Detail endpoints ─────────────────────────────────────────────────────────

router.get('/revenue-detail', async (req, res, next) => {
  try {
    const date = req.query.date === 'today' || !req.query.date
      ? 'CURRENT_DATE'
      : `'${req.query.date}'::date`;

    const [totalRow, countRow, paidOrdersRow, rtRow] = await Promise.all([
      // Total revenue from all closed orders today
      query(`SELECT COALESCE(SUM(GREATEST(final_total_cents, total_cents)),0)::int AS total
               FROM orders WHERE status='closed' AND closed_at::date = ${date}`),
      // Total closed orders
      query(`SELECT COUNT(*)::int AS cnt
               FROM orders WHERE status='closed' AND closed_at::date = ${date}`),
      // Breakdown from orders that have a payment_method set (mobile payments)
      query(`SELECT payment_method,
                    COALESCE(SUM(GREATEST(final_total_cents, total_cents)),0)::int AS total,
                    COUNT(*)::int AS cnt
               FROM orders
              WHERE status='closed'
                AND payment_status='paid'
                AND payment_method IS NOT NULL
                AND closed_at::date = ${date}
              GROUP BY payment_method`),
      // Breakdown from revenue_transactions (manual entries only — exclude
      // POS-generated rows that are already counted via the orders query above)
      query(`SELECT payment_method,
                    COALESCE(SUM(amount_cents),0)::int AS total,
                    COUNT(*)::int AS cnt
               FROM revenue_transactions
              WHERE transaction_date = ${date}
                AND (notes IS NULL
                     OR (notes NOT LIKE 'Mobile%' AND notes NOT LIKE 'Web POS%'))
              GROUP BY payment_method`),
    ]);

    // Merge both sources, summing duplicates
    const merged = {};
    for (const row of [...paidOrdersRow.rows, ...rtRow.rows]) {
      const key = row.payment_method;
      if (!merged[key]) merged[key] = { payment_method: key, total: 0, cnt: 0 };
      merged[key].total += Number(row.total);
      merged[key].cnt   += Number(row.cnt);
    }
    const by_method = Object.values(merged).sort((a, b) => b.total - a.total);

    res.json({
      date:        date === 'CURRENT_DATE' ? new Date().toISOString().slice(0,10) : req.query.date,
      total_cents: totalRow.rows[0].total,
      order_count: countRow.rows[0].cnt,
      by_method,
    });
  } catch (err) { next(err); }
});

router.get('/active-tables', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT t.id, t.label AS table_number, t.seats, t.status,
              o.id AS order_id, o.opened_at,
              s.name AS waiter_name,
              EXTRACT(EPOCH FROM (NOW() - o.opened_at))::int AS seconds_open
         FROM tables t
         LEFT JOIN orders o ON o.table_id = t.id AND o.status = 'open'
         LEFT JOIN staff  s ON s.id = o.opened_by
        WHERE t.status = 'occupied'
        ORDER BY o.opened_at ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/low-stock-items', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, unit, current_stock, reorder_threshold, reorder_quantity
         FROM inventory_items
        WHERE current_stock <= reorder_threshold
        ORDER BY (current_stock::float / GREATEST(reorder_threshold,1)) ASC
        LIMIT 50`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/today-expenses', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT e.id, e.description, e.amount_cents, e.category,
              e.expense_date, e.notes, s.name AS recorded_by_name
         FROM expenses e
         LEFT JOIN staff s ON s.id = e.recorded_by
        WHERE e.expense_date = CURRENT_DATE
        ORDER BY e.created_at DESC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/active-staff', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.id AS attendance_id, s.id, s.name, s.role,
              s.photo_url,
              a.clocked_in_at,
              EXTRACT(EPOCH FROM (NOW() - a.clocked_in_at))::int AS seconds_on_shift
         FROM attendance a
         JOIN staff s ON s.id = a.staff_id
        WHERE a.clocked_out_at IS NULL
          AND a.clocked_in_at::date = CURRENT_DATE
        ORDER BY a.clocked_in_at ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// GET /api/dashboard/team — all active employees with live clocked-in status
router.get('/team', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT s.id, s.name, s.role, s.photo_url,
              s.employment_status AS status,
              CASE WHEN a.id IS NOT NULL THEN TRUE ELSE FALSE END AS is_clocked_in,
              a.clocked_in_at
         FROM staff s
         LEFT JOIN attendance a
           ON a.staff_id = s.id
          AND a.clocked_out_at IS NULL
          AND a.clocked_in_at::date = CURRENT_DATE
        WHERE s.is_active = TRUE
        ORDER BY is_clocked_in DESC, s.name ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/comparison', async (_req, res, next) => {
  try {
    const [todayRev, yestRev, todayOrd, yestOrd, todayExp, yestExp, todayTbl, yestTbl] =
      await Promise.all([
        query(`SELECT COALESCE(SUM(total_cents),0)::int AS v FROM orders WHERE status='closed' AND closed_at::date=CURRENT_DATE`),
        query(`SELECT COALESCE(SUM(total_cents),0)::int AS v FROM orders WHERE status='closed' AND closed_at::date=CURRENT_DATE-1`),
        query(`SELECT COUNT(*)::int AS v FROM orders WHERE opened_at::date=CURRENT_DATE`),
        query(`SELECT COUNT(*)::int AS v FROM orders WHERE opened_at::date=CURRENT_DATE-1`),
        query(`SELECT COALESCE(SUM(amount_cents),0)::int AS v FROM expenses WHERE expense_date=CURRENT_DATE`),
        query(`SELECT COALESCE(SUM(amount_cents),0)::int AS v FROM expenses WHERE expense_date=CURRENT_DATE-1`),
        query(`SELECT COUNT(*)::int AS v FROM tables WHERE status='occupied'`),
        query(`SELECT COALESCE(MAX(cnt),0)::int AS v FROM (SELECT COUNT(*) AS cnt FROM orders WHERE opened_at::date=CURRENT_DATE-1) sub`),
      ]);

    const pct = (a, b) => b === 0 ? null : Math.round(((a - b) / b) * 100);

    res.json({
      revenue:  { today: todayRev.rows[0].v, yesterday: yestRev.rows[0].v, pct: pct(todayRev.rows[0].v, yestRev.rows[0].v) },
      orders:   { today: todayOrd.rows[0].v, yesterday: yestOrd.rows[0].v, pct: pct(todayOrd.rows[0].v, yestOrd.rows[0].v) },
      expenses: { today: todayExp.rows[0].v, yesterday: yestExp.rows[0].v, pct: pct(todayExp.rows[0].v, yestExp.rows[0].v) },
      tables:   { today: todayTbl.rows[0].v, yesterday: yestTbl.rows[0].v, pct: pct(todayTbl.rows[0].v, yestTbl.rows[0].v) },
    });
  } catch (err) { next(err); }
});

module.exports = router;
