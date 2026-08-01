const express = require('express');
const router = express.Router();
const {
  getTeamMembers,
  getTeamMembersAdmin,
  createTeamMember,
  updateTeamMember,
  deleteTeamMember,
} = require('../controllers/teamController');
const { protect, requireAdmin } = require('../middleware/auth');

router.get('/', getTeamMembers);
router.get('/manage', protect, requireAdmin, getTeamMembersAdmin);
router.post('/', protect, requireAdmin, createTeamMember);
router.put('/:id', protect, requireAdmin, updateTeamMember);
router.delete('/:id', protect, requireAdmin, deleteTeamMember);

module.exports = router;
