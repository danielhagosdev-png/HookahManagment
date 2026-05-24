// PostgreSQL pool — every route imports `query` or `withTransaction` from here.
// We never build SQL with string concatenation; always use $1, $2, … parameters.

const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 2_000,
});

pool.on('error', (err) => {
  // eslint-disable-next-line no-console
  console.error('[shisha-lounge] Unexpected pg pool error:', err);
});

async function query(text, params) {
  return pool.query(text, params);
}

/**
 * Run a function inside a transaction. Commits on success, rolls back on throw.
 *   await withTransaction(async (client) => {
 *     await client.query('UPDATE …');
 *     await client.query('INSERT …');
 *   });
 */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* swallow */ }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
