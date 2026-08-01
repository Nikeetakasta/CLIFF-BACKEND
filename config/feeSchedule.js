/** Shared fee periods and submission categories for CLIFF 2026. */

const FEE_PERIODS = [
  {
    key: 'august',
    label: 'AUGUST 1-31',
    sortOrder: 1,
    startDate: new Date('2026-08-01T00:00:00+05:30'),
    endDate: new Date('2026-08-31T23:59:59+05:30'),
  },
  {
    key: 'september',
    label: 'SEPTEMBER 1-30',
    sortOrder: 2,
    startDate: new Date('2026-09-01T00:00:00+05:30'),
    endDate: new Date('2026-09-30T23:59:59+05:30'),
  },
  {
    key: 'october',
    label: 'OCTOBER 1-31',
    sortOrder: 3,
    startDate: new Date('2026-10-01T00:00:00+05:30'),
    endDate: new Date('2026-10-31T23:59:59+05:30'),
  },
  {
    key: 'november',
    label: 'NOVEMBER 1-30',
    sortOrder: 4,
    startDate: new Date('2026-11-01T00:00:00+05:30'),
    endDate: new Date('2026-11-30T23:59:59+05:30'),
  },
  {
    key: 'december',
    label: 'DECEMBER 1-5',
    sortOrder: 5,
    startDate: new Date('2026-12-01T00:00:00+05:30'),
    endDate: new Date('2026-12-05T23:59:59+05:30'),
  },
];

const FILM_CATEGORIES = [
  'INDIAN SHORT FILM (LIVE ACTION)',
  'INDIAN ANIMATED SHORT FILM',
  'INDIAN MINI-DOCUMENTARY',
  'INTERNATIONAL SHORT FILM (LIVE ACTION)',
  'INTERNATIONAL ANIMATED SHORT FILM',
  'INTERNATIONAL MINI-DOCUMENTARY',
];

const FEE_SEED_DATA = [
  {
    category: 'INDIAN SHORT FILM (LIVE ACTION)',
    section: 'Indian',
    awards: 5,
    sortOrder: 1,
    fees: { august: 2000, september: 2200, october: 2400, november: 2600, december: 3000 },
  },
  {
    category: 'INDIAN ANIMATED SHORT FILM',
    section: 'Indian',
    awards: 2,
    sortOrder: 2,
    fees: { august: 1500, september: 1600, october: 1700, november: 1800, december: 2000 },
  },
  {
    category: 'INDIAN MINI-DOCUMENTARY',
    section: 'Indian',
    awards: 2,
    sortOrder: 3,
    fees: { august: 1500, september: 1600, october: 1700, november: 1800, december: 2000 },
  },
  {
    category: 'INTERNATIONAL SHORT FILM (LIVE ACTION)',
    section: 'International',
    awards: 5,
    sortOrder: 4,
    fees: { august: 4000, september: 4400, october: 4800, november: 5600, december: 6000 },
  },
  {
    category: 'INTERNATIONAL ANIMATED SHORT FILM',
    section: 'International',
    awards: 2,
    sortOrder: 5,
    fees: { august: 3000, september: 3200, october: 3400, november: 3600, december: 4000 },
  },
  {
    category: 'INTERNATIONAL MINI-DOCUMENTARY',
    section: 'International',
    awards: 2,
    sortOrder: 6,
    fees: { august: 3000, september: 3200, october: 3400, november: 3600, december: 4000 },
  },
];

function toTime(value) {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : null;
}

/** Payment period for the submission date (falls back to first active). */
function getActivePeriod(_year, date = new Date(), periods = FEE_PERIODS) {
  const list = Array.isArray(periods) && periods.length > 0 ? periods : FEE_PERIODS;
  const active = list.filter((p) => p.isActive !== false);
  const now = date instanceof Date ? date : new Date(date);
  const nowTs = now.getTime();

  const dated = active.find((p) => {
    const start = toTime(p.startDate);
    const end = toTime(p.endDate);
    if (start == null || end == null) return false;
    return nowTs >= start && nowTs <= end;
  });
  if (dated) return dated;
  return active[0] || list[0] || null;
}

function feeAmountForPeriod(feeDoc, periodKey) {
  if (!feeDoc?.fees || !periodKey) return 0;
  const fees =
    feeDoc.fees instanceof Map
      ? Object.fromEntries(feeDoc.fees)
      : feeDoc.fees;
  const amount = Number(fees[periodKey]);
  return Number.isFinite(amount) ? amount : 0;
}

function inrToUsd(amountInr, rate) {
  const inr = Number(amountInr);
  const r = Number(rate);
  if (!Number.isFinite(inr) || !Number.isFinite(r) || r <= 0) return 0;
  return Math.round((inr / r) * 100) / 100;
}

function feesToPlainObject(fees) {
  if (!fees) return {};
  if (fees instanceof Map) return Object.fromEntries(fees);
  if (typeof fees.toObject === 'function') return fees.toObject();
  return { ...fees };
}

function serializeFee(fee) {
  if (!fee) return fee;
  const { withPublicId } = require('../utils/ids');
  const obj = withPublicId(fee);
  obj.fees = feesToPlainObject(obj.fees);
  return obj;
}

function mapLegacyCategory(category) {
  const value = String(category || '').trim();
  if (FILM_CATEGORIES.includes(value)) return value;
  const lower = value.toLowerCase();
  if (lower === 'international') return 'INTERNATIONAL SHORT FILM (LIVE ACTION)';
  if (lower === 'national') return 'INDIAN SHORT FILM (LIVE ACTION)';
  if (value === 'INDIAN SHORT ANIMATED FILM') return 'INDIAN ANIMATED SHORT FILM';
  if (value === 'INDIAN SHORT DOCUMENTARY FILM') return 'INDIAN MINI-DOCUMENTARY';
  if (value === 'INTERNATIONAL SHORT ANIMATED FILM') return 'INTERNATIONAL ANIMATED SHORT FILM';
  if (value === 'INTERNATIONAL SHORT DOCUMENTARY FILM') {
    return 'INTERNATIONAL MINI-DOCUMENTARY';
  }
  return value;
}

module.exports = {
  FEE_PERIODS,
  FILM_CATEGORIES,
  FEE_SEED_DATA,
  getActivePeriod,
  feeAmountForPeriod,
  inrToUsd,
  feesToPlainObject,
  serializeFee,
  mapLegacyCategory,
};
