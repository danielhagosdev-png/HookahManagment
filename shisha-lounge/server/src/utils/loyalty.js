// Tiered loyalty points calculator.
// Reads `points_brackets` from lounge_settings; falls back to defaults.

const { query } = require('../db');

const DEFAULT_BRACKETS = [
  { min: 0,   max: 19.99, points: 0 },
  { min: 20,  max: 39.99, points: 1 },
  { min: 40,  max: 59.99, points: 2 },
  { min: 60,  max: 79.99, points: 3 },
  { min: 80,  max: 99.99, points: 4 },
  { min: 100, max: null,  points: 5, overflow_per_20: 1 },
];

async function getBrackets() {
  try {
    const { rows } = await query(
      `SELECT value FROM lounge_settings WHERE key = 'points_brackets' LIMIT 1`,
    );
    if (rows.length && rows[0].value) {
      const parsed = JSON.parse(rows[0].value);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch { /* fall through */ }
  return DEFAULT_BRACKETS;
}

async function calculatePoints(finalTotalCents) {
  const amountDollars = finalTotalCents / 100;
  const brackets = await getBrackets();

  for (const bracket of brackets) {
    const aboveMin = amountDollars >= bracket.min;
    const belowMax = bracket.max === null || amountDollars <= bracket.max;
    if (!aboveMin || !belowMax) continue;

    if (bracket.overflow_per_20 && bracket.max === null) {
      const overflow = Math.floor((amountDollars - bracket.min) / 20);
      return bracket.points + overflow * bracket.overflow_per_20;
    }
    return bracket.points;
  }
  return 0;
}

module.exports = { calculatePoints, DEFAULT_BRACKETS };
