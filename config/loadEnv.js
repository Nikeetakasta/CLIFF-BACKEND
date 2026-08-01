const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const productionDefaults = require('./productionDefaults');

const root = path.join(__dirname, '..');

function applyEnvEntries(entries, override = false) {
  for (const [key, value] of Object.entries(entries)) {
    const next = value?.toString?.() ?? '';
    if (!next.trim()) continue;
    if (override || !process.env[key]?.trim()) {
      process.env[key] = next;
    }
  }
}

function loadEnvFile(filename, override = false) {
  const filePath = path.join(root, filename);
  if (!fs.existsSync(filePath)) return;
  const parsed = dotenv.parse(fs.readFileSync(filePath));
  applyEnvEntries(parsed, override);
}

const hosted = Boolean(process.env.RENDER || process.env.NODE_ENV === 'production');

if (hosted) {
  applyEnvEntries(productionDefaults);
}

/** Single env file for the whole CLIFF stack (Backend + Starter + Admin). */
loadEnvFile('.env', true);

if (hosted && process.env.MONGODB_URI?.trim()) {
  console.log('[CLIFF] Environment loaded for production deploy');
}
