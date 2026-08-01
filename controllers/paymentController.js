const crypto = require('crypto');
const Film = require('../models/Film');
const Payment = require('../models/Payment');
const SubmissionFee = require('../models/SubmissionFee');
const User = require('../models/User');
const { buildOwnerFilmQuery } = require('../utils/filmOwnerQuery');
const { createFilmFromSubmissionData } = require('../utils/submissionHelpers');
const {
  readPendingSubmission,
  movePendingFilesToFinalLocation,
  deletePendingSubmission,
} = require('../utils/pendingSubmissionStore');
const {
  sendPaymentConfirmationEmail,
  buildReferenceNumber,
} = require('../services/paymentConfirmationEmail');
const { FESTIVAL } = require('../config/festival');
const {
  getActivePeriod,
  feeAmountForPeriod,
  inrToUsd,
  mapLegacyCategory,
} = require('../config/feeSchedule');
const { isValidId, findByPublicId, withPublicId } = require('../utils/ids');
const { loadActivePeriods } = require('../utils/loadActivePeriods');
const { getRazorpayKeys } = require('../config/env');

async function resolveFeeAmount(fee) {
  const periods = await loadActivePeriods();
  const period = getActivePeriod(FESTIVAL.year, new Date(), periods);
  if (!period) {
    return { amountInr: 0, period: null, reason: 'no_open_period' };
  }
  const amountInr = feeAmountForPeriod(fee, period.key);
  return { amountInr, period, reason: amountInr > 0 ? null : 'invalid_amount' };
}

function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  const body = `${orderId}|${paymentId}`;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return expected === signature;
}

function resolvePendingToken(body) {
  return String(body?.pendingToken || body?.pendingSubmissionId || '').trim();
}

async function sendConfirmationIfNeeded({ payment, film, userId, referenceNumber }) {
  if (!film || payment.meta?.emailConfirmationSent) {
    return { sent: false, reason: payment.meta?.emailConfirmationSent ? 'already_sent' : 'no_film' };
  }

  const [user, fee] = await Promise.all([
    User.findById(userId).select('fullName email phone'),
    payment.feeId ? SubmissionFee.findById(payment.feeId) : null,
  ]);

  try {
    return await sendPaymentConfirmationEmail({
      payment,
      film,
      user,
      fee,
      referenceNumber,
    });
  } catch (emailErr) {
    console.error('Payment confirmation email failed:', emailErr.message);
    return { sent: false, reason: 'send_failed', error: emailErr.message };
  }
}

exports.createOrder = async (req, res) => {
  try {
    const keys = getRazorpayKeys();
    if (!keys) {
      return res.status(503).json({
        success: false,
        message: 'Payment gateway is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the server .env.',
      });
    }

    const { filmId, feeId, category } = req.body || {};
    const pendingToken = resolvePendingToken(req.body);

    if ((!filmId || !isValidId(filmId)) && !pendingToken) {
      return res.status(400).json({
        success: false,
        message: 'Valid filmId or pendingToken is required',
      });
    }
    if (!feeId || !isValidId(feeId)) {
      return res.status(400).json({ success: false, message: 'Valid feeId is required' });
    }

    let film = null;
    let pending = null;
    let resolvedCategory = category;
    let filmNameForOrder = '';

    if (pendingToken) {
      pending = readPendingSubmission(req.user.id, pendingToken);
      if (!pending) {
        return res.status(404).json({ success: false, message: 'Pending submission not found' });
      }

      const existingFilm = await Film.findOne({ userId: req.user.id }).select('_id paymentStatus');
      if (existingFilm) {
        return res.status(400).json({
          success: false,
          message: 'Submission fee already paid for this account.',
        });
      }

      resolvedCategory = mapLegacyCategory(category || pending.category || FESTIVAL.defaultCategory);
      filmNameForOrder = pending.filmName;
    } else {
      const ownerQuery = await buildOwnerFilmQuery(req.user.id);
      film = await findByPublicId(Film, filmId);
      if (!film || !(await Film.exists({ _id: film._id, ...ownerQuery }))) {
        return res.status(404).json({ success: false, message: 'Film not found' });
      }

      if (film.paymentStatus === 'paid') {
        return res.status(400).json({
          success: false,
          message: 'Submission fee already paid for this film.',
        });
      }

      resolvedCategory = mapLegacyCategory(category || film.category || FESTIVAL.defaultCategory);
      filmNameForOrder = film.filmName;
    }

    let fee = await findByPublicId(SubmissionFee, feeId);
    if ((!fee || !fee.isActive) && resolvedCategory) {
      fee = await SubmissionFee.findOne({ category: resolvedCategory, isActive: true });
    }
    if (!fee || !fee.isActive) {
      return res.status(404).json({ success: false, message: 'Submission fee category not found' });
    }

    // Prefer matching category doc when feeId points at a mismatched row
    if (fee.category !== resolvedCategory) {
      const byCategory = await SubmissionFee.findOne({
        category: resolvedCategory,
        isActive: true,
      });
      if (byCategory) fee = byCategory;
    }

    const { amountInr, period, reason } = await resolveFeeAmount(fee);
    if (reason === 'no_open_period') {
      return res.status(400).json({
        success: false,
        message: 'No submission fee period is open right now',
      });
    }
    if (!amountInr || amountInr <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid fee amount' });
    }

    const requestedCurrency =
      String(req.body.currency || '').trim().toUpperCase() === 'USD' ? 'USD' : 'INR';
    const usdInrRate = FESTIVAL.usdInrRate;
    const amountUsd = inrToUsd(amountInr, usdInrRate);
    const chargeAmount = requestedCurrency === 'USD' ? amountUsd : amountInr;
    const amountMinor = Math.round(Number(chargeAmount) * 100);
    if (!amountMinor || amountMinor <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid fee amount for selected currency' });
    }

    const Razorpay = require('razorpay');
    const razorpay = new Razorpay({ key_id: keys.keyId, key_secret: keys.keySecret });

    const receiptRef = pendingToken || filmId;
    const receipt = `cliff_${String(receiptRef).slice(-8)}_${Date.now()}`;
    const order = await razorpay.orders.create({
      amount: amountMinor,
      currency: requestedCurrency,
      receipt,
      notes: {
        filmId: film?._id?.toString() || '',
        pendingToken: pendingToken || '',
        userId: req.user.id,
        category: resolvedCategory,
        filmName: filmNameForOrder,
        period: period.label,
        amountInr: String(amountInr),
        amountUsd: String(amountUsd),
      },
    });

    const payment = await Payment.create({
      userId: req.user.id,
      filmId: film?._id || undefined,
      pendingToken: pendingToken || undefined,
      feeId: fee._id,
      category: resolvedCategory,
      provider: 'razorpay',
      razorpayOrderId: order.id,
      amount: chargeAmount,
      currency: requestedCurrency,
      status: 'pending',
      meta: {
        period: period.label,
        receipt,
        amountInr,
        amountUsd,
        usdInrRate,
      },
    });

    const user = await User.findById(req.user.id).select('fullName email phone');

    res.status(201).json({
      success: true,
      keyId: keys.keyId,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
      paymentId: payment._id,
      amount: chargeAmount,
      amountInr,
      amountUsd,
      currency: requestedCurrency,
      usdInrRate,
      period: period.label,
      prefill: {
        name: user?.fullName || '',
        email: user?.email || '',
        contact: user?.phone || '',
      },
      description: `${FESTIVAL.label} — ${filmNameForOrder} (${resolvedCategory})`,
    });
  } catch (err) {
    console.error('createOrder error:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Could not create payment order',
    });
  }
};

exports.verifyPayment = async (req, res) => {
  try {
    const keys = getRazorpayKeys();
    if (!keys) {
      return res.status(503).json({
        success: false,
        message: 'Payment gateway is not configured.',
      });
    }

    const {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
      filmId,
    } = req.body || {};
    const pendingToken = resolvePendingToken(req.body);

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({
        success: false,
        message: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required',
      });
    }

    if (!verifyRazorpaySignature(orderId, paymentId, signature, keys.keySecret)) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed. Invalid signature.',
      });
    }

    const payment = await Payment.findOne({
      razorpayOrderId: orderId,
      userId: req.user.id,
    });

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    if (payment.status === 'paid') {
      let referenceNumber =
        payment.meta?.referenceNumber || buildReferenceNumber(payment);
      const film = payment.filmId ? await Film.findById(payment.filmId) : null;
      if (film?.referenceNumber) {
        referenceNumber = film.referenceNumber;
      }
      const emailResult = await sendConfirmationIfNeeded({
        payment,
        film,
        userId: req.user.id,
        referenceNumber,
      });
      return res.json({
        success: true,
        message: emailResult.sent
          ? 'Payment already confirmed. A confirmation email with your reference number has been sent.'
          : 'Payment already confirmed',
        payment,
        filmId: payment.filmId,
        referenceNumber,
        emailSent: emailResult.sent,
      });
    }

    if (filmId && payment.filmId && payment.filmId.toString() !== String(filmId)) {
      return res.status(400).json({ success: false, message: 'Film does not match payment order' });
    }
    if (
      pendingToken &&
      payment.pendingToken &&
      payment.pendingToken !== pendingToken
    ) {
      return res.status(400).json({ success: false, message: 'Submission does not match payment order' });
    }

    payment.status = 'paid';
    payment.razorpayPaymentId = paymentId;
    payment.razorpaySignature = signature;

    let film = null;
    if (payment.pendingToken && !payment.filmId) {
      const pending = readPendingSubmission(req.user.id, payment.pendingToken);
      if (!pending) {
        return res.status(404).json({ success: false, message: 'Pending submission not found' });
      }

      try {
        const finalData = movePendingFilesToFinalLocation(
          req.user.id,
          payment.pendingToken,
          pending,
        );
        film = await createFilmFromSubmissionData(finalData, req.user.id);
      } catch (createErr) {
        const status = createErr.statusCode || 500;
        return res.status(status).json({
          success: false,
          message: createErr.message || 'Could not save film submission',
        });
      }

      payment.filmId = film._id;
      deletePendingSubmission(req.user.id, payment.pendingToken);
    } else if (payment.filmId) {
      film = await Film.findById(payment.filmId);
    }

    await payment.save();

    const referenceNumber = buildReferenceNumber(payment);
    payment.meta = { ...(payment.meta || {}), referenceNumber };
    await payment.save();

    if (film && payment.filmId) {
      film = await Film.findByIdAndUpdate(
        payment.filmId,
        { referenceNumber, paymentStatus: 'paid', updatedAt: new Date() },
        { new: true },
      );
    }

    const emailResult = await sendConfirmationIfNeeded({
      payment,
      film,
      userId: req.user.id,
      referenceNumber,
    });

    res.json({
      success: true,
      message: emailResult.sent
        ? 'Payment successful. Your submission is complete. A confirmation email with your reference number has been sent.'
        : 'Payment successful. Your submission is complete.',
      payment,
      filmId: payment.filmId,
      referenceNumber,
      film,
      emailSent: emailResult.sent,
    });
  } catch (err) {
    console.error('verifyPayment error:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Could not verify payment',
    });
  }
};

exports.getPendingPaymentStatus = async (req, res) => {
  try {
    const pendingToken = String(req.params.pendingSubmissionId || '').trim();
    if (!pendingToken) {
      return res.status(400).json({ success: false, message: 'Invalid pending submission token' });
    }

    const pending = readPendingSubmission(req.user.id, pendingToken);
    if (!pending) {
      return res.status(404).json({ success: false, message: 'Pending submission not found' });
    }

    const latestPayment = await Payment.findOne({
      pendingToken,
      userId: req.user.id,
    })
      .sort({ createdAt: -1 })
      .select('status amount currency razorpayOrderId createdAt filmId');

    if (latestPayment?.status === 'paid' && latestPayment.filmId) {
      return res.json({
        success: true,
        pending: { filmName: pending.filmName, category: pending.category },
        payment: latestPayment,
        film: { _id: latestPayment.filmId, paymentStatus: 'paid' },
      });
    }

    res.json({
      success: true,
      pending: { filmName: pending.filmName, category: pending.category },
      payment: latestPayment,
      film: { paymentStatus: 'pending', category: pending.category },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Could not load payment status' });
  }
};

exports.getPaymentStatus = async (req, res) => {
  try {
    if (!isValidId(req.params.filmId)) {
      return res.status(400).json({ success: false, message: 'Invalid film id' });
    }

    const ownerQuery = await buildOwnerFilmQuery(req.user.id);
    const filmDoc = await findByPublicId(Film, req.params.filmId);
    const film =
      filmDoc &&
      (await Film.findOne({ _id: filmDoc._id, ...ownerQuery }).select(
        'filmName paymentStatus submissionStatus category referenceNumber uuid',
      ));
    if (!film) {
      return res.status(404).json({ success: false, message: 'Film not found' });
    }

    const latestPayment = await Payment.findOne({ filmId: film._id, userId: req.user.id })
      .sort({ createdAt: -1 })
      .select('status amount currency razorpayOrderId createdAt uuid');

    res.json({
      success: true,
      film: withPublicId(film),
      payment: latestPayment ? withPublicId(latestPayment) : null,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Could not load payment status' });
  }
};
