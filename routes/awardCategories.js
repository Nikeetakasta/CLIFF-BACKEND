const express = require('express');
const router = express.Router();
const {
  getAwardCategories,
  getAwardCategoriesAdmin,
  createAwardCategory,
  updateAwardCategory,
  deleteAwardCategory,
} = require('../controllers/awardCategoriesController');
const { protect, requireAdmin } = require('../middleware/auth');

router.get('/', getAwardCategories);
router.get('/manage', protect, requireAdmin, getAwardCategoriesAdmin);
router.post('/', protect, requireAdmin, createAwardCategory);
router.put('/:id', protect, requireAdmin, updateAwardCategory);
router.delete('/:id', protect, requireAdmin, deleteAwardCategory);

module.exports = router;
