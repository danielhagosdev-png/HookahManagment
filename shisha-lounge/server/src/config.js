// Single source of truth for environment configuration.
// Throws loudly on startup if anything required is missing.

function required(name) {
  const v = process.env[name];
  if (!v || v.trim() === '') {
    throw new Error(`Missing required env var: ${name}`);
  }
  return v;
}

const config = {
  port: parseInt(process.env.PORT, 10) || 4000,
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS, 10) || 12,
  // Tax rate applied at order-close time. Stored as a fraction (0.08 = 8%).
  taxRate: parseFloat(process.env.TAX_RATE) || 0.08,
  nodeEnv: process.env.NODE_ENV || 'development',
  publicUrl: process.env.PUBLIC_URL || 'http://localhost:5173',
  loungeSubnet: process.env.LOUNGE_SUBNET || '192.168.1',
};

if (config.jwtSecret.length < 24) {
  // eslint-disable-next-line no-console
  console.warn(
    '[shisha-lounge] WARNING: JWT_SECRET is short. Use a long random string in production.',
  );
}

module.exports = config;
