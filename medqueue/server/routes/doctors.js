const express = require('express');
const {
	listDoctors,
	getDoctorById,
	getDoctorDashboard,
	getDoctorAppointments,
	getDoctorQueue,
	getDoctorProfile,
	updateDoctorProfile,
	updateDoctorAppointmentStatus,
} = require('../controllers/doctorController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');

const router = express.Router();

router.get('/profile', protect, authorize('doctor'), getDoctorProfile);
router.patch('/profile', protect, authorize('doctor'), updateDoctorProfile);
router.get('/dashboard', protect, authorize('doctor'), getDoctorDashboard);
router.get('/appointments', protect, authorize('doctor'), getDoctorAppointments);
router.get('/queue', protect, authorize('doctor'), getDoctorQueue);
router.patch('/appointments/:id/status', protect, authorize('doctor'), updateDoctorAppointmentStatus);
router.get('/', listDoctors);
router.get('/:id', getDoctorById);

module.exports = router;
