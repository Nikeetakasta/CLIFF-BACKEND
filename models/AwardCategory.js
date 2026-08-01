const mongoose = require('mongoose');
const { applyUuidField } = require('../utils/ids');
const { FEE_SECTIONS } = require('../constants/sections');

const awardCategorySchema = new mongoose.Schema({
  category: {
    type: String,
    required: [true, 'Category name is required'],
    unique: true,
    trim: true,
  },
  section: {
    type: String,
    enum: FEE_SECTIONS,
    required: [true, 'Section is required'],
  },
  officialSelections: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
  },
  /** Nested award titles shown on Schedule; awards count = length. */
  awardTitles: {
    type: [String],
    default: [],
  },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

applyUuidField(awardCategorySchema);

awardCategorySchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('AwardCategory', awardCategorySchema);
