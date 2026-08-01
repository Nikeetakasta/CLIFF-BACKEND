const jwt = require('jsonwebtoken');
const { getJwtExpire, getJwtSecret } = require('../config/env');

/**
 * Sign a JWT with the shared secret / expiry from env.
 * Callers control the payload shape (auth may include email; admin uses id only).
 */
function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: getJwtExpire(),
  });
}

module.exports = { signToken };
