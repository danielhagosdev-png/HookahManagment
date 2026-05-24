// Orders + order items. The transactional core of the POS.
//
// Endpoints:
//   GET    /api/orders                         — list (optionally filter by status)
//   GET    /api/orders/:id                     — full order with items
//   POST   /api/orders                         — open a tab on a table
//   POST   /api/orders/:id/items               — add an item to the tab
//   PATCH  /api/orders/items/:itemId           — change item status / quantity / void
//   POST   /api/orders/:id/close               — close (mark paid) with tax + total
//   POST   /api/orders/:id/void                — void the whole order (manager only)

const express = require('express');
const { z } = require('zod');

const { query, withTransaction } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { httpError } = require('../middleware/error');
const config = require('../config');
const {
  emitOrderCreated, emitOrderUpdated, emitOrderClosed, emitTableUpdate,
} = require('../socket');
const requireClockIn = require('../middleware/requireClockIn');

const router = express.Router();

router.use(requireAuth);

// ---- Helpers ----------------------------------------------------------

/**
 * Re-read a single order with its items + the staff names involved.
 * Use this anywhere we emit an "orders:updated" event so the payload is
 * consistent across endpoints.
 */
async function loadOrder(client, orderId) {
  // Accept either a transaction client or null (in which case we use the pool).
  const orderQ = client && client.query
    ? client.query.bind(client)
    : (text, params) => query(text, params);

  const { rows: orderRows } = await orderQ(
    `SELECT o.id, o.table_id, o.opened_by, o.closed_by, o.status,
            o.subtotal_cents, o.tax_cents, o.total_cents, o.notes,
            o.opened_at, o.closed_at,
            t.label AS table_label,
            s_open.name  AS opened_by_name,
            s_close.name AS closed_by_name
       FROM orders o
       JOIN tables t          ON t.id = o.table_id
       JOIN staff  s_open     ON s_open.id  = o.opened_by
       LEFT JOIN staff s_close ON s_close.id = o.closed_by
      WHERE o.id = $1`,
    [orderId],
  );
  if (orderRows.length === 0) return null;
  const order = orderRows[0];

  const { rows: items } = await orderQ(
    `SELECT id, order_id, menu_item_id, name_snapshot, unit_price_cents,
            is_shisha_snapshot, quantity, status, notes, created_by, created_at
       FROM order_items
      WHERE order_id = $1
      ORDER BY id ASC`,
    [orderId],
  );
  order.items = items;
  return order;
}

/** Compute subtotal in cents (only counts non-voided items). */
function subtotalOf(items) {
  return items
    .filter((i) => i.status !== 'voided')
    .reduce((sum, i) => sum + i.unit_price_cents * i.quantity, 0);
}

/**
 * If a menu item is linked to inventory, deduct its stock by the configured
 * consume_per_order × quantity. Logs a movement row. Throws 400 if insufficient.
 */
async function consumeInventoryForOrderItem(client, { menuItemId, inventoryItemId, quantity, orderItemId, staffId }) {
  if (!inventoryItemId) return;
  const { rows: invRows } = await client.query(
    `SELECT id, current_stock, consume_per_order, name
       FROM inventory_items WHERE id = $1 FOR UPDATE`,
    [inventoryItemId],
  );
  if (invRows.length === 0) return; // FK deleted between lookups — silently skip
  const inv = invRows[0];
  const used = Number(inv.consume_per_order) * Number(quantity);
  if (Number(inv.current_stock) < used) {
    throw httpError(
      400,
      `Out of stock: ${inv.name} (need ${used}${''}, have ${inv.current_stock}). Restock before serving.`,
    );
  }
  await client.query(
    `UPDATE inventory_items SET current_stock = current_stock - $1 WHERE id = $2`,
    [used, inv.id],
  );
  await client.query(
    `INSERT INTO inventory_movements (inventory_item_id, change_amount, reason, order_item_id, staff_id)
     VALUES ($1, $2, 'order_added', $3, $4)`,
    [inv.id, -used, orderItemId, staffId || null],
  );
}

/** Credit stock back when an order item is voided. Idempotent: looks for a
 *  prior 'order_added' movement and only credits if none of equal sign exists. */
async function creditInventoryForVoid(client, { orderItemId, staffId }) {
  const { rows: oi } = await client.query(
    `SELECT oi.quantity, mi.inventory_item_id, ii.consume_per_order, ii.name
       FROM order_items oi
       JOIN menu_items mi  ON mi.id = oi.menu_item_id
  LEFT JOIN inventory_items ii ON ii.id = mi.inventory_item_id
      WHERE oi.id = $1`,
    [orderItemId],
  );
  if (oi.length === 0 || !oi[0].inventory_item_id) return;
  const row = oi[0];

  // Idempotency: have we already credited for this void?
  const { rows: existingCredit } = await client.query(
    `SELECT 1 FROM inventory_movements
       WHERE order_item_id = $1 AND reason = 'order_voided' LIMIT 1`,
    [orderItemId],
  );
  if (existingCredit.length > 0) return;

  const credit = Number(row.consume_per_order) * Number(row.quantity);
  if (credit <= 0) return;
  await client.query(
    `UPDATE inventory_items SET current_stock = current_stock + $1 WHERE id = $2`,
    [credit, row.inventory_item_id],
  );
  await client.query(
    `INSERT INTO inventory_movements (inventory_item_id, change_amount, reason, order_item_id, staff_id)
     VALUES ($1, $2, 'order_voided', $3, $4)`,
    [row.inventory_item_id, credit, orderItemId, staffId || null],
  );
}

// ---- Read --------------------------------------------------------------

router.get('/', async (req, res, next) => {
  try {
    const status = req.query.status;
    const params = [];
    let where = '';
    if (status) {
      if (!['open', 'closed', 'voided'].includes(status)) {
        throw httpError(400, 'Invalid status filter');
      }
      where = 'WHERE o.status = $1';
      params.push(status);
    }
    const { rows } = await query(
      `SELECT o.id, o.table_id, o.status, o.subtotal_cents, o.tax_cents,
              o.total_cents, o.opened_at, o.closed_at,
              t.label AS table_label,
              s_open.name AS opened_by_name
         FROM orders o
         JOIN tables t       ON t.id = o.table_id
         JOIN staff  s_open  ON s_open.id = o.opened_by
         ${where}
        ORDER BY o.opened_at DESC
        LIMIT 200`,
      params,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.get('/active', async (_req, res, next) => {
  try {
    // All currently-open orders, with items, for the prep board.
    const { rows: orders } = await query(
      `SELECT o.id, o.table_id, o.status, o.opened_at,
              t.label AS table_label,
              s.name AS opened_by_name
         FROM orders o
         JOIN tables t ON t.id = o.table_id
         JOIN staff  s ON s.id = o.opened_by
        WHERE o.status = 'open'
        ORDER BY o.opened_at ASC`,
    );
    if (orders.length === 0) return res.json([]);
    const ids = orders.map((o) => o.id);
    const { rows: items } = await query(
      `SELECT id, order_id, name_snapshot, unit_price_cents, is_shisha_snapshot,
              quantity, status, notes, created_at
         FROM order_items
        WHERE order_id = ANY($1::int[])
        ORDER BY created_at ASC`,
      [ids],
    );
    const byOrder = new Map(orders.map((o) => [o.id, { ...o, items: [] }]));
    for (const it of items) byOrder.get(it.order_id).items.push(it);
    res.json([...byOrder.values()]);
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const order = await loadOrder(null, id);
    if (!order) throw httpError(404, 'Order not found');
    res.json(order);
  } catch (err) { next(err); }
});

// ---- Open a tab --------------------------------------------------------

const OpenSchema = z.object({
  table_id: z.number().int().positive(),
  notes: z.string().trim().max(500).optional(),
});

router.post('/', requireClockIn, async (req, res, next) => {
  try {
    const { table_id, notes } = OpenSchema.parse(req.body);

    const order = await withTransaction(async (client) => {
      // Make sure the table exists.
      const { rows: tableRows } = await client.query(
        `SELECT id, label, status FROM tables WHERE id = $1 FOR UPDATE`,
        [table_id],
      );
      if (tableRows.length === 0) throw httpError(404, 'Table not found');

      // The partial unique index already guarantees one open order per table —
      // but we check explicitly so we can return a clean 409.
      const { rows: openRows } = await client.query(
        `SELECT id FROM orders WHERE table_id = $1 AND status = 'open'`,
        [table_id],
      );
      if (openRows.length > 0) {
        throw httpError(409, 'That table already has an open tab.', { orderId: openRows[0].id });
      }

      const { rows: inserted } = await client.query(
        `INSERT INTO orders (table_id, opened_by, notes)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [table_id, req.user.id, notes || null],
      );

      // Mark the table occupied.
      const { rows: updatedTable } = await client.query(
        `UPDATE tables SET status = 'occupied' WHERE id = $1
         RETURNING id, label, seats, status, notes, created_at, updated_at`,
        [table_id],
      );

      const order = await loadOrder(client, inserted[0].id);
      return { order, table: updatedTable[0] };
    });

    const io = req.app.get('io');
    emitOrderCreated(io, order.order);
    emitTableUpdate(io, order.table);
    res.status(201).json(order.order);
  } catch (err) { next(err); }
});

// ---- Add an item -------------------------------------------------------

const AddItemSchema = z.object({
  menu_item_id: z.number().int().positive(),
  quantity:     z.number().int().positive().max(50).default(1),
  notes:        z.string().trim().max(500).optional(),
});

router.post('/:id/items', requireClockIn, async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) throw httpError(400, 'Invalid id');
    const body = AddItemSchema.parse(req.body);

    const order = await withTransaction(async (client) => {
      const { rows: orderRows } = await client.query(
        `SELECT id, status FROM orders WHERE id = $1 FOR UPDATE`,
        [orderId],
      );
      if (orderRows.length === 0) throw httpError(404, 'Order not found');
      if (orderRows[0].status !== 'open') {
        throw httpError(400, 'Cannot add items to a closed or voided order.');
      }

      const { rows: itemRows } = await client.query(
        `SELECT id, name, price_cents, is_shisha, is_available, inventory_item_id
           FROM menu_items WHERE id = $1`,
        [body.menu_item_id],
      );
      if (itemRows.length === 0) throw httpError(404, 'Menu item not found');
      const item = itemRows[0];
      if (!item.is_available) throw httpError(400, 'Menu item is not available.');

      const { rows: inserted } = await client.query(
        `INSERT INTO order_items
           (order_id, menu_item_id, name_snapshot, unit_price_cents,
            is_shisha_snapshot, quantity, notes, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          orderId, item.id, item.name, item.price_cents,
          item.is_shisha, body.quantity, body.notes || null, req.user.id,
        ],
      );

      // Auto-decrement inventory if the menu item is stock-linked.
      await consumeInventoryForOrderItem(client, {
        menuItemId: item.id,
        inventoryItemId: item.inventory_item_id,
        quantity: body.quantity,
        orderItemId: inserted[0].id,
        staffId: req.user.id,
      });

      return loadOrder(client, orderId);
    });

    const io = req.app.get('io');
    emitOrderUpdated(io, order);
    res.status(201).json(order);
  } catch (err) { next(err); }
});

// ---- Update an item (status / quantity / void) ------------------------

const UpdateItemSchema = z.object({
  status:   z.enum(['pending', 'preparing', 'served', 'voided']).optional(),
  quantity: z.number().int().positive().max(50).optional(),
  notes:    z.string().trim().max(500).nullable().optional(),
}).refine((v) => Object.keys(v).length > 0, { message: 'No fields to update' });

router.patch('/items/:itemId', requireClockIn, async (req, res, next) => {
  try {
    const itemId = parseInt(req.params.itemId, 10);
    if (!Number.isInteger(itemId) || itemId <= 0) throw httpError(400, 'Invalid id');
    const payload = UpdateItemSchema.parse(req.body);

    // Only managers can void or change the quantity of an existing item.
    if ((payload.status === 'voided' || payload.quantity !== undefined) && req.user.role !== 'manager') {
      throw httpError(403, 'Only managers can void items or change quantities.');
    }

    const order = await withTransaction(async (client) => {
      const { rows: itemRows } = await client.query(
        `SELECT oi.id, oi.order_id, oi.status, o.status AS order_status
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
          WHERE oi.id = $1 FOR UPDATE`,
        [itemId],
      );
      if (itemRows.length === 0) throw httpError(404, 'Item not found');
      const row = itemRows[0];
      if (row.order_status !== 'open') {
        throw httpError(400, 'Cannot modify items on a closed or voided order.');
      }

      const sets = [];
      const params = [];
      let i = 1;
      for (const k of ['status', 'quantity', 'notes']) {
        if (payload[k] !== undefined) { sets.push(`${k} = $${i++}`); params.push(payload[k]); }
      }
      params.push(itemId);
      await client.query(
        `UPDATE order_items SET ${sets.join(', ')} WHERE id = $${i}`,
        params,
      );

      // If we just voided this item, credit any consumed inventory back.
      if (payload.status === 'voided' && row.status !== 'voided') {
        await creditInventoryForVoid(client, { orderItemId: itemId, staffId: req.user.id });
      }

      return loadOrder(client, row.order_id);
    });

    const io = req.app.get('io');
    emitOrderUpdated(io, order);
    res.json(order);
  } catch (err) { next(err); }
});

// ---- Close (pay) -------------------------------------------------------

router.post('/:id/close', requireClockIn, async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) throw httpError(400, 'Invalid id');

    const paymentMethod = req.body?.payment_method;
    if (!['cash', 'card', 'loan', 'other'].includes(paymentMethod)) {
      throw httpError(400, 'payment_method is required (cash, card, loan, other)');
    }

    const result = await withTransaction(async (client) => {
      const { rows: orderRows } = await client.query(
        `SELECT id, table_id, status FROM orders WHERE id = $1 FOR UPDATE`,
        [orderId],
      );
      if (orderRows.length === 0) throw httpError(404, 'Order not found');
      if (orderRows[0].status !== 'open') {
        throw httpError(400, 'Order is not open.');
      }

      const { rows: items } = await client.query(
        `SELECT id, status, unit_price_cents, quantity
           FROM order_items WHERE order_id = $1`,
        [orderId],
      );
      const nonVoidedActive = items.filter((i) => i.status !== 'voided');
      if (nonVoidedActive.length === 0) {
        throw httpError(400, 'Order has no billable items.');
      }
      const unfinished = nonVoidedActive.find((i) => i.status !== 'served');
      if (unfinished) {
        throw httpError(400, 'All items must be served (or voided) before closing.');
      }

      // Fetch HST rate from settings (default 13%).
      const { rows: rateSetting } = await client.query(
        `SELECT value FROM lounge_settings WHERE key = 'hst_rate' LIMIT 1`,
      );
      const hstRate = rateSetting.length ? parseFloat(rateSetting[0].value) : 13;

      const subtotal = subtotalOf(items);
      const hstTaxCents   = paymentMethod === 'card' ? Math.round(subtotal * hstRate / 100) : 0;
      const finalTotal    = subtotal + hstTaxCents;

      await client.query(
        `UPDATE orders
            SET status            = 'closed',
                closed_by         = $1,
                closed_at         = NOW(),
                subtotal_cents    = $2,
                tax_cents         = 0,
                total_cents       = $2,
                hst_tax_cents     = $3,
                final_total_cents = $4,
                payment_status    = 'paid',
                payment_method    = $5
          WHERE id = $6`,
        [req.user.id, subtotal, hstTaxCents, finalTotal, paymentMethod, orderId],
      );

      // Free the table.
      const { rows: tableRows } = await client.query(
        `UPDATE tables SET status = 'cleaning' WHERE id = $1
         RETURNING id, label, seats, status, notes, created_at, updated_at`,
        [orderRows[0].table_id],
      );

      const order = await loadOrder(client, orderId);
      return { order, table: tableRows[0], hstRate, finalTotal };
    });

    // Web POS payments are already tracked in orders.payment_method /
    // final_total_cents — no need to duplicate into revenue_transactions
    // (which would cause double-counting in the dashboard breakdown).

    const io = req.app.get('io');
    emitOrderClosed(io, {
      orderId: result.order.id,
      tableId: result.order.table_id,
      total_cents: result.order.total_cents,
    });
    emitTableUpdate(io, result.table);
    res.json({ ...result.order, hst_rate: result.hstRate, final_total_cents: result.finalTotal });
  } catch (err) { next(err); }
});

// ---- Void (manager only) ----------------------------------------------

router.post('/:id/void', requireRole('manager'), async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (!Number.isInteger(orderId) || orderId <= 0) throw httpError(400, 'Invalid id');

    const result = await withTransaction(async (client) => {
      const { rows: orderRows } = await client.query(
        `SELECT id, table_id, status FROM orders WHERE id = $1 FOR UPDATE`,
        [orderId],
      );
      if (orderRows.length === 0) throw httpError(404, 'Order not found');
      if (orderRows[0].status !== 'open') {
        throw httpError(400, 'Only open orders can be voided.');
      }

      // Find items that are about to be voided so we can credit inventory
      // back AFTER the status flip (so creditInventoryForVoid's idempotency
      // check sees the correct state).
      const { rows: toVoid } = await client.query(
        `SELECT id FROM order_items
          WHERE order_id = $1 AND status <> 'voided'`,
        [orderId],
      );

      await client.query(
        `UPDATE orders
            SET status = 'voided',
                closed_by = $1,
                closed_at = NOW()
          WHERE id = $2`,
        [req.user.id, orderId],
      );
      await client.query(
        `UPDATE order_items SET status = 'voided'
          WHERE order_id = $1 AND status <> 'voided'`,
        [orderId],
      );

      // Credit inventory back for every newly-voided item.
      for (const v of toVoid) {
        await creditInventoryForVoid(client, { orderItemId: v.id, staffId: req.user.id });
      }

      const { rows: tableRows } = await client.query(
        `UPDATE tables SET status = 'available' WHERE id = $1
         RETURNING id, label, seats, status, notes, created_at, updated_at`,
        [orderRows[0].table_id],
      );
      const order = await loadOrder(client, orderId);
      return { order, table: tableRows[0] };
    });

    const io = req.app.get('io');
    emitOrderClosed(io, { orderId: result.order.id, tableId: result.order.table_id });
    emitTableUpdate(io, result.table);
    res.json(result.order);
  } catch (err) { next(err); }
});

module.exports = router;
