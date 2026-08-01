const { randomUUID } = require('crypto');

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

function newUuid() {
  return randomUUID();
}

function isUuid(id) {
  return typeof id === 'string' && UUID_RE.test(id.trim());
}

function isObjectIdString(id) {
  return typeof id === 'string' && OBJECT_ID_RE.test(id.trim());
}

/** Accept UUID (preferred for APIs) or legacy Mongo ObjectId strings. */
function isValidId(id) {
  if (id == null) return false;
  const value = String(id).trim();
  return isUuid(value) || isObjectIdString(value);
}

function normalizeId(id) {
  if (id == null) return '';
  return String(id).trim();
}

/**
 * Add auto-generated `uuid` on every document.
 * Mongo `_id` stays ObjectId for internal refs; APIs should prefer `uuid`.
 */
function applyUuidField(schema) {
  schema.add({
    uuid: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      immutable: true,
      index: true,
      default: () => randomUUID(),
    },
  });

  schema.pre('validate', function assignUuid(next) {
    if (!this.uuid) {
      this.set('uuid', randomUUID());
    }
    next();
  });
}

/**
 * Find by public UUID or legacy ObjectId `_id`.
 */
async function findByPublicId(Model, id, projection) {
  const value = normalizeId(id);
  if (!isValidId(value)) return null;

  const query = isUuid(value)
    ? { uuid: value }
    : { $or: [{ uuid: value }, { _id: value }] };

  let q = Model.findOne(query);
  if (projection) q = q.select(projection);
  return q.exec();
}

async function findByPublicIdAndUpdate(Model, id, update, options = {}) {
  const value = normalizeId(id);
  if (!isValidId(value)) return null;

  const filter = isUuid(value)
    ? { uuid: value }
    : { $or: [{ uuid: value }, { _id: value }] };

  return Model.findOneAndUpdate(filter, update, { new: true, runValidators: true, ...options });
}

async function findByPublicIdAndDelete(Model, id) {
  const value = normalizeId(id);
  if (!isValidId(value)) return null;

  const filter = isUuid(value)
    ? { uuid: value }
    : { $or: [{ uuid: value }, { _id: value }] };

  return Model.findOneAndDelete(filter);
}

/** Prefer UUID in API payloads while keeping mongo `_id` available. */
function withPublicId(doc) {
  if (!doc) return doc;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const uuid = plain.uuid || (plain._id != null ? String(plain._id) : undefined);
  return {
    ...plain,
    uuid,
    _id: uuid,
    id: uuid,
    mongoId: plain._id != null ? String(plain._id) : undefined,
  };
}

module.exports = {
  newUuid,
  isUuid,
  isObjectIdString,
  isValidId,
  normalizeId,
  applyUuidField,
  findByPublicId,
  findByPublicIdAndUpdate,
  findByPublicIdAndDelete,
  withPublicId,
};
