const mongoose = require('mongoose');
const { applyUuidField } = require('../utils/ids');

const teamMemberSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [120, 'Name is too long'],
  },
  role: {
    type: String,
    required: [true, 'Role is required'],
    trim: true,
    maxlength: [160, 'Role is too long'],
  },
  bio: {
    type: String,
    required: [true, 'Bio is required'],
    trim: true,
    maxlength: [4000, 'Bio is too long'],
  },
  photoUrl: {
    type: String,
    required: [true, 'Photo URL is required'],
    trim: true,
  },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

applyUuidField(teamMemberSchema);

teamMemberSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('TeamMember', teamMemberSchema);
