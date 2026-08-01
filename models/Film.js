const mongoose = require('mongoose');
const { applyUuidField } = require('../utils/ids');
const {
  SUBMISSION_STATUSES,
  DEFAULT_SUBMISSION_STATUS,
  FILM_PAYMENT_STATUSES,
  DEFAULT_FILM_PAYMENT_STATUS,
} = require('../constants/statuses');

const filmSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  filmName: {
    type: String,
    required: [true, 'Please provide film name'],
    trim: true,
  },
  submitter: {
    name: {
      type: String,
      required: [true, 'Submitter name is required'],
    },
    street: {
      type: String,
      required: [true, 'Street address is required'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
    },
    state: {
      type: String,
      required: [true, 'State is required'],
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
    },
    country: {
      type: String,
      trim: true,
      default: '',
    },
    countryCode: {
      type: String,
      required: [true, 'Country code is required'],
    },
    email: {
      type: String,
      required: [true, 'Submitter email is required'],
    },
    phone: {
      type: String,
      required: [true, 'Submitter phone is required'],
    },
  },
  director: {
    name: {
      type: String,
      required: [true, 'Director name is required'],
    },
    street: {
      type: String,
      required: [true, 'Street address is required'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
    },
    state: {
      type: String,
      required: [true, 'State is required'],
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
    },
    country: {
      type: String,
      trim: true,
      default: '',
    },
    countryCode: {
      type: String,
      required: [true, 'Country code is required'],
    },
    email: {
      type: String,
      required: [true, 'Director email is required'],
    },
    phone: {
      type: String,
      required: [true, 'Director phone is required'],
    },
  },
  producer: {
    name: {
      type: String,
      required: [true, 'Producer name is required'],
    },
    street: {
      type: String,
      required: [true, 'Street address is required'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
    },
    state: {
      type: String,
      required: [true, 'State is required'],
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
    },
    country: {
      type: String,
      trim: true,
      default: '',
    },
    countryCode: {
      type: String,
      required: [true, 'Country code is required'],
    },
    email: {
      type: String,
      required: [true, 'Producer email is required'],
    },
    phone: {
      type: String,
      required: [true, 'Producer phone is required'],
    },
  },
  filmLanguage: {
    type: String,
    required: [true, 'Film language is required'],
  },
  englishSubtitles: {
    type: String,
    enum: ['Yes', 'No', 'Not Applicable'],
    required: [true, 'Subtitle information is required'],
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true,
  },
  /** Combined poster may be handed to awardees when Yes. */
  awardeeAttached: {
    type: String,
    enum: ['Yes', 'No'],
    default: 'No',
  },
  runtimeMinutes: {
    type: String,
    default: '0',
  },
  /** External screener link (replaces film file upload). */
  filmLink: {
    type: String,
    required: [true, 'Film link is required'],
    trim: true,
  },
  filmLinkPasswordProtected: {
    type: String,
    enum: ['Yes', 'No'],
    default: 'No',
  },
  filmLinkPassword: {
    type: String,
    trim: true,
    default: '',
  },
  /** Legacy uploaded film path (optional for older submissions). */
  filmFileUrl: {
    type: String,
    default: '',
  },
  trailerFileUrl: {
    type: String,
  },
  posterFileUrl: {
    type: String,
    required: [true, 'Poster file URL is required'],
  },
  submissionStatus: {
    type: String,
    enum: SUBMISSION_STATUSES,
    default: DEFAULT_SUBMISSION_STATUS,
  },
  paymentStatus: {
    type: String,
    enum: FILM_PAYMENT_STATUSES,
    default: DEFAULT_FILM_PAYMENT_STATUS,
  },
  referenceNumber: {
    type: String,
    trim: true,
    sparse: true,
    unique: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

applyUuidField(filmSchema);

filmSchema.index({ userId: 1 }, { unique: true });

module.exports = mongoose.model('Film', filmSchema);
