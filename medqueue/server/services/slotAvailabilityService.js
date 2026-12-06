const getSlotAvailability = (slot) => {
  const capacity = Number(slot.capacity) || 0;
  const activeBookingCount = Number(slot.activeBookingCount) || 0;
  const remainingCapacity = Math.max(0, capacity - activeBookingCount);

  if (!slot.isActive || slot.status === 'blocked') {
    return { status: 'unavailable', remainingCapacity: 0 };
  }
  if (slot.status === 'booked' || remainingCapacity === 0) {
    return { status: 'fully-booked', remainingCapacity: 0 };
  }
  if (Number.isFinite(slot.lowCapacityThreshold) && slot.lowCapacityThreshold > 0 && remainingCapacity <= slot.lowCapacityThreshold) {
    return { status: 'almost-full', remainingCapacity };
  }
  return { status: 'available', remainingCapacity };
};

const buildScheduleKey = ({ hospitalId, department, doctorId, dateKey, startTime, endTime }) =>
  [
    String(hospitalId),
    String(department).trim().toLocaleLowerCase(),
    doctorId ? String(doctorId) : 'department-wide',
    dateKey,
    `${startTime}-${endTime}`,
  ].join(':');

module.exports = { getSlotAvailability, buildScheduleKey };
