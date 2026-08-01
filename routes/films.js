const express = require('express');
const router = express.Router();
const { submitFilm, getMyFilms, getPendingSubmission, getFilmByName, updateFilm } = require('../controllers/filmController');
const { protect } = require('../middleware/auth');

router.post('/submit', protect, submitFilm);
router.get('/my-submissions', protect, getMyFilms);
router.get('/pending-submission', protect, getPendingSubmission);
router.get('/by-name/:filmName', protect, getFilmByName);
router.put('/:id', protect, updateFilm);

module.exports = router;
