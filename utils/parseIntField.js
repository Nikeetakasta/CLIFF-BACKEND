/**
 * Parse a request field as a truncated integer.
 * Returns undefined when empty (and not required), null when invalid / out of range.
 */
function parseIntField(value, { min, max, required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    return required ? null : undefined;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const truncated = Math.trunc(n);
  if (min !== undefined && truncated < min) return null;
  if (max !== undefined && truncated > max) return null;
  return truncated;
}

module.exports = { parseIntField };
