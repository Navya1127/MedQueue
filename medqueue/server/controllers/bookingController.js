const crypto = require('crypto');
const mongoose = require('mongoose');

const Booking = require('../models/Booking');
const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');
const SlotOverride = require('../models/SlotOverride');
const User = require('../models/User');
const {
  dateKeyToUtcDate,
  getBookingDateWindow,
  getIndiaDateKey,
  isFutureSlot,
  isValidDateKey,
  validateBookingDate,
} = require('../services/bookingDateService');
const { buildAppointmentPdf } = require('../services/pdfService');
const { createNotification, deliverNotification } = require('../services/notificationService');
const { buildScheduleKey, getSlotAvailability } = require('../services/slotAvailabilityService');
const { broadcastQueueUpdates } = require('./doctorController');

const isDatabaseReady = () => mongoose.connection.readyState === 1;
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const getPatientId = (req) => (mongoose.isValidObjectId(req.user?.id) ? req.user.id : null);
const parseId = (value) => (mongoose.isValidObjectId(value) ? value : null);
const getDateRange = (firstDateKey, lastDateKey) => ({
  $gte: dateKeyToUtcDate(firstDateKey),
  $lt: new Date(dateKeyToUtcDate(lastDateKey).getTime() + 86400000),
});

const sendDatabaseUnavailable = (res) =>
  res.status(503).json({ success: false, message: 'Booking requires a configured MongoDB database.' });

const getScope = async ({ hospitalId, department, doctorId, session }) => {
  if (!parseId(hospitalId) || !department || typeof department !== 'string') {
    const error = new Error('A valid hospital and department are required.');
    error.statusCode = 400;
    throw error;
  }

  const queryOptions = session ? { session } : {};
  const hospitalQuery = Hospital.findOne({ _id: hospitalId, isActive: true }).select('name departments');
  const hospital = await hospitalQuery.setOptions(queryOptions);
  if (!hospital) {
    const error = new Error('Hospital not found.');
    error.statusCode = 404;
    throw error;
  }

  const normalizedDepartment = hospital.departments.find(
    (item) => String(item).toLocaleLowerCase() === department.trim().toLocaleLowerCase()
  );
  if (!normalizedDepartment) {
    const error = new Error('Department is not available at this hospital.');
    error.statusCode = 404;
    throw error;
  }

  let doctor = null;
  if (doctorId) {
    if (!parseId(doctorId)) {
      const error = new Error('Invalid doctor ID.');
      error.statusCode = 400;
      throw error;
    }
    const doctorQuery = Doctor.findOne({
      _id: doctorId,
      hospitalId,
      isAvailable: true,
      department: new RegExp(`^${escapeRegex(normalizedDepartment)}$`, 'i'),
    }).select('fullName hospitalId department userId');
    doctor = await doctorQuery.setOptions(queryOptions);
    if (!doctor) {
      const error = new Error('Doctor is not available for this hospital and department.');
      error.statusCode = 404;
      throw error;
    }
  }

  return { hospital, department: normalizedDepartment, doctor };
};

const validateScopeQuery = async (req, res) => {
  const { hospitalId, department, doctorId } = req.query;
  try {
    return await getScope({ hospitalId, department, doctorId });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Unable to validate booking selection.' });
    return null;
  }
};

const serializeSlot = (slot) => {
  const availability = getSlotAvailability(slot);
  return {
    id: slot._id,
    date: slot.date.toISOString().slice(0, 10),
    startTime: slot.startTime,
    endTime: slot.endTime,
    period: slot.period,
    status: availability.status,
    remainingCapacity: availability.remainingCapacity,
  };
};

const findConfiguredSlots = ({ hospitalId, department, doctorId, dateRange, session }) => {
  const filter = {
    hospitalId,
    department: new RegExp(`^${escapeRegex(department)}$`, 'i'),
    date: dateRange,
    isActive: true,
    status: { $in: ['available', 'booked', 'blocked'] },
    doctorId: doctorId || null,
  };
  let query = SlotOverride.find(filter).sort({ date: 1, startTime: 1 });
  if (session) query = query.session(session);
  return query;
};

const getAvailableDates = async (req, res) => {
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  const scope = await validateScopeQuery(req, res);
  if (!scope) return;

  const { today, lastBookableDate } = getBookingDateWindow();
  try {
    const slots = await findConfiguredSlots({
      hospitalId: req.query.hospitalId,
      department: scope.department,
      doctorId: scope.doctor?._id,
      dateRange: getDateRange(today, lastBookableDate),
    });
    const dates = new Map();
    slots.forEach((slot) => {
      const dateKey = slot.date.toISOString().slice(0, 10);
      if (!isFutureSlot(dateKey, slot.startTime)) return;
      const { status, remainingCapacity } = getSlotAvailability(slot);
      if (!['available', 'almost-full'].includes(status)) return;
      const current = dates.get(dateKey) || { date: dateKey, availableSlots: 0, remainingCapacity: 0 };
      current.availableSlots += 1;
      current.remainingCapacity += remainingCapacity;
      dates.set(dateKey, current);
    });

    return res.status(200).json({
      success: true,
      message: dates.size ? 'Available dates loaded.' : 'No appointment dates are configured for this selection.',
      data: { dates: [...dates.values()], today, lastBookableDate },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load appointment dates.' });
  }
};

const getAvailableSlots = async (req, res) => {
  const dateValidation = validateBookingDate(String(req.query.date || ''));
  if (!dateValidation.valid) {
    return res.status(400).json({ success: false, message: dateValidation.reason });
  }
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  const scope = await validateScopeQuery(req, res);
  if (!scope) return;

  try {
    const slots = await findConfiguredSlots({
      hospitalId: req.query.hospitalId,
      department: scope.department,
      doctorId: scope.doctor?._id,
      dateRange: getDateRange(req.query.date, req.query.date),
    });
    const availableSlots = slots
      .filter((slot) => isFutureSlot(req.query.date, slot.startTime))
      .map(serializeSlot);

    return res.status(200).json({
      success: true,
      message: availableSlots.length ? 'Available time slots loaded.' : 'No time slots are available for this date.',
      data: { slots: availableSlots },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load time slots.' });
  }
};

const buildBookingId = () => `MQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const createBooking = async (req, res) => {
  const { hospitalId, department, doctorId, slotId, appointmentDate } = req.body;
  const idempotencyKey = String(req.body.idempotencyKey || req.get('Idempotency-Key') || '').trim();
  if (!idempotencyKey || idempotencyKey.length > 100) {
    return res.status(400).json({ success: false, message: 'A valid booking request key is required.' });
  }
  if (!parseId(slotId)) return res.status(400).json({ success: false, message: 'Invalid time slot ID.' });

  const dateKey = String(appointmentDate || '');
  const dateValidation = validateBookingDate(dateKey);
  if (!dateValidation.valid) return res.status(400).json({ success: false, message: dateValidation.reason });

  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'A database-backed patient account is required to book.' });

  let session;
  try {
    const patient = await User.findById(patientId).select('name role isActive').lean();
    if (!patient || patient.role !== 'patient' || patient.isActive === false) {
      return res.status(401).json({ success: false, message: 'A valid active patient account is required.' });
    }

    session = await mongoose.startSession();
    let booking;
    let alreadyCreated = false;
    let pendingNotifications = [];

    await session.withTransaction(async () => {
      pendingNotifications = [];
      const existing = await Booking.findOne({ patientId, idempotencyKey }).session(session);
      if (existing) {
        booking = existing;
        alreadyCreated = true;
        return;
      }

      const scope = await getScope({ hospitalId, department, doctorId, session });
      const slotDate = dateKeyToUtcDate(dateKey);
      const slotScopeFilter = {
        _id: slotId,
        hospitalId,
        department: new RegExp(`^${escapeRegex(scope.department)}$`, 'i'),
        doctorId: scope.doctor?._id || null,
        date: slotDate,
        status: 'available',
        isActive: true,
      };
      const currentSlot = await SlotOverride.findOne(slotScopeFilter).session(session);
      if (!currentSlot) {
        const error = new Error('This time slot is full or no longer available. Refresh availability and choose another slot.');
        error.statusCode = 409;
        throw error;
      }
      const activeBooking = await Booking.findOne({
        patientId,
        slotId,
        status: { $in: ['confirmed', 'scheduled', 'checked-in', 'waiting', 'in_consultation', 'in-progress'] },
      }).session(session);
      if (activeBooking) {
        const error = new Error('You already have an active booking for this time slot.');
        error.statusCode = 409;
        throw error;
      }
      if (!isFutureSlot(dateKey, currentSlot.startTime)) {
        const error = new Error('This appointment time has already passed. Choose another slot.');
        error.statusCode = 400;
        throw error;
      }
      const reservedSlot = await SlotOverride.findOneAndUpdate(
        { ...slotScopeFilter, $expr: { $lt: ['$activeBookingCount', '$capacity'] } },
        { $inc: { activeBookingCount: 1, nextTokenNumber: 1 } },
        { new: true, session, runValidators: true }
      );
      if (!reservedSlot) {
        const error = new Error('This time slot is full or no longer available. Refresh availability and choose another slot.');
        error.statusCode = 409;
        throw error;
      }

      const scheduleKey = reservedSlot.scheduleKey || buildScheduleKey({
        hospitalId,
        department: scope.department,
        doctorId: scope.doctor?._id,
        dateKey,
        startTime: reservedSlot.startTime,
        endTime: reservedSlot.endTime,
      });
      const bookingRecord = new Booking({
        bookingId: buildBookingId(),
        patientId,
        hospitalId,
        doctorId: scope.doctor?._id,
        department: scope.department,
        slotId: reservedSlot._id,
        slotStart: reservedSlot.startTime,
        slotEnd: reservedSlot.endTime,
        appointmentDate: slotDate,
        tokenNumber: reservedSlot.nextTokenNumber,
        tokenGroupKey: scheduleKey,
        idempotencyKey,
        status: 'confirmed',
      });
      await bookingRecord.save({ session });
      booking = bookingRecord;
      const patientNotification = await createNotification({
        userId: patientId,
        userRole: 'patient',
        type: 'appointment-confirmed',
        title: 'Appointment confirmed',
        message: `${scope.hospital.name} · ${scope.department} · ${dateKey} · ${reservedSlot.startTime}-${reservedSlot.endTime}. Token ${reservedSlot.nextTokenNumber}.`,
        relatedAppointmentId: bookingRecord._id,
        dedupeKey: `appointment:${bookingRecord._id}:confirmed:patient`,
      }, { session });
      if (patientNotification.created) pendingNotifications.push(patientNotification.notification);
      if (scope.doctor?.userId) {
        const doctorNotification = await createNotification({
          userId: scope.doctor.userId,
          userRole: 'doctor',
          type: 'appointment-booked',
          title: 'New appointment booked',
          message: `${scope.department} · ${dateKey} · ${reservedSlot.startTime}-${reservedSlot.endTime}. Token ${reservedSlot.nextTokenNumber}.`,
          relatedAppointmentId: bookingRecord._id,
          dedupeKey: `appointment:${bookingRecord._id}:booked:doctor`,
        }, { session });
        if (doctorNotification.created) pendingNotifications.push(doctorNotification.notification);
      }
    });

    for (const notification of pendingNotifications) {
      try {
        await deliverNotification(req.app.get('io'), notification);
      } catch (error) {
        console.error(`[notifications] Booking notification delivery failed (${error.name || 'Error'}).`);
      }
    }
    const responseBooking = await Booking.findById(booking._id)
      .populate('hospitalId', 'name city district address')
      .populate('doctorId', 'fullName department qualification')
      .lean();
    return res.status(alreadyCreated ? 200 : 201).json({
      success: true,
      message: alreadyCreated ? 'This booking was already confirmed.' : 'Appointment confirmed.',
      data: { booking: responseBooking },
    });
  } catch (error) {
    const transactionUnavailable = error.code === 20 || /transaction numbers are only allowed|replica set|transaction support/i.test(error.message || '');
    if (transactionUnavailable) {
      return res.status(503).json({
        success: false,
        message: 'Booking is disabled because this MongoDB deployment does not support transactions. Use a replica set or MongoDB Atlas.',
      });
    }
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    if (error.code === 11000) {
      const existing = await Booking.findOne({ patientId, idempotencyKey }).lean();
      if (existing) return res.status(200).json({ success: true, message: 'This booking was already confirmed.', data: { booking: existing } });
      return res.status(409).json({ success: false, message: 'A duplicate booking or token conflict was detected. Refresh availability and retry.' });
    }
    return res.status(500).json({ success: false, message: 'Unable to confirm this appointment.' });
  } finally {
    if (session) await session.endSession();
  }
};

const getOwnedBooking = async (req) => {
  const patientId = getPatientId(req);
  if (!patientId) return null;
  const identifier = String(req.params.id || '');
  const filter = mongoose.isValidObjectId(identifier)
    ? { _id: identifier, patientId }
    : { bookingId: identifier, patientId };
  return Booking.findOne(filter)
    .populate('hospitalId', 'name city district address')
    .populate('doctorId', 'fullName department qualification')
    .populate('patientId', 'name')
    .lean();
};

const getMyBookings = async (req, res) => {
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'Invalid patient account.' });

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const status = String(req.query.status || 'all').toLowerCase();
  const supportedStatuses = ['all', 'upcoming', 'completed', 'cancelled', 'confirmed', 'rescheduled'];
  if (!supportedStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Unsupported booking status filter.' });
  }

  try {
    const filter = { patientId };
    const clauses = [];
    if (status === 'upcoming') {
      const todayStart = dateKeyToUtcDate(getIndiaDateKey());
      filter.status = { $in: ['confirmed', 'scheduled'] };
      clauses.push({
        $or: [
          { appointmentDate: { $gt: todayStart } },
          { appointmentDate: todayStart, slotStart: { $gt: getIndiaTime() } },
        ],
      });
    } else if (status !== 'all') {
      filter.status = status;
    }

    const search = String(req.query.search || '').trim();
    if (search) {
      const expression = new RegExp(escapeRegex(search), 'i');
      const matchingHospitals = await Hospital.find({ name: expression }).select('_id').lean();
      clauses.push({
        $or: [
          { bookingId: expression },
          { department: expression },
          { hospitalId: { $in: matchingHospitals.map((hospital) => hospital._id) } },
        ],
      });
    }
    if (clauses.length) filter.$and = clauses;

    const sort = status === 'upcoming' ? { appointmentDate: 1, slotStart: 1 } : { appointmentDate: -1, createdAt: -1 };
    const [bookings, total] = await Promise.all([
      Booking.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('hospitalId', 'name city district')
      .populate('doctorId', 'fullName department')
      .lean(),
      Booking.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      message: bookings.length ? 'Bookings loaded.' : 'No bookings match this view.',
      data: { bookings, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load bookings.' });
  }
};

const getBooking = async (req, res) => {
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  try {
    const booking = await getOwnedBooking(req);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
    return res.status(200).json({ success: true, message: 'Booking loaded.', data: { booking } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load booking.' });
  }
};

const getBookingToken = async (req, res) => {
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  try {
    const booking = await getOwnedBooking(req);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
    return res.status(200).json({
      success: true,
      message: 'Digital token loaded.',
      data: { token: {
        bookingId: booking.bookingId,
        tokenNumber: booking.tokenNumber,
        hospital: booking.hospitalId,
        department: booking.department,
        doctor: booking.doctorId,
        appointmentDate: booking.appointmentDate,
        startTime: booking.slotStart,
        endTime: booking.slotEnd,
        status: booking.status,
        patientName: booking.patientId?.name,
      } },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to load appointment token.' });
  }
};

const getBookingPdf = async (req, res) => {
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  try {
    const booking = await getOwnedBooking(req);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
    const pdf = await buildAppointmentPdf(booking);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${booking.bookingId}.pdf"`,
      'Content-Length': pdf.length,
      'Cache-Control': 'private, no-store',
    });
    return res.status(200).send(pdf);
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to create the appointment confirmation PDF.' });
  }
};

const cancelBooking = async (req, res) => {
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  const patientId = getPatientId(req);
  if (!patientId) return res.status(401).json({ success: false, message: 'Invalid patient account.' });
  const bookingFilter = mongoose.isValidObjectId(req.params.id)
    ? { _id: req.params.id, patientId, status: { $in: ['confirmed', 'scheduled'] } }
    : { bookingId: req.params.id, patientId, status: { $in: ['confirmed', 'scheduled'] } };

  let session;
  try {
    session = await mongoose.startSession();
    let cancelledBooking;
    let pendingNotifications = [];
    await session.withTransaction(async () => {
      pendingNotifications = [];
      cancelledBooking = await Booking.findOneAndUpdate(
        bookingFilter,
        { $set: { status: 'cancelled' } },
        { new: true, session }
      );
      if (!cancelledBooking) {
        const error = new Error('Confirmed booking not found.');
        error.statusCode = 404;
        throw error;
      }
      const slot = await SlotOverride.findOneAndUpdate(
        { _id: cancelledBooking.slotId, activeBookingCount: { $gt: 0 } },
        { $inc: { activeBookingCount: -1 } },
        { new: true, session }
      );
      if (!slot) {
        const error = new Error('Slot capacity record is inconsistent; cancellation was not applied.');
        error.statusCode = 409;
        throw error;
      }
      const patientNotification = await createNotification({
        userId: patientId,
        userRole: 'patient',
        type: 'appointment-cancelled',
        title: 'Appointment cancelled',
        message: `${cancelledBooking.bookingId} was cancelled. Its token number will not be reused.`,
        relatedAppointmentId: cancelledBooking._id,
        dedupeKey: `appointment:${cancelledBooking._id}:cancelled:patient`,
      }, { session });
      if (patientNotification.created) pendingNotifications.push(patientNotification.notification);
      if (cancelledBooking.doctorId) {
        const doctor = await Doctor.findById(cancelledBooking.doctorId).select('userId').session(session).lean();
        if (doctor?.userId) {
          const doctorNotification = await createNotification({
            userId: doctor.userId,
            userRole: 'doctor',
            type: 'appointment-cancelled',
            title: 'Appointment cancelled',
            message: `${cancelledBooking.bookingId} was cancelled by the patient.`,
            relatedAppointmentId: cancelledBooking._id,
            dedupeKey: `appointment:${cancelledBooking._id}:cancelled:doctor`,
          }, { session });
          if (doctorNotification.created) pendingNotifications.push(doctorNotification.notification);
        }
      }
    });

    for (const notification of pendingNotifications) {
      try {
        await deliverNotification(req.app.get('io'), notification);
      } catch (error) {
        console.error(`[notifications] Cancellation notification delivery failed (${error.name || 'Error'}).`);
      }
    }
    if (cancelledBooking.doctorId) {
      try {
        const doctor = await Doctor.findById(cancelledBooking.doctorId).select('_id averageConsultationMinutes').lean();
        if (doctor) await broadcastQueueUpdates(req.app.get('io'), doctor, getIndiaDateKey(cancelledBooking.appointmentDate));
      } catch (error) {
        console.error(`[socket] Cancellation queue update failed (${error.name || 'Error'}).`);
      }
    }
    return res.status(200).json({ success: true, message: 'Booking cancelled.', data: { booking: cancelledBooking } });
  } catch (error) {
    if (error.code === 20 || /transaction numbers are only allowed|replica set|transaction support/i.test(error.message || '')) {
      return res.status(503).json({ success: false, message: 'Cancellation requires MongoDB transaction support.' });
    }
    return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : 'Unable to cancel booking.' });
  } finally {
    if (session) await session.endSession();
  }
};

const cancelAdminBooking = async (req, res) => {
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });

  let session;
  let cancelledBooking;
  let notifications = [];
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      notifications = [];
      const current = await Booking.findOne({
        _id: req.params.id,
        status: { $in: ['confirmed', 'scheduled', 'checked-in', 'waiting'] },
      }).session(session);
      if (!current) {
        const error = new Error('An active appointment eligible for cancellation was not found.');
        error.statusCode = 404;
        throw error;
      }

      cancelledBooking = await Booking.findOneAndUpdate(
        { _id: current._id, status: current.status },
        { $set: { status: 'cancelled' } },
        { new: true, session, runValidators: true }
      );
      if (!cancelledBooking) {
        const error = new Error('Appointment changed while cancelling. Refresh and retry.');
        error.statusCode = 409;
        throw error;
      }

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

      const patientNotification = await createNotification({
        userId: current.patientId,
        userRole: 'patient',
        type: 'appointment-cancelled',
        title: 'Appointment cancelled',
        message: `Appointment ${current.bookingId} was cancelled by the hospital administrator.`,
        relatedAppointmentId: current._id,
        dedupeKey: `appointment:${current._id}:cancelled:patient`,
      }, { session });
      if (patientNotification.created) notifications.push(patientNotification.notification);

      if (current.doctorId) {
        const doctor = await Doctor.findById(current.doctorId).select('userId').session(session).lean();
        if (doctor?.userId) {
          const doctorNotification = await createNotification({
            userId: doctor.userId,
            userRole: 'doctor',
            type: 'appointment-cancelled',
            title: 'Appointment cancelled',
            message: `Appointment ${current.bookingId} was cancelled by the hospital administrator.`,
            relatedAppointmentId: current._id,
            dedupeKey: `appointment:${current._id}:cancelled:doctor`,
          }, { session });
          if (doctorNotification.created) notifications.push(doctorNotification.notification);
        }
      }
    });

    const io = req.app.get('io');
    for (const notification of notifications) {
      try {
        await deliverNotification(io, notification);
      } catch (error) {
        console.error(`[notifications] Admin cancellation delivery failed (${error.name || 'Error'}).`);
      }
    }
    if (cancelledBooking.doctorId) {
      try {
        const doctor = await Doctor.findById(cancelledBooking.doctorId).select('_id averageConsultationMinutes').lean();
        if (doctor) await broadcastQueueUpdates(io, doctor, getIndiaDateKey(cancelledBooking.appointmentDate));
      } catch (error) {
        console.error(`[socket] Admin cancellation queue update failed (${error.name || 'Error'}).`);
      }
    }
    return res.status(200).json({ success: true, message: 'Appointment cancelled.', data: { booking: cancelledBooking } });
  } catch (error) {
    if (error.code === 20 || /transaction numbers are only allowed|replica set|transaction support/i.test(error.message || '')) {
      return res.status(503).json({ success: false, message: 'Appointment cancellation requires MongoDB transaction support.' });
    }
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : 'Unable to cancel appointment.',
    });
  } finally {
    if (session) await session.endSession();
  }
};

const configureSlot = async (req, res) => {
  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);
  const { hospitalId, department, doctorId, date, startTime, endTime, period, capacity, lowCapacityThreshold } = req.body;
  const status = req.body.status || 'available';
  if (!parseId(hospitalId)) return res.status(400).json({ success: false, message: 'Invalid hospital ID.' });
  const dateKey = String(date || '');
  if (!isValidDateKey(dateKey)) return res.status(400).json({ success: false, message: 'A valid slot date is required.' });
  if (dateKey < getIndiaDateKey()) return res.status(400).json({ success: false, message: 'Past slot dates are not allowed.' });
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime || '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime || '') || startTime >= endTime) {
    return res.status(400).json({ success: false, message: 'Valid start and end times are required.' });
  }
  if (!['morning', 'afternoon', 'evening'].includes(period)) return res.status(400).json({ success: false, message: 'Select a valid slot period.' });
  if (!['available', 'blocked'].includes(status)) return res.status(400).json({ success: false, message: 'Slot status must be available or blocked.' });
  if (!Number.isInteger(capacity) || capacity < 1) return res.status(400).json({ success: false, message: 'Slot capacity must be a positive whole number.' });
  if (lowCapacityThreshold !== undefined && (!Number.isInteger(lowCapacityThreshold) || lowCapacityThreshold < 1 || lowCapacityThreshold >= capacity)) {
    return res.status(400).json({ success: false, message: 'Almost-full threshold must be a positive number below capacity.' });
  }

  try {
    const scope = await getScope({ hospitalId, department, doctorId });
    const scheduleKey = buildScheduleKey({ hospitalId, department: scope.department, doctorId: scope.doctor?._id, dateKey: date, startTime, endTime });
    const existing = await SlotOverride.findOne({ scheduleKey });
    if (existing && existing.activeBookingCount > capacity) {
      return res.status(409).json({ success: false, message: 'Capacity cannot be reduced below current active bookings.' });
    }
    const conflictingScope = scope.doctor?._id
      ? { $or: [{ doctorId: scope.doctor._id }, { doctorId: null }] }
      : {};
    const overlappingSlot = await SlotOverride.findOne({
      hospitalId,
      department: new RegExp(`^${escapeRegex(scope.department)}$`, 'i'),
      date: dateKeyToUtcDate(date),
      isActive: true,
      status: { $ne: 'blocked' },
      scheduleKey: { $ne: scheduleKey },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
      ...conflictingScope,
    }).select('_id');
    if (overlappingSlot) {
      return res.status(409).json({ success: false, message: 'This time overlaps another active slot in the same booking scope.' });
    }

    const slot = await SlotOverride.findOneAndUpdate(
      { scheduleKey },
      {
        $set: {
          hospitalId,
          doctorId: scope.doctor?._id || undefined,
          department: scope.department,
          date: dateKeyToUtcDate(date),
          slotTime: startTime,
          startTime,
          endTime,
          period,
          capacity,
          ...(lowCapacityThreshold === undefined ? {} : { lowCapacityThreshold }),
          status,
          isActive: true,
        },
        ...(lowCapacityThreshold === undefined ? { $unset: { lowCapacityThreshold: 1 } } : {}),
        $setOnInsert: { scheduleKey, activeBookingCount: 0, nextTokenNumber: 0 },
      },
      { new: true, upsert: true, runValidators: true }
    );
    return res.status(existing ? 200 : 201).json({ success: true, message: 'Appointment slot configured.', data: { slot: serializeSlot(slot) } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'This appointment slot is already configured.' });
    return res.status(500).json({ success: false, message: 'Unable to configure appointment slot.' });
  }
};

module.exports = {
  getAvailableDates,
  getAvailableSlots,
  createBooking,
  getBooking,
  getMyBookings,
  getBookingToken,
  getBookingPdf,
  cancelBooking,
  cancelAdminBooking,
  configureSlot,
};
