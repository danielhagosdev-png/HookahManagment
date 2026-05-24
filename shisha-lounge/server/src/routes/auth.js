// PIN-based login. PINs are not unique on their own, so we look up by staff
// id + PIN (id from the dropdown the client populates from /api/staff/active).
//
// POST /api/auth/login    { staffId, pin } -> { token, user }
// GET  /api/auth/me                       -> { user }   (requires bearer token)

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');

const { query } = require('../db');
const config = require('../config');
const { httpError } = require('../middleware/error');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const LoginSchema = z.object({
  staffId: z.number().int().positive(),
  pin: z.string().regex(/^\d{4,8}$/, 'PIN must be 4–8 digits'),
});

router.post('/login', async (req, res, next) => {
  try {
    const { staffId, pin } = LoginSchema.parse(req.body);
    const { rows } = await query(
      `SELECT id, name, role, pin_hash, is_active, login_attempts, locked_until
         FROM staff
        WHERE id = $1`,
      [staffId],
    );
    const staff = rows[0];
    // Same response shape for both "no such staff" and "wrong PIN" to avoid
    // leaking which staff IDs exist.
    if (!staff || !staff.is_active) {
      throw httpError(401, 'Invalid credentials');
    }
    if (staff.locked_until && new Date(staff.locked_until) > new Date()) {
      throw httpError(423, 'Account locked due to too many failed attempts. Contact a manager or wait 30 minutes.');
    }
    const ok = await bcrypt.compare(pin, staff.pin_hash);
    if (!ok) {
      await query(
        `UPDATE staff
            SET login_attempts = login_attempts + 1,
                locked_until = CASE
                  WHEN login_attempts + 1 >= 5
                  THEN NOW() + INTERVAL '30 minutes'
                  ELSE locked_until
                END
          WHERE id = $1`,
        [staffId],
      );
      throw httpError(401, 'Invalid credentials');
    }

    await query(`UPDATE staff SET login_attempts = 0, locked_until = NULL WHERE id = $1`, [staff.id]);

    const token = jwt.sign(
      { sub: staff.id, name: staff.name, role: staff.role },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn },
    );
    res.json({
      token,
      user: { id: staff.id, name: staff.name, role: staff.role },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.put('/:id/unlock', requireAuth, requireRole('manager'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'Invalid id');
    await query(`UPDATE staff SET login_attempts = 0, locked_until = NULL WHERE id = $1`, [id]);
    res.json({ ok: true, message: 'Account unlocked.' });
  } catch (err) { next(err); }
});

module.exports = router;
