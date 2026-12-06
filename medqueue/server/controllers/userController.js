const mongoose = require('mongoose');

const User = require('../models/User');

const isDatabaseReady = () => mongoose.connection.readyState === 1;
const getPatientId = (req) => mongoose.isValidObjectId(req.user?.id) ? req.user.id : null;
const publicProfileFields = 'name email phone age gender address role';

const getPatientProfile = async (req, res) => {
  if (!isDatabaseReady()) return res.status(503).json({ success: false, message: 'Profile data requires a configured MongoDB database.' });
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'A database-backed patient account is required.' });

  try {
    const profile = await User.findOne({ _id: patientId, role: 'patient', isActive: true }).select(publicProfileFields).lean();
    if (!profile) return res.status(404).json({ success: false, message: 'Patient profile not found.' });
    return res.status(200).json({ success: true, message: 'Profile loaded.', data: { profile } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load the profile.' });
  }
};

const updatePatientProfile = async (req, res) => {
  if (!isDatabaseReady()) return res.status(503).json({ success: false, message: 'Profile updates require a configured MongoDB database.' });
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'A database-backed patient account is required.' });

  const editableFields = new Set(['name', 'age', 'gender', 'address']);
  const submittedFields = Object.keys(req.body || {});
  const unsupportedField = submittedFields.find((field) => !editableFields.has(field));
  if (unsupportedField) {
    return res.status(400).json({ success: false, message: `${unsupportedField} cannot be changed through this profile form.` });
  }

  const updates = {};
  if (Object.hasOwn(req.body, 'name')) {
    if (typeof req.body.name !== 'string' || !req.body.name.trim() || req.body.name.trim().length > 120) {
      return res.status(400).json({ success: false, message: 'Name must be between 1 and 120 characters.' });
    }
    updates.name = req.body.name.trim();
  }
  if (Object.hasOwn(req.body, 'age')) {
    const age = Number(req.body.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) return res.status(400).json({ success: false, message: 'Age must be a whole number between 1 and 120.' });
    updates.age = age;
  }
  if (Object.hasOwn(req.body, 'gender')) {
    if (typeof req.body.gender !== 'string' || req.body.gender.trim().length > 40) return res.status(400).json({ success: false, message: 'Gender must be a valid text value.' });
    updates.gender = req.body.gender.trim();
  }
  if (Object.hasOwn(req.body, 'address')) {
    if (typeof req.body.address !== 'string' || req.body.address.trim().length > 500) return res.status(400).json({ success: false, message: 'Address must be 500 characters or fewer.' });
    updates.address = req.body.address.trim();
  }
  if (!Object.keys(updates).length) return res.status(400).json({ success: false, message: 'Provide at least one editable profile field.' });

  try {
    const profile = await User.findOneAndUpdate(
      { _id: patientId, role: 'patient', isActive: true },
      { $set: updates },
      { new: true, runValidators: true, select: publicProfileFields }
    ).lean();
    if (!profile) return res.status(404).json({ success: false, message: 'Patient profile not found.' });
    return res.status(200).json({ success: true, message: 'Profile updated.', data: { profile } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to update the profile.' });
  }
};

module.exports = { getPatientProfile, updatePatientProfile };
