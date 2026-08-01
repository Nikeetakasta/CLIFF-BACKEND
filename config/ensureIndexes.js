/** Drop legacy indexes that are no longer on the User schema but block inserts. */
const STALE_USER_INDEXES = ['usernameCanonical_1'];

async function dropStaleUserIndexes(connection) {
  const col = connection.collection('users');
  for (const name of STALE_USER_INDEXES) {
    try {
      await col.dropIndex(name);
      console.log(`Dropped stale MongoDB index: users.${name}`);
    } catch (err) {
      const missing =
        err.code === 27 ||
        err.codeName === 'IndexNotFound' ||
        /index not found/i.test(err.message || '');
      if (!missing) {
        console.warn(`Could not drop users.${name}:`, err.message);
      }
    }
  }
}

module.exports = { dropStaleUserIndexes };
