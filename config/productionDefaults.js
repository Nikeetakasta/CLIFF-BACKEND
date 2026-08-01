/**
 * Non-secret production fallbacks only.
 * All secrets (Mongo, JWT, email, Razorpay, FRONTEND_URL) must come from
 * Render Dashboard → Environment or local `.env` — never commit them here.
 */
module.exports = {
  NODE_ENV: 'production',
  JWT_EXPIRE: '7d',
};
