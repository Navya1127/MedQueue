const mongoose = require('mongoose');

const Hospital = require('../models/Hospital');
const Doctor = require('../models/Doctor');

const isDatabaseReady = () => mongoose.connection.readyState === 1;
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const parsePage = (value) => Math.max(1, Number.parseInt(value, 10) || 1);
const parseLimit = (value) => Math.min(50, Math.max(1, Number.parseInt(value, 10) || 12));

const publicHospitalFields = 'name city district state address departments description imageUrl';
const publicDoctorFields = 'fullName specialisation department qualification experience isAvailable hospitalId';

const buildHospitalFilter = ({ search = '', location = '', department = '' } = {}) => {
  const filter = { isActive: true };

  if (search) {
    const expression = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: expression }, { city: expression }, { district: expression }];
  }
  if (location) {
    const expression = new RegExp(escapeRegex(location), 'i');
    filter.$and = [...(filter.$and || []), { $or: [{ city: expression }, { district: expression }, { state: expression }] }];
  }
  if (department) filter.departments = new RegExp(`^${escapeRegex(department)}$`, 'i');

  return filter;
};

const listHospitals = async (req, res) => {
  const page = parsePage(req.query.page);
  const limit = parseLimit(req.query.limit);

  if (!isDatabaseReady()) {
    return res.status(503).json({ success: false, message: 'Hospital data is unavailable until MongoDB is connected.' });
  }

  const filter = buildHospitalFilter({
    search: String(req.query.search || req.query.q || req.query.name || '').trim(),
    location: String(req.query.location || '').trim(),
    department: String(req.query.department || '').trim(),
  });

  try {
    const [hospitals, total] = await Promise.all([
      Hospital.find(filter)
        .select(publicHospitalFields)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Hospital.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: hospitals.length ? 'Hospitals loaded.' : 'No hospitals match the selected filters.',
      data: { hospitals, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load hospitals.' });
  }
};

const getHospitalById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid hospital ID.' });
  }
  if (!isDatabaseReady()) {
    return res.status(503).json({ success: false, message: 'Hospital data is unavailable until the database is configured.' });
  }

  try {
    const hospital = await Hospital.findOne({ _id: req.params.id, isActive: true })
      .select(publicHospitalFields)
      .lean();
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    return res.status(200).json({ success: true, message: 'Hospital loaded.', data: { hospital } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load hospital details.' });
  }
};

const getHospitalDepartments = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid hospital ID.' });
  }
  if (!isDatabaseReady()) {
    return res.status(503).json({ success: false, message: 'Department data is unavailable until the database is configured.' });
  }

  try {
    const hospital = await Hospital.findOne({ _id: req.params.id, isActive: true }).select('departments').lean();
    if (!hospital) return res.status(404).json({ success: false, message: 'Hospital not found.' });
    const departments = Array.isArray(hospital.departments) ? hospital.departments : [];

    return res.status(200).json({
      success: true,
      message: departments.length ? 'Departments loaded.' : 'No departments are configured for this hospital.',
      data: { departments },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load departments.' });
  }
};

const getHospitalDoctors = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid hospital ID.' });
  }
  if (!isDatabaseReady()) {
    return res.status(503).json({ success: false, message: 'Doctor data is unavailable until the database is configured.' });
  }

  try {
    const hospitalExists = await Hospital.exists({ _id: req.params.id, isActive: true });
    if (!hospitalExists) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    const filter = { hospitalId: req.params.id, isAvailable: true };
    if (req.query.department) {
      filter.department = new RegExp(`^${escapeRegex(String(req.query.department).trim())}$`, 'i');
    }
    const doctors = await Doctor.find(filter).select(publicDoctorFields).sort({ fullName: 1 }).lean();

    return res.status(200).json({
      success: true,
      message: doctors.length ? 'Doctors loaded.' : 'No doctors are configured for this selection yet.',
      data: { doctors },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load hospital doctors.' });
  }
};

module.exports = { listHospitals, getHospitalById, getHospitalDepartments, getHospitalDoctors, buildHospitalFilter };
