const mongoose = require('mongoose');
const { applyUuidField } = require('../utils/ids');
const {
  PAYMENT_STATUSES,
  DEFAULT_PAYMENT_STATUS,
  DEFAULT_PAYMENT_PROVIDER,
} = require('../constants/statuses');

const paymentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  filmId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Film',
    index: true,
  },
  pendingToken: {
    type: String,
    trim: true,
    index: true,
  },
  feeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SubmissionFee',
  },
  category: {
    type: String,
    trim: true,
  },
  provider: {
    type: String,
    trim: true,
    default: DEFAULT_PAYMENT_PROVIDER,
  },
  razorpayOrderId: {
    type: String,
    trim: true,
    index: true,
  },
  razorpayPaymentId: {
    type: String,
    trim: true,
    sparse: true,
  },
  razorpaySignature: {
    type: String,
    trim: true,
  },
  amount: {
    type: Number,
    required: true,
    min: 0,
  },
  currency: {
    type: String,
    trim: true,
    default: 'INR',
  },
  status: {
    type: String,
    enum: PAYMENT_STATUSES,
    default: DEFAULT_PAYMENT_STATUS,
    index: true,
  },
  meta: {
    type: Object,
    default: {},
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

applyUuidField(paymentSchema);

paymentSchema.pre('validate', function validatePaymentTarget(next) {
  if (!this.filmId && !this.pendingToken) {
    this.invalidate('filmId', 'Either filmId or pendingToken is required');
  }
  next();
});

paymentSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Payment', paymentSchema);
