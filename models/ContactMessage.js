const mongoose = require('mongoose');
const { applyUuidField, newUuid } = require('../utils/ids');

const contactMessageSchema = new mongoose.Schema({
  messageId: {
    type: String,
    trim: true,
    unique: true,
    sparse: true,
    immutable: true,
  },
  name: {
    type: String,
    required: [true, 'Please provide your name'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
  },
  email: {
    type: String,
    required: [true, 'Please provide your email'],
    lowercase: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
  },
  subject: {
    type: String,
    required: [true, 'Please provide a subject'],
    trim: true,
    minlength: [5, 'Subject must be at least 5 characters'],
    maxlength: [100, 'Subject cannot exceed 100 characters'],
  },
  message: {
    type: String,
    required: [true, 'Please provide a message'],
    trim: true,
    minlength: [10, 'Message must be at least 10 characters'],
    maxlength: [5000, 'Message cannot exceed 5000 characters'],
  },
  reply: {
    type: String,
    default: null,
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

applyUuidField(contactMessageSchema);

contactMessageSchema.pre('validate', function assignMessageId(next) {
  if (!this.uuid) {
    this.set('uuid', newUuid());
  }
  if (!this.messageId) {
    this.set('messageId', this.uuid);
  }
  next();
});

contactMessageSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

contactMessageSchema.pre('findOneAndUpdate', function (next) {
  this.set({ updatedAt: Date.now() });
  next();
});

module.exports = mongoose.model('ContactMessage', contactMessageSchema);
