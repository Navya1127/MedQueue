const express = require('express');
const { getPatientDashboard } = require('../controllers/patientDashboardController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

const router = express.Router();
router.get('/', protect, authorize('patient'), getPatientDashboard);

module.exports = router;
