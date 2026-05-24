// Customer portal JWT middleware.
// `customerAuth`         — requires a valid customer token.
// `customerAuthOptional` — attaches customer if token present, passes through if absent.

const jwt    = require('jsonwebtoken');
const config = require('../config');

function customerAuth(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Customer token required.' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (payload.role !== 'customer') {
      return res.status(403).json({ error: 'FORBIDDEN', message: 'Not a customer token.' });
    }
    req.customer = { id: payload.sub, phone: payload.phone, role: 'customer' };
    next();
  } catch {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid or expired token.' });
  }
}

function customerAuthOptional(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      if (payload.role === 'customer') {
        req.customer = { id: payload.sub, phone: payload.phone, role: 'customer' };
      }
    } catch { /* ignore invalid/expired token */ }
  }
  next();
}

module.exports = { customerAuth, customerAuthOptional };
