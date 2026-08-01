const FeePeriod = require('../models/FeePeriod');
const { FEE_PERIODS } = require('../config/feeSchedule');

function withPeriodDates(period) {
  const fromSeed = FEE_PERIODS.find((p) => p.key === period.key);
  return {
    key: period.key,
    label: period.label,
    sortOrder: period.sortOrder,
    isActive: period.isActive !== false,
    startDate: period.startDate || fromSeed?.startDate || null,
    endDate: period.endDate || fromSeed?.endDate || null,
  };
}

async function loadActivePeriods() {
  const periods = await FeePeriod.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 });
  if (periods.length > 0) {
    return periods.map((p) => withPeriodDates(p));
  }
  return FEE_PERIODS.map((p) => withPeriodDates(p));
}

module.exports = {
  withPeriodDates,
  loadActivePeriods,
};
