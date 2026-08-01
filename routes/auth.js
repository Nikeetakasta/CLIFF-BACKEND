const express = require('express');
const router = express.Router();
const {
  sendOTP,
  verifyOtpCode,
  completeRegistration,
  forgotPassword,
  resetPassword,
  login,
  updateProfile,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/send-otp', sendOTP);
router.post('/verify-otp-code', verifyOtpCode);
router.post('/complete-registration', completeRegistration);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/login', login);

router.put('/profile', protect, updateProfile);

module.exports = router;
