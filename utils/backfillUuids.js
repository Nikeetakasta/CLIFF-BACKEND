const { newUuid } = require('./ids');

const MODELS = [
  require('../models/User'),
  require('../models/Film'),
  require('../models/Payment'),
  require('../models/SubmissionFee'),
  require('../models/FeePeriod'),
  require('../models/AwardCategory'),
  require('../models/TeamMember'),
  require('../models/ContactMessage'),
  require('../models/Notification'),
];

/**
 * Ensure every existing document has a uuid (and sync userId/messageId when missing).
 */
async function backfillMissingUuids() {
  for (const Model of MODELS) {
    const missing = await Model.find({
      $or: [{ uuid: { $exists: false } }, { uuid: null }, { uuid: '' }],
    }).select('_id uuid userId messageId');

    for (const doc of missing) {
      const uuid = newUuid();
      const patch = { uuid };
      if (Model.modelName === 'User' && !doc.userId) patch.userId = uuid;
      if (Model.modelName === 'ContactMessage' && !doc.messageId) patch.messageId = uuid;
      await Model.collection.updateOne({ _id: doc._id }, { $set: patch });
    }
  }
}

module.exports = { backfillMissingUuids };
