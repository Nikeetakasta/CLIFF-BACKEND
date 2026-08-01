const User = require('../models/User');
const Film = require('../models/Film');
const ContactMessage = require('../models/ContactMessage');
const Payment = require('../models/Payment');
const mongoose = require('mongoose');
const {
  notifyFilmStatusChange,
  notifyFilmSelection,
  resolveFilmOwnerId,
  normalizeStatus,
} = require('../services/filmStatusNotification');
const { isValidId, findByPublicId, findByPublicIdAndUpdate, withPublicId } = require('../utils/ids');
const { signToken } = require('../utils/jwt');
const { ACCEPTED_STATUS } = require('../constants/statuses');
const { ADMIN_RECENT_FILMS_LIMIT, ADMIN_PAYMENTS_LIMIT } = require('../constants/pagination');

function generateToken(id) {
  const idStr =
    id != null && typeof id.toString === 'function' ? id.toString() : String(id);
  return signToken({ id: idStr });
}

exports.adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    if (!user.isAdmin) {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    const token = generateToken(user._id);
    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id.toString(),
        uuid: user.uuid || user.userId,
        userId: user.userId || user.uuid,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        phone: user.phone || '',
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

function serializeAdminProfile(user) {
  if (!user) return null;
  return {
    id: user._id.toString(),
    uuid: user.uuid || user.userId,
    userId: user.userId || user.uuid,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    phone: user.phone || '',
    isAdmin: Boolean(user.isAdmin),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

const ADMIN_PROFILE_SELECT =
  'fullName username email phone isAdmin uuid userId createdAt updatedAt';

exports.getAdminProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select(ADMIN_PROFILE_SELECT);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(200).json({ success: true, data: serializeAdminProfile(user) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateAdminProfile = async (req, res) => {
  try {
    const { fullName, email, phone } = req.body || {};

    if (!fullName || !email) {
      return res.status(400).json({
        success: false,
        message: 'Full name and email are required',
      });
    }

    const nextEmail = String(email).toLowerCase().trim();
    const existingUser = await User.findOne({ email: nextEmail, _id: { $ne: req.user.id } });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email is already in use',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        fullName: String(fullName).trim(),
        email: nextEmail,
        phone: phone || '',
        updatedAt: new Date(),
      },
      { new: true, runValidators: true },
    ).select(ADMIN_PROFILE_SELECT);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: serializeAdminProfile(user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password, new password, and confirmation are required',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match',
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters',
      });
    }

    const user = await User.findById(req.user.id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const matches = await user.matchPassword(String(currentPassword));
    if (!matches) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    user.password = String(newPassword);
    user.updatedAt = new Date();
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStats = async (_req, res) => {
  const [users, films, contacts, payments] = await Promise.all([
    User.countDocuments(),
    Film.countDocuments(),
    ContactMessage.countDocuments(),
    Payment.countDocuments(),
  ]);

  const recentFilms = await Film.find()
    .sort({ createdAt: -1 })
    .limit(ADMIN_RECENT_FILMS_LIMIT)
    .select('_id uuid filmName submissionStatus createdAt category filmLanguage');

  res.json({
    success: true,
    data: {
      users,
      films,
      contacts,
      payments,
      recentFilms: recentFilms.map(withPublicId),
    },
  });
};

exports.listFilms = async (_req, res) => {
  const films = await Film.find().sort({ createdAt: -1 });
  res.json({ success: true, films: films.map(withPublicId) });
};

exports.updateFilmStatus = async (req, res) => {
  try {
    const submissionStatus = String(req.body?.submissionStatus || '').trim();
    if (!submissionStatus) {
      return res.status(400).json({ success: false, message: 'submissionStatus is required' });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid film id' });
    }

    const existing = await findByPublicId(Film, req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Film not found' });

    const previousStatus = existing.submissionStatus;
    const ownerId = await resolveFilmOwnerId(existing);

    const updatePayload = { submissionStatus, updatedAt: new Date() };
    if (ownerId && String(existing.userId || '') !== String(ownerId)) {
      updatePayload.userId = ownerId;
    }

    const film = await findByPublicIdAndUpdate(Film, req.params.id, updatePayload);

    try {
      await notifyFilmStatusChange(film, previousStatus, submissionStatus, ownerId);
    } catch (notifyErr) {
      console.error('Film status notification failed:', notifyErr.message);
    }

    res.json({ success: true, film: withPublicId(film) });
  } catch (err) {
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ success: false, message: 'Invalid film id' });
    }
    if (err instanceof mongoose.Error.ValidationError) {
      const first = Object.values(err.errors || {})[0];
      const msg =
        first && typeof first.message === 'string' ? first.message : err.message || 'Validation failed';
      return res.status(400).json({ success: false, message: msg });
    }
    res.status(500).json({ success: false, message: err.message || 'Could not update status' });
  }
};

exports.sendFilmSelectionNotification = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid film id' });
    }

    const film = await findByPublicId(Film, req.params.id);
    if (!film) return res.status(404).json({ success: false, message: 'Film not found' });

    if (normalizeStatus(film.submissionStatus) !== ACCEPTED_STATUS) {
      return res.status(400).json({
        success: false,
        message: 'Set submission status to Accepted before sending the selection notification.',
      });
    }

    const ownerId = await resolveFilmOwnerId(film);
    if (!ownerId) {
      return res.status(404).json({
        success: false,
        message:
          'No registered account found for this submission. The filmmaker must sign up with the same email as on the form.',
      });
    }

    if (String(film.userId || '') !== String(ownerId)) {
      await Film.findByIdAndUpdate(film._id, { userId: ownerId, updatedAt: new Date() });
    }

    const result = await notifyFilmSelection(film, ownerId);
    if (!result.ok) {
      return res.status(400).json({ success: false, message: 'Could not send notification' });
    }

    res.json({
      success: true,
      message: 'Selection notification sent to the filmmaker.',
      notification: result.notification,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Could not send notification' });
  }
};

exports.listUsers = async (_req, res) => {
  const users = await User.find()
    .sort({ createdAt: -1 })
    .select('_id uuid userId fullName email username isAdmin createdAt updatedAt');
  res.json({ success: true, users: users.map(withPublicId) });
};

exports.listContacts = async (_req, res) => {
  const messages = await ContactMessage.find()
    .sort({ createdAt: -1 })
    .select('_id uuid messageId name email subject message reply createdAt updatedAt');
  res.json({ success: true, messages: messages.map(withPublicId) });
};

exports.listPayments = async (_req, res) => {
  const payments = await Payment.find().sort({ createdAt: -1 }).limit(ADMIN_PAYMENTS_LIMIT);
  res.json({ success: true, payments: payments.map(withPublicId) });
};

