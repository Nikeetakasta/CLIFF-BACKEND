const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  listNotifications,
  getNotification,
  getUnreadCount,
  markRead,
  markAllRead,
} = require('../controllers/notificationController');

router.get('/', protect, listNotifications);
router.get('/unread-count', protect, getUnreadCount);
router.patch('/read-all', protect, markAllRead);
router.get('/:id', protect, getNotification);
router.patch('/:id/read', protect, markRead);

module.exports = router;
