// Sessions API — thin wrapper over the existing orders system.
// "Session ID" = "Order ID" throughout; no separate sessions table is used
// for the waiter app so we stay in sync with the web POS.
//
//   GET  /api/sessions/:id/orders   — order items for a session (order)
//   PUT  /api/sessions/:id/close    — close the order (calculates total)
//   GET  /api/bills/:id             — bill details for a closed order
//   PUT  /api/sessions/:id/payment  — set payment_status ('paid'|'void')

const express = require('express');
const { z } = require('zod');

const { query, withTransaction } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const { logAudit } = require('../utils/audit');
const localOnly     = require('../middleware/localOnly');
const requireClockIn = require('../middleware/requireClockIn');
const config = require('../config');
const {
  emitOrderClosed, emitTableUpdate,
} = require('../socket');
const { calculatePoints } = require('../utils/loyalty');

const sessionsRouter = express.Router();
const billsRouter    = express.Router();

sessionsRouter.use(requireAuth);
billsRouter.use(requireAuth);

// ── GET /api/sessions/shift-summary ──────────────────────────────────────────
// Returns the current waiter's stats for today's shift.
// MUST be declared before /:id routes to avoid being matched as id='shift-summary'.

sessionsRouter.get('/shift-summary', async (req, res, next) => {
  try {
    const staffId = req.user.id;

    const { rows: shiftRows } = await query(
      `SELECT clocked_in_at, clocked_out_at
         FROM attendance
        WHERE staff_id = $1
          AND clocked_in_at::date = CURRENT_DATE
        ORDER BY id DESC
        LIMIT 1`,
      [staffId],
    );

    const clockedInAt  = shiftRows[0]?.clocked_in_at  || null;
    const clockedOutAt = shiftRows[0]?.clocked_out_at || null;

    const { rows: orderRows } = await query(
      `SELECT o.id, o.status, o.payment_status,
              o.total_cents, o.final_total_cents, o.tip_cents
         FROM orders o
        WHERE o.opened_by = $1
          AND o.opened_at::date = CURRENT_DATE`,
      [staffId],
    );

    const totalOrders  = orderRows.length;
    const paidOrders   = orderRows.filter((o) => o.payment_status === 'paid');
    const totalRevenue = paidOrders.reduce((s, o) => s + Number(o.final_total_cents || 0), 0);
    const totalTips    = paidOrders.reduce((s, o) => s + Number(o.tip_cents || 0), 0);

    const { rows: itemRows } = await query(
      `SELECT COUNT(*) AS count
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
        WHERE o.opened_by = $1
          AND o.opened_at::date = CURRENT_DATE
          AND oi.status <> 'voided'`,
      [staffId],
    );

    const { rows: ratingRows } = await query(
      `SELECT AVG(waiter_rating) AS avg_rating, COUNT(waiter_rating) AS rating_count
         FROM orders
        WHERE opened_by = $1
          AND opened_at::date = CURRENT_DATE
          AND waiter_rating IS NOT NULL`,
      [staffId],
    );

    res.json({
      clocked_in_at:       clockedInAt,
      clocked_out_at:      clockedOutAt,
      total_orders:        totalOrders,
      paid_orders:         paidOrders.length,
      total_revenue_cents: totalRevenue,
      total_tips_cents:    totalTips,
      total_items_served:  Number(itemRows[0]?.count || 0),
      avg_rating:          ratingRows[0]?.avg_rating ? parseFloat(ratingRows[0].avg_rating).toFixed(1) : null,
      rating_count:        Number(ratingRows[0]?.rating_count || 0),
    });
  } catch (err) { next(err); }
});

// ── GET /api/sessions/:id/orders ──────────────────────────────────────────────

sessionsRouter.get('/:id/orders', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const { rows } = await query(
      `SELECT oi.id, oi.order_id, oi.menu_item_id,
              oi.name_snapshot, oi.unit_price_cents,
              oi.is_shisha_snapshot, oi.quantity,
              oi.status, oi.notes, oi.created_at,
              s.name AS created_by_name
         FROM order_items oi
         JOIN staff s ON s.id = oi.created_by
        WHERE oi.order_id = $1
        ORDER BY oi.id ASC`,
      [id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── PUT /api/sessions/:id/close ───────────────────────────────────────────────

sessionsRouter.put('/:id/close', localOnly, async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) throw httpError(400, 'Invalid id');

    const result = await withTransaction(async (client) => {
      const { rows: orderRows } = await client.query(
        `SELECT id, table_id, status FROM orders WHERE id = $1 FOR UPDATE`,
        [orderId],
      );
      if (orderRows.length === 0) throw httpError(404, 'Session not found');
      if (orderRows[0].status !== 'open') throw httpError(400, 'Session is already closed.');

      const { rows: items } = await client.query(
        `SELECT id, status, unit_price_cents, quantity FROM order_items WHERE order_id = $1`,
        [orderId],
      );

      const nonVoided = items.filter((i) => i.status !== 'voided');
      if (nonVoided.length === 0) throw httpError(400, 'No billable items on this session.');

      // For mobile sessions, close stores the raw subtotal only.
      // Tax (HST) is calculated at payment time based on method (cash = 0, card = 13%).
      const subtotal = nonVoided.reduce((s, i) => s + i.unit_price_cents * i.quantity, 0);

      await client.query(
        `UPDATE orders
            SET status = 'closed', closed_by = $1, closed_at = NOW(),
                subtotal_cents = $2, tax_cents = 0, total_cents = $2
          WHERE id = $3`,
        [req.user.id, subtotal, orderId],
      );

      const { rows: tableRows } = await client.query(
        `UPDATE tables SET status = 'cleaning' WHERE id = $1
         RETURNING id, label, seats, status, notes, created_at, updated_at`,
        [orderRows[0].table_id],
      );

      const { rows: closed } = await client.query(
        `SELECT o.id, o.table_id, o.status, o.subtotal_cents, o.tax_cents,
                o.total_cents, o.opened_at, o.closed_at, o.payment_status,
                t.label AS table_label, s.name AS closed_by_name
           FROM orders o
           JOIN tables t ON t.id = o.table_id
           JOIN staff  s ON s.id = o.closed_by
          WHERE o.id = $1`,
        [orderId],
      );

      return { order: closed[0], table: tableRows[0] };
    });

    const io = req.app.get('io');
    emitOrderClosed(io, {
      orderId: result.order.id,
      tableId: result.order.table_id,
      total_cents: result.order.total_cents,
    });
    emitTableUpdate(io, result.table);
    res.json(result.order);
    await logAudit(query, { employeeId: req.user.id, action: 'SESSION_CLOSE', tableName: 'orders', recordId: orderId, newValues: { status: 'closed' } });
  } catch (err) { next(err); }
});

// ── POST /api/sessions/:id/quick-reorder ─────────────────────────────────────

sessionsRouter.post('/:id/quick-reorder', async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) throw httpError(400, 'Invalid id');

    // Find the most recently added non-voided item.
    const { rows: lastItems } = await query(
      `SELECT menu_item_id, quantity, notes, name_snapshot, unit_price_cents,
              is_shisha_snapshot
         FROM order_items
        WHERE order_id = $1 AND status != 'voided'
        ORDER BY created_at DESC, id DESC
        LIMIT 1`,
      [orderId],
    );
    if (lastItems.length === 0) throw httpError(404, 'No previous order to repeat.');
    const last = lastItems[0];

    const { rows: inserted } = await query(
      `INSERT INTO order_items
         (order_id, menu_item_id, name_snapshot, unit_price_cents,
          is_shisha_snapshot, quantity, notes, created_by, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending')
       RETURNING id, order_id, menu_item_id, name_snapshot, unit_price_cents,
                 quantity, notes, status, created_at`,
      [orderId, last.menu_item_id, last.name_snapshot, last.unit_price_cents,
       last.is_shisha_snapshot, last.quantity, last.notes, req.user.id],
    );

    const io = req.app.get('io');
    if (io) io.to('staff').emit('orders:updated', { order: { id: orderId, items: inserted } });

    res.status(201).json(inserted[0]);
  } catch (err) { next(err); }
});

// ── PUT /api/sessions/:id/note ────────────────────────────────────────────────

sessionsRouter.put('/:id/note', async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) throw httpError(400, 'Invalid id');
    const { rating, note } = z.object({
      rating: z.number().int().min(1).max(5).optional(),
      note:   z.string().trim().max(500).optional(),
    }).parse(req.body);

    const sets = []; const params = []; let i = 1;
    if (rating !== undefined) { sets.push(`waiter_rating = $${i++}`); params.push(rating); }
    if (note   !== undefined) { sets.push(`waiter_note   = $${i++}`); params.push(note); }
    if (!sets.length) throw httpError(400, 'Nothing to update');
    params.push(orderId);

    const { rows } = await query(
      `UPDATE orders SET ${sets.join(', ')} WHERE id = $${i}
       RETURNING id, waiter_rating, waiter_note`,
      params,
    );
    if (!rows.length) throw httpError(404, 'Session not found');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ── PUT /api/sessions/:id/payment ─────────────────────────────────────────────
// Body: { payment_method: "cash"|"card"|"loan", tip_cents?: int, tip_percentage?: float }
//       { payment_status: "void" }

const PaymentSchema = z.union([
  z.object({
    payment_method: z.enum(['cash', 'card', 'loan', 'other']),
    tip_cents:      z.number().int().min(0).optional(),
    tip_percentage: z.number().min(0).max(100).optional(),
  }),
  z.object({ payment_status: z.literal('void') }),
]);

sessionsRouter.put('/:id/payment', localOnly, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const body = PaymentSchema.parse(req.body);

    // Guard against double-finalisation.
    const { rows: existing } = await query(
      `SELECT id, total_cents, payment_status FROM orders WHERE id = $1 AND status = 'closed'`,
      [id],
    );
    if (existing.length === 0) throw httpError(404, 'Closed session not found');
    if (existing[0].payment_status) throw httpError(400, 'Session already finalized.');

    // ── Void ──────────────────────────────────────────────────────────────────
    if ('payment_status' in body && body.payment_status === 'void') {
      const { rows } = await query(
        `UPDATE orders
            SET payment_status    = 'void',
                payment_method    = NULL,
                hst_tax_cents     = 0,
                final_total_cents = 0
          WHERE id = $1
          RETURNING id, status, payment_status, total_cents,
                    hst_tax_cents, final_total_cents`,
        [id],
      );
      return res.json(rows[0]);
    }

    // ── Paid ──────────────────────────────────────────────────────────────────
    const method     = body.payment_method;
    const totalCents = Number(existing[0].total_cents);

    // Fetch HST rate from lounge_settings (default 13%).
    const { rows: rateSetting } = await query(
      `SELECT value FROM lounge_settings WHERE key = 'hst_rate' LIMIT 1`,
    );
    const hstRate = rateSetting.length ? parseFloat(rateSetting[0].value) : 13;

    // HST only applies on card payments.
    const hstTaxCents     = method === 'card' ? Math.round(totalCents * hstRate / 100) : 0;
    const tipCents        = 'tip_cents' in body ? Math.round(body.tip_cents) : 0;
    const tipPercentage   = 'tip_percentage' in body ? body.tip_percentage : 0;
    const finalTotalCents = totalCents + hstTaxCents + tipCents;

    const { rows } = await query(
      `UPDATE orders
          SET payment_status    = 'paid',
              payment_method    = $1,
              hst_tax_cents     = $2,
              final_total_cents = $3,
              tip_cents         = $4,
              tip_percentage    = $5
        WHERE id = $6
        RETURNING id, status, payment_status, payment_method,
                  total_cents, hst_tax_cents, final_total_cents,
                  tip_cents, tip_percentage, closed_at`,
      [method, hstTaxCents, finalTotalCents, tipCents, tipPercentage, id],
    );

    // Mirror into revenue_transactions so the web dashboard payment breakdown
    // shows mobile payments alongside web POS transactions.
    await query(
      `INSERT INTO revenue_transactions (amount_cents, payment_method, transaction_date, recorded_by, notes)
       VALUES ($1, $2, CURRENT_DATE, $3, 'Mobile — order #' || $4)`,
      [finalTotalCents, method, req.user.id, id],
    ).catch(() => {}); // non-fatal

    // ── Award loyalty points (tiered brackets) ───────────────────────────────
    // Non-fatal: points are a bonus; we never roll back a successful payment.
    // Awaited so the response reflects the actual points earned this session.
    let earnedPoints = 0;
    try {
      const { rows: orderLookup } = await query(
        `SELECT customer_id FROM orders WHERE id = $1`, [id],
      );
      const customerId = orderLookup[0]?.customer_id;
      if (customerId) {
        const pts = await calculatePoints(finalTotalCents);
        if (pts > 0) {
          await query(
            `UPDATE customers
                SET loyalty_points    = loyalty_points + $1,
                    total_spent_cents = total_spent_cents + $2
              WHERE id = $3`,
            [pts, finalTotalCents, customerId],
          );
          await query(
            `INSERT INTO loyalty_transactions
               (customer_id, order_id, points_change, amount_spent_cents, description)
             VALUES ($1, $2, $3, $4, 'Points earned on session #' || $2)`,
            [customerId, id, pts, finalTotalCents],
          );
          earnedPoints = pts;
        }
      }
    } catch (loyaltyErr) {
      // eslint-disable-next-line no-console
      console.error('[loyalty] Failed to award points for order', id, loyaltyErr.message);
    }

    res.json({
      ...rows[0],
      hst_rate:       hstRate,
      tip_cents:      tipCents,
      tip_percentage: tipPercentage,
      earned_points:  earnedPoints,
    });
    await logAudit(query, { employeeId: req.user.id, action: 'SESSION_PAYMENT', tableName: 'orders', recordId: id, newValues: { payment_method: body.payment_method || 'void', tip_cents: tipCents } });
  } catch (err) { next(err); }
});

// ── PUT /api/sessions/:id/assign-customer ─────────────────────────────────────
// Body: { customer_id: <int> | null }   — links/unlinks a customer to an open order

sessionsRouter.put('/:id/assign-customer', async (req, res, next) => {
  try {
    const orderId    = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) throw httpError(400, 'Invalid id');
    const customerId = req.body.customer_id ? parseInt(req.body.customer_id, 10) : null;

    const { rows } = await query(
      `UPDATE orders SET customer_id = $1
        WHERE id = $2 AND status = 'open'
        RETURNING id, customer_id`,
      [customerId, orderId],
    );
    if (rows.length === 0) throw httpError(404, 'Open session not found');
    res.json({ ok: true, order_id: orderId, customer_id: customerId });
  } catch (err) { next(err); }
});

// ── POST /api/waiter/apply-redemption ─────────────────────────────────────────
// Waiter applies a redemption code to an open order.
// Body: { code: "123456", order_id: <int> }

sessionsRouter.post('/apply-redemption', async (req, res, next) => {
  try {
    const code    = (req.body.code || '').toString().trim();
    const orderId = req.body.order_id ? parseInt(req.body.order_id, 10) : null;
    if (!code)    throw httpError(400, 'code is required');
    if (!orderId) throw httpError(400, 'order_id is required');

    const { rows: redemptionRows } = await query(
      `SELECT r.id, r.customer_id, r.status, r.points_used, c.name AS customer_name
         FROM redemptions r
         JOIN customers c ON c.id = r.customer_id
        WHERE r.code = $1`,
      [code],
    );
    if (redemptionRows.length === 0) throw httpError(404, 'Redemption code not found.');
    const redemption = redemptionRows[0];
    if (redemption.status !== 'pending') {
      throw httpError(400, `Code already ${redemption.status}.`);
    }

    await query(
      `UPDATE redemptions SET status = 'applied', order_id = $1, applied_at = NOW()
        WHERE id = $2`,
      [orderId, redemption.id],
    );

    res.json({
      ok: true,
      customer_name: redemption.customer_name,
      points_used: redemption.points_used,
      message: `Free hookah applied for ${redemption.customer_name}!`,
    });
  } catch (err) { next(err); }
});

// ── GET /api/bills/:id ────────────────────────────────────────────────────────

billsRouter.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');

    const { rows: orderRows } = await query(
      `SELECT o.id, o.table_id, o.status, o.subtotal_cents, o.tax_cents,
              o.total_cents, o.hst_tax_cents, o.final_total_cents,
              o.tip_cents, o.tip_percentage,
              o.opened_at, o.closed_at,
              o.payment_status, o.payment_method,
              o.waiter_rating, o.waiter_note,
              t.label AS table_label, t.label AS table_number,
              s_open.name  AS waiter_name,
              s_close.name AS closed_by_name
         FROM orders o
         JOIN tables t        ON t.id = o.table_id
         JOIN staff  s_open   ON s_open.id  = o.opened_by
         LEFT JOIN staff s_close ON s_close.id = o.closed_by
        WHERE o.id = $1`,
      [id],
    );
    if (orderRows.length === 0) throw httpError(404, 'Bill not found');

    const { rows: items } = await query(
      `SELECT id, name_snapshot AS name, unit_price_cents, quantity, status,
              notes AS special_instructions,
              (unit_price_cents * quantity) AS line_total_cents
         FROM order_items
        WHERE order_id = $1 AND status <> 'voided'
        ORDER BY id ASC`,
      [id],
    );

    res.json({ ...orderRows[0], items });
  } catch (err) { next(err); }
});

module.exports = { sessionsRouter, billsRouter };
