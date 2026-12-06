const assert = require('node:assert/strict');
const test = require('node:test');

const { getSlotAvailability, buildScheduleKey } = require('./slotAvailabilityService');

test('reports available, almost-full, full, and blocked slot states from configured capacity', () => {
  assert.deepEqual(getSlotAvailability({ capacity: 10, activeBookingCount: 2, isActive: true, status: 'available' }), { status: 'available', remainingCapacity: 8 });
  assert.deepEqual(getSlotAvailability({ capacity: 10, activeBookingCount: 8, lowCapacityThreshold: 2, isActive: true, status: 'available' }), { status: 'almost-full', remainingCapacity: 2 });
  assert.deepEqual(getSlotAvailability({ capacity: 2, activeBookingCount: 2, isActive: true, status: 'available' }), { status: 'fully-booked', remainingCapacity: 0 });
  assert.deepEqual(getSlotAvailability({ capacity: 10, activeBookingCount: 0, isActive: true, status: 'blocked' }), { status: 'unavailable', remainingCapacity: 0 });
});

test('schedule keys distinguish date, doctor, department, and time', () => {
  const base = { hospitalId: 'hospital-id', department: 'Cardiology', doctorId: null, dateKey: '2026-11-03', startTime: '09:00', endTime: '09:20' };
  assert.notEqual(buildScheduleKey(base), buildScheduleKey({ ...base, doctorId: 'doctor-id' }));
  assert.notEqual(buildScheduleKey(base), buildScheduleKey({ ...base, startTime: '09:20', endTime: '09:40' }));
});
