const express = require('express');
const { getPatientProfile, updatePatientProfile } = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

const router = express.Router();
router.get('/profile', protect, authorize('patient'), getPatientProfile);
router.patch('/profile', protect, authorize('patient'), updatePatientProfile);

module.exports = router;
