const express = require('express');
const {
  getMedicalRecordsByType,
  getMedicalRecord,
  downloadMedicalRecordDocument,
} = require('../controllers/medicalRecordController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

const router = express.Router();
router.use(protect, authorize('patient'));
router.get('/', getMedicalRecordsByType);
router.get('/:id/document', downloadMedicalRecordDocument);
router.get('/:id', getMedicalRecord);

module.exports = router;
