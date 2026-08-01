const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { buildSubmissionDocument } = require('./submissionHelpers');

const PENDING_ROOT = path.join(__dirname, '../uploads/pending');

function userPendingRoot(userId) {
  return path.join(PENDING_ROOT, String(userId));
}

function tokenDir(userId, token) {
  return path.join(userPendingRoot(userId), token);
}

function submissionJsonPath(userId, token) {
  return path.join(tokenDir(userId, token), 'submission.json');
}

function clearUserPending(userId) {
  const root = userPendingRoot(userId);
  if (fs.existsSync(root)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function basenameFromUrl(url) {
  if (!url) return '';
  return path.basename(String(url));
}

function pickPerson(data, role) {
  const nested = data[role] && typeof data[role] === 'object' ? data[role] : {};
  const prefix = role;
  const field = (key) => {
    const nestedValue = nested[key];
    if (nestedValue !== undefined && nestedValue !== null && String(nestedValue).trim() !== '') {
      return String(nestedValue).trim();
    }
    const flatKey = `${prefix}${key.charAt(0).toUpperCase()}${key.slice(1)}`;
    const flatValue = data[flatKey];
    return flatValue !== undefined && flatValue !== null ? String(flatValue).trim() : '';
  };

  return {
    name: field('name'),
    street: field('street'),
    city: field('city'),
    state: field('state'),
    pincode: field('pincode'),
    country: field('country'),
    countryCode: field('countryCode'),
    email: field('email'),
    phone: field('phone'),
  };
}

function serializePendingSubmissionForEdit(data) {
  if (!data || typeof data !== 'object') {
    return null;
  }

  const posterFileUrl = data.posterFileUrl || '';
  const trailerFileUrl = data.trailerFileUrl || '';

  return {
    filmName: String(data.filmName || '').trim(),
    filmNameEnglish: String(data.filmNameEnglish || '').trim(),
    category: String(data.category || '').trim(),
    runtimeMinutes: String(data.runtimeMinutes ?? '').trim(),
    filmLanguage: String(data.filmLanguage || '').trim(),
    customLanguage: String(data.customLanguage || '').trim(),
    englishSubtitles: String(data.englishSubtitles || '').trim(),
    awardeeAttached: String(data.awardeeAttached || '').trim(),
    filmLink: String(data.filmLink || '').trim(),
    filmLinkPasswordProtected: String(data.filmLinkPasswordProtected || '').trim(),
    filmLinkPassword: String(data.filmLinkPassword || '').trim(),
    submitter: pickPerson(data, 'submitter'),
    director: pickPerson(data, 'director'),
    producer: pickPerson(data, 'producer'),
    hasFilmFile: false,
    hasPosterFile: Boolean(posterFileUrl),
    hasTrailerFile: Boolean(trailerFileUrl),
    pendingFilmFileName: '',
    pendingPosterFileName: basenameFromUrl(posterFileUrl),
    pendingTrailerFileName: basenameFromUrl(trailerFileUrl),
  };
}

async function savePendingSubmissionFiles(req, userId, token) {
  const dir = tokenDir(userId, token);
  fs.mkdirSync(dir, { recursive: true });

  const posterFile = req.files.posterFile;
  const trailerFile = req.files?.trailerFile;
  const ext = (name) => path.extname(name) || '';

  const posterFileName = `poster_${Date.now()}${ext(posterFile.name)}`;
  await posterFile.mv(path.join(dir, posterFileName));

  let trailerFileUrl = null;
  if (trailerFile) {
    const trailerFileName = `trailer_${Date.now()}${ext(trailerFile.name)}`;
    await trailerFile.mv(path.join(dir, trailerFileName));
    trailerFileUrl = `/uploads/pending/${userId}/${token}/${trailerFileName}`;
  }

  return {
    filmFileUrl: '',
    posterFileUrl: `/uploads/pending/${userId}/${token}/${posterFileName}`,
    trailerFileUrl,
  };
}

async function savePendingSubmission(req) {
  const userId = String(req.user.id);
  clearUserPending(userId);

  const token = crypto.randomBytes(24).toString('hex');
  const fileUrls = await savePendingSubmissionFiles(req, userId, token);
  const submissionData = buildSubmissionDocument(req, fileUrls);

  const payload = {
    userId,
    token,
    createdAt: new Date().toISOString(),
    ...submissionData,
  };

  fs.writeFileSync(submissionJsonPath(userId, token), JSON.stringify(payload, null, 2), 'utf8');

  return { token, submissionData: payload };
}

function readPendingSubmission(userId, token) {
  const jsonPath = submissionJsonPath(userId, token);
  if (!fs.existsSync(jsonPath)) {
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } catch {
    return null;
  }
}

function getLatestPendingForUser(userId) {
  const root = userPendingRoot(userId);
  if (!fs.existsSync(root)) {
    return null;
  }

  const tokens = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  if (tokens.length === 0) {
    return null;
  }

  let latest = null;
  for (const token of tokens) {
    const data = readPendingSubmission(userId, token);
    if (!data) continue;
    if (!latest || new Date(data.createdAt) > new Date(latest.data.createdAt)) {
      latest = { token, data };
    }
  }

  return latest;
}

function movePendingFilesToFinalLocation(userId, token, submissionData) {
  const srcDir = tokenDir(userId, token);
  const sanitizedFilmName = String(submissionData.filmName || 'film')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .trim()
    .substring(0, 100);

  const destDir = path.join(__dirname, '../uploads', userId, sanitizedFilmName);
  fs.mkdirSync(destDir, { recursive: true });

  const moveUrl = (url) => {
    if (!url || !url.includes(`/uploads/pending/${userId}/${token}/`)) {
      return url;
    }
    const fileName = path.basename(url);
    const src = path.join(srcDir, fileName);
    const dest = path.join(destDir, fileName);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
    }
    return `/uploads/${userId}/${sanitizedFilmName}/${fileName}`;
  };

  return {
    ...submissionData,
    filmFileUrl: submissionData.filmFileUrl ? moveUrl(submissionData.filmFileUrl) : '',
    posterFileUrl: moveUrl(submissionData.posterFileUrl),
    trailerFileUrl: submissionData.trailerFileUrl
      ? moveUrl(submissionData.trailerFileUrl)
      : null,
  };
}

function deletePendingSubmission(userId, token) {
  const dir = tokenDir(userId, token);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const root = userPendingRoot(userId);
  if (fs.existsSync(root) && fs.readdirSync(root).length === 0) {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

module.exports = {
  savePendingSubmission,
  readPendingSubmission,
  getLatestPendingForUser,
  movePendingFilesToFinalLocation,
  deletePendingSubmission,
  serializePendingSubmissionForEdit,
};
