// Reusable rate limiter configurations for public and sensitive endpoints.

const rateLimit = require('express-rate-limit');

const make = (windowMins, max, message) => rateLimit({
  windowMs: windowMins * 60 * 1000,
  max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: message || `Too many requests. Try again in ${windowMins} minute(s).` },
});

// Public menu browsing — generous limit, mostly read-only.
const menuLimiter = make(1, 60, 'Too many requests. Please slow down.');

// WiFi info — light endpoint, moderate limit.
const wifiLimiter = make(1, 30, 'Too many requests. Please slow down.');

// Customer-facing POST actions — stricter to prevent spam.
const publicPostLimiter = make(1, 10, 'Too many requests. Please wait a minute.');

// Customer auth (register / login) — prevent brute force.
const customerAuthLimiter = make(15, 10, 'Too many login attempts. Try again in 15 minutes.');

module.exports = { menuLimiter, wifiLimiter, publicPostLimiter, customerAuthLimiter };
