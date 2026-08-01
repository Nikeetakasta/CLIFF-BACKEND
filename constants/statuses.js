/** Submission status values (Film.submissionStatus). Keep in sync with Mongoose enums. */
const SUBMISSION_STATUSES = Object.freeze([
  'Submitted',
  'Under Review',
  'Accepted',
  'Rejected',
]);

const DEFAULT_SUBMISSION_STATUS = 'Submitted';
const ACCEPTED_STATUS = 'Accepted';
const REJECTED_STATUS = 'Rejected';
const UNDER_REVIEW_STATUS = 'Under Review';

/** Statuses that trigger in-app notifications on change. */
const NOTIFY_SUBMISSION_STATUSES = Object.freeze([
  ACCEPTED_STATUS,
  REJECTED_STATUS,
  UNDER_REVIEW_STATUS,
]);

/** Statuses that lock filmmaker edits. */
const LOCKED_SUBMISSION_STATUSES = Object.freeze([ACCEPTED_STATUS]);

/** Film paymentStatus */
const FILM_PAYMENT_STATUSES = Object.freeze(['pending', 'paid']);
const DEFAULT_FILM_PAYMENT_STATUS = 'pending';

/** Payment.status */
const PAYMENT_STATUSES = Object.freeze(['pending', 'paid', 'failed']);
const DEFAULT_PAYMENT_STATUS = 'pending';
const DEFAULT_PAYMENT_PROVIDER = 'razorpay';

/** Notification.type */
const NOTIFICATION_TYPES = Object.freeze(['film_status']);
const DEFAULT_NOTIFICATION_TYPE = 'film_status';

module.exports = {
  SUBMISSION_STATUSES,
  DEFAULT_SUBMISSION_STATUS,
  ACCEPTED_STATUS,
  REJECTED_STATUS,
  UNDER_REVIEW_STATUS,
  NOTIFY_SUBMISSION_STATUSES,
  LOCKED_SUBMISSION_STATUSES,
  FILM_PAYMENT_STATUSES,
  DEFAULT_FILM_PAYMENT_STATUS,
  PAYMENT_STATUSES,
  DEFAULT_PAYMENT_STATUS,
  DEFAULT_PAYMENT_PROVIDER,
  NOTIFICATION_TYPES,
  DEFAULT_NOTIFICATION_TYPE,
};
