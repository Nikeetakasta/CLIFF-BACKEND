const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  createOrder,
  verifyPayment,
  getPaymentStatus,
  getPendingPaymentStatus,
} = require('../controllers/paymentController');

router.post('/create-order', protect, createOrder);
router.post('/verify', protect, verifyPayment);
router.get('/pending-status/:pendingSubmissionId', protect, getPendingPaymentStatus);
router.get('/status/:filmId', protect, getPaymentStatus);

module.exports = router;
