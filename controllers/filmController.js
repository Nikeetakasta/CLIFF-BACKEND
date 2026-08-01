const Film = require('../models/Film');
const { buildOwnerFilmQuery } = require('../utils/filmOwnerQuery');
const {
  bodyField,
  validateSubmissionBody,
  validateFilmLinkFields,
} = require('../utils/submissionHelpers');
const { FESTIVAL } = require('../config/festival');
const {
  savePendingSubmission,
  getLatestPendingForUser,
  serializePendingSubmissionForEdit,
} = require('../utils/pendingSubmissionStore');
const { saveFilmMediaReplacements } = require('../utils/filmMediaUpload');
const { findByPublicId, withPublicId } = require('../utils/ids');
const { LOCKED_SUBMISSION_STATUSES: LOCKED_STATUSES } = require('../constants/statuses');

/** Keep existing nested fields when the client omits keys (JSON omits undefined; partial updates allowed). */
function mergeEmbeddedPerson(existing, patch) {
  if (!patch || typeof patch !== 'object') return existing;
  const base =
    existing && typeof existing.toObject === 'function'
      ? existing.toObject()
      : { ...(existing || {}) };
  return { ...base, ...patch };
}

/** Parse JSON-stringified nested objects when the client sends multipart FormData. */
function parseMaybeJson(val) {
  if (val === undefined || val === null) return val;
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return val;
    }
  }
  return val;
}

const LOCKED_SUBMISSION_STATUSES = new Set(LOCKED_STATUSES);

function submissionEditBlockedResponse(res, film) {
  return res.status(403).json({
    success: false,
    message:
      'This submission has been approved and can no longer be edited. Contact the festival if you need assistance.',
    submissionStatus: film.submissionStatus,
  });
}

function isSubmissionLocked(film) {
  return LOCKED_SUBMISSION_STATUSES.has(String(film?.submissionStatus || '').trim());
}

async function findFilmForOwner(filmId, userId) {
  const ownerQuery = await buildOwnerFilmQuery(userId);
  const film = await findByPublicId(Film, filmId);
  if (!film) return null;
  return Film.findOne({ _id: film._id, ...ownerQuery });
}

const ONE_FILM_PER_USER_MESSAGE =  'You can only submit one film per account. View or edit your existing submission in My Films.';

// @desc    Submit a film
// @route   POST /api/films/submit
// @access  Private
exports.submitFilm = async (req, res) => {
  try {
    const existingFilm = await Film.findOne({ userId: req.user.id }).select('_id');
    if (existingFilm) {
      return res.status(403).json({
        success: false,
        message: ONE_FILM_PER_USER_MESSAGE,
      });
    }

    const validation = validateSubmissionBody(req);
    if (!validation.ok) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const { token, submissionData } = await savePendingSubmission(req);

    res.status(201).json({
      success: true,
      message: 'Proceed to payment to complete your submission.',
      pendingToken: token,
      pendingSubmissionId: token,
      category: submissionData.category,
      filmName: submissionData.filmName,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(403).json({
        success: false,
        message: ONE_FILM_PER_USER_MESSAGE,
      });
    }
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get pending submission awaiting payment
// @route   GET /api/films/pending-submission
// @access  Private
exports.getPendingSubmission = async (req, res) => {
  try {
    const latest = getLatestPendingForUser(req.user.id);
    if (!latest) {
      return res.status(404).json({
        success: false,
        message: 'No pending submission found',
      });
    }

    const pendingSubmission = serializePendingSubmissionForEdit(latest.data);
    if (!pendingSubmission) {
      return res.status(500).json({
        success: false,
        message: 'Could not read pending submission',
      });
    }

    res.status(200).json({
      success: true,
      pendingSubmission,
      pendingToken: latest.token,
      pendingSubmissionId: latest.token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get all films for current user
// @route   GET /api/films/my-submissions
// @access  Private
exports.getMyFilms = async (req, res) => {
  try {
    const ownerQuery = await buildOwnerFilmQuery(req.user.id);
    const films = await Film.find(ownerQuery).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: films.length,
      films: films.map(withPublicId),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get single film by name
// @route   GET /api/films/by-name/:filmName
// @access  Private
exports.getFilmByName = async (req, res) => {
  try {
    const { filmName } = req.params;
    const ownerQuery = await buildOwnerFilmQuery(req.user.id);
    const film = await Film.findOne({
      filmName: decodeURIComponent(filmName),
      ...ownerQuery,
    });

    if (!film) {
      return res.status(404).json({
        success: false,
        message: 'Film not found',
      });
    }

    res.status(200).json({
      success: true,
      film: withPublicId(film),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update film
// @route   PUT /api/films/:id
// @access  Private
exports.updateFilm = async (req, res) => {
  try {
    const film = await findFilmForOwner(req.params.id, req.user.id);

    if (!film) {
      return res.status(404).json({
        success: false,
        message: 'Film not found',
      });
    }

    if (isSubmissionLocked(film)) {
      return submissionEditBlockedResponse(res, film);
    }

    const filmName = bodyField(req.body.filmName) || undefined;
    const submitter = parseMaybeJson(req.body.submitter);
    const director = parseMaybeJson(req.body.director);
    const producer = parseMaybeJson(req.body.producer);
    const filmLanguage = bodyField(req.body.filmLanguage) || undefined;
    const englishSubtitles = bodyField(req.body.englishSubtitles) || undefined;
    const category = bodyField(req.body.category) || undefined;
    const runtimeMinutes =
      req.body.runtimeMinutes !== undefined && req.body.runtimeMinutes !== ''
        ? req.body.runtimeMinutes
        : undefined;

    if (filmName) film.filmName = filmName;
    if (submitter) {
      film.submitter = mergeEmbeddedPerson(film.submitter, submitter);
      film.markModified('submitter');
    }
    if (director) {
      film.director = mergeEmbeddedPerson(film.director, director);
      film.markModified('director');
    }
    if (producer) {
      film.producer = mergeEmbeddedPerson(film.producer, producer);
      film.markModified('producer');
    }
    if (filmLanguage) film.filmLanguage = filmLanguage;
    if (englishSubtitles) film.englishSubtitles = englishSubtitles;
    if (category) film.category = category;
    if (runtimeMinutes !== undefined) {
      const runtime = parseInt(runtimeMinutes, 10);
      const maxRuntime = FESTIVAL.maxRuntimeMinutes;
      if (Number.isNaN(runtime) || runtime < 1 || runtime > maxRuntime) {
        return res.status(400).json({
          success: false,
          message: `Runtime must be between 1 and ${maxRuntime} minutes`,
        });
      }
      film.runtimeMinutes = runtimeMinutes;
    }

    const hasLinkUpdate =
      req.body.filmLink !== undefined ||
      req.body.filmLinkPasswordProtected !== undefined ||
      req.body.filmLinkPassword !== undefined;

    if (hasLinkUpdate) {
      const linkValidation = validateFilmLinkFields({
        filmLink: req.body.filmLink !== undefined ? req.body.filmLink : film.filmLink,
        filmLinkPasswordProtected:
          req.body.filmLinkPasswordProtected !== undefined
            ? req.body.filmLinkPasswordProtected
            : film.filmLinkPasswordProtected,
        filmLinkPassword:
          req.body.filmLinkPassword !== undefined
            ? req.body.filmLinkPassword
            : film.filmLinkPassword,
      });
      if (!linkValidation.ok) {
        return res.status(400).json({
          success: false,
          message: linkValidation.message,
        });
      }
      film.filmLink = linkValidation.filmLink;
      film.filmLinkPasswordProtected = linkValidation.filmLinkPasswordProtected;
      film.filmLinkPassword = linkValidation.filmLinkPassword;
    }

    const mediaUrls = await saveFilmMediaReplacements(film, req.files);
    if (mediaUrls.posterFileUrl) film.posterFileUrl = mediaUrls.posterFileUrl;
    if (mediaUrls.trailerFileUrl) film.trailerFileUrl = mediaUrls.trailerFileUrl;

    film.updatedAt = new Date();

    const updatedFilm = await film.save();

    res.status(200).json({
      success: true,
      message: 'Film updated successfully',
      film: withPublicId(updatedFilm),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
