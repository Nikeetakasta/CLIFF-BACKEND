const mongoose = require('mongoose');
const { applyUuidField } = require('../utils/ids');

const feePeriodSchema = new mongoose.Schema({
  key: {
    type: String,
    required: [true, 'Period key is required'],
    unique: true,
    trim: true,
    lowercase: true,
  },
  label: {
    type: String,
    required: [true, 'Period label is required'],
    trim: true,
  },
  sortOrder: { type: Number, default: 0 },
  /** Inclusive calendar range for fee-by-submission-date (optional). */
  startDate: { type: Date },
  endDate: { type: Date },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

applyUuidField(feePeriodSchema);

feePeriodSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('FeePeriod', feePeriodSchema);
