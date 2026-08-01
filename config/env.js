/**
 * Shared env accessors. Values come from `.env` via `config/loadEnv`.
 * Prefer reading through these helpers so keys stay documented in one place.
 */

function requireEnv(name) {
  const value = process.env[name]?.toString()?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalEnv(name, fallback = '') {
  const value = process.env[name]?.toString()?.trim();
  return value || fallback;
}

function getPort() {
  const raw = process.env.PORT;
  const port = Number.parseInt(raw, 10);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    return null;
  }
  return port;
}

function getJwtSecret() {
  return process.env.JWT_SECRET;
}

function getJwtExpire() {
  return process.env.JWT_EXPIRE || '7d';
}

function getMongoUri() {
  return process.env.MONGODB_URI?.trim() || '';
}

function getNodeEnv() {
  return process.env.NODE_ENV || 'development';
}

function getUsdInrRate(defaultRate) {
  const n = Number(process.env.USD_INR_RATE);
  return Number.isFinite(n) && n > 0 ? n : defaultRate;
}

function getRazorpayKeys() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

function getEmailCredentials() {
  return {
    user: process.env.EMAIL_USER?.trim() || '',
    password: process.env.EMAIL_PASSWORD?.trim() || '',
  };
}

module.exports = {
  requireEnv,
  optionalEnv,
  getPort,
  getJwtSecret,
  getJwtExpire,
  getMongoUri,
  getNodeEnv,
  getUsdInrRate,
  getRazorpayKeys,
  getEmailCredentials,
};
