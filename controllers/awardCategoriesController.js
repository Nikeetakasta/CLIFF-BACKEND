const AwardCategory = require('../models/AwardCategory');
const {
  AWARD_CATEGORY_SEED,
  OBSOLETE_AWARD_CATEGORIES,
  normalizeAwardTitles,
  serializeAwardCategory,
} = require('../config/awardCategories');
const {
  isValidId,
  findByPublicId,
  findByPublicIdAndUpdate,
  findByPublicIdAndDelete,
} = require('../utils/ids');
const { parseIntField } = require('../utils/parseIntField');
const { parseSection } = require('../constants/sections');

/**
 * Restore canonical award categories when missing or incomplete
 * (awards count must match awardTitles length from the official table).
 */
async function ensureDefaultAwardCategories() {
  const existing = await AwardCategory.find({}).select('category awardTitles');
  const byName = new Map(existing.map((doc) => [doc.category, doc]));

  const needsRestore = AWARD_CATEGORY_SEED.some((row) => {
    const doc = byName.get(row.category);
    if (!doc) return true;
    const titles = normalizeAwardTitles(doc.awardTitles);
    return titles.length !== row.awardTitles.length;
  });

  if (needsRestore || existing.length < AWARD_CATEGORY_SEED.length) {
    for (const row of AWARD_CATEGORY_SEED) {
      await AwardCategory.findOneAndUpdate(
        { category: row.category },
        {
          $set: {
            section: row.section,
            officialSelections: row.officialSelections,
            awardTitles: row.awardTitles,
            sortOrder: row.sortOrder,
            isActive: true,
            updatedAt: new Date(),
          },
        },
        { upsert: true, setDefaultsOnInsert: true },
      );
    }
  }

  if (OBSOLETE_AWARD_CATEGORIES.length > 0) {
    await AwardCategory.deleteMany({ category: { $in: OBSOLETE_AWARD_CATEGORIES } });
  }
}

exports.ensureDefaultAwardCategories = ensureDefaultAwardCategories;

exports.getAwardCategories = async (req, res) => {
  try {
    await ensureDefaultAwardCategories();
    const categories = await AwardCategory.find({ isActive: true }).sort({
      sortOrder: 1,
      createdAt: 1,
    });
    const data = categories.map(serializeAwardCategory);
    const totals = data.reduce(
      (acc, row) => {
        acc.officialSelections += Number(row.officialSelections) || 0;
        acc.awards += Number(row.awards) || 0;
        return acc;
      },
      { officialSelections: 0, awards: 0 },
    );
    res.status(200).json({
      success: true,
      count: data.length,
      data,
      totals,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching award categories',
      error: error.message,
    });
  }
};

exports.getAwardCategoriesAdmin = async (req, res) => {
  try {
    await ensureDefaultAwardCategories();
    const categories = await AwardCategory.find({}).sort({ sortOrder: 1, createdAt: 1 });
    res.status(200).json({
      success: true,
      count: categories.length,
      data: categories.map(serializeAwardCategory),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching award categories',
      error: error.message,
    });
  }
};

exports.createAwardCategory = async (req, res) => {
  try {
    const category = String(req.body.category || '').trim();
    const section = parseSection(req.body.section);
    const awardTitles = normalizeAwardTitles(req.body.awardTitles);
    const officialSelections = parseIntField(req.body.officialSelections, { min: 0 }) ?? 0;
    const sortOrder = parseIntField(req.body.sortOrder, { min: 0 }) ?? 0;
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : true;

    if (!category) {
      return res.status(400).json({ success: false, message: 'Category name is required' });
    }
    if (!section) {
      return res.status(400).json({
        success: false,
        message: 'Section must be Indian or International',
      });
    }

    const existing = await AwardCategory.findOne({ category });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'A category with this name already exists',
      });
    }

    const doc = await AwardCategory.create({
      category,
      section,
      officialSelections,
      awardTitles,
      sortOrder,
      isActive,
    });

    res.status(201).json({
      success: true,
      message: 'Award category created successfully',
      data: serializeAwardCategory(doc),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A category with this name already exists',
      });
    }
    res.status(400).json({
      success: false,
      message: error.message || 'Error creating award category',
    });
  }
};

exports.updateAwardCategory = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid award category id' });
    }

    const current = await findByPublicId(AwardCategory, id);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Award category not found' });
    }

    const patch = {};

    if (req.body.category !== undefined) {
      const category = String(req.body.category).trim();
      if (!category) {
        return res.status(400).json({ success: false, message: 'Category cannot be empty' });
      }
      const duplicate = await AwardCategory.findOne({ category, _id: { $ne: current._id } });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: 'Another category already uses this name',
        });
      }
      patch.category = category;
    }

    if (req.body.section !== undefined) {
      const section = parseSection(req.body.section);
      if (!section) {
        return res.status(400).json({
          success: false,
          message: 'Section must be Indian or International',
        });
      }
      patch.section = section;
    }

    if (req.body.officialSelections !== undefined) {
      const parsed = parseIntField(req.body.officialSelections, { min: 0 });
      if (parsed === null) {
        return res.status(400).json({ success: false, message: 'Invalid officialSelections' });
      }
      if (parsed !== undefined) patch.officialSelections = parsed;
    }

    if (req.body.awardTitles !== undefined) {
      patch.awardTitles = normalizeAwardTitles(req.body.awardTitles);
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

    const doc = await findByPublicIdAndUpdate(AwardCategory, id, patch);

    res.status(200).json({
      success: true,
      message: 'Award category updated successfully',
      data: serializeAwardCategory(doc),
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error updating award category',
      error: error.message,
    });
  }
};

exports.deleteAwardCategory = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid award category id' });
    }

    const doc = await findByPublicIdAndDelete(AwardCategory, id);

    if (!doc) {
      return res.status(404).json({ success: false, message: 'Award category not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Award category deleted successfully',
      data: serializeAwardCategory(doc),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting award category',
      error: error.message,
    });
  }
};
