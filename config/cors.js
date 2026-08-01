/**
 * CORS helpers — allowed origins come from ALLOWED_ORIGINS + FRONTEND_URL in `.env`.
 */

function resolveCorsAllowedOrigins() {
  const fromExplicit = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const fromFrontend = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set([...fromExplicit, ...fromFrontend])].filter(Boolean);
}

function isAllowedCorsOrigin(origin) {
  const allowed = resolveCorsAllowedOrigins();
  if (allowed.includes(origin)) return true;
  try {
    const { protocol, hostname } = new URL(origin);
    // Vercel production + preview deploys (e.g. cliff-web-five.vercel.app)
    if (protocol === 'https:' && hostname.endsWith('.vercel.app')) return true;
  } catch {
    return false;
  }
  return false;
}

function corsOriginCallback(origin, callback) {
  if (!origin) return callback(null, true);
  const allowed = resolveCorsAllowedOrigins();
  if (!allowed.length) return callback(null, false);
  return callback(null, isAllowedCorsOrigin(origin));
}

module.exports = {
  resolveCorsAllowedOrigins,
  isAllowedCorsOrigin,
  corsOriginCallback,
};
