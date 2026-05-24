// localOnly — restricts a route to requests originating from the lounge LAN.
//
// Rules:
//   1. Managers and admins (authenticated via JWT) are always allowed — they
//      access the system through the web admin panel which is already secured
//      by auth middleware.
//   2. Loopback addresses (127.0.0.1, ::1) are always allowed for local dev.
//   3. Any IP starting with LOUNGE_SUBNET (from .env) is allowed.
//   4. Everything else is rejected with 403 NOT_IN_LOUNGE.

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.ip || req.socket.remoteAddress || '';
}

function localOnly(req, res, next) {
  // Managers and admins bypass the IP check — they use the secured web admin.
  const role = req.user?.role;
  if (role === 'manager' || role === 'admin') return next();

  const loungeSubnet = process.env.LOUNGE_SUBNET || '192.168.1';
  const ip           = getClientIp(req);
  const normalized   = ip.replace(/^::ffff:/, '');

  const allowed =
    normalized === '127.0.0.1' ||
    normalized === '::1'       ||
    normalized.startsWith(loungeSubnet);

  if (!allowed) {
    return res.status(403).json({
      error:   'NOT_IN_LOUNGE',
      message: 'This action is only available on the lounge WiFi. Please connect to the lounge network and try again.',
    });
  }

  next();
}

module.exports = localOnly;
