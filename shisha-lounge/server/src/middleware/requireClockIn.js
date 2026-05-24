// requireClockIn — ensures the requesting staff member has an open shift today.
// Must be used AFTER requireAuth (needs req.user.id).

const { query } = require('../db');

async function requireClockIn(req, res, next) {
  // Managers and admins are always allowed — they manage the system and aren't
  // expected to clock in before using the admin dashboard.
  const role = req.user?.role;
  if (role === 'manager' || role === 'admin') return next();

  try {
    const { rows } = await query(
      `SELECT 1 FROM attendance
        WHERE staff_id = $1
          AND clocked_in_at::date = CURRENT_DATE
          AND clocked_out_at IS NULL
        LIMIT 1`,
      [req.user.id],
    );

    if (rows.length === 0) {
      return res.status(403).json({
        error:   'NOT_CLOCKED_IN',
        message: 'You must clock in on the main terminal before using the mobile app.',
      });
    }

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = requireClockIn;
