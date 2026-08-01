const User = require('../models/User');
const Notification = require('../models/Notification');
const { FESTIVAL } = require('../config/festival');
const { isValidId, normalizeId } = require('../utils/ids');
const {
  ACCEPTED_STATUS,
  REJECTED_STATUS,
  UNDER_REVIEW_STATUS,
  DEFAULT_SUBMISSION_STATUS,
  NOTIFY_SUBMISSION_STATUSES,
} = require('../constants/statuses');

const NOTIFY_STATUSES = new Set(NOTIFY_SUBMISSION_STATUSES);

const STATUS_COPY = {
  [ACCEPTED_STATUS]: {
    title: 'Film approved',
    message: (filmName) =>
      `Congratulations! Your film "${filmName}" has been approved and accepted for the festival.`,
  },
  [REJECTED_STATUS]: {
    title: 'Submission update',
    message: (filmName) =>
      `Your film "${filmName}" was not accepted at this time. You can review details in My Submissions.`,
  },
  [UNDER_REVIEW_STATUS]: {
    title: 'Submission under review',
    message: (filmName) => `Your film "${filmName}" is now under review by our team.`,
  },
  [DEFAULT_SUBMISSION_STATUS]: {
    title: 'Submission update',
    message: (filmName) =>
      `Your film "${filmName}" status has been updated to ${DEFAULT_SUBMISSION_STATUS}.`,
  },
};

function normalizeStatus(status) {
  return String(status || '').trim();
}

/**
 * Resolve the account that should receive notifications (Mongo _id).
 * Falls back to submitter email when userId is missing or points to a deleted user.
 */
async function resolveFilmOwnerId(film) {
  if (!film) return null;

  const filmUserId = normalizeId(film.userId);
  if (filmUserId && isValidId(filmUserId)) {
    const byId = await User.findById(filmUserId).select('_id');
    if (byId) return byId._id;
  }

  const email = film.submitter?.email?.toLowerCase?.()?.trim();
  if (!email) return null;

  const byEmail = await User.findOne({ email }).select('_id');
  return byEmail?._id ?? null;
}

async function shouldCreateNotification(filmId, ownerId, previousStatus, newStatus) {
  const prev = normalizeStatus(previousStatus);
  const next = normalizeStatus(newStatus);
  if (prev !== next) return true;
  if (!NOTIFY_STATUSES.has(next)) return false;

  const alreadySent = await Notification.exists({
    filmId,
    userId: ownerId,
    'meta.submissionStatus': next,
  });
  return !alreadySent;
}

/** Move notifications for this film onto the resolved owner (e.g. after user re-registration). */
async function repairFilmNotifications(filmId, ownerId) {
  await Notification.updateMany({ filmId }, { $set: { userId: ownerId } });
}

/**
 * Create an in-app notification for the film owner when admin changes submission status.
 */
async function notifyFilmStatusChange(film, previousStatus, newStatus, ownerIdOverride) {
  const nextStatus = normalizeStatus(newStatus);
  const prevStatus = normalizeStatus(previousStatus);
  if (!film?._id || !nextStatus) return null;

  const ownerId = ownerIdOverride ?? (await resolveFilmOwnerId(film));
  if (!ownerId) {
    console.warn(
      `[notifications] No account for film ${film._id} (userId=${film.userId}, submitter=${film.submitter?.email})`,
    );
    return null;
  }

  await repairFilmNotifications(film._id, ownerId);

  const shouldNotify = await shouldCreateNotification(film._id, ownerId, prevStatus, nextStatus);
  if (!shouldNotify) return null;

  const filmName = film.filmName || 'Your film';
  const copy = STATUS_COPY[nextStatus];
  const title = copy?.title ?? `Submission update: ${nextStatus}`;
  const message = copy?.message
    ? copy.message(filmName)
    : `Your film "${filmName}" status changed to ${nextStatus}.`;

  return Notification.create({
    userId: ownerId,
    type: 'film_status',
    title,
    message,
    filmId: film._id,
    meta: {
      submissionStatus: nextStatus,
      previousStatus: prevStatus,
      filmName,
    },
  });
}

/**
 * Admin-triggered selection notice — always creates a new in-app notification.
 */
async function notifyFilmSelection(film, ownerIdOverride) {
  if (!film?._id) return { ok: false, reason: 'no_film' };

  const ownerId = ownerIdOverride ?? (await resolveFilmOwnerId(film));
  if (!ownerId) {
    return { ok: false, reason: 'no_user' };
  }

  await repairFilmNotifications(film._id, ownerId);

  const filmName = film.filmName || 'Your film';
  const notification = await Notification.create({
    userId: ownerId,
    type: 'film_status',
    title: `Selected for ${FESTIVAL.shortName}`,
    message: `Congratulations! Your film "${filmName}" has been selected for the ${FESTIVAL.name}.`,
    filmId: film._id,
    meta: {
      submissionStatus: ACCEPTED_STATUS,
      filmName,
      selectionNotification: true,
    },
  });

  return { ok: true, notification };
}

module.exports = {
  notifyFilmStatusChange,
  notifyFilmSelection,
  resolveFilmOwnerId,
  normalizeStatus,
};
