// JWT auth middleware. `requireAuth` verifies the bearer token and attaches
// req.user. `requireRole(role)` further checks the role.

const jwt = require('jsonwebtoken');
const config = require('../config');
const { httpError } = require('./error');

function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return next(httpError(401, 'Missing or malformed Authorization header'));
  try {
    const payload = jwt.verify(match[1], config.jwtSecret);
    req.user = { id: payload.sub, name: payload.name, role: payload.role };
    next();
  } catch (_err) {
    next(httpError(401, 'Invalid or expired token'));
  }
}

// Admin can do anything a manager can, so any 'manager' requirement is
// implicitly satisfied by 'admin'. Other roles only pass exact matches.
function requireRole(...allowed) {
  return (req, _res, next) => {
    if (!req.user) return next(httpError(401, 'Not authenticated'));
    const ok = allowed.includes(req.user.role)
            || (req.user.role === 'admin' && allowed.includes('manager'));
    if (!ok) return next(httpError(403, 'Forbidden — insufficient role'));
    next();
  };
}

module.exports = { requireAuth, requireRole };
