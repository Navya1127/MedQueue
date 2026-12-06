const mongoose = require('mongoose');

const MedicalRecord = require('../models/MedicalRecord');

const isDatabaseReady = () => mongoose.connection.readyState === 1;
const getPatientId = (req) => mongoose.isValidObjectId(req.user?.id) ? req.user.id : null;
const documentFields = 'title documentType receiptNumber fileName visitDate diagnosis prescription notes createdAt hospitalId doctorId bookingId';

const listRecords = async (req, res, filter = {}) => {
  if (!isDatabaseReady()) return res.status(503).json({ success: false, message: 'Medical records require a configured MongoDB database.' });
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'A database-backed patient account is required.' });

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const query = { patientId, ...filter };
  try {
    const [records, total] = await Promise.all([
      MedicalRecord.find(query)
        .select(documentFields)
        .sort({ visitDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('hospitalId', 'name city district')
        .populate('doctorId', 'fullName department')
        .populate('bookingId', 'bookingId tokenNumber appointmentDate status')
        .lean(),
      MedicalRecord.countDocuments(query),
    ]);
    return res.status(200).json({
      success: true,
      message: records.length ? 'Medical records loaded.' : 'No medical records have been added to this account yet.',
      data: { records, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load medical records.' });
  }
};

const getMedicalRecords = (req, res) => listRecords(req, res);
const getMedicalRecordsByType = (req, res) => {
  const type = String(req.query.type || '').toLowerCase();
  const validTypes = ['prescription', 'lab-report', 'xray-report', 'receipt', 'other'];
  if (!type) return listRecords(req, res);
  if (!validTypes.includes(type)) return res.status(400).json({ success: false, message: 'Unsupported medical record type.' });
  if (type === 'prescription') {
    return listRecords(req, res, { $or: [{ documentType: 'prescription' }, { prescription: { $exists: true, $ne: '' } }] });
  }
  return listRecords(req, res, { documentType: type });
};
const getPrescriptions = (req, res) => listRecords(req, res, {
  $or: [{ documentType: 'prescription' }, { prescription: { $exists: true, $ne: '' } }],
});
const getReceipts = (req, res) => listRecords(req, res, { documentType: 'receipt' });

const getMedicalRecord = async (req, res) => {
  if (!isDatabaseReady()) return res.status(503).json({ success: false, message: 'Medical records require a configured MongoDB database.' });
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'A database-backed patient account is required.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid medical record ID.' });

  try {
    const record = await MedicalRecord.findOne({ _id: req.params.id, patientId })
      .select(documentFields)
      .populate('hospitalId', 'name city district address')
      .populate('doctorId', 'fullName department qualification')
      .populate('bookingId', 'bookingId tokenNumber appointmentDate status')
      .lean();
    if (!record) return res.status(404).json({ success: false, message: 'Medical record not found.' });
    return res.status(200).json({ success: true, message: 'Medical record loaded.', data: { record } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load medical record.' });
  }
};

const downloadMedicalRecordDocument = async (req, res) => {
  if (!isDatabaseReady()) return res.status(503).json({ success: false, message: 'Document access requires a configured database and document store.' });
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'A database-backed patient account is required.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid medical record ID.' });

  const record = await MedicalRecord.findOne({ _id: req.params.id, patientId }).select('+storageKey').lean();
  if (!record) return res.status(404).json({ success: false, message: 'Medical record not found.' });
  if (!record.storageKey) return res.status(404).json({ success: false, message: 'No document is attached to this medical record.' });
  return res.status(503).json({ success: false, message: 'Private document storage is not configured for this project yet.' });
};

module.exports = { getMedicalRecords, getMedicalRecordsByType, getMedicalRecord, getPrescriptions, getReceipts, downloadMedicalRecordDocument };
