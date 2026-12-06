const ACTIVE_QUEUE_STATUSES = ['confirmed', 'scheduled', 'checked-in', 'waiting', 'in_consultation', 'in-progress'];
const WAITING_STATUSES = ['waiting'];
const CONSULTING_STATUSES = ['in_consultation', 'in-progress'];
const BOOKED_STATUSES = ['confirmed', 'scheduled', 'checked-in'];

const orderByToken = (bookings) => [...bookings].sort((left, right) => left.tokenNumber - right.tokenNumber);
const isActiveQueueBooking = (booking) => ACTIVE_QUEUE_STATUSES.includes(booking.status);

const patientName = (booking) => booking.patientId?.name || 'Patient';
const toQueuePatient = (booking) => ({
  bookingId: booking.bookingId,
  tokenNumber: booking.tokenNumber,
  patientName: patientName(booking),
  department: booking.department,
  slotStart: booking.slotStart,
  slotEnd: booking.slotEnd,
  status: booking.status,
});

const buildQueueSnapshot = (bookings, averageConsultationMinutes) => {
  const active = orderByToken(bookings.filter(isActiveQueueBooking));
  const consultingBooking = active.find((booking) => CONSULTING_STATUSES.includes(booking.status)) || null;
  const waitingBookings = active.filter((booking) => WAITING_STATUSES.includes(booking.status));
  const bookedBookings = active.filter((booking) => BOOKED_STATUSES.includes(booking.status));
  const nextBooking = waitingBookings[0] || bookedBookings[0] || null;
  const completedCount = bookings.filter((booking) => booking.status === 'completed').length;
  const pendingAhead = waitingBookings.length + (consultingBooking ? 1 : 0);
  const estimateAvailable = Number.isFinite(averageConsultationMinutes) && averageConsultationMinutes > 0;

  return {
    currentTokenNumber: consultingBooking?.tokenNumber ?? null,
    currentlyConsulting: consultingBooking ? toQueuePatient(consultingBooking) : null,
    nextPatient: nextBooking ? toQueuePatient(nextBooking) : null,
    totalWaitingPatients: waitingBookings.length,
    bookedPatients: bookedBookings.length,
    completedConsultations: completedCount,
    estimatedWaitingMinutes: estimateAvailable ? pendingAhead * averageConsultationMinutes : null,
    estimateSource: estimateAvailable ? 'configured-average' : null,
  };
};

const buildPatientQueueStatus = (booking, bookingsAhead, currentToken, averageConsultationMinutes) => {
  const patientTokenIsActive = isActiveQueueBooking(booking);
  const estimateAvailable = Number.isFinite(averageConsultationMinutes) && averageConsultationMinutes > 0;
  const patientsAhead = patientTokenIsActive ? bookingsAhead.length : 0;
  return {
    bookingId: booking.bookingId,
    tokenNumber: booking.tokenNumber,
    status: booking.status,
    currentConsultingToken: currentToken,
    patientsAhead,
    estimatedWaitingMinutes: estimateAvailable && patientTokenIsActive ? patientsAhead * averageConsultationMinutes : null,
    estimateSource: estimateAvailable && patientTokenIsActive ? 'configured-average' : null,
  };
};

module.exports = {
  ACTIVE_QUEUE_STATUSES,
  WAITING_STATUSES,
  CONSULTING_STATUSES,
  BOOKED_STATUSES,
  orderByToken,
  isActiveQueueBooking,
  buildQueueSnapshot,
  buildPatientQueueStatus,
};
