const { randomUUID } = require('crypto');
const User = require('../models/User');
const { transporter, getFromAddress } = require('../utils/emailTransporter');
const { getEmailFooterHtml } = require('../utils/contactInfo');
const { FESTIVAL } = require('../config/festival');
const { signToken } = require('../utils/jwt');
const { OTP_TTL_MS, OTP_PASSWORD_WINDOW_MS } = require('../constants/auth');

// In-memory OTP storage with expiration
const otpStore = {};

// Generate OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Generate JWT Token (always string id + email for session recovery)
const generateToken = (userOrId, emailOptional) => {
  let id;
  let email;
  if (userOrId && typeof userOrId === 'object' && userOrId._id) {
    id = String(userOrId._id);
    email = userOrId.email;
  } else {
    id = String(userOrId);
    email = emailOptional;
  }
  const payload = { id };
  if (email) payload.email = String(email).toLowerCase().trim();
  return signToken(payload);
};

function handleAuthWriteError(res, error) {
  if (error?.code === 11000) {
    const key = error.keyPattern ? Object.keys(error.keyPattern)[0] : '';
    if (key === 'email' || error.keyValue?.email != null) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }
    if (key === 'username' || error.keyValue?.username != null) {
      return res.status(400).json({
        success: false,
        message: 'This username is already taken.',
      });
    }
    return res.status(400).json({
      success: false,
      message: 'An account with these details already exists.',
    });
  }
  return res.status(500).json({
    success: false,
    message: error.message || 'Server error',
  });
}

// @desc    Send OTP to email
// @route   POST /api/auth/send-otp
// @access  Public
exports.sendOTP = async (req, res) => {
  try {
    const { email, fullName, username } = req.body;

    // Validation
    if (!email || !fullName || !username) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email, full name, and username',
      });
    }

    // Validate username format
    if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
      return res.status(400).json({
        success: false,
        message: 'Username can only contain letters, numbers, underscores, and hyphens',
      });
    }

    if (username.length < 3 || username.length > 30) {
      return res.status(400).json({
        success: false,
        message: 'Username must be between 3 and 30 characters',
      });
    }

    // Check if user already exists with email
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email',
      });
    }

    // Check if username is already taken
    const existingUsername = await User.findOne({ username: username.toLowerCase() });
    if (existingUsername) {
      return res.status(400).json({
        success: false,
        message: 'Username is already taken',
      });
    }

    // Generate OTP
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS); // 10 minutes expiry

    // Store OTP (pending_otp → pending_password after OTP is confirmed)
    otpStore[email] = {
      type: 'pending_otp',
      otp,
      expiresAt,
      fullName,
      username: username.toLowerCase(),
    };

    // Send OTP via email
    const mailOptions = {
      from: getFromAddress(),
      to: email,
      subject: `${FESTIVAL.shortName} - Email Verification OTP`,
      html: `
        <h2>Welcome to ${FESTIVAL.shortName}!</h2>
        <p>Your One-Time Password (OTP) for email verification is:</p>
        <h1 style="color: #ff4444; font-size: 32px; letter-spacing: 5px;">${otp}</h1>
        <p>This OTP is valid for 10 minutes.</p>
        <p>If you didn't request this, please ignore this email.</p>
        <hr>
        ${getEmailFooterHtml()}
      `,
    };

    await transporter.sendMail(mailOptions);

    res.status(200).json({
      success: true,
      message: 'OTP sent to your email',
      email,
    });
  } catch (error) {    console.error('❌ Email sending error:', error.message);
    
    if (error.message.includes('Invalid login') || error.message.includes('BadCredentials')) {
      return res.status(500).json({
        success: false,
        message: 'Email service configuration error. Please contact support.',
        error: 'Gmail authentication failed. Check EMAIL_PASSWORD in .env file.',
      });
    }
        res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Confirm OTP only (then user sets password via complete-registration)
// @route   POST /api/auth/verify-otp-code
// @access  Public
exports.verifyOtpCode = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || otp === undefined || otp === null || String(otp).trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and OTP',
      });
    }

    const stored = otpStore[email];
    if (!stored) {
      return res.status(400).json({
        success: false,
        message: 'OTP not found. Please request a new OTP',
      });
    }

    const stateType = stored.type || 'pending_otp';
    if (stateType === 'pending_password') {
      return res.status(200).json({
        success: true,
        message: 'Email already verified. Continue to set your password.',
      });
    }

    if (new Date() > stored.expiresAt) {
      delete otpStore[email];
      return res.status(400).json({
        success: false,
        message: 'OTP has expired. Please request a new OTP',
      });
    }

    if (String(stored.otp) !== String(otp).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP. Please try again',
      });
    }

    otpStore[email] = {
      type: 'pending_password',
      fullName: stored.fullName,
      username: stored.username,
      expiresAt: new Date(Date.now() + OTP_PASSWORD_WINDOW_MS),
    };

    res.status(200).json({
      success: true,
      message: 'OTP verified. Set your password to finish.',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Finish registration after OTP was verified (pending_password)
// @route   POST /api/auth/complete-registration
// @access  Public
exports.completeRegistration = async (req, res) => {
  try {
    const { email, password, confirmPassword } = req.body;

    if (!email || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match',
      });
    }

    const stored = otpStore[email];
    if (!stored || (stored.type || 'pending_otp') !== 'pending_password') {
      return res.status(400).json({
        success: false,
        message: 'Please verify your email with the OTP first',
      });
    }

    if (new Date() > stored.expiresAt) {
      delete otpStore[email];
      return res.status(400).json({
        success: false,
        message: 'Session expired. Start registration again.',
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      delete otpStore[email];
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email',
      });
    }

const id = randomUUID();
    const user = await User.create({
      uuid: id,
      userId: id,
      fullName: stored.fullName,
      username: stored.username,
      email,
      password,
    });

    delete otpStore[email];

    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: {
        id: user._id.toString(),
        uuid: user.uuid || user.userId,
        userId: user.userId || user.uuid,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    return handleAuthWriteError(res, error);
  }
};

// @desc    Request password reset OTP
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '')
      .toLowerCase()
      .trim();

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your email address',
      });
    }

    const genericMessage =
      'If an account exists for this email, a reset code has been sent.';

    const user = await User.findOne({ email });
    if (user) {
      const otp = generateOTP();
      const expiresAt = new Date(Date.now() + OTP_TTL_MS);

      otpStore[email] = {
        type: 'password_reset',
        otp,
        expiresAt,
      };

      const mailOptions = {
        from: getFromAddress(),
        to: email,
        subject: `${FESTIVAL.shortName} - Password Reset Code`,
        html: `
          <h2>Password reset</h2>
          <p>Use this code to reset your ${FESTIVAL.shortName} account password:</p>
          <h1 style="color: #ff4444; font-size: 32px; letter-spacing: 5px;">${otp}</h1>
          <p>This code is valid for 10 minutes.</p>
          <p>If you did not request a password reset, you can ignore this email.</p>
          <hr>
          ${getEmailFooterHtml()}
        `,
      };

      await transporter.sendMail(mailOptions);
    }

    res.status(200).json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    console.error('Forgot password email error:', error.message);
    if (error.message.includes('Invalid login') || error.message.includes('BadCredentials')) {
      return res.status(500).json({
        success: false,
        message: 'Email service configuration error. Please contact support.',
      });
    }
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Reset password with OTP
// @route   POST /api/auth/reset-password
// @access  Public
exports.resetPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '')
      .toLowerCase()
      .trim();
    const { otp, password, confirmPassword } = req.body;

    if (!email || otp === undefined || otp === null || String(otp).trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and reset code',
      });
    }

    if (!password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide and confirm your new password',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters',
      });
    }

    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain uppercase, lowercase, and number',
      });
    }

    const stored = otpStore[email];
    if (!stored || stored.type !== 'password_reset') {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset request. Request a new code.',
      });
    }

    if (new Date() > stored.expiresAt) {
      delete otpStore[email];
      return res.status(400).json({
        success: false,
        message: 'Reset code has expired. Request a new code.',
      });
    }

    if (String(stored.otp) !== String(otp).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reset code. Please try again.',
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      delete otpStore[email];
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset request. Request a new code.',
      });
    }

    user.password = password;
    await user.save();
    delete otpStore[email];

    res.status(200).json({
      success: true,
      message: 'Password updated successfully. You can sign in now.',
    });
  } catch (error) {
    return handleAuthWriteError(res, error);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    // Check for user (include password since it's selected: false by default)
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Check password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Generate token
    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id.toString(),
        uuid: user.uuid || user.userId,
        userId: user.userId || user.uuid,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res) => {
  try {
    const { fullName, email, phone, street, city, state, pincode, country } = req.body;

    // Validation
    if (!fullName || !email) {
      return res.status(400).json({
        success: false,
        message: 'Full name and email are required',
      });
    }

    // Check if email is being changed and if it already exists
    const existingUser = await User.findOne({ email, _id: { $ne: req.user.id } });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email is already in use',
      });
    }

    // Update user
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        fullName: fullName.trim(),
        email: email.toLowerCase().trim(),
        phone: phone || '',
        street: street || '',
        city: city || '',
        state: state || '',
        pincode: pincode || '',
        country: country || '',
        updatedAt: new Date(),
      },
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
