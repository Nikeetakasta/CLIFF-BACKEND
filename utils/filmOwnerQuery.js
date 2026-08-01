const mongoose = require('mongoose');
const User = require('../models/User');
const { isValidId, isObjectIdString, normalizeId } = require('./ids');

/**
 * Match films owned by a user via Mongo userId and/or submitter email (legacy/orphan userId).
 */
async function buildOwnerFilmQuery(userId) {
  const value = normalizeId(userId);
  const oid =
    value && isObjectIdString(value) && mongoose.Types.ObjectId.isValid(value)
      ? new mongoose.Types.ObjectId(value)
      : value;

  const user = isValidId(value) ? await User.findById(oid).select('email') : null;
  if (!user?.email) {
    return { userId: oid };
  }

  const escaped = user.email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return {
    $or: [{ userId: oid }, { 'submitter.email': { $regex: new RegExp(`^${escaped}$`, 'i') } }],
  };
}

module.exports = { buildOwnerFilmQuery };
