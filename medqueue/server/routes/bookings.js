const express = require('express');

const {
  getAvailableDates,
  getAvailableSlots,
  createBooking,
  getBooking,
  getMyBookings,
  getBookingToken,
  getBookingPdf,
  cancelBooking,
  configureSlot,
} = require('../controllers/bookingController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { getPatientQueueStatus } = require('../controllers/doctorController');

const router = express.Router();
const patient = [protect, authorize('patient')];

router.get('/available-dates', ...patient, getAvailableDates);
router.get('/available-slots', ...patient, getAvailableSlots);
router.get('/my-bookings', ...patient, getMyBookings);
router.post('/slots', protect, authorize('admin'), configureSlot);
router.post('/', ...patient, createBooking);
router.get('/:id/token', ...patient, getBookingToken);
router.get('/:id/pdf', ...patient, getBookingPdf);
router.patch('/:id/cancel', ...patient, cancelBooking);
router.get('/:id/queue-status', ...patient, getPatientQueueStatus);
router.get('/:id', ...patient, getBooking);

module.exports = router;
