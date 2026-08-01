const FEE_SECTIONS = Object.freeze(['Indian', 'International']);

const DEFAULT_FEE_SECTION = 'Indian';

function parseSection(value) {
  const s = String(value || '').trim();
  if (s === 'Indian' || s === 'International') return s;
  return null;
}

/** Infer section from category name (INTERNATIONAL… → International). */
function sectionFromCategory(category) {
  return String(category || '').startsWith('INTERNATIONAL') ? 'International' : 'Indian';
}

module.exports = {
  FEE_SECTIONS,
  DEFAULT_FEE_SECTION,
  parseSection,
  sectionFromCategory,
};
