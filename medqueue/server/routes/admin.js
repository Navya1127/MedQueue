const express = require('express');

const {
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
} = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { cancelAdminBooking } = require('../controllers/bookingController');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/overview', getOverview);
router.get('/hospitals', listAdminHospitals);
router.post('/hospitals', createHospital);
router.patch('/hospitals/:id', updateHospital);
router.patch('/hospitals/:id/status', setHospitalStatus);
router.get('/doctors', listAdminDoctors);
router.post('/doctors', createDoctor);
router.patch('/doctors/:id', updateDoctor);
router.patch('/doctors/:id/status', setDoctorStatus);
router.get('/patients', listAdminPatients);
router.patch('/patients/:id/status', setAdminPatientStatus);
router.get('/appointments', listAppointments);
router.patch('/appointments/:id/cancel', cancelAdminBooking);
router.get('/reports', getReports);

module.exports = router;
