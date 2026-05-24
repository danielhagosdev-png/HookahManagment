// Centralized error handling. Routes throw typed errors via `httpError(...)`
// and this middleware turns them into proper JSON responses.

const { ZodError } = require('zod');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function httpError(status, message, details) {
  return new HttpError(status, message, details);
}

function notFound(req, res, _next) {
  res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  // Zod validation errors → 400
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.flatten(),
    });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }
  // Postgres unique-violation → 409
  if (err && err.code === '23505') {
    return res.status(409).json({ error: 'Conflict: resource already exists.' });
  }
  // Postgres foreign-key violation → 409
  if (err && err.code === '23503') {
    return res.status(409).json({ error: 'Conflict: referenced resource is missing or in use.' });
  }

  // eslint-disable-next-line no-console
  console.error('[shisha-lounge] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
}

module.exports = { HttpError, httpError, notFound, errorHandler };
