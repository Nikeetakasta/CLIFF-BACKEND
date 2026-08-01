const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const { isValidId, normalizeId, findByPublicId, withPublicId } = require('../utils/ids');
const {
  NOTIFICATIONS_DEFAULT_LIMIT,
  NOTIFICATIONS_MAX_LIMIT,
} = require('../constants/pagination');

function userFilter(req) {
  const id = normalizeId(req.user?.id);
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    return null;
  }
  return { userId: new mongoose.Types.ObjectId(id) };
}

exports.listNotifications = async (req, res) => {
  try {
    const filter = userFilter(req);
    if (!filter) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    const limit = Math.min(
      Number.parseInt(req.query.limit, 10) || NOTIFICATIONS_DEFAULT_LIMIT,
      NOTIFICATIONS_MAX_LIMIT,
    );
    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('_id uuid type title message filmId meta read createdAt');

    res.json({ success: true, notifications: notifications.map(withPublicId) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Could not load notifications' });
  }
};

exports.getUnreadCount = async (req, res) => {
  try {
    const filter = userFilter(req);
    if (!filter) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    const count = await Notification.countDocuments({ ...filter, read: false });
    res.json({ success: true, count });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Could not load count' });
  }
};

exports.getNotification = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification id' });
    }

    const filter = userFilter(req);
    if (!filter) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    const notification = await findByPublicId(Notification, req.params.id);
    if (!notification || String(notification.userId) !== String(filter.userId)) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.json({ success: true, notification: withPublicId(notification) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Could not load notification' });
  }
};

exports.markRead = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification id' });
    }

    const filter = userFilter(req);
    if (!filter) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    const existing = await findByPublicId(Notification, req.params.id);
    if (!existing || String(existing.userId) !== String(filter.userId)) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    const notification = await Notification.findByIdAndUpdate(
      existing._id,
      { read: true },
      { new: true },
    );

    res.json({ success: true, notification: withPublicId(notification) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Could not update notification' });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    const filter = userFilter(req);
    if (!filter) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    await Notification.updateMany({ ...filter, read: false }, { read: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Could not update notifications' });
  }
};
