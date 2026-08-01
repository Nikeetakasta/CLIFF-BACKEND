const mongoose = require('mongoose');
const bcryptjs = require('bcryptjs');
const validator = require('validator');
const { applyUuidField, newUuid } = require('../utils/ids');
const { BCRYPT_SALT_ROUNDS, MIN_PASSWORD_LENGTH, USERNAME_REGEX } = require('../constants/auth');

const userSchema = new mongoose.Schema({
  userId: {
    type: String,
    trim: true,
    required: false,
    unique: true,
    sparse: true,
    immutable: true,
  },
  fullName: {
    type: String,
    required: [true, 'Please provide a full name'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
  },
  username: {
    type: String,
    required: [true, 'Please provide a username'],
    unique: true,
    lowercase: true,
    trim: true,
    minlength: [3, 'Username must be at least 3 characters'],
    maxlength: [30, 'Username must not exceed 30 characters'],
    match: [USERNAME_REGEX, 'Username can only contain letters, numbers, underscores, and hyphens'],
  },
  email: {
    type: String,
    required: [true, 'Please provide an email'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email'],
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: [MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`],
    select: false,
  },
  phone: { type: String, trim: true },
  street: { type: String, trim: true },
  city: { type: String, trim: true },
  state: { type: String, trim: true },
  pincode: { type: String, trim: true },
  country: { type: String, trim: true },
  isAdmin: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

applyUuidField(userSchema);

// Public userId stays aligned with uuid for new accounts.
userSchema.pre('validate', function assignUserId(next) {
  if (!this.uuid) {
    this.set('uuid', newUuid());
  }
  if (!this.userId) {
    this.set('userId', this.uuid);
  }
  next();
});

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  try {
    const salt = await bcryptjs.genSalt(BCRYPT_SALT_ROUNDS);
    this.password = await bcryptjs.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcryptjs.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
