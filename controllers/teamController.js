const fs = require('fs');
const path = require('path');
const TeamMember = require('../models/TeamMember');
const {
  TEAM_MEMBER_SEED,
  MAX_TEAM_MEMBERS,
  serializeTeamMember,
} = require('../config/teamMembers');
const {
  isValidId,
  findByPublicId,
  findByPublicIdAndUpdate,
  findByPublicIdAndDelete,
  newUuid,
} = require('../utils/ids');
const { parseIntField } = require('../utils/parseIntField');

const UPLOADS_TEAM_DIR = path.join(__dirname, '../uploads/team');

function ensureUploadsDir() {
  fs.mkdirSync(UPLOADS_TEAM_DIR, { recursive: true });
}

function seedPhotoSourceDirs() {
  return [
    path.join(__dirname, '../seed-assets/team'),
    path.join(__dirname, '../../CLIFF-Starter/public/team'),
  ];
}

function copySeedPhoto(fileName) {
  ensureUploadsDir();
  const dest = path.join(UPLOADS_TEAM_DIR, fileName);
  if (fs.existsSync(dest)) return `/uploads/team/${fileName}`;

  for (const dir of seedPhotoSourceDirs()) {
    const src = path.join(dir, fileName);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
      return `/uploads/team/${fileName}`;
    }
  }

  // Fall back to starter public path if file was not found for copy
  return `/team/${fileName}`;
}

async function ensureDefaultTeamMembers() {
  const count = await TeamMember.countDocuments();
  if (count === 0) {
    const docs = TEAM_MEMBER_SEED.map((row) => ({
      name: row.name,
      role: row.role,
      bio: row.bio,
      photoUrl: copySeedPhoto(row.photoFile),
      sortOrder: row.sortOrder,
      isActive: true,
    }));
    await TeamMember.insertMany(docs);
    return;
  }

  // Apply intentional role rename for Festival Director
  await TeamMember.updateOne(
    { name: 'Ritesh Bhaskaran', role: 'Founding Festival Director' },
    { $set: { role: 'Founder & Festival Director' } },
  );
}

function pickUploadedPhoto(req) {
  if (!req.files || !req.files.photo) return null;
  const file = Array.isArray(req.files.photo) ? req.files.photo[0] : req.files.photo;
  return file;
}

async function saveUploadedPhoto(file) {
  ensureUploadsDir();
  const ext = path.extname(file.name || '').toLowerCase() || '.jpg';
  const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
  const fileName = `${newUuid()}${safeExt}`;
  const dest = path.join(UPLOADS_TEAM_DIR, fileName);
  await file.mv(dest);
  return `/uploads/team/${fileName}`;
}

function bodyString(req, key) {
  const value = req.body?.[key];
  return value === undefined || value === null ? undefined : String(value).trim();
}

exports.getTeamMembers = async (_req, res) => {
  try {
    await ensureDefaultTeamMembers();
    const members = await TeamMember.find({ isActive: true })
      .sort({ sortOrder: 1, createdAt: 1 })
      .limit(MAX_TEAM_MEMBERS);
    res.status(200).json({
      success: true,
      count: members.length,
      max: MAX_TEAM_MEMBERS,
      data: members.map(serializeTeamMember),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching team members',
      error: error.message,
    });
  }
};

exports.getTeamMembersAdmin = async (_req, res) => {
  try {
    await ensureDefaultTeamMembers();
    const members = await TeamMember.find({}).sort({ sortOrder: 1, createdAt: 1 });
    res.status(200).json({
      success: true,
      count: members.length,
      max: MAX_TEAM_MEMBERS,
      data: members.map(serializeTeamMember),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching team members',
      error: error.message,
    });
  }
};

exports.createTeamMember = async (req, res) => {
  try {
    await ensureDefaultTeamMembers();
    const total = await TeamMember.countDocuments();
    if (total >= MAX_TEAM_MEMBERS) {
      return res.status(400).json({
        success: false,
        message: `Only ${MAX_TEAM_MEMBERS} team members are allowed.`,
      });
    }

    const name = bodyString(req, 'name');
    const role = bodyString(req, 'role');
    const bio = bodyString(req, 'bio');
    let photoUrl = bodyString(req, 'photoUrl');
    const sortOrder = parseIntField(req.body?.sortOrder, { min: 0 }) ?? total + 1;
    const isActive =
      req.body?.isActive === undefined
        ? true
        : String(req.body.isActive) === 'true' || req.body.isActive === true;

    if (!name || !role || !bio) {
      return res.status(400).json({
        success: false,
        message: 'Name, role, and bio are required',
      });
    }

    const uploaded = pickUploadedPhoto(req);
    if (uploaded) {
      photoUrl = await saveUploadedPhoto(uploaded);
    }

    if (!photoUrl) {
      return res.status(400).json({
        success: false,
        message: 'Photo URL or photo file is required',
      });
    }

    const doc = await TeamMember.create({
      name,
      role,
      bio,
      photoUrl,
      sortOrder,
      isActive,
    });

    res.status(201).json({
      success: true,
      message: 'Team member created successfully',
      data: serializeTeamMember(doc),
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'Error creating team member',
    });
  }
};

exports.updateTeamMember = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid team member id' });
    }

    const current = await findByPublicId(TeamMember, id);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Team member not found' });
    }

    const patch = {};
    const name = bodyString(req, 'name');
    const role = bodyString(req, 'role');
    const bio = bodyString(req, 'bio');
    const photoUrl = bodyString(req, 'photoUrl');

    if (name !== undefined) {
      if (!name) return res.status(400).json({ success: false, message: 'Name cannot be empty' });
      patch.name = name;
    }
    if (role !== undefined) {
      if (!role) return res.status(400).json({ success: false, message: 'Role cannot be empty' });
      patch.role = role;
    }
    if (bio !== undefined) {
      if (!bio) return res.status(400).json({ success: false, message: 'Bio cannot be empty' });
      patch.bio = bio;
    }
    if (photoUrl !== undefined && photoUrl) patch.photoUrl = photoUrl;

    if (req.body?.sortOrder !== undefined) {
      const parsed = parseIntField(req.body.sortOrder, { min: 0 });
      if (parsed === null) {
        return res.status(400).json({ success: false, message: 'Invalid sortOrder' });
      }
      if (parsed !== undefined) patch.sortOrder = parsed;
    }

    if (req.body?.isActive !== undefined) {
      patch.isActive =
        String(req.body.isActive) === 'true' || req.body.isActive === true;
    }

    const uploaded = pickUploadedPhoto(req);
    if (uploaded) {
      patch.photoUrl = await saveUploadedPhoto(uploaded);
    }

    const doc = await findByPublicIdAndUpdate(TeamMember, id, patch);
    res.status(200).json({
      success: true,
      message: 'Team member updated successfully',
      data: serializeTeamMember(doc),
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error updating team member',
      error: error.message,
    });
  }
};

exports.deleteTeamMember = async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid team member id' });
    }

    const doc = await findByPublicIdAndDelete(TeamMember, id);
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Team member not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Team member deleted successfully',
      data: serializeTeamMember(doc),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting team member',
      error: error.message,
    });
  }
};

exports.ensureDefaultTeamMembers = ensureDefaultTeamMembers;
exports.MAX_TEAM_MEMBERS = MAX_TEAM_MEMBERS;
