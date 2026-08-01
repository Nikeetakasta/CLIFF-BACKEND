const mongoose = require('mongoose');
const { applyUuidField } = require('../utils/ids');
const { FEE_SECTIONS } = require('../constants/sections');

const submissionFeeSchema = new mongoose.Schema({
  category: {
    type: String,
    required: [true, 'Please provide submission category'],
    trim: true,
    unique: true,
  },
  section: {
    type: String,
    enum: FEE_SECTIONS,
    required: true,
  },
  awards: {
    type: Number,
    required: [true, 'Please provide awards count'],
    min: [0, 'Awards cannot be negative'],
  },
  /** Period key → amount (INR). Keys come from FeePeriod collection. */
  fees: {
    type: Map,
    of: Number,
    required: true,
  },
  sortOrder: {
    type: Number,
    default: 0,
  },
  isActive: {
    type: Boolean,
    default: true,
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

applyUuidField(submissionFeeSchema);

submissionFeeSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

submissionFeeSchema.pre('findOneAndUpdate', function (next) {
  this.set({ updatedAt: Date.now() });
  next();
});

module.exports = mongoose.model('SubmissionFee', submissionFeeSchema);
