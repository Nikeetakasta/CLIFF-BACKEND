const fs = require('fs');
const path = require('path');

const UPLOADS_ROOT = path.join(__dirname, '../uploads');

function sanitizeFilmName(filmName) {
  return String(filmName || 'film')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .trim()
    .substring(0, 100);
}

function resolveFilmUploadDir(film) {
  if (film.posterFileUrl && String(film.posterFileUrl).startsWith('/uploads/')) {
    const abs = path.join(__dirname, '..', film.posterFileUrl);
    const dir = path.dirname(abs);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  const dir = path.join(UPLOADS_ROOT, String(film.userId), sanitizeFilmName(film.filmName));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function toPublicUploadUrl(absPath) {
  const rel = path.relative(UPLOADS_ROOT, absPath).replace(/\\/g, '/');
  return `/uploads/${rel}`;
}

/**
 * Save optional poster/trailer replacements for an existing film.
 * @returns {{ posterFileUrl?: string, trailerFileUrl?: string }}
 */
async function saveFilmMediaReplacements(film, files) {
  if (!files) return {};

  const posterFile = files.posterFile;
  const trailerFile = files.trailerFile;
  if (!posterFile && !trailerFile) return {};

  const dir = resolveFilmUploadDir(film);
  const ext = (name) => path.extname(name) || '';
  const result = {};

  if (posterFile) {
    const posterFileName = `poster_${Date.now()}${ext(posterFile.name)}`;
    const abs = path.join(dir, posterFileName);
    await posterFile.mv(abs);
    result.posterFileUrl = toPublicUploadUrl(abs);
  }

  if (trailerFile) {
    const trailerFileName = `trailer_${Date.now()}${ext(trailerFile.name)}`;
    const abs = path.join(dir, trailerFileName);
    await trailerFile.mv(abs);
    result.trailerFileUrl = toPublicUploadUrl(abs);
  }

  return result;
}

module.exports = {
  saveFilmMediaReplacements,
};
