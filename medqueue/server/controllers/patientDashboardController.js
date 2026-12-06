const mongoose = require('mongoose');

const Booking = require('../models/Booking');
const MedicalRecord = require('../models/MedicalRecord');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { dateKeyToUtcDate, getIndiaDateKey, getIndiaTime } = require('../services/bookingDateService');

const isDatabaseReady = () => mongoose.connection.readyState === 1;
const getPatientId = (req) => mongoose.isValidObjectId(req.user?.id) ? req.user.id : null;
const databaseUnavailable = (res) => res.status(503).json({ success: false, message: 'Patient dashboard requires a configured MongoDB database.' });

const getPatientDashboard = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'A database-backed patient account is required.' });

  try {
    const todayKey = getIndiaDateKey();
    const todayStart = dateKeyToUtcDate(todayKey);
    const futureAppointment = {
      $or: [
        { appointmentDate: { $gt: todayStart } },
        { appointmentDate: todayStart, slotStart: { $gt: getIndiaTime() } },
      ],
    };
    const upcomingFilter = {
      patientId,
      status: { $in: ['confirmed', 'scheduled', 'checked-in', 'waiting', 'in_consultation', 'in-progress'] },
      ...futureAppointment,
    };

    const patient = await User.findOne({ _id: patientId, role: 'patient', isActive: true })
      .select('name email phone age gender address')
      .lean();
    if (!patient) return res.status(404).json({ success: false, message: 'Patient profile not found.' });

    const [upcomingAppointments, upcomingCount, completedVisits, cancelledAppointments, medicalRecordsCount, unreadNotifications, recentNotifications, recentVisits] = await Promise.all([
      Booking.find(upcomingFilter)
        .sort({ appointmentDate: 1, slotStart: 1 })
        .limit(4)
        .populate('hospitalId', 'name city district address')
        .populate('doctorId', 'fullName department qualification')
        .lean(),
      Booking.countDocuments(upcomingFilter),
      Booking.countDocuments({ patientId, status: 'completed' }),
      Booking.countDocuments({ patientId, status: 'cancelled' }),
      MedicalRecord.countDocuments({ patientId }),
      Notification.countDocuments({
        userId: patientId,
        isRead: false,
        $or: [{ userRole: 'patient' }, { userRole: { $exists: false } }],
      }),
      Notification.find({
        userId: patientId,
        $or: [{ userRole: 'patient' }, { userRole: { $exists: false } }],
      }).sort({ createdAt: -1 }).limit(5).lean(),
      Booking.find({ patientId, status: 'completed' })
        .sort({ appointmentDate: -1 })
        .limit(4)
        .populate('hospitalId', 'name city district')
        .populate('doctorId', 'fullName department')
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Patient dashboard loaded.',
      data: {
        patient,
        summary: { upcomingAppointments: upcomingCount, completedVisits, cancelledAppointments, medicalRecords: medicalRecordsCount },
        upcomingAppointments,
        recentVisits,
        notifications: { unreadCount: unreadNotifications, recent: recentNotifications },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load the patient dashboard.' });
  }
};

module.exports = { getPatientDashboard };
