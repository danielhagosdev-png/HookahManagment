// Customer portal routes — self-service auth, loyalty, feedback, redemption.
//
//   POST /api/customer/signup
//   POST /api/customer/login
//   GET  /api/customer/me
//   GET  /api/customer/visits
//   GET  /api/customer/points-history
//   POST /api/customer/feedback
//   POST /api/customer/redeem

const express   = require('express');
const bcrypt    = require('bcryptjs');
const jwt       = require('jsonwebtoken');
const { z }     = require('zod');
const rateLimit = require('express-rate-limit');

const { query }   = require('../db');
const config      = require('../config');
const { httpError } = require('../middleware/error');
const { customerAuth, customerAuthOptional } = require('../middleware/customerAuth');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

function makeToken(customer) {
  return jwt.sign(
    { sub: customer.id, phone: customer.phone, role: 'customer' },
    config.jwtSecret,
    { expiresIn: '30d' },
  );
}

// ── POST /signup ──────────────────────────────────────────────────────────────
const SignupSchema = z.object({
  name:  z.string().trim().min(1).max(100),
  phone: z.string().trim().min(7).max(20),
  pin:   z.string().regex(/^\d{4,8}$/, 'PIN must be 4–8 digits'),
  email: z.string().trim().email().max(100).optional().nullable(),
});

router.post('/signup', authLimiter, async (req, res, next) => {
  try {
    const b = SignupSchema.parse(req.body);

    const { rows: existing } = await query(
      `SELECT id FROM customers WHERE phone = $1`, [b.phone],
    );
    if (existing.length > 0) throw httpError(409, 'A customer with this phone number already exists.');

    const pinHash = await bcrypt.hash(b.pin, 10);
    const { rows } = await query(
      `INSERT INTO customers (name, phone, email, pin_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, phone, email, loyalty_points, total_spent_cents, created_at`,
      [b.name, b.phone, b.email ?? null, pinHash],
    );
    const customer = rows[0];
    res.status(201).json({ token: makeToken(customer), customer });
  } catch (err) { next(err); }
});

// ── POST /login ───────────────────────────────────────────────────────────────
const LoginSchema = z.object({
  phone: z.string().trim().min(7).max(20),
  pin:   z.string().regex(/^\d{4,8}$/, 'PIN must be 4–8 digits'),
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { phone, pin } = LoginSchema.parse(req.body);
    const { rows } = await query(
      `SELECT id, name, phone, email, pin_hash, loyalty_points, total_spent_cents
         FROM customers WHERE phone = $1`,
      [phone],
    );
    const customer = rows[0];
    if (!customer || !customer.pin_hash) throw httpError(401, 'Invalid phone or PIN.');
    const ok = await bcrypt.compare(pin, customer.pin_hash);
    if (!ok) throw httpError(401, 'Invalid phone or PIN.');
    const { pin_hash: _ph, ...safe } = customer;
    res.json({ token: makeToken(safe), customer: safe });
  } catch (err) { next(err); }
});

// ── GET /me ───────────────────────────────────────────────────────────────────
router.get('/me', customerAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, name, phone, email, loyalty_points, total_spent_cents, created_at
         FROM customers WHERE id = $1`,
      [req.customer.id],
    );
    if (rows.length === 0) throw httpError(404, 'Customer not found.');
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// ── GET /visits ───────────────────────────────────────────────────────────────
router.get('/visits', customerAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT o.id, o.opened_at, o.closed_at,
              t.label AS table_label,
              COALESCE(o.final_total_cents, o.total_cents) AS total_cents,
              o.payment_method,
              COALESCE(lt.points_earned, 0) AS points_earned
         FROM orders o
         JOIN tables t ON t.id = o.table_id
         LEFT JOIN (
           SELECT order_id, SUM(points_change) AS points_earned
             FROM loyalty_transactions
            WHERE customer_id = $1 AND points_change > 0
            GROUP BY order_id
         ) lt ON lt.order_id = o.id
        WHERE o.status = 'closed'
          AND o.customer_id = $1
        ORDER BY o.closed_at DESC
        LIMIT 50`,
      [req.customer.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── GET /points-history ───────────────────────────────────────────────────────
router.get('/points-history', customerAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT lt.id, lt.points_change, lt.amount_spent_cents,
              lt.description, lt.created_at,
              o.id AS order_id,
              o.payment_method,
              o.closed_at AS paid_at,
              t.label AS table_label
         FROM loyalty_transactions lt
         LEFT JOIN orders o ON o.id = lt.order_id
         LEFT JOIN tables t ON t.id = o.table_id
        WHERE lt.customer_id = $1
        ORDER BY lt.created_at DESC
        LIMIT 100`,
      [req.customer.id],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ── POST /feedback ────────────────────────────────────────────────────────────
const FeedbackSchema = z.object({
  type:       z.enum(['complaint', 'suggestion', 'praise']),
  rating:     z.number().int().min(1).max(5),
  comment:    z.string().trim().min(3).max(2000),
  session_id: z.number().int().positive().optional().nullable(),
});

router.post('/feedback', customerAuthOptional, async (req, res, next) => {
  try {
    const b = FeedbackSchema.parse(req.body);
    const customerId = req.customer?.id ?? null;
    const { rows } = await query(
      `INSERT INTO customer_feedback (customer_id, session_id, type, rating, comment, status)
       VALUES ($1, $2, $3, $4, $5, 'new')
       RETURNING id, type, rating, status, created_at`,
      [customerId, b.session_id ?? null, b.type, b.rating, b.comment],
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// ── POST /redeem ──────────────────────────────────────────────────────────────
router.post('/redeem', customerAuth, async (req, res, next) => {
  try {
    const { rows: setting } = await query(
      `SELECT value FROM lounge_settings
        WHERE key IN ('points_for_free_hookah','points_required_free_hookah')
        ORDER BY key ASC LIMIT 1`,
    );
    const required = setting.length ? parseInt(setting[0].value, 10) : 20;

    const { rows: custRows } = await query(
      `SELECT id, name, loyalty_points FROM customers WHERE id = $1`,
      [req.customer.id],
    );
    if (custRows.length === 0) throw httpError(404, 'Customer not found.');
    if (custRows[0].loyalty_points < required) {
      throw httpError(
        400,
        `Not enough points. You need ${required} points but have ${custRows[0].loyalty_points}.`,
      );
    }

    // Generate a unique 6-digit code
    let code;
    for (let attempts = 0; attempts < 10; attempts++) {
      code = Math.floor(100000 + Math.random() * 900000).toString();
      const { rows: clash } = await query(
        `SELECT 1 FROM redemptions WHERE code = $1`, [code],
      );
      if (clash.length === 0) break;
    }

    // Deduct points
    await query(
      `UPDATE customers SET loyalty_points = GREATEST(0, loyalty_points - $1) WHERE id = $2`,
      [required, req.customer.id],
    );

    // Record the transaction
    await query(
      `INSERT INTO loyalty_transactions (customer_id, points_change, description)
       VALUES ($1, $2, 'Redeemed for free hookah')`,
      [req.customer.id, -required],
    );

    // Create the redemption
    const { rows: redemptionRows } = await query(
      `INSERT INTO redemptions (customer_id, points_used, code)
       VALUES ($1, $2, $3)
       RETURNING id, code, points_used, status, created_at`,
      [req.customer.id, required, code],
    );

    res.json({
      ...redemptionRows[0],
      message: 'Show this code to your waiter to get your free hookah!',
      points_remaining: custRows[0].loyalty_points - required,
    });
  } catch (err) { next(err); }
});

module.exports = router;
