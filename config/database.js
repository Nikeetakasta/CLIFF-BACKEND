const mongoose = require('mongoose');
const { dropStaleUserIndexes } = require('./ensureIndexes');
const { backfillMissingUuids } = require('../utils/backfillUuids');
const { getMongoUri, getNodeEnv } = require('./env');

function describeMongoTarget(uri) {
  try {
    if (uri.startsWith('mongodb+srv://')) {
      const host = uri.split('@')[1]?.split('/')[0]?.split('?')[0];
      return host ? `Atlas cluster ${host}` : 'MongoDB Atlas';
    }
    const u = new URL(uri);
    return `${u.hostname}:${u.port || '27017'}`;
  } catch {
    return '(could not parse URI)';
  }
}

const connectDB = async () => {
  const uri = getMongoUri();

  if (!uri) {
    console.error(
      'Error connecting to MongoDB: MONGODB_URI is not set.\n' +
        'Local: copy .env.example to .env and set MONGODB_URI (Atlas mongodb+srv://… or local mongodb://localhost:27017/cliff).\n' +
        'Render: add MONGODB_URI in Dashboard → Environment (use your MongoDB Atlas connection string).',
    );
    process.exit(1);
  }

  if (/<[^>]*password[^>]*>|PASSWORD|replace-with|xxxxxxxx/i.test(uri)) {
    console.error(
      'Error connecting to MongoDB: MONGODB_URI still contains a placeholder.\n' +
        'Replace <db_password> (or PASSWORD in .env.example) with your real MongoDB Atlas database user password.\n' +
        'Atlas → Database Access → your user → Edit → reset/view password, then URL-encode special characters in the URI.',
    );
    process.exit(1);
  }

  if (/^mongodb:\/\/(localhost|127\.0\.0\.1|::1)/i.test(uri)) {
    console.log(`[CLIFF] Connecting to local MongoDB at ${describeMongoTarget(uri)} …`);
    console.log(
      '[CLIFF] If MongoDB is not installed locally, use MongoDB Atlas instead: mongodb+srv://USER:PASSWORD@cluster….mongodb.net/cliff',
    );
  } else {
    console.log(`[CLIFF] Connecting to ${describeMongoTarget(uri)} …`);
  }

  if (/^mongodb:\/\/(localhost|127\.0\.0\.1)/i.test(uri) && getNodeEnv() === 'production') {
    console.warn(
      '[CLIFF] MONGODB_URI points at localhost in production. Use MongoDB Atlas (mongodb+srv://…) on Render.',
    );
  }

  try {
    const conn = await mongoose.connect(uri);

    console.log(`MongoDB Connected: ${conn.connection.host}`);
    await dropStaleUserIndexes(conn.connection);
    try {
      await backfillMissingUuids();
    } catch (backfillErr) {
      console.warn('[CLIFF] UUID backfill skipped:', backfillErr.message);
    }
    return conn;
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    if (/ECONNREFUSED.*27017/i.test(error.message)) {
      console.error(
        'Hint: nothing is listening on localhost:27017.\n' +
          '  • Local: install/start MongoDB, OR switch .env to your Atlas URI (mongodb+srv://…).\n' +
          '  • Render: open Dashboard → Environment and set MONGODB_URI to Atlas (not mongodb://localhost:27017/cliff).',
      );
    }
    if (/bad auth|authentication failed/i.test(error.message)) {
      console.error(
        'Hint: wrong database username/password in MONGODB_URI. Reset the password in Atlas → Database Access.',
      );
    }
    process.exit(1);
  }
};

module.exports = connectDB;
