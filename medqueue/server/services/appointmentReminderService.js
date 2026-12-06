const Booking = require('../models/Booking');
const { notifyUser } = require('./notificationService');

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const ACTIVE_APPOINTMENT_STATUSES = ['confirmed', 'scheduled'];

const getAppointmentInstant = (booking) => {
  const date = new Date(booking.appointmentDate);
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(booking.slotStart || '');
  if (Number.isNaN(date.getTime()) || !match) return null;
  const dateKey = date.toISOString().slice(0, 10);
  const [year, month, day] = dateKey.split('-').map(Number);
  const indiaLocalTime = Date.UTC(year, month - 1, day, Number(match[1]), Number(match[2]));
  return new Date(indiaLocalTime - (5 * 60 + 30) * 60 * 1000);
};

const getDueReminderOffsets = (booking, now = new Date()) => {
  const appointmentAt = getAppointmentInstant(booking);
  if (!appointmentAt || !ACTIVE_APPOINTMENT_STATUSES.includes(booking.status)) return [];
  const remaining = appointmentAt.getTime() - now.getTime();
  if (remaining <= 0) return [];
  const offsets = [];
  if (remaining <= DAY_MS && remaining > HOUR_MS) offsets.push('24h');
  if (remaining <= HOUR_MS) offsets.push('1h');
  return offsets;
};

const processDueAppointmentReminders = async (now = new Date(), io, { bookingIds } = {}) => {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(today.getTime() + 3 * DAY_MS);
  const filter = {
    appointmentDate: { $gte: today, $lt: end },
    status: { $in: ACTIVE_APPOINTMENT_STATUSES },
  };
  if (bookingIds) filter._id = { $in: bookingIds };
  const bookings = await Booking.find(filter)
    .select('_id bookingId patientId doctorId hospitalId appointmentDate slotStart status')
    .populate('patientId', '_id role isActive')
    .populate({ path: 'doctorId', select: 'userId', populate: { path: 'userId', select: '_id role isActive' } })
    .lean();

  let createdCount = 0;
  for (const booking of bookings) {
    const offsets = getDueReminderOffsets(booking, now);
    if (!offsets.length || booking.patientId?.role !== 'patient' || booking.patientId.isActive === false) continue;

    for (const offset of offsets) {
      const currentBooking = await Booking.findOne({
        _id: booking._id,
        status: { $in: ACTIVE_APPOINTMENT_STATUSES },
      }).select('_id bookingId patientId doctorId appointmentDate slotStart status').lean();
      if (!currentBooking) continue;
      const stillDue = getDueReminderOffsets(currentBooking, now).includes(offset);
      if (!stillDue) continue;

      const dueAt = getAppointmentInstant(currentBooking);
      const hours = offset === '24h' ? 24 : 1;
      const message = `Appointment ${currentBooking.bookingId} is scheduled for ${dueAt.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      })}.`;
      const recipients = [{
        userId: booking.patientId._id,
        userRole: 'patient',
        dedupeSuffix: String(booking.patientId._id),
      }];
      const doctorUser = booking.doctorId?.userId;
      if (doctorUser?._id && doctorUser.role === 'doctor' && doctorUser.isActive !== false) {
        recipients.push({ userId: doctorUser._id, userRole: 'doctor', dedupeSuffix: String(doctorUser._id) });
      }

      for (const recipient of recipients) {
        const result = await notifyUser(io, {
          ...recipient,
          type: 'appointment-reminder',
          title: `Appointment reminder (${hours} hour${hours === 1 ? '' : 's'})`,
          message,
          relatedAppointmentId: currentBooking._id,
          dedupeKey: `appointment:${currentBooking._id}:reminder:${offset}:${recipient.dedupeSuffix}`,
        });
        if (result.created) createdCount += 1;
      }
    }
  }
  return { checkedCount: bookings.length, createdCount };
};

const startAppointmentReminderScheduler = (io, intervalMs = 60_000, {
  env = process.env,
  runReminderPoll = processDueAppointmentReminders,
  setIntervalFn = setInterval,
  clearIntervalFn = clearInterval,
  logger = console,
} = {}) => {
  if (env.DISABLE_REMINDER_SCHEDULER === 'true') {
    logger.info('[reminders] Scheduler intentionally disabled by DISABLE_REMINDER_SCHEDULER=true.');
    return () => {};
  }

  let running = false;
  const poll = async () => {
    if (running) return;
    running = true;
    try {
      const result = await runReminderPoll(new Date(), io);
      if (result.createdCount) console.info(`[reminders] Created ${result.createdCount} due appointment reminder(s).`);
    } catch (error) {
      console.error(`[reminders] Reminder poll failed (${error.name || 'Error'}).`);
    } finally {
      running = false;
    }
  };
  void poll();
  const timer = setIntervalFn(poll, intervalMs);
  timer.unref?.();
  logger.info(`[reminders] Scheduler started (interval ${intervalMs}ms).`);
  return () => clearIntervalFn(timer);
};

module.exports = {
  getAppointmentInstant,
  getDueReminderOffsets,
  processDueAppointmentReminders,
  startAppointmentReminderScheduler,
};
