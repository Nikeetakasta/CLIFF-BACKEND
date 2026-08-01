const { getUsdInrRate } = require('./env');
const { DEFAULT_USD_INR_RATE } = require('../constants/auth');

/** Central festival configuration for backend emails, payments, and validation. */
const FESTIVAL = {
  name: 'Creative Life International Film Festival',
  shortName: 'CLIFF',
  year: 2026,
  label: 'CLIFF 2026',
  referencePrefix: 'CLIFF-2026',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  /** INR per 1 USD for display/charge conversion when paying in USD. */
  usdInrRate: getUsdInrRate(DEFAULT_USD_INR_RATE),
  maxRuntimeMinutes: 60,
  defaultCategory: 'INDIAN SHORT FILM (LIVE ACTION)',
};

module.exports = { FESTIVAL };
