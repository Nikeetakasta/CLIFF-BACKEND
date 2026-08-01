const express = require('express');
const router = express.Router();
const {
  getAllFees,
  getAllFeesAdmin,
  createFee,
  updateFee,
  deleteFee,
} = require('../controllers/feesController');
const {
  listPeriodsAdmin,
  createPeriod,
  updatePeriod,
  deletePeriod,
} = require('../controllers/feePeriodsController');
const { protect, requireAdmin } = require('../middleware/auth');

router.get('/', getAllFees);
router.get('/manage', protect, requireAdmin, getAllFeesAdmin);

router.get('/periods/manage', protect, requireAdmin, listPeriodsAdmin);
router.post('/periods', protect, requireAdmin, createPeriod);
router.put('/periods/:id', protect, requireAdmin, updatePeriod);
router.delete('/periods/:id', protect, requireAdmin, deletePeriod);

router.post('/', protect, requireAdmin, createFee);
router.put('/:id', protect, requireAdmin, updateFee);
router.delete('/:id', protect, requireAdmin, deleteFee);

module.exports = router;
