const FeePeriod = require('../models/FeePeriod');
const SubmissionFee = require('../models/SubmissionFee');
const { FEE_PERIODS, feesToPlainObject } = require('../config/feeSchedule');
const {
  isValidId,
  findByPublicId,
  findByPublicIdAndUpdate,
  withPublicId,
} = require('../utils/ids');
const { parseIntField } = require('../utils/parseIntField');

function normalizeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

function serializePeriod(period) {
  if (!period) return period;
  return withPublicId(period);
}

exports.listPeriodsAdmin = async (req, res) => {
  try {
    const periods = await FeePeriod.find({}).sort({ sortOrder: 1, createdAt: 1 });
    res.status(200).json({
      success: true,
      count: periods.length,
      data: periods.map(serializePeriod),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching fee periods',
      error: error.message,
    });
  }
};

exports.createPeriod = async (req, res) => {
  try {
    const label = String(req.body.label || '').trim();
    const key = normalizeKey(label);
    const sortOrder = parseIntField(req.body.sortOrder, { min: 0 }) ?? 0;
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : true;

    if (!label || !key) {
      return res.status(400).json({
        success: false,
        message: 'Period label is required',
      });
    }

    const existing = await FeePeriod.findOne({ key });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'A period with this label already exists',
      });
    }

    const period = await FeePeriod.create({
      key,
      label,
      sortOrder,
      isActive,
    });

    const fees = await SubmissionFee.find({});
    for (const fee of fees) {
      const plain = feesToPlainObject(fee.fees);
      if (plain[key] === undefined) {
        plain[key] = 0;
        fee.fees = plain;
        await fee.save();
      }
    }

    res.status(201).json({
      success: true,
      message: 'Fee period created successfully',
      data: serializePeriod(period),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A period with this label already exists',
      });
    }
    res.status(400).json({
      success: false,
      message: error.message || 'Error creating fee period',
    });
  }
};

exports.updatePeriod = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid fee period id' });
    }

    const current = await findByPublicId(FeePeriod, id);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Fee period not found' });
    }

    const patch = {};

    if (req.body.label !== undefined) {
      const label = String(req.body.label).trim();
      if (!label) {
        return res.status(400).json({ success: false, message: 'Label cannot be empty' });
      }
      patch.label = label;
    }

    if (req.body.sortOrder !== undefined) {
      const parsed = parseIntField(req.body.sortOrder, { min: 0 });
      if (parsed === null) {
        return res.status(400).json({ success: false, message: 'Invalid sortOrder' });
      }
      if (parsed !== undefined) patch.sortOrder = parsed;
    }

    if (req.body.isActive !== undefined) {
      patch.isActive = Boolean(req.body.isActive);
    }

    const period = await findByPublicIdAndUpdate(FeePeriod, id, patch);

    res.status(200).json({
      success: true,
      message: 'Fee period updated successfully',
      data: serializePeriod(period),
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error updating fee period',
      error: error.message,
    });
  }
};

exports.deletePeriod = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid fee period id' });
    }

    const period = await findByPublicIdAndUpdate(FeePeriod, id, { isActive: false });

    if (!period) {
      return res.status(404).json({ success: false, message: 'Fee period not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Fee period deactivated successfully',
      data: serializePeriod(period),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting fee period',
      error: error.message,
    });
  }
};

exports.ensureDefaultPeriods = async () => {
  const count = await FeePeriod.countDocuments();
  if (count > 0) return;
  await FeePeriod.insertMany(
    FEE_PERIODS.map((period) => ({
      ...period,
      isActive: true,
    })),
  );
};
