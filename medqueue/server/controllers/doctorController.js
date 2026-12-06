const mongoose = require('mongoose');

const Doctor = require('../models/Doctor');
const Booking = require('../models/Booking');
const SlotOverride = require('../models/SlotOverride');
const User = require('../models/User');
const { dateKeyToUtcDate, getIndiaDateKey, addDaysToDateKey, isValidDateKey } = require('../services/bookingDateService');
const { ACTIVE_QUEUE_STATUSES, CONSULTING_STATUSES, orderByToken, buildQueueSnapshot, buildPatientQueueStatus } = require('../services/queueService');
const { createNotification, deliverNotification } = require('../services/notificationService');

const isDatabaseReady = () => mongoose.connection.readyState === 1;
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const parsePage = (value) => Math.max(1, Number.parseInt(value, 10) || 1);
const parseLimit = (value) => Math.min(50, Math.max(1, Number.parseInt(value, 10) || 12));
const publicFields = 'fullName specialisation department qualification experience isAvailable hospitalId';
const doctorAppointmentFields = 'bookingId patientId doctorId hospitalId department slotId slotStart slotEnd appointmentDate tokenNumber tokenGroupKey status reasonForVisit consultationNotes checkedInAt consultationStartedAt consultationCompletedAt missedAt createdAt';

const getDoctorForRequest = async (req) => {
  if (!mongoose.isValidObjectId(req.user?.id)) return null;
  return Doctor.findOne({ userId: req.user.id })
    .select('fullName specialisation qualification experience averageConsultationMinutes department hospitalId isAvailable')
    .populate('hospitalId', 'name city district')
    .lean();
};

const doctorBookingScope = (doctor) => ({ doctorId: doctor._id });

const activeDateRange = (dateKey) => ({
  $gte: dateKeyToUtcDate(dateKey),
  $lt: new Date(dateKeyToUtcDate(addDaysToDateKey(dateKey, 1)).getTime()),
});

const populateAppointmentQuery = (query) => query
  .select(doctorAppointmentFields)
  .populate('patientId', 'name')
  .populate('hospitalId', 'name city district')
  .populate('doctorId', 'fullName department');

const groupBySlot = (bookings, averageConsultationMinutes) => {
  const groups = new Map();
  bookings.forEach((booking) => {
    const key = String(booking.slotId || booking.slotStart || 'unassigned');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(booking);
  });
  return [...groups.entries()].map(([slotId, slotBookings]) => ({
    slotId: slotBookings[0].slotId || null,
    slotStart: slotBookings[0].slotStart,
    slotEnd: slotBookings[0].slotEnd,
    department: slotBookings[0].department,
    queue: buildQueueSnapshot(slotBookings, averageConsultationMinutes),
  })).sort((left, right) => String(left.slotStart).localeCompare(String(right.slotStart)));
};

const broadcastQueueUpdates = async (io, doctor, dateKey) => {
  if (!io) return;
  const query = Booking.find({
    ...doctorBookingScope(doctor),
    appointmentDate: activeDateRange(dateKey),
  }).sort({ tokenNumber: 1 });
  const bookings = await populateAppointmentQuery(query).lean();
  const queues = groupBySlot(bookings, doctor.averageConsultationMinutes);
  io.to(`doctor:${doctor._id}`).emit('doctor:queue:update', { date: dateKey, queues });

  const bySlot = new Map();
  bookings.forEach((booking) => {
    const slotKey = String(booking.slotId || booking.slotStart || 'unassigned');
    if (!bySlot.has(slotKey)) bySlot.set(slotKey, []);
    bySlot.get(slotKey).push(booking);
  });
  for (const booking of bookings) {
    const patientId = booking.patientId?._id;
    if (!patientId) continue;
    const slotKey = String(booking.slotId || booking.slotStart || 'unassigned');
    const slotBookings = bySlot.get(slotKey) || [];
    const ahead = slotBookings.filter((item) => item.tokenNumber < booking.tokenNumber && ACTIVE_QUEUE_STATUSES.includes(item.status));
    const current = slotBookings.find((item) => CONSULTING_STATUSES.includes(item.status));
    io.to(`patient:${patientId}`).emit('patient:queue:update', buildPatientQueueStatus(
      booking,
      ahead,
      current?.tokenNumber ?? null,
      doctor.averageConsultationMinutes
    ));
  }
};

const databaseUnavailable = (res) => res.status(503).json({ success: false, message: 'Doctor queue management requires a configured MongoDB database.' });

const getDoctorProfile = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  if (!mongoose.isValidObjectId(req.user?.id)) return res.status(401).json({ success: false, message: 'A database-backed doctor account is required.' });
  try {
    const doctor = await Doctor.findOne({ userId: req.user.id })
      .select('fullName specialisation qualification experience averageConsultationMinutes department hospitalId fee isAvailable')
      .populate('hospitalId', 'name city district')
      .populate('userId', 'name email phone role')
      .lean();
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor profile is not configured for this account.' });
    return res.status(200).json({ success: true, message: 'Doctor profile loaded.', data: { doctor } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load the doctor profile.' });
  }
};

const updateDoctorProfile = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  if (!mongoose.isValidObjectId(req.user?.id)) return res.status(401).json({ success: false, message: 'A database-backed doctor account is required.' });
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const allowedFields = new Set(['fullName', 'phone', 'isAvailable']);
  if (Object.keys(body).some((field) => !allowedFields.has(field))) {
    return res.status(400).json({ success: false, message: 'Only full name, phone number, and availability can be updated here.' });
  }
  const updates = {};
  if (Object.hasOwn(body, 'fullName')) {
    if (typeof body.fullName !== 'string' || !body.fullName.trim() || body.fullName.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Full name must be between 1 and 100 characters.' });
    }
    updates.fullName = body.fullName.trim();
  }
  if (Object.hasOwn(body, 'phone')) {
    if (typeof body.phone !== 'string' || !/^\d{10}$/.test(body.phone.trim())) {
      return res.status(400).json({ success: false, message: 'Enter a valid 10-digit mobile number.' });
    }
    updates.phone = body.phone.trim();
  }
  if (Object.hasOwn(body, 'isAvailable')) {
    if (typeof body.isAvailable !== 'boolean') return res.status(400).json({ success: false, message: 'isAvailable must be true or false.' });
    updates.isAvailable = body.isAvailable;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ success: false, message: 'Provide at least one doctor profile field to update.' });

  let session;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const doctor = await Doctor.findOne({ userId: req.user.id }).session(session);
      if (!doctor) {
        const error = new Error('Doctor profile is not configured for this account.');
        error.statusCode = 404;
        throw error;
      }
      const user = await User.findOne({ _id: req.user.id, role: 'doctor' }).session(session);
      if (!user) {
        const error = new Error('Doctor account not found.');
        error.statusCode = 404;
        throw error;
      }
      if (updates.fullName) {
        doctor.fullName = updates.fullName;
        user.name = updates.fullName;
      }
      if (updates.phone) user.phone = updates.phone;
      if (updates.isAvailable !== undefined) doctor.isAvailable = updates.isAvailable;
      await Promise.all([doctor.save({ session }), user.save({ session })]);
    });
    return getDoctorProfile(req, res);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'That phone number is already registered.' });
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return res.status(500).json({ success: false, message: 'Unable to update the doctor profile.' });
  } finally {
    if (session) await session.endSession();
  }
};

const getDoctorDashboard = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const doctor = await getDoctorForRequest(req);
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor profile is not configured for this account.' });

  const todayKey = getIndiaDateKey();
  const todayFilter = { ...doctorBookingScope(doctor), appointmentDate: activeDateRange(todayKey) };
  const upcomingFilter = {
    ...doctorBookingScope(doctor),
    appointmentDate: { $gte: activeDateRange(todayKey).$lt },
    status: { $in: ['confirmed', 'scheduled', 'checked-in', 'waiting'] },
  };
  try {
    const [todayBookings, upcomingAppointments, todayAppointmentCount, upcomingAppointmentCount, completedAppointments, cancelledAppointments] = await Promise.all([
      populateAppointmentQuery(Booking.find(todayFilter).sort({ tokenNumber: 1 })).lean(),
      populateAppointmentQuery(Booking.find(upcomingFilter).sort({ appointmentDate: 1, slotStart: 1, tokenNumber: 1 }).limit(10)).lean(),
      Booking.countDocuments({ ...todayFilter, status: { $nin: ['cancelled', 'missed'] } }),
      Booking.countDocuments(upcomingFilter),
      Booking.countDocuments({ ...todayFilter, status: 'completed' }),
      Booking.countDocuments({ ...todayFilter, status: 'cancelled' }),
    ]);
    const queue = buildQueueSnapshot(todayBookings, doctor.averageConsultationMinutes);
    const appointments = orderByToken(todayBookings).map((booking) => ({
      ...booking,
      patientName: booking.patientId?.name || 'Patient',
    }));

    return res.status(200).json({
      success: true,
      message: 'Doctor dashboard loaded.',
      data: {
        doctor,
        date: todayKey,
        summary: {
          todayAppointments: todayAppointmentCount,
          completedAppointments,
          waitingPatients: queue.totalWaitingPatients,
          currentlyConsulting: queue.currentlyConsulting,
          upcomingAppointments: upcomingAppointmentCount,
        },
        queue,
        todayAppointments: appointments,
        upcomingAppointments,
        queues: groupBySlot(todayBookings, doctor.averageConsultationMinutes),
        cancelledAppointments,
      },
    });
  } catch (error) {
    console.error(`[doctor] Dashboard query failed (${error.name || 'Error'}; code ${error.code || 'none'}).`);
    return res.status(500).json({ success: false, message: 'Unable to load the doctor dashboard.' });
  }
};

const getDoctorAppointments = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const doctor = await getDoctorForRequest(req);
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor profile is not configured for this account.' });

  const dateKey = String(req.query.date || getIndiaDateKey());
  if (!isValidDateKey(dateKey)) return res.status(400).json({ success: false, message: 'Choose a valid appointment date.' });
  const status = String(req.query.status || 'all').toLowerCase();
  const allowedStatuses = ['all', 'booked', 'waiting', 'in_consultation', 'in-progress', 'completed', 'cancelled', 'missed'];
  if (!allowedStatuses.includes(status)) return res.status(400).json({ success: false, message: 'Unsupported appointment status filter.' });

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = { ...doctorBookingScope(doctor), appointmentDate: activeDateRange(dateKey) };
  if (status === 'booked') filter.status = { $in: ['confirmed', 'scheduled', 'checked-in'] };
  else if (status !== 'all') filter.status = status;

  const search = String(req.query.search || '').trim();
  if (search) {
    const expression = new RegExp(`^${escapeRegex(search)}$`, 'i');
    const searchConditions = [{ bookingId: expression }];
    if (/^\d+$/.test(search)) searchConditions.push({ tokenNumber: Number(search) });
    const matchingPatients = await User.find({ role: 'patient', name: new RegExp(escapeRegex(search), 'i') }).select('_id').lean();
    searchConditions.push({ patientId: { $in: matchingPatients.map((patient) => patient._id) } });
    filter.$or = searchConditions;
  }

  const sortBy = req.query.sort === 'time' ? { slotStart: 1, tokenNumber: 1 } : { tokenNumber: 1, slotStart: 1 };
  try {
    const [appointments, total] = await Promise.all([
      populateAppointmentQuery(Booking.find(filter).sort(sortBy).skip((page - 1) * limit).limit(limit)).lean(),
      Booking.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      message: appointments.length ? 'Appointments loaded.' : 'No appointments match this schedule.',
      data: { appointments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    console.error(`[doctor] Appointment query failed (${error.name || 'Error'}; code ${error.code || 'none'}).`);
    return res.status(500).json({ success: false, message: 'Unable to load doctor appointments.' });
  }
};

const getDoctorQueue = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const doctor = await getDoctorForRequest(req);
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor profile is not configured for this account.' });
  const dateKey = String(req.query.date || getIndiaDateKey());
  if (!isValidDateKey(dateKey)) return res.status(400).json({ success: false, message: 'Choose a valid queue date.' });

  try {
    const bookings = await populateAppointmentQuery(Booking.find({
      ...doctorBookingScope(doctor),
      appointmentDate: activeDateRange(dateKey),
    }).sort({ tokenNumber: 1 })).lean();
    return res.status(200).json({
      success: true,
      message: bookings.length ? 'Live queue loaded.' : 'No appointments are scheduled for this queue.',
      data: { date: dateKey, queues: groupBySlot(bookings, doctor.averageConsultationMinutes) },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load the doctor queue.' });
  }
};

const doctorStatusTransitions = {
  confirmed: ['waiting', 'cancelled', 'missed'],
  scheduled: ['waiting', 'cancelled', 'missed'],
  'checked-in': ['waiting', 'cancelled', 'missed'],
  waiting: ['in_consultation', 'cancelled', 'missed'],
  in_consultation: ['completed'],
  'in-progress': ['completed'],
};

const updateDoctorAppointmentStatus = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const doctor = await getDoctorForRequest(req);
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor profile is not configured for this account.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });

  const nextStatus = String(req.body.status || '');
  if (!['waiting', 'in_consultation', 'completed', 'cancelled', 'missed'].includes(nextStatus)) {
    return res.status(400).json({ success: false, message: 'Unsupported queue status.' });
  }
  const consultationNotes = req.body.consultationNotes;
  if (consultationNotes !== undefined && (typeof consultationNotes !== 'string' || consultationNotes.length > 5000)) {
    return res.status(400).json({ success: false, message: 'Consultation notes must be 5,000 characters or fewer.' });
  }

  let session;
  let updatedBooking;
  let pendingNotification = null;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      pendingNotification = null;
      const current = await Booking.findOne({ _id: req.params.id, ...doctorBookingScope(doctor) }).session(session);
      if (!current) {
        const error = new Error('Appointment not found for this doctor.');
        error.statusCode = 404;
        throw error;
      }
      if (!doctorStatusTransitions[current.status]?.includes(nextStatus)) {
        const error = new Error(`Cannot change appointment from ${current.status} to ${nextStatus}.`);
        error.statusCode = 409;
        throw error;
      }

      const updates = { status: nextStatus };
      if (nextStatus === 'waiting' && !current.checkedInAt) updates.checkedInAt = new Date();
      if (nextStatus === 'in_consultation') updates.consultationStartedAt = new Date();
      if (nextStatus === 'completed') updates.consultationCompletedAt = new Date();
      if (nextStatus === 'missed') updates.missedAt = new Date();
      if (consultationNotes !== undefined) updates.consultationNotes = consultationNotes.trim();

      updatedBooking = await Booking.findOneAndUpdate(
        { _id: current._id, status: current.status },
        { $set: updates },
        { new: true, session, runValidators: true }
      );
      if (!updatedBooking) {
        const error = new Error('Appointment changed while updating. Refresh and retry.');
        error.statusCode = 409;
        throw error;
      }

      if (nextStatus === 'cancelled') {
        const slot = await SlotOverride.findOneAndUpdate(
          { _id: current.slotId, activeBookingCount: { $gt: 0 } },
          { $inc: { activeBookingCount: -1 } },
          { new: true, session }
        );
        if (!slot) {
          const error = new Error('Appointment capacity could not be updated; no changes were saved.');
          error.statusCode = 409;
          throw error;
        }
      }

      const notificationType = nextStatus === 'cancelled' ? 'appointment-cancelled' : nextStatus === 'completed' ? 'booking-completed' : 'queue-update';
      const notificationTitle = nextStatus === 'cancelled' ? 'Appointment cancelled' : nextStatus === 'completed' ? 'Consultation completed' : 'Queue status updated';
      const notificationResult = await createNotification({
        userId: current.patientId,
        userRole: 'patient',
        type: notificationType,
        title: notificationTitle,
        message: `Appointment ${current.bookingId} status changed to ${nextStatus.replaceAll('_', ' ')}.`,
        relatedAppointmentId: current._id,
        dedupeKey: `appointment:${current._id}:status:${nextStatus}:${updatedBooking.updatedAt.getTime()}`,
      }, { session });
      if (notificationResult.created) pendingNotification = notificationResult.notification;
    });

    const io = req.app.get('io');
    if (pendingNotification) {
      try {
        await deliverNotification(io, pendingNotification);
      } catch (error) {
        console.error(`[notifications] Queue notification delivery failed (${error.name || 'Error'}).`);
      }
    }
    try {
      await broadcastQueueUpdates(io, doctor, getIndiaDateKey(updatedBooking.appointmentDate));
    } catch (broadcastError) {
      console.error('[socket] Queue broadcast failed after committed update.');
    }

    const responseBooking = await populateAppointmentQuery(Booking.findById(updatedBooking._id)).lean();
    return res.status(200).json({ success: true, message: 'Appointment status updated.', data: { booking: responseBooking } });
  } catch (error) {
    if (error.code === 20 || /transaction numbers are only allowed|replica set|transaction support/i.test(error.message || '')) {
      return res.status(503).json({ success: false, message: 'Queue updates require MongoDB transaction support.' });
    }
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : 'Unable to update appointment status.',
    });
  } finally {
    if (session) await session.endSession();
  }
};

const getPatientQueueStatus = async (req, res) => {
  if (!isDatabaseReady()) return res.status(503).json({ success: false, message: 'Patient queue tracking requires a configured MongoDB database.' });
  if (!mongoose.isValidObjectId(req.user?.id)) return res.status(401).json({ success: false, message: 'A database-backed patient account is required.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });

  try {
    const booking = await Booking.findOne({ _id: req.params.id, patientId: req.user.id }).lean();
    if (!booking) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    const siblingBookings = await Booking.find({
      slotId: booking.slotId,
      appointmentDate: activeDateRange(getIndiaDateKey(booking.appointmentDate)),
      status: { $in: ACTIVE_QUEUE_STATUSES },
    }).sort({ tokenNumber: 1 }).lean();
    const ahead = siblingBookings.filter((item) => item.tokenNumber < booking.tokenNumber);
    const current = siblingBookings.find((item) => CONSULTING_STATUSES.includes(item.status));
    const doctor = booking.doctorId ? await Doctor.findById(booking.doctorId).select('averageConsultationMinutes').lean() : null;
    return res.status(200).json({
      success: true,
      message: 'Patient queue status loaded.',
      data: { queueStatus: buildPatientQueueStatus(booking, ahead, current?.tokenNumber ?? null, doctor?.averageConsultationMinutes) },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load patient queue status.' });
  }
};

const listDoctors = async (req, res) => {
  const page = parsePage(req.query.page);
  const limit = parseLimit(req.query.limit);
  const hospitalId = String(req.query.hospitalId || '').trim();

  if (hospitalId && !mongoose.isValidObjectId(hospitalId)) {
    return res.status(400).json({ success: false, message: 'Invalid hospital ID.' });
  }
  if (!isDatabaseReady()) {
    return res.status(503).json({ success: false, message: 'Doctor data is unavailable until MongoDB is connected.' });
  }

  const filter = {};
  if (hospitalId) filter.hospitalId = hospitalId;
  if (req.query.department) {
    filter.department = new RegExp(`^${escapeRegex(String(req.query.department).trim())}$`, 'i');
  }
  if (req.query.available === 'true') filter.isAvailable = true;
  if (req.query.search) {
    const expression = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ fullName: expression }, { specialisation: expression }, { department: expression }];
  }

  try {
    const [doctors, total] = await Promise.all([
      Doctor.find(filter)
        .select(publicFields)
        .sort({ fullName: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Doctor.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: doctors.length ? 'Doctors loaded.' : 'No doctors match the selected filters.',
      data: { doctors, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load doctors.' });
  }
};

const getDoctorById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid doctor ID.' });
  }
  if (!isDatabaseReady()) {
    return res.status(503).json({ success: false, message: 'Doctor data is unavailable until the database is configured.' });
  }

  try {
    const doctor = await Doctor.findOne({ _id: req.params.id, isAvailable: true }).select(publicFields).lean();
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found.' });
    return res.status(200).json({ success: true, message: 'Doctor loaded.', data: { doctor } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load doctor details.' });
  }
};

module.exports = {
  listDoctors,
  getDoctorById,
  getDoctorProfile,
  updateDoctorProfile,
  getDoctorDashboard,
  getDoctorAppointments,
  getDoctorQueue,
  updateDoctorAppointmentStatus,
  broadcastQueueUpdates,
  getPatientQueueStatus,
};
