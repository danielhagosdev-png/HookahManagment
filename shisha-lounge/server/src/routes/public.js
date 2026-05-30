// Public (guest-facing) routes. No JWT required.
//
// Threat model: a stranger should be able to browse the menu and submit an
// order that lands at a table — but only if a staff member has already
// opened a tab on that table. This prevents drive-by order spam against
// random tables and matches the real-world flow ("flag down a server first").
//
//   GET  /api/public/menu                       — items grouped by category
//   GET  /api/public/tables                     — id + label of all tables
//   GET  /api/public/tables/:id/session         — { hasOpenSession: bool, orderId? }
//   POST /api/public/orders/:tableId/items      — body: { items: [{menu_item_id, quantity, notes?}], guest_name? }

const express  = require('express');
const rateLimit = require('express-rate-limit');
const bcrypt   = require('bcryptjs');
const { z }    = require('zod');

const { query, withTransaction } = require('../db');
const { httpError } = require('../middleware/error');
const { emitOrderUpdated } = require('../socket');
const { notifyAssignedCleaners } = require('./cleaning');
const cache = require('../utils/cache');

const router = express.Router();

// Modest rate limit: a guest who's furiously refreshing the menu shouldn't
// be cut off, but bots pummeling /orders should.
const guestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again in a minute.' },
});
router.use(guestLimiter);

// ---- Menu --------------------------------------------------------------

router.get('/menu', async (_req, res, next) => {
  try {
    const { rows: categories } = await query(
      `SELECT id, name, sort_order
         FROM menu_categories
        WHERE is_active = TRUE
        ORDER BY sort_order ASC, name ASC`,
    );

    // Detect whether the new columns exist yet (migration 026 may not have run)
    const { rows: cols } = await query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_name = 'menu_items'
          AND column_name IN ('availability','flavor_group_id')`,
    );
    const hasMigration = cols.length === 2;

    let items;
    if (hasMigration) {
      // Check if menu_flavor_groups table exists
      const { rows: tbl } = await query(
        `SELECT 1 FROM information_schema.tables WHERE table_name = 'menu_flavor_groups'`,
      );
      const hasFgTable = tbl.length > 0;

      if (hasFgTable) {
        ({ rows: items } = await query(
          `SELECT mi.id, mi.category_id, mi.name, mi.description,
                  mi.price_cents, mi.is_shisha, mi.image_url,
                  mi.availability,
                  mi.flavor_group_id,
                  fg.name    AS flavor_group_name,
                  fg.display_order AS fg_order
             FROM menu_items mi
             LEFT JOIN menu_flavor_groups fg ON fg.id = mi.flavor_group_id
            WHERE COALESCE(mi.availability, 'in_stock') = 'in_stock'
            ORDER BY fg.display_order ASC NULLS LAST, mi.name ASC`,
        ));
      } else {
        ({ rows: items } = await query(
          `SELECT id, category_id, name, description, price_cents, is_shisha,
                  image_url, availability, NULL AS flavor_group_id, NULL AS flavor_group_name
             FROM menu_items
            WHERE COALESCE(availability, 'in_stock') = 'in_stock'
            ORDER BY name ASC`,
        ));
      }
    } else {
      // Pre-migration: use old is_available column
      ({ rows: items } = await query(
        `SELECT id, category_id, name, description, price_cents, is_shisha,
                image_url, 'in_stock' AS availability,
                NULL AS flavor_group_id, NULL AS flavor_group_name
           FROM menu_items
          WHERE is_available = TRUE
          ORDER BY name ASC`,
      ));
    }

    const grouped = categories.map((c) => {
      const catItems = items.filter((i) => i.category_id === c.id);
      const groups = {};
      for (const item of catItems) {
        const key = item.flavor_group_name || null;
        if (key) {
          if (!groups[key]) groups[key] = [];
          groups[key].push(item);
        }
      }
      return { ...c, items: catItems, flavor_groups: groups };
    });

    res.json(grouped);
  } catch (err) { next(err); }
});

// ---- Tables (minimal info for the picker) -----------------------------

router.get('/tables', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, label FROM tables ORDER BY label ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// Tell the guest UI whether their table currently has an open tab.
router.get('/tables/:id/session', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    const { rows } = await query(
      `SELECT o.id AS order_id, t.label
         FROM tables t
         LEFT JOIN orders o
           ON o.table_id = t.id AND o.status = 'open'
        WHERE t.id = $1`,
      [id],
    );
    if (rows.length === 0) throw httpError(404, 'Table not found');
    const row = rows[0];
    res.json({
      table_label: row.label,
      has_open_session: row.order_id !== null,
      order_id: row.order_id,
    });
  } catch (err) { next(err); }
});

// ---- Place an order ---------------------------------------------------

const ItemSchema = z.object({
  menu_item_id: z.number().int().positive(),
  quantity:     z.number().int().positive().max(20),
  notes:        z.string().trim().max(280).optional(),
});

const OrderSchema = z.object({
  items:      z.array(ItemSchema).min(1).max(40),
  guest_name: z.string().trim().min(1).max(80).optional(),
  // Optional loyalty identity — mutually exclusive.
  customer_login: z.object({
    phone: z.string().trim().min(7).max(20),
    pin:   z.string().regex(/^\d{4,8}$/),
  }).optional(),
  customer_register: z.object({
    name:  z.string().trim().min(1).max(100),
    phone: z.string().trim().min(7).max(20),
    pin:   z.string().regex(/^\d{4,8}$/, 'PIN must be 4–8 digits'),
    email: z.string().trim().email().max(100).optional().nullable(),
  }).optional(),
});

// We need a deterministic "system" staff id to attribute guest-placed items
// to. We use a built-in "Customer Self-Order" row, created lazily on first
// guest order. This keeps the FK constraint on order_items.created_by happy
// without polluting the staff list.
async function ensureGuestStaffId(client) {
  const { rows: existing } = await client.query(
    `SELECT id FROM staff WHERE name = 'Customer Self-Order' LIMIT 1`,
  );
  if (existing.length > 0) return existing[0].id;

  // A random unguessable hash so this row can't be used to log in even if
  // an attacker somehow learned its existence.
  const placeholderHash =
    '$2a$10$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
  const { rows: inserted } = await client.query(
    `INSERT INTO staff (name, role, pin_hash, is_active)
     VALUES ('Customer Self-Order', 'staff', $1, FALSE)
     RETURNING id`,
    [placeholderHash],
  );
  return inserted[0].id;
}

router.post('/orders/:tableId/items', async (req, res, next) => {
  try {
    const tableId = parseInt(req.params.tableId, 10);
    if (!Number.isInteger(tableId) || tableId <= 0) throw httpError(400, 'Invalid table id');
    const body = OrderSchema.parse(req.body);

    // ── Resolve customer login BEFORE the transaction (read-only bcrypt check) ──
    // Registration is intentionally deferred into the transaction so an orphaned
    // customer row is never created if the order itself fails.
    let preResolvedCustomer = null; // set only for customer_login path

    if (body.customer_login) {
      const { phone, pin } = body.customer_login;
      const { rows: custRows } = await query(
        `SELECT id, name, pin_hash FROM customers WHERE phone = $1 LIMIT 1`, [phone],
      );
      if (custRows.length === 0) throw httpError(401, 'No account found for that phone number.');
      const match = await bcrypt.compare(pin, custRows[0].pin_hash);
      if (!match) throw httpError(401, 'Incorrect PIN.');
      preResolvedCustomer = { id: custRows[0].id, name: custRows[0].name, is_new: false };
    }

    // Pre-hash PIN outside the transaction (bcrypt is CPU-bound, not DB-bound).
    let registerPinHash = null;
    if (body.customer_register) {
      registerPinHash = await bcrypt.hash(body.customer_register.pin, 10);
    }

    const result = await withTransaction(async (client) => {
      // Find the open order on that table. Lock it so concurrent submits
      // can't race against an order being closed.
      const { rows: orderRows } = await client.query(
        `SELECT id FROM orders WHERE table_id = $1 AND status = 'open' FOR UPDATE`,
        [tableId],
      );
      if (orderRows.length === 0) {
        throw httpError(
          409,
          'No open tab on this table. Please ask a server to start a tab before ordering.',
        );
      }
      const orderId = orderRows[0].id;

      // ── Resolve customer identity inside the transaction ───────────────────
      // Registration INSERT happens here so the customer row is rolled back
      // automatically if anything below (item validation, order insert) fails.
      let resolvedCustomer = preResolvedCustomer;

      if (body.customer_register && !resolvedCustomer) {
        const { name, phone, pin: _pin, email } = body.customer_register;
        const { rows: existing } = await client.query(
          `SELECT id FROM customers WHERE phone = $1 LIMIT 1`, [phone],
        );
        if (existing.length > 0) {
          throw httpError(409, 'An account with this phone already exists. Please use Sign In instead.');
        }
        const { rows: created } = await client.query(
          `INSERT INTO customers (name, phone, email, pin_hash)
           VALUES ($1, $2, $3, $4)
           RETURNING id, name`,
          [name, phone, email ?? null, registerPinHash],
        );
        resolvedCustomer = { id: created[0].id, name: created[0].name, is_new: true };
      }

      // Link the customer to the order if identified.
      if (resolvedCustomer) {
        await client.query(
          `UPDATE orders SET customer_id = $1 WHERE id = $2 AND customer_id IS NULL`,
          [resolvedCustomer.id, orderId],
        );
      }

      // Resolve every menu item up front in one query (parameterized).
      const itemIds = body.items.map((i) => i.menu_item_id);
      const { rows: menuRows } = await client.query(
        `SELECT id, name, price_cents, is_shisha, is_available
           FROM menu_items WHERE id = ANY($1::int[])`,
        [itemIds],
      );
      const menuById = new Map(menuRows.map((m) => [m.id, m]));
      for (const it of body.items) {
        const m = menuById.get(it.menu_item_id);
        if (!m) throw httpError(400, `Unknown menu item: ${it.menu_item_id}`);
        if (!m.is_available) throw httpError(400, `Item not available: ${m.name}`);
      }

      const guestStaffId = await ensureGuestStaffId(client);
      const displayName = resolvedCustomer?.name || body.guest_name;
      const guestNotePrefix = displayName ? `[${displayName}] ` : '[Guest] ';

      for (const it of body.items) {
        const m = menuById.get(it.menu_item_id);
        const noteText = `${guestNotePrefix}${it.notes || ''}`.trim();
        await client.query(
          `INSERT INTO order_items
             (order_id, menu_item_id, name_snapshot, unit_price_cents,
              is_shisha_snapshot, quantity, notes, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            orderId, m.id, m.name, m.price_cents,
            m.is_shisha, it.quantity, noteText, guestStaffId,
          ],
        );
      }

      // Re-load the order so the socket payload matches what staff routes emit.
      const { rows: o } = await client.query(
        `SELECT o.id, o.table_id, o.opened_by, o.closed_by, o.status,
                o.subtotal_cents, o.tax_cents, o.total_cents, o.notes,
                o.opened_at, o.closed_at,
                t.label AS table_label,
                s_open.name AS opened_by_name
           FROM orders o
           JOIN tables t      ON t.id = o.table_id
           JOIN staff s_open  ON s_open.id = o.opened_by
          WHERE o.id = $1`,
        [orderId],
      );
      const { rows: items } = await client.query(
        `SELECT id, order_id, menu_item_id, name_snapshot, unit_price_cents,
                is_shisha_snapshot, quantity, status, notes, created_by, created_at
           FROM order_items WHERE order_id = $1 ORDER BY id ASC`,
        [orderId],
      );
      const order = { ...o[0], items };
      return { order, resolvedCustomer };
    });

    const io = req.app.get('io');
    emitOrderUpdated(io, result.order);

    res.status(201).json({
      ok:             true,
      order_id:       result.order.id,
      items_added:    body.items.length,
      message:        'Order received — your server will bring it shortly.',
      customer_id:    result.resolvedCustomer?.id    || null,
      customer_name:  result.resolvedCustomer?.name  || null,
      is_new_account: result.resolvedCustomer?.is_new || false,
    });
  } catch (err) { next(err); }
});

router.get('/loyalty-info', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT key, value FROM lounge_settings
        WHERE key IN (
          'points_brackets','points_for_free_hookah','free_hookah_item_id',
          'points_per_amount','points_required_free_hookah','lounge_name'
        )`,
    );
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));

    // Resolve points_for_free_hookah from either new or legacy key.
    const pointsRequired = parseInt(
      map.points_for_free_hookah || map.points_required_free_hookah || '20', 10,
    );

    let brackets = null;
    if (map.points_brackets) {
      try { brackets = JSON.parse(map.points_brackets); } catch { /* ignore */ }
    }

    res.json({
      ...map,
      points_for_free_hookah: pointsRequired,
      points_brackets: brackets,
    });
  } catch (err) { next(err); }
});

// ── GET /api/public/lounge-info ──────────────────────────────────────────────

router.get('/lounge-info', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT key, value FROM lounge_settings
        WHERE key IN (
          'lounge_name','lounge_address','lounge_phone',
          'business_hours','wifi_ssid','wifi_password'
        )`,
    );
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    res.json({
      lounge_name:    map.lounge_name    || 'Cloud 9 Hookah Lounge',
      address:        map.lounge_address || '123 Example St, Ottawa, ON',
      phone:          map.lounge_phone   || '(613) 555-0100',
      hours:          map.business_hours || 'Open daily 11 AM – 2 AM',
      wifi_ssid:      map.wifi_ssid      || '',
      wifi_password:  map.wifi_password  || '',
    });
  } catch (err) { next(err); }
});

router.get('/wifi', async (_req, res, next) => {
  try {
    const cached = cache.get('public_wifi');
    if (cached) { res.json(cached); return; }
    const { rows } = await query(
      `SELECT key, value FROM lounge_settings
        WHERE key IN ('wifi_ssid', 'wifi_password', 'lounge_name')`,
    );
    const data = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    cache.set('public_wifi', data, 60);
    res.json(data);
  } catch (err) { next(err); }
});

// ── GET /api/public/social ────────────────────────────────────────────────────
router.get('/social', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT key, value FROM lounge_settings
        WHERE key IN ('social_instagram','social_twitter','social_facebook')`,
    );
    const data = Object.fromEntries(rows.map((r) => [r.key, r.value || null]));
    res.json({
      instagram: data.social_instagram || null,
      twitter:   data.social_twitter   || null,
      facebook:  data.social_facebook  || null,
    });
  } catch (err) { next(err); }
});

// ── POST /api/public/washroom-request ────────────────────────────────────────
// Customer requests washroom attention from the digital menu.

router.post('/washroom-request', async (req, res, next) => {
  try {
    const { washroom_id, table_number, message } = z.object({
      washroom_id:  z.number().int().positive().optional(),
      table_number: z.string().trim().max(30).optional(),
      message:      z.string().trim().max(300).optional(),
    }).parse(req.body);

    const { rows } = await query(
      `INSERT INTO washroom_requests (washroom_id, table_number, message)
       VALUES ($1, $2, $3)
       RETURNING id, washroom_id, table_number, status, created_at`,
      [washroom_id ?? null, table_number ?? null, message ?? 'Customer requested attention'],
    );
    const request = rows[0];

    // Broadcast to managers and all staff (assigned employee will see it).
    const io = req.app.get('io');
    if (io) {
      io.to('managers').emit('new_washroom_request', { request });
      io.to('staff').emit('washroom_attention', { request });
    }

    res.status(201).json({ ok: true, id: request.id });
  } catch (err) { next(err); }
});

// ── GET /api/public/washrooms ─────────────────────────────────────────────────
// Public list of washrooms for the customer dropdown.

router.get('/washrooms', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, location FROM washrooms WHERE is_active = TRUE ORDER BY id ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /api/public/cleaning-zones ────────────────────────────────────────────
// Public list of active cleaning zones for the customer report modal.

router.get('/cleaning-zones', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, location, icon, color
         FROM cleaning_zones WHERE is_active = TRUE ORDER BY id ASC`,
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── POST /api/public/cleaning-request ────────────────────────────────────────
// Customer reports a cleaning issue from the digital menu.

router.post('/cleaning-request', async (req, res, next) => {
  try {
    const { zone_id, table_number, message } = z.object({
      zone_id:      z.number().int().positive().optional(),
      table_number: z.string().trim().max(30).optional(),
      message:      z.string().trim().max(300).optional(),
    }).parse(req.body);

    const { rows } = await query(
      `INSERT INTO cleaning_requests (zone_id, table_number, message)
       VALUES ($1, $2, $3)
       RETURNING id, zone_id, table_number, status, created_at`,
      [zone_id ?? null, table_number ?? null, message ?? 'Customer reported cleaning issue'],
    );
    const request = rows[0];

    const io = req.app.get('io');
    if (io) {
      const payload = { request };
      io.to('managers').emit('cleaning_attention', payload);
      // Notify assigned cleaners for this zone directly.
      if (request.zone_id) {
        await notifyAssignedCleaners(io, request.zone_id, 'cleaning_attention', {
          ...payload,
          message: `Customer requested cleaning in zone.`,
        });
      }
    }

    res.status(201).json({ ok: true, id: request.id });
  } catch (err) { next(err); }
});

module.exports = router;
