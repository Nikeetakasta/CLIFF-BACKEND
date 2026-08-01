const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { isValidId, isUuid, isObjectIdString, normalizeId } = require('../utils/ids');
const { getJwtSecret } = require('../config/env');

// Protect routes - verify JWT token
const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route',
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const tokenUserId = normalizeId(decoded.id);
    const tokenEmail =
      typeof decoded.email === 'string' ? decoded.email.toLowerCase().trim() : '';

    let user = null;
    if (tokenUserId && isObjectIdString(tokenUserId) && mongoose.Types.ObjectId.isValid(tokenUserId)) {
      user = await User.findById(tokenUserId).select('_id email userId uuid');
    }
    if (!user && tokenUserId && isUuid(tokenUserId)) {
      user = await User.findOne({
        $or: [{ uuid: tokenUserId }, { userId: tokenUserId }],
      }).select('_id email userId uuid');
    }
    if (!user && tokenUserId && isValidId(tokenUserId)) {
      user = await User.findById(tokenUserId).select('_id email userId uuid');
    }
    if (!user && tokenEmail) {
      user = await User.findOne({ email: tokenEmail }).select('_id email userId uuid');
    }
    if (!user) {
      const headerEmail = req.headers['x-user-email'];
      if (typeof headerEmail === 'string' && headerEmail.trim()) {
        user = await User.findOne({ email: headerEmail.toLowerCase().trim() }).select(
          '_id email userId uuid',
        );
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
      });
    }

    req.user = { id: String(user._id), email: user.email, uuid: user.uuid || user.userId };
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route',
    });
  }
};

const requireAdmin = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
    }
    const user = await User.findById(req.user.id).select('isAdmin email');
    if (!user || !user.isAdmin) {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    next();
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { protect, requireAdmin };
