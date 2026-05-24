// In-memory cache using node-cache.
// Import and use `cache.get(key)` / `cache.set(key, value, ttl)` / `cache.del(key)`.

let NodeCache;
try {
  NodeCache = require('node-cache');
} catch {
  // node-cache not installed — return a no-op stub so routes still work.
  const noop = { get: () => undefined, set: () => {}, del: () => {}, keys: () => [] };
  module.exports = noop;
  return;
}

const cache = new NodeCache({ stdTTL: 30, checkperiod: 60, useClones: false });

module.exports = cache;
