/** Canonical official selections & award categories (Schedule table). */

const AWARD_CATEGORY_SEED = [
  {
    category: 'INDIAN SHORT FILM (LIVE ACTION)',
    section: 'Indian',
    officialSelections: 5,
    sortOrder: 1,
    awardTitles: [
      'Best Indian Short Film (Awarded to the Producer)',
      'Best Direction',
      'Best Cinematography',
      'Best Sound Design',
      'Best Editing',
    ],
  },
  {
    category: 'INDIAN ANIMATED SHORT FILM',
    section: 'Indian',
    officialSelections: 5,
    sortOrder: 2,
    awardTitles: [
      'Best Indian Animated Short Film (Awarded to the Producer)',
      'Best Direction',
    ],
  },
  {
    category: 'INDIAN MINI-DOCUMENTARY',
    section: 'Indian',
    officialSelections: 5,
    sortOrder: 3,
    awardTitles: [
      'Best Indian Mini-Documentary (Awarded to the Producer)',
      'Best Direction',
    ],
  },
  {
    category: 'INTERNATIONAL SHORT FILM (LIVE ACTION)',
    section: 'International',
    officialSelections: 5,
    sortOrder: 4,
    awardTitles: [
      'Best International Short Film (Awarded to the Producer)',
      'Best Direction',
      'Best Cinematography',
      'Best Sound Design',
      'Best Editing',
    ],
  },
  {
    category: 'INTERNATIONAL ANIMATED SHORT FILM',
    section: 'International',
    officialSelections: 5,
    sortOrder: 5,
    awardTitles: [
      'Best International Animated Short Film (Awarded to the Producer)',
      'Best Direction',
    ],
  },
  {
    category: 'INTERNATIONAL MINI-DOCUMENTARY',
    section: 'International',
    officialSelections: 5,
    sortOrder: 6,
    awardTitles: [
      'Best International Mini-Documentary (Awarded to the Producer)',
      'Best Direction',
    ],
  },
];

/** Old category labels that should be removed after rename. */
const OBSOLETE_AWARD_CATEGORIES = [
  'INDIAN SHORT ANIMATED FILM',
  'INDIAN SHORT DOCUMENTARY FILM',
  'INTERNATIONAL SHORT ANIMATED FILM',
  'INTERNATIONAL SHORT DOCUMENTARY FILM',
];

function normalizeAwardTitles(titles) {
  if (!Array.isArray(titles)) return [];
  return titles
    .map((t) => String(t || '').trim())
    .filter(Boolean);
}

function serializeAwardCategory(doc) {
  if (!doc) return doc;
  const { withPublicId } = require('../utils/ids');
  const plain = withPublicId(doc);
  const awardTitles = normalizeAwardTitles(plain.awardTitles);
  return {
    ...plain,
    awardTitles,
    awards: awardTitles.length,
  };
}

module.exports = {
  AWARD_CATEGORY_SEED,
  OBSOLETE_AWARD_CATEGORIES,
  normalizeAwardTitles,
  serializeAwardCategory,
};
