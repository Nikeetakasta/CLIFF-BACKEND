const mongoose = require('mongoose');
const { applyUuidField } = require('../utils/ids');
const { NOTIFICATION_TYPES, DEFAULT_NOTIFICATION_TYPE } = require('../constants/statuses');

const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  type: {
    type: String,
    enum: NOTIFICATION_TYPES,
    default: DEFAULT_NOTIFICATION_TYPE,
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  message: {
    type: String,
    required: true,
    trim: true,
  },
  filmId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Film',
  },
  meta: {
    submissionStatus: String,
    previousStatus: String,
    filmName: String,
    selectionNotification: Boolean,
  },
  read: {
    type: Boolean,
    default: false,
    index: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

applyUuidField(notificationSchema);

module.exports = mongoose.model('Notification', notificationSchema);
