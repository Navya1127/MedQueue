const express = require('express');
const { getPrescriptions } = require('../controllers/medicalRecordController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

const router = express.Router();
router.get('/', protect, authorize('patient'), getPrescriptions);

module.exports = router;
