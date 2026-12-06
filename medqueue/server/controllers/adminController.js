const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const Booking = require('../models/Booking');
const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');
const User = require('../models/User');
const { addDaysToDateKey, dateKeyToUtcDate, getIndiaDateKey, isValidDateKey } = require('../services/bookingDateService');

const isDatabaseReady = () => mongoose.connection.readyState === 1;
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const appointmentStatuses = ['confirmed', 'scheduled', 'checked-in', 'waiting', 'in_consultation', 'in-progress', 'completed', 'cancelled', 'missed', 'rescheduled'];
const pendingStatuses = ['confirmed', 'scheduled', 'checked-in', 'waiting', 'in_consultation', 'in-progress', 'rescheduled'];

const requireDatabase = (res) => {
  if (isDatabaseReady()) return true;
  res.status(503).json({
    success: false,
    mode: 'demo',
    message: 'Admin data management is unavailable in demo mode. Configure MongoDB to view and persist records.',
  });
  return false;
};

const invalidId = (id) => !mongoose.isValidObjectId(id);
const trimString = (value) => (typeof value === 'string' ? value.trim() : '');
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const slugify = (value) => value.toLocaleLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sendValidationError = (res, message) => res.status(400).json({ success: false, message });
const sendOperationError = (res, message) => res.status(500).json({ success: false, message });
const sendConflict = (res, message) => res.status(409).json({ success: false, message });
const getBody = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});

const hospitalFields = 'name slug city district state address phone email departments description imageUrl isActive createdAt updatedAt';
const doctorFields = 'fullName specialisation qualification experience averageConsultationMinutes department hospitalId fee isAvailable createdAt updatedAt';
const bookingFields = 'bookingId patientId doctorId hospitalId department appointmentDate slotStart slotEnd tokenNumber status createdAt';

const indiaDateRange = (dateKey) => ({
  $gte: dateKeyToUtcDate(dateKey),
  $lt: dateKeyToUtcDate(addDaysToDateKey(dateKey, 1)),
});

const normalizeDepartmentList = (value) => {
  if (!Array.isArray(value) || value.length > 50 || value.some((item) => (
    typeof item !== 'string' || !item.trim() || item.trim().length > 100
  ))) return null;
  const departments = new Map();
  value.forEach((item) => {
    const trimmed = item.trim();
    const key = trimmed.toLocaleLowerCase();
    if (!departments.has(key)) departments.set(key, trimmed);
  });
  return [...departments.values()];
};

const validateHospitalInput = (body = {}, { partial = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  const updates = {};
  const stringFields = ['name', 'city', 'district', 'state', 'address', 'phone', 'email', 'description', 'imageUrl'];
  for (const field of stringFields) {
    if (body[field] === undefined && partial) continue;
    if (body[field] === undefined && ['name', 'city', 'district'].includes(field)) {
      return { error: `${field} is required.` };
    }
    if (body[field] === undefined) continue;
    if (typeof body[field] !== 'string') return { error: `${field} must be a string.` };
    const value = body[field].trim();
    if (['name', 'city', 'district'].includes(field) && !value) return { error: `${field} is required.` };
    if (value.length > 500) return { error: `${field} is too long.` };
    if (field === 'email' && value && (value.length > 254 || !emailPattern.test(value))) return { error: 'Enter a valid hospital email address.' };
    if (field === 'phone' && value && !/^[+()\d\s-]{7,20}$/.test(value)) return { error: 'Enter a valid hospital phone number.' };
    updates[field] = value;
  }
  if (body.slug !== undefined || !partial) {
    if (body.slug !== undefined && typeof body.slug !== 'string') return { error: 'slug must be a string.' };
    updates.slug = slugify(trimString(body.slug || `${updates.name || ''}-${updates.city || ''}`));
    if (!updates.slug) return { error: 'A valid hospital slug is required.' };
  }
  if (body.departments !== undefined || !partial) {
    const departments = normalizeDepartmentList(body.departments || []);
    if (!departments) return { error: 'Departments must be a list of non-empty names.' };
    if (!departments.length) return { error: 'Add at least one hospital department.' };
    updates.departments = departments;
  }
  return { updates };
};

const validateHospitalDepartment = async (hospitalId, department) => {
  if (invalidId(hospitalId)) return { error: 'Choose a valid hospital.' };
  const hospital = await Hospital.findOne({ _id: hospitalId, isActive: true }).select('departments');
  if (!hospital) return { error: 'The selected hospital does not exist or is inactive.' };
  const match = hospital.departments.find((item) => item.toLocaleLowerCase() === department.toLocaleLowerCase());
  if (!match) return { error: 'Choose a department available at the selected hospital.' };
  return { hospital, department: match };
};

const getOverview = async (req, res) => {
  if (!requireDatabase(res)) return;
  const todayRange = indiaDateRange(getIndiaDateKey());
  try {
    const [totalPatients, totalDoctors, totalHospitals, todaysAppointments, completedAppointments, pendingAppointments] = await Promise.all([
      User.countDocuments({ role: 'patient' }),
      Doctor.countDocuments(),
      Hospital.countDocuments(),
      Booking.countDocuments({ appointmentDate: todayRange }),
      Booking.countDocuments({ appointmentDate: todayRange, status: 'completed' }),
      Booking.countDocuments({ appointmentDate: todayRange, status: { $in: pendingStatuses } }),
    ]);
    return res.status(200).json({
      success: true,
      data: { totalPatients, totalDoctors, totalHospitals, todaysAppointments, completedAppointments, pendingAppointments },
    });
  } catch (error) {
    return sendOperationError(res, 'Unable to load admin overview.');
  }
};

const listAdminHospitals = async (req, res) => {
  if (!requireDatabase(res)) return;
  try {
    const hospitals = await Hospital.find().select(hospitalFields).sort({ name: 1 }).limit(500).lean();
    return res.status(200).json({ success: true, data: { hospitals } });
  } catch (error) {
    return sendOperationError(res, 'Unable to load hospitals.');
  }
};

const createHospital = async (req, res) => {
  if (!requireDatabase(res)) return;
  const { updates, error } = validateHospitalInput(getBody(req));
  if (error) return sendValidationError(res, error);
  try {
    const hospital = await Hospital.create(updates);
    return res.status(201).json({ success: true, message: 'Hospital created.', data: { hospital } });
  } catch (createError) {
    if (createError.code === 11000) return sendConflict(res, 'A hospital with this slug already exists.');
    return sendOperationError(res, 'Unable to create hospital.');
  }
};

const updateHospital = async (req, res) => {
  if (!requireDatabase(res)) return;
  if (invalidId(req.params.id)) return sendValidationError(res, 'Invalid hospital ID.');
  const { updates, error } = validateHospitalInput(getBody(req), { partial: true });
  if (error) return sendValidationError(res, error);
  if (!Object.keys(updates).length) return sendValidationError(res, 'Provide at least one hospital field to update.');

  try {
    const existing = await Hospital.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Hospital not found.' });
    if (updates.departments) {
      const activeDoctors = await Doctor.find({ hospitalId: existing._id }).select('department').lean();
      const nextDepartments = new Set(updates.departments.map((item) => item.toLocaleLowerCase()));
      if (activeDoctors.some((doctor) => doctor.department && !nextDepartments.has(doctor.department.toLocaleLowerCase()))) {
        return sendConflict(res, 'Reassign doctors before removing a department currently in use.');
      }
    }
    Object.assign(existing, updates);
    await existing.save();
    return res.status(200).json({ success: true, message: 'Hospital updated.', data: { hospital: existing } });
  } catch (updateError) {
    if (updateError.code === 11000) return sendConflict(res, 'A hospital with this slug already exists.');
    return sendOperationError(res, 'Unable to update hospital.');
  }
};

const setHospitalStatus = async (req, res) => {
  if (!requireDatabase(res)) return;
  if (invalidId(req.params.id)) return sendValidationError(res, 'Invalid hospital ID.');
  if (typeof getBody(req).isActive !== 'boolean') return sendValidationError(res, 'isActive must be true or false.');
  try {
    const hospital = await Hospital.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: getBody(req).isActive } },
      { new: true, runValidators: true }
    ).select(hospitalFields);
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });
    return res.status(200).json({ success: true, message: 'Hospital status updated.', data: { hospital } });
  } catch (error) {
    return sendOperationError(res, 'Unable to update hospital status.');
  }
};

const listAdminDoctors = async (req, res) => {
  if (!requireDatabase(res)) return;
  try {
    const doctors = await Doctor.find()
      .select(doctorFields)
      .populate('userId', 'name email phone role isActive')
      .populate('hospitalId', 'name city')
      .sort({ fullName: 1 })
      .limit(500)
      .lean();
    return res.status(200).json({ success: true, data: { doctors } });
  } catch (error) {
    return sendOperationError(res, 'Unable to load doctors.');
  }
};

const listAdminPatients = async (req, res) => {
  if (!requireDatabase(res)) return;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const filter = { role: 'patient' };
  const status = String(req.query.status || 'all');
  if (!['all', 'active', 'inactive'].includes(status)) return sendValidationError(res, 'Unsupported patient status filter.');
  if (status !== 'all') filter.isActive = status === 'active';
  const search = trimString(req.query.search);
  if (search) {
    if (search.length > 100) return sendValidationError(res, 'Search must be 100 characters or fewer.');
    const expression = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: expression }, { email: expression }, { phone: expression }];
  }
  try {
    const [patients, total] = await Promise.all([
      User.find(filter)
        .select('name email phone age gender isActive createdAt')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      data: { patients, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    return sendOperationError(res, 'Unable to load patients.');
  }
};

const setAdminPatientStatus = async (req, res) => {
  if (!requireDatabase(res)) return;
  if (invalidId(req.params.id)) return sendValidationError(res, 'Invalid patient ID.');
  if (typeof getBody(req).isActive !== 'boolean') return sendValidationError(res, 'isActive must be true or false.');
  try {
    const patient = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'patient' },
      { $set: { isActive: getBody(req).isActive } },
      { new: true, runValidators: true }
    ).select('name email phone isActive');
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found.' });
    return res.status(200).json({
      success: true,
      message: `Patient account ${patient.isActive ? 'activated' : 'deactivated'}.`,
      data: { patient },
    });
  } catch (error) {
    return sendOperationError(res, 'Unable to update patient account status.');
  }
};

const createDoctor = async (req, res) => {
  if (!requireDatabase(res)) return;
  const body = getBody(req);
  const fullName = trimString(body.fullName);
  const email = trimString(body.email).toLocaleLowerCase();
  const password = body.password;
  const specialisation = trimString(body.specialisation);
  const department = trimString(body.department);
  if (!fullName || !specialisation || !department || !email || typeof password !== 'string') {
    return sendValidationError(res, 'Name, email, password, specialisation and department are required.');
  }
  if (email.length > 254 || !emailPattern.test(email)) return sendValidationError(res, 'Enter a valid doctor email address.');
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return sendValidationError(res, 'Password must be at least 8 characters and no more than 72 bytes.');
  }
  if (fullName.length > 100 || specialisation.length > 100 || department.length > 100) {
    return sendValidationError(res, 'Doctor name, specialisation and department must be 100 characters or fewer.');
  }
  if (trimString(body.qualification).length > 200) return sendValidationError(res, 'Qualification must be 200 characters or fewer.');
  const relation = await validateHospitalDepartment(body.hospitalId, department);
  if (relation.error) return sendValidationError(res, relation.error);
  const experience = body.experience === undefined ? 0 : Number(body.experience);
  if (!Number.isFinite(experience) || experience < 0 || experience > 80) return sendValidationError(res, 'Experience must be between 0 and 80 years.');
  const fee = body.fee === undefined ? 0 : Number(body.fee);
  if (!Number.isFinite(fee) || fee < 0 || fee > 100000) return sendValidationError(res, 'Fee must be between 0 and 100,000.');
  const averageConsultationMinutes = body.averageConsultationMinutes === undefined
    ? undefined
    : Number(body.averageConsultationMinutes);
  if (averageConsultationMinutes !== undefined && (!Number.isFinite(averageConsultationMinutes) || averageConsultationMinutes < 1 || averageConsultationMinutes > 240)) {
    return sendValidationError(res, 'Average consultation time must be between 1 and 240 minutes.');
  }
  const phone = trimString(body.phone);
  if (phone && !/^\d{10}$/.test(phone)) return sendValidationError(res, 'Enter a valid 10-digit mobile number.');

  try {
    if (await User.exists({ email: new RegExp(`^${escapeRegex(email)}$`, 'i') })) {
      return sendConflict(res, 'An account with this email already exists.');
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: fullName,
      email,
      ...(phone ? { phone } : {}),
      password: hashedPassword,
      role: 'doctor',
    });
    try {
      const doctor = await Doctor.create({
        userId: user._id,
        fullName,
        specialisation,
        department: relation.department,
        hospitalId: relation.hospital._id,
        qualification: trimString(body.qualification),
        experience,
        fee,
        ...(averageConsultationMinutes !== undefined ? { averageConsultationMinutes } : {}),
      });
      await doctor.populate('userId', 'name email phone role isActive');
      await doctor.populate('hospitalId', 'name city');
      return res.status(201).json({ success: true, message: 'Doctor account created.', data: { doctor } });
    } catch (doctorError) {
      await User.deleteOne({ _id: user._id });
      throw doctorError;
    }
  } catch (error) {
    if (error.code === 11000) return sendConflict(res, 'A doctor with this email or mobile number already exists.');
    return sendOperationError(res, 'Unable to create doctor account.');
  }
};

const updateDoctor = async (req, res) => {
  if (!requireDatabase(res)) return;
  const body = getBody(req);
  if (invalidId(req.params.id)) return sendValidationError(res, 'Invalid doctor ID.');
  const profile = await Doctor.findById(req.params.id);
  if (!profile) return res.status(404).json({ success: false, message: 'Doctor not found.' });
  const user = await User.findById(profile.userId);
  if (!user || user.role !== 'doctor') return res.status(404).json({ success: false, message: 'Doctor account not found.' });

  const fields = ['fullName', 'specialisation', 'qualification', 'department'];
  const updates = {};
  for (const field of fields) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== 'string' || !body[field].trim()) return sendValidationError(res, `${field} must be a non-empty string.`);
    const maxLength = field === 'qualification' ? 200 : 100;
    if (body[field].trim().length > maxLength) return sendValidationError(res, `${field} must be ${maxLength} characters or fewer.`);
    updates[field] = body[field].trim();
  }
  if (body.experience !== undefined) {
    const experience = Number(body.experience);
    if (!Number.isFinite(experience) || experience < 0 || experience > 80) return sendValidationError(res, 'Experience must be between 0 and 80 years.');
    updates.experience = experience;
  }
  if (body.fee !== undefined) {
    const fee = Number(body.fee);
    if (!Number.isFinite(fee) || fee < 0 || fee > 100000) return sendValidationError(res, 'Fee must be between 0 and 100,000.');
    updates.fee = fee;
  }
  if (body.averageConsultationMinutes !== undefined) {
    const averageConsultationMinutes = Number(body.averageConsultationMinutes);
    if (!Number.isFinite(averageConsultationMinutes) || averageConsultationMinutes < 1 || averageConsultationMinutes > 240) {
      return sendValidationError(res, 'Average consultation time must be between 1 and 240 minutes.');
    }
    updates.averageConsultationMinutes = averageConsultationMinutes;
  }
  if (body.hospitalId !== undefined || updates.department !== undefined) {
    const hospitalId = body.hospitalId || profile.hospitalId;
    const department = updates.department || profile.department;
    const relation = await validateHospitalDepartment(hospitalId, department);
    if (relation.error) return sendValidationError(res, relation.error);
    updates.hospitalId = relation.hospital._id;
    updates.department = relation.department;
  }
  if (body.email !== undefined) {
    const email = trimString(body.email).toLocaleLowerCase();
    if (email.length > 254 || !emailPattern.test(email)) return sendValidationError(res, 'Enter a valid doctor email address.');
    if (await User.exists({ email: new RegExp(`^${escapeRegex(email)}$`, 'i'), _id: { $ne: user._id } })) {
      return sendConflict(res, 'An account with this email already exists.');
    }
    user.email = email;
  }
  if (body.phone !== undefined) {
    const phone = trimString(body.phone);
    if (phone && !/^\d{10}$/.test(phone)) return sendValidationError(res, 'Enter a valid 10-digit mobile number.');
    user.phone = phone || undefined;
  }
  if (updates.fullName) user.name = updates.fullName;
  if (!Object.keys(updates).length && body.email === undefined && body.phone === undefined) {
    return sendValidationError(res, 'Provide at least one doctor field to update.');
  }
  try {
    Object.assign(profile, updates);
    await Promise.all([profile.save(), user.save()]);
    await profile.populate('userId', 'name email phone role isActive');
    await profile.populate('hospitalId', 'name city');
    return res.status(200).json({ success: true, message: 'Doctor profile updated.', data: { doctor: profile } });
  } catch (error) {
    if (error.code === 11000) return sendConflict(res, 'A doctor with this email or mobile number already exists.');
    return sendOperationError(res, 'Unable to update doctor profile.');
  }
};

const setDoctorStatus = async (req, res) => {
  if (!requireDatabase(res)) return;
  const body = getBody(req);
  if (invalidId(req.params.id)) return sendValidationError(res, 'Invalid doctor ID.');
  if (typeof body.isActive !== 'boolean') return sendValidationError(res, 'isActive must be true or false.');
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found.' });
    const user = await User.findById(doctor.userId);
    if (!user || user.role !== 'doctor') return res.status(404).json({ success: false, message: 'Doctor account not found.' });
    doctor.isAvailable = body.isActive;
    user.isActive = body.isActive;
    await Promise.all([doctor.save(), user.save()]);
    return res.status(200).json({
      success: true,
      message: 'Doctor status updated.',
      data: { doctor: { id: doctor._id, isAvailable: doctor.isAvailable, isActive: user.isActive } },
    });
  } catch (error) {
    return sendOperationError(res, 'Unable to update doctor status.');
  }
};

const listAppointments = async (req, res) => {
  if (!requireDatabase(res)) return;
  const filter = {};
  const { hospitalId, doctorId, date } = req.query;
  if (hospitalId) {
    if (invalidId(hospitalId)) return sendValidationError(res, 'Invalid hospital filter.');
    filter.hospitalId = hospitalId;
  }
  if (doctorId) {
    if (invalidId(doctorId)) return sendValidationError(res, 'Invalid doctor filter.');
    filter.doctorId = doctorId;
  }
  if (date) {
    const dateKey = String(date);
    if (!isValidDateKey(dateKey)) return sendValidationError(res, 'Choose a valid appointment date.');
    filter.appointmentDate = indiaDateRange(dateKey);
  }
  const status = String(req.query.status || 'all');
  if (status !== 'all') {
    if (!appointmentStatuses.includes(status)) return sendValidationError(res, 'Unsupported appointment status filter.');
    filter.status = status;
  }
  const search = trimString(req.query.search);
  if (search) {
    if (search.length > 100) return sendValidationError(res, 'Search must be 100 characters or fewer.');
    const expression = new RegExp(escapeRegex(search), 'i');
    const patientMatches = await User.find({
      role: 'patient',
      $or: [{ name: expression }, { email: expression }, { phone: expression }],
    }).select('_id').limit(200).lean();
    const searchConditions = [{ bookingId: expression }, { patientId: { $in: patientMatches.map((patient) => patient._id) } }];
    if (/^\d+$/.test(search)) searchConditions.push({ tokenNumber: Number(search) });
    filter.$or = searchConditions;
  }
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  try {
    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .select(bookingFields)
        .populate('patientId', 'name')
        .populate('hospitalId', 'name')
        .populate('doctorId', 'fullName')
        .sort({ appointmentDate: -1, tokenNumber: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Booking.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      data: { bookings, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    return sendOperationError(res, 'Unable to load appointments.');
  }
};

const makeReportPipeline = (match, refCollection, nameField, labelField) => [
  { $match: match },
  {
    $group: {
      _id: `$${labelField}`,
      total: { $sum: 1 },
      completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
      pending: { $sum: { $cond: [{ $in: ['$status', pendingStatuses] }, 1, 0] } },
    },
  },
  { $lookup: { from: refCollection, localField: '_id', foreignField: '_id', as: 'entity' } },
  { $unwind: { path: '$entity', preserveNullAndEmptyArrays: true } },
  { $project: { _id: 0, id: '$_id', name: `$entity.${nameField}`, total: 1, completed: 1, pending: 1 } },
  { $sort: { total: -1, name: 1 } },
];

const getReports = async (req, res) => {
  if (!requireDatabase(res)) return;
  const date = String(req.query.date || getIndiaDateKey());
  if (!isValidDateKey(date)) return sendValidationError(res, 'Choose a valid report date.');
  const match = { appointmentDate: indiaDateRange(date) };
  try {
    const [daily, hospitals, doctors] = await Promise.all([
      Booking.aggregate([
        { $match: match },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Booking.aggregate(makeReportPipeline(match, Hospital.collection.name, 'name', 'hospitalId')),
      Booking.aggregate(makeReportPipeline(match, Doctor.collection.name, 'fullName', 'doctorId')),
    ]);
    return res.status(200).json({
      success: true,
      data: {
        date,
        daily: Object.fromEntries(daily.map(({ _id, count }) => [_id, count])),
        hospitals,
        doctors,
      },
    });
  } catch (error) {
    return sendOperationError(res, 'Unable to generate appointment reports.');
  }
};

module.exports = {
  getOverview,
  listAdminHospitals,
  createHospital,
  updateHospital,
  setHospitalStatus,
  listAdminDoctors,
  listAdminPatients,
  setAdminPatientStatus,
  createDoctor,
  updateDoctor,
  setDoctorStatus,
  listAppointments,
  getReports,
};
