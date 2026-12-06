const assert = require('node:assert/strict');
const test = require('node:test');

const { buildQueueSnapshot, buildPatientQueueStatus } = require('./queueService');

const bookings = [
  { bookingId: 'b-1', tokenNumber: 1, status: 'completed', department: 'Medicine', slotStart: '09:00', slotEnd: '09:15' },
  { bookingId: 'b-2', tokenNumber: 2, status: 'in_consultation', department: 'Medicine', slotStart: '09:00', slotEnd: '09:15', patientId: { name: 'Current Patient' } },
  { bookingId: 'b-3', tokenNumber: 3, status: 'waiting', department: 'Medicine', slotStart: '09:00', slotEnd: '09:15', patientId: { name: 'Waiting Patient' } },
  { bookingId: 'b-4', tokenNumber: 4, status: 'confirmed', department: 'Medicine', slotStart: '09:00', slotEnd: '09:15' },
  { bookingId: 'b-5', tokenNumber: 5, status: 'cancelled', department: 'Medicine', slotStart: '09:00', slotEnd: '09:15' },
];

test('derives current, next, waiting and completed counts from booking statuses', () => {
  const queue = buildQueueSnapshot(bookings, 12);
  assert.equal(queue.currentTokenNumber, 2);
  assert.equal(queue.currentlyConsulting.patientName, 'Current Patient');
  assert.equal(queue.nextPatient.tokenNumber, 3);
  assert.equal(queue.totalWaitingPatients, 1);
  assert.equal(queue.bookedPatients, 1);
  assert.equal(queue.completedConsultations, 1);
  assert.equal(queue.estimatedWaitingMinutes, 24);
});

test('does not invent an ETA without configured consultation duration', () => {
  assert.equal(buildQueueSnapshot(bookings).estimatedWaitingMinutes, null);
});

test('patient queue status counts only active appointments ahead', () => {
  const status = buildPatientQueueStatus(bookings[3], [bookings[1], bookings[2]], 2, 10);
  assert.deepEqual(status, {
    bookingId: 'b-4', tokenNumber: 4, status: 'confirmed', currentConsultingToken: 2,
    patientsAhead: 2, estimatedWaitingMinutes: 20, estimateSource: 'configured-average',
  });
});
