const { FESTIVAL } = require('../config/festival');
const { DEFAULT_SUBMISSION_STATUS } = require('../constants/statuses');

function bodyField(val) {
  if (val === undefined || val === null) return '';
  const raw = Array.isArray(val) ? val[0] : val;
  return String(raw).trim();
}

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateSubmissionBody(req) {
  const submitterCountry = bodyField(req.body.submitterCountry);
  const directorCountry = bodyField(req.body.directorCountry);
  const producerCountry = bodyField(req.body.producerCountry);
  const submitterDial = bodyField(req.body.submitterCountryCode);
  const directorDial = bodyField(req.body.directorCountryCode);
  const producerDial = bodyField(req.body.producerCountryCode);

  const {
    filmName,
    submitterName,
    submitterStreet,
    submitterCity,
    submitterState,
    submitterPincode,
    submitterEmail,
    submitterPhone,
    directorName,
    directorStreet,
    directorCity,
    directorState,
    directorPincode,
    directorEmail,
    directorPhone,
    producerName,
    producerStreet,
    producerCity,
    producerState,
    producerPincode,
    producerEmail,
    producerPhone,
    filmLanguage,
    englishSubtitles,
    category,
    runtimeMinutes,
  } = req.body;

  const awardeeAttached = bodyField(req.body.awardeeAttached);
  const filmLink = bodyField(req.body.filmLink);
  const filmLinkPasswordProtected = bodyField(req.body.filmLinkPasswordProtected);
  const filmLinkPassword = bodyField(req.body.filmLinkPassword);

  if (
    !filmName ||
    !submitterName ||
    !submitterStreet ||
    !submitterCity ||
    !submitterState ||
    !submitterPincode ||
    !submitterCountry ||
    !submitterDial ||
    !submitterEmail ||
    !submitterPhone ||
    !directorName ||
    !directorStreet ||
    !directorCity ||
    !directorState ||
    !directorPincode ||
    !directorCountry ||
    !directorDial ||
    !directorEmail ||
    !directorPhone ||
    !producerName ||
    !producerStreet ||
    !producerCity ||
    !producerState ||
    !producerPincode ||
    !producerCountry ||
    !producerDial ||
    !producerEmail ||
    !producerPhone ||
    !filmLanguage ||
    !englishSubtitles ||
    !category ||
    !awardeeAttached ||
    !filmLink ||
    !filmLinkPasswordProtected ||
    runtimeMinutes === '' ||
    runtimeMinutes === undefined
  ) {
    return { ok: false, message: 'Please provide all required fields' };
  }

  if (awardeeAttached !== 'Yes' && awardeeAttached !== 'No') {
    return { ok: false, message: 'Please answer Yes or No for awardee attached to your film' };
  }

  if (!isValidHttpUrl(filmLink)) {
    return { ok: false, message: 'Please provide a valid film link (http or https)' };
  }

  if (filmLinkPasswordProtected !== 'Yes' && filmLinkPasswordProtected !== 'No') {
    return {
      ok: false,
      message: 'Please answer Yes or No for whether the film link is password protected',
    };
  }

  if (filmLinkPasswordProtected === 'Yes' && !filmLinkPassword) {
    return { ok: false, message: 'Password for the film link is required' };
  }

  const runtime = parseInt(runtimeMinutes, 10);
  const maxRuntime = FESTIVAL.maxRuntimeMinutes;
  if (Number.isNaN(runtime) || runtime < 1 || runtime > maxRuntime) {
    return { ok: false, message: `Runtime must be between 1 and ${maxRuntime} minutes` };
  }

  if (!req.files || !req.files.posterFile) {
    return { ok: false, message: 'Poster is required' };
  }

  return { ok: true };
}

function buildSubmissionDocument(req, fileUrls) {
  const submitterCountry = bodyField(req.body.submitterCountry);
  const directorCountry = bodyField(req.body.directorCountry);
  const producerCountry = bodyField(req.body.producerCountry);
  const submitterDial = bodyField(req.body.submitterCountryCode);
  const directorDial = bodyField(req.body.directorCountryCode);
  const producerDial = bodyField(req.body.producerCountryCode);

  const {
    filmName,
    submitterName,
    submitterStreet,
    submitterCity,
    submitterState,
    submitterPincode,
    submitterEmail,
    submitterPhone,
    directorName,
    directorStreet,
    directorCity,
    directorState,
    directorPincode,
    directorEmail,
    directorPhone,
    producerName,
    producerStreet,
    producerCity,
    producerState,
    producerPincode,
    producerEmail,
    producerPhone,
    filmLanguage,
    customLanguage,
    englishSubtitles,
    category,
    runtimeMinutes,
  } = req.body;

  const resolvedFilmLanguage =
    bodyField(filmLanguage) === 'other'
      ? bodyField(customLanguage)
      : bodyField(filmLanguage);

  const filmLinkPasswordProtected =
    bodyField(req.body.filmLinkPasswordProtected) === 'Yes' ? 'Yes' : 'No';

  return {
    filmName: bodyField(filmName),
    filmNameEnglish: bodyField(req.body.filmNameEnglish),
    submitter: {
      name: bodyField(submitterName),
      street: bodyField(submitterStreet),
      city: bodyField(submitterCity),
      state: bodyField(submitterState),
      pincode: bodyField(submitterPincode),
      country: submitterCountry,
      countryCode: submitterDial,
      email: bodyField(submitterEmail),
      phone: bodyField(submitterPhone),
    },
    director: {
      name: bodyField(directorName),
      street: bodyField(directorStreet),
      city: bodyField(directorCity),
      state: bodyField(directorState),
      pincode: bodyField(directorPincode),
      country: directorCountry,
      countryCode: directorDial,
      email: bodyField(directorEmail),
      phone: bodyField(directorPhone),
    },
    producer: {
      name: bodyField(producerName),
      street: bodyField(producerStreet),
      city: bodyField(producerCity),
      state: bodyField(producerState),
      pincode: bodyField(producerPincode),
      country: producerCountry,
      countryCode: producerDial,
      email: bodyField(producerEmail),
      phone: bodyField(producerPhone),
    },
    filmLanguage: resolvedFilmLanguage,
    customLanguage: bodyField(customLanguage),
    englishSubtitles: bodyField(englishSubtitles),
    category: bodyField(category),
    awardeeAttached: bodyField(req.body.awardeeAttached) === 'Yes' ? 'Yes' : 'No',
    runtimeMinutes: bodyField(runtimeMinutes),
    filmLink: bodyField(req.body.filmLink),
    filmLinkPasswordProtected,
    filmLinkPassword:
      filmLinkPasswordProtected === 'Yes' ? bodyField(req.body.filmLinkPassword) : '',
    filmFileUrl: '',
    posterFileUrl: fileUrls.posterFileUrl,
    trailerFileUrl: fileUrls.trailerFileUrl,
  };
}

async function createFilmFromSubmissionData(submissionData, userId) {
  const Film = require('../models/Film');
  const existingFilm = await Film.findOne({ userId }).select('_id');
  if (existingFilm) {
    const err = new Error('You can only submit one film per account.');
    err.statusCode = 403;
    throw err;
  }

  const {
    userId: _uid,
    token: _token,
    createdAt: _createdAt,
    ...filmFields
  } = submissionData;

  return Film.create({
    ...filmFields,
    userId,
    paymentStatus: 'paid',
    submissionStatus: DEFAULT_SUBMISSION_STATUS,
  });
}

/**
 * Validate film screener link + password fields (used on submit and update).
 * @returns {{ ok: true, filmLink: string, filmLinkPasswordProtected: 'Yes'|'No', filmLinkPassword: string } | { ok: false, message: string }}
 */
function validateFilmLinkFields({ filmLink, filmLinkPasswordProtected, filmLinkPassword }) {
  const link = bodyField(filmLink);
  const protectedFlag = bodyField(filmLinkPasswordProtected);
  const password = bodyField(filmLinkPassword);

  if (!link) {
    return { ok: false, message: 'Film link is required' };
  }

  if (!isValidHttpUrl(link)) {
    return { ok: false, message: 'Please provide a valid film link (http or https)' };
  }

  if (protectedFlag !== 'Yes' && protectedFlag !== 'No') {
    return {
      ok: false,
      message: 'Please answer Yes or No for whether the film link is password protected',
    };
  }

  if (protectedFlag === 'Yes' && !password) {
    return { ok: false, message: 'Password for the film link is required' };
  }

  return {
    ok: true,
    filmLink: link,
    filmLinkPasswordProtected: protectedFlag,
    filmLinkPassword: protectedFlag === 'Yes' ? password : '',
  };
}

module.exports = {
  bodyField,
  isValidHttpUrl,
  validateSubmissionBody,
  validateFilmLinkFields,
  buildSubmissionDocument,
  createFilmFromSubmissionData,
};
