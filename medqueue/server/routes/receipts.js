const express = require('express');
const { getReceipts } = require('../controllers/medicalRecordController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

const router = express.Router();
router.get('/', protect, authorize('patient'), getReceipts);

module.exports = router;
