const express = require('express');
const router = express.Router();

const { protect, requireAdmin } = require('../middleware/auth');
const {
  adminLogin,
  getAdminProfile,
  updateAdminProfile,
  changeAdminPassword,
  getStats,
  listFilms,
  updateFilmStatus,
  sendFilmSelectionNotification,
  listUsers,
  listContacts,
  listPayments,
} = require('../controllers/adminController');
const { getAllFeesAdmin } = require('../controllers/feesController');

router.post('/login', adminLogin);

router.get('/profile', protect, requireAdmin, getAdminProfile);
router.put('/profile', protect, requireAdmin, updateAdminProfile);
router.put('/profile/password', protect, requireAdmin, changeAdminPassword);

router.get('/stats', protect, requireAdmin, getStats);
router.get('/fees', protect, requireAdmin, getAllFeesAdmin);
router.get('/films', protect, requireAdmin, listFilms);
router.put('/films/:id/status', protect, requireAdmin, updateFilmStatus);
router.post('/films/:id/notify-selection', protect, requireAdmin, sendFilmSelectionNotification);

router.get('/users', protect, requireAdmin, listUsers);
router.get('/contacts', protect, requireAdmin, listContacts);
router.get('/payments', protect, requireAdmin, listPayments);

module.exports = router;
