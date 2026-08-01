const Payment = require('../models/Payment');
const { transporter, getFromAddress } = require('../utils/emailTransporter');
const { CONTACT_INFO, getEmailFooterHtml } = require('../utils/contactInfo');
const { FESTIVAL } = require('../config/festival');
const { DEFAULT_SUBMISSION_STATUS } = require('../constants/statuses');

function formatMoney(amount, currency = 'INR') {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  if (String(currency).toUpperCase() === 'USD') {
    return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `₹${n.toLocaleString('en-IN')}`;
}

function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: FESTIVAL.timezone,
  });
}

function buildReferenceNumber(payment) {
  const shortId = payment._id.toString().slice(-8).toUpperCase();
  return `${FESTIVAL.referencePrefix}-${shortId}`;
}

function resolveReferenceNumber({ referenceNumber, film, payment }) {
  const explicit = String(referenceNumber || '').trim();
  if (explicit) return explicit;
  const onFilm = String(film?.referenceNumber || '').trim();
  if (onFilm) return onFilm;
  const inMeta = String(payment?.meta?.referenceNumber || '').trim();
  if (inMeta) return inMeta;
  return buildReferenceNumber(payment);
}

function buildEmailHtml({
  referenceNumber,
  payment,
  film,
  user,
  fee,
}) {
  const period = payment.meta?.period || fee?.category || '—';
  const receipt = payment.meta?.receipt || '—';
  const submitterName = film?.submitter?.name || user?.fullName || '—';
  const submitterEmail = film?.submitter?.email || user?.email || '—';
  const currency = payment.currency || FESTIVAL.currency;

  const rows = [
    ['Reference Number', referenceNumber],
    ['Receipt', receipt],
    ['Film Title', film?.filmName || '—'],
    ['Category', payment.category || film?.category || '—'],
    ['Submission Period', period],
    ['Awardee Attached', film?.awardeeAttached || '—'],
    ['Amount Paid', formatMoney(payment.amount, currency)],
    ['Currency', currency],
    ['Payment Date', formatDate(payment.updatedAt || payment.createdAt)],
    ['Razorpay Order ID', payment.razorpayOrderId || '—'],
    ['Razorpay Payment ID', payment.razorpayPaymentId || '—'],
    ['Submitter', submitterName],
    ['Submitter Email', submitterEmail],
    ['Submission Status', film?.submissionStatus || DEFAULT_SUBMISSION_STATUS],
    ['Payment Status', 'Paid'],
  ];

  const tableRows = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #eee;color:#666;font-size:14px;width:40%;">${label}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #eee;color:#111;font-size:14px;font-weight:600;">${value}</td>
        </tr>`,
    )
    .join('');

  return `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#111;">
      <div style="background:#111;color:#fff;padding:24px;text-align:center;">
        <h1 style="margin:0;font-size:22px;">${FESTIVAL.label}</h1>
        <p style="margin:8px 0 0;color:#f87171;font-size:14px;">Submission Receipt</p>
      </div>
      <div style="padding:24px;background:#fafafa;">
        <p style="font-size:18px;font-weight:700;line-height:1.5;margin:0 0 12px;">THANK YOU FOR YOUR SUBMISSION</p>
        <p style="font-size:15px;line-height:1.6;">Your film submission and payment have been recorded successfully. A receipt is included below.</p>
        <p style="font-size:15px;line-height:1.6;margin-top:16px;">
          Please save your <strong>reference number</strong> for future correspondence:
          <span style="display:inline-block;margin-top:8px;padding:8px 12px;background:#fff;border:2px solid #dc2626;border-radius:6px;font-size:16px;font-weight:bold;color:#dc2626;">${referenceNumber}</span>
        </p>
        <table style="width:100%;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden;margin-top:24px;">
          ${tableRows}
        </table>
        <p style="font-size:13px;color:#666;margin-top:24px;line-height:1.6;">
          You can view your submission anytime from <strong>My Submissions</strong> on the ${FESTIVAL.shortName} website.
          If you have questions, reply to this email or contact us at
          <a href="tel:${CONTACT_INFO.phoneTel}" style="color:#666;">${CONTACT_INFO.phone}</a>.
        </p>
      </div>
      ${getEmailFooterHtml()}
    </div>
  `;
}

function resolveRecipients(user, film) {
  const emails = new Set();
  const userEmail = user?.email?.trim();
  const submitterEmail = film?.submitter?.email?.trim();

  if (userEmail) emails.add(userEmail.toLowerCase());
  if (submitterEmail) emails.add(submitterEmail.toLowerCase());

  return [...emails];
}

/**
 * Send payment confirmation email with reference number and payment details.
 * Idempotent: skips if confirmation was already sent for this payment.
 */
async function sendPaymentConfirmationEmail({ payment, film, user, fee, referenceNumber }) {
  if (!payment || payment.status !== 'paid') return { sent: false, reason: 'not_paid' };
  if (payment.meta?.emailConfirmationSent) return { sent: false, reason: 'already_sent' };

  const recipients = resolveRecipients(user, film);
  if (!recipients.length) {
    console.warn(`[payment-email] No recipient for payment ${payment._id}`);
    return { sent: false, reason: 'no_recipient' };
  }

  const resolvedReference = resolveReferenceNumber({ referenceNumber, film, payment });
  const html = buildEmailHtml({
    referenceNumber: resolvedReference,
    payment,
    film,
    user,
    fee,
  });
  const filmName = film?.filmName || 'your film';

  await transporter.sendMail({
    from: getFromAddress(),
    to: recipients.join(', '),
    subject: `${FESTIVAL.label} Submission Receipt — Ref ${resolvedReference} — ${filmName}`,
    html,
    text: [
      `${FESTIVAL.label} — Submission Receipt`,
      '',
      'THANK YOU FOR YOUR SUBMISSION',
      '',
      `YOUR REFERENCE NUMBER: ${resolvedReference}`,
      '',
      'Please save this reference number for all future correspondence about your submission.',
      '',
      `Film: ${filmName}`,
      `Category: ${payment.category || film?.category || '—'}`,
      `Awardee Attached: ${film?.awardeeAttached || '—'}`,
      `Amount Paid: ${formatMoney(payment.amount, payment.currency || FESTIVAL.currency)}`,
      `Currency: ${payment.currency || FESTIVAL.currency}`,
      `Payment Date: ${formatDate(payment.updatedAt || payment.createdAt)}`,
      `Razorpay Payment ID: ${payment.razorpayPaymentId || '—'}`,
      `Razorpay Order ID: ${payment.razorpayOrderId || '—'}`,
      `Receipt: ${payment.meta?.receipt || '—'}`,
      '',
      `You can view your submission anytime from My Submissions on the ${FESTIVAL.shortName} website.`,
      '',
      `Phone: ${CONTACT_INFO.phone}`,
      `Email: ${CONTACT_INFO.email}`,
    ].join('\n'),
  });

  await Payment.findByIdAndUpdate(payment._id, {
    $set: {
      'meta.emailConfirmationSent': true,
      'meta.emailConfirmationSentAt': new Date(),
      'meta.referenceNumber': resolvedReference,
    },
  });

  console.log(
    `[payment-email] Confirmation sent to ${recipients.join(', ')} (ref ${resolvedReference})`,
  );
  return { sent: true, referenceNumber: resolvedReference, recipients };
}

module.exports = {
  sendPaymentConfirmationEmail,
  buildReferenceNumber,
};
