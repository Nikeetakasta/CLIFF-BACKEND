const SubmissionFee = require('../models/SubmissionFee');
const { FESTIVAL } = require('../config/festival');
const {
  serializeFee,
  getActivePeriod,
} = require('../config/feeSchedule');
const { isValidId, findByPublicId, findByPublicIdAndUpdate } = require('../utils/ids');
const { loadActivePeriods } = require('../utils/loadActivePeriods');
const { parseSection, sectionFromCategory } = require('../constants/sections');

async function loadCategoriesFromDb({ activeOnly = true } = {}) {
  const query = activeOnly ? { isActive: true } : {};
  const fees = await SubmissionFee.find(query).sort({ sortOrder: 1, createdAt: 1 }).select('category');
  return fees.map((f) => f.category);
}

exports.getAllFees = async (req, res) => {
  try {
    const [fees, periods, categories] = await Promise.all([
      SubmissionFee.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }),
      loadActivePeriods(),
      loadCategoriesFromDb({ activeOnly: true }),
    ]);

    res.status(200).json({
      success: true,
      count: fees.length,
      periods,
      activePeriod: getActivePeriod(FESTIVAL.year, new Date(), periods),
      usdInrRate: FESTIVAL.usdInrRate,
      categories,
      data: fees.map(serializeFee),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching submission fees',
      error: error.message,
    });
  }
};

exports.getAllFeesAdmin = async (req, res) => {
  try {
    const [fees, periods, categories] = await Promise.all([
      SubmissionFee.find({}).sort({ sortOrder: 1, createdAt: 1 }),
      loadActivePeriods(),
      loadCategoriesFromDb({ activeOnly: false }),
    ]);

    res.status(200).json({
      success: true,
      count: fees.length,
      periods,
      categories,
      data: fees.map(serializeFee),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching submission fees',
      error: error.message,
    });
  }
};

function feeDocumentIdFromParams(req, res) {
  const raw = req.params.id;
  if (!isValidId(raw)) {
    res.status(400).json({
      success: false,
      message: 'Invalid submission fee id',
    });
    return null;
  }
  return raw;
}

function parseFeeAmount(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.trunc(parsed);
}

function parseAwards(value) {
  const parsed = parseFeeAmount(value);
  return parsed;
}

function normalizeFeesObject(fees = {}, periodKeys = []) {
  const keys =
    periodKeys.length > 0
      ? periodKeys
      : ['august', 'september', 'october', 'november', 'december'];
  const next = {};
  for (const key of keys) {
    const amount = parseFeeAmount(fees[key]);
    if (amount === null) return null;
    next[key] = amount;
  }
  return next;
}

async function normalizeCreateFeeBody(body = {}) {
  const periods = await loadActivePeriods();
  const periodKeys = periods.map((p) => p.key);
  const category = body.category != null ? String(body.category).trim() : '';
  const sectionRaw = body.section != null ? String(body.section).trim() : '';
  const section = parseSection(sectionRaw) || sectionFromCategory(category);
  return {
    category,
    section,
    awards: parseAwards(body.awards),
    fees: normalizeFeesObject(body.fees || {}, periodKeys),
    sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) || 0 : 0,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    periodKeys,
  };
}

exports.createFee = async (req, res) => {
  try {
    const { category, section, awards, fees, sortOrder, isActive, periodKeys } =
      await normalizeCreateFeeBody(req.body);

    if (!category) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a submission category name',
      });
    }

    if (awards === null) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid awards count',
      });
    }

    if (!fees) {
      return res.status(400).json({
        success: false,
        message: `Please provide valid fee amounts for all periods (${periodKeys.join(', ')})`,
      });
    }

    const existingFee = await SubmissionFee.findOne({ category });
    if (existingFee) {
      return res.status(400).json({
        success: false,
        message: 'A fee for this category already exists',
      });
    }

    const fee = await SubmissionFee.create({
      category,
      section,
      awards,
      fees,
      sortOrder,
      isActive,
    });

    res.status(201).json({
      success: true,
      message: 'Submission fee created successfully',
      data: serializeFee(fee),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A fee for this category already exists',
      });
    }

    res.status(400).json({
      success: false,
      message: error.message || 'Error creating submission fee',
    });
  }
};

exports.updateFee = async (req, res) => {
  try {
    const id = feeDocumentIdFromParams(req, res);
    if (!id) return;

    const current = await findByPublicId(SubmissionFee, id);
    if (!current) {
      return res.status(404).json({
        success: false,
        message: 'Submission fee not found',
      });
    }

    const patch = {};

    if (req.body.category !== undefined) {
      const nextCategory = String(req.body.category).trim();
      if (!nextCategory) {
        return res.status(400).json({
          success: false,
          message: 'Category cannot be empty',
        });
      }
      const duplicate = await SubmissionFee.findOne({
        category: nextCategory,
        _id: { $ne: current._id },
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: 'Another fee already uses this category',
        });
      }
      patch.category = nextCategory;
      if (req.body.section === undefined) {
        patch.section = sectionFromCategory(nextCategory);
      }
    }

    if (req.body.section !== undefined) {
      patch.section = req.body.section;
    }

    if (req.body.awards !== undefined) {
      const awards = parseAwards(req.body.awards);
      if (awards === null) {
        return res.status(400).json({
          success: false,
          message: 'Awards must be a valid non-negative number',
        });
      }
      patch.awards = awards;
    }

    const periods = await loadActivePeriods();
    const periodKeys = periods.map((p) => p.key);
    const { feesToPlainObject } = require('../config/feeSchedule');
    const currentFees = feesToPlainObject(current.fees);

    if (req.body.fees !== undefined) {
      const fees = normalizeFeesObject(
        {
          ...currentFees,
          ...req.body.fees,
        },
        periodKeys,
      );
      if (!fees) {
        return res.status(400).json({
          success: false,
          message: 'Fee amounts must be valid non-negative numbers for all periods',
        });
      }
      patch.fees = fees;
    }

    // Allow flat period fields from admin grid edits
    const flatFeePatch = {};
    let hasFlat = false;
    for (const key of periodKeys) {
      if (req.body[key] !== undefined) {
        const amount = parseFeeAmount(req.body[key]);
        if (amount === null) {
          return res.status(400).json({
            success: false,
            message: `${key} fee must be a valid non-negative number`,
          });
        }
        flatFeePatch[key] = amount;
        hasFlat = true;
      }
    }
    if (hasFlat && !patch.fees) {
      patch.fees = {
        ...currentFees,
        ...flatFeePatch,
      };
    }

    if (req.body.sortOrder !== undefined) {
      patch.sortOrder = Number(req.body.sortOrder) || 0;
    }
    if (req.body.isActive !== undefined) {
      patch.isActive = Boolean(req.body.isActive);
    }

    const fee = await findByPublicIdAndUpdate(SubmissionFee, id, patch);

    if (!fee) {
      return res.status(404).json({
        success: false,
        message: 'Submission fee not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Submission fee updated successfully',
      data: serializeFee(fee),
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error updating submission fee',
      error: error.message,
    });
  }
};

exports.deleteFee = async (req, res) => {
  try {
    const id = feeDocumentIdFromParams(req, res);
    if (!id) return;

    const fee = await findByPublicIdAndUpdate(SubmissionFee, id, { isActive: false });

    if (!fee) {
      return res.status(404).json({
        success: false,
        message: 'Submission fee not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Submission fee deleted successfully',
      data: serializeFee(fee),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting submission fee',
      error: error.message,
    });
  }
};
