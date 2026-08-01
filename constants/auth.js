/** OTP validity window (ms). */
const OTP_TTL_MS = 10 * 60 * 1000;

/** Time after OTP verify during which password reset is allowed (ms). */
const OTP_PASSWORD_WINDOW_MS = 30 * 60 * 1000;

const BCRYPT_SALT_ROUNDS = 10;

const MIN_PASSWORD_LENGTH = 6;

const USERNAME_REGEX = /^[a-zA-Z0-9_-]+$/;

/** Default INR per 1 USD when USD_INR_RATE env is unset. */
const DEFAULT_USD_INR_RATE = 85;

module.exports = {
  OTP_TTL_MS,
  OTP_PASSWORD_WINDOW_MS,
  BCRYPT_SALT_ROUNDS,
  MIN_PASSWORD_LENGTH,
  USERNAME_REGEX,
  DEFAULT_USD_INR_RATE,
};
