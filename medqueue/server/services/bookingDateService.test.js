const assert = require('node:assert/strict');
const test = require('node:test');

const {
  getIndiaDateKey,
  getBookingDateWindow,
  validateBookingDate,
  isFutureSlot,
} = require('./bookingDateService');

test('uses the India calendar date at UTC day boundaries', () => {
  assert.equal(getIndiaDateKey(new Date('2026-11-02T19:00:00.000Z')), '2026-11-03');
});

test('allows today through seven days ahead and rejects dates outside the window', () => {
  const instant = new Date('2026-11-03T05:00:00.000Z');
  const { today, lastBookableDate } = getBookingDateWindow(instant);
  assert.equal(today, '2026-11-03');
  assert.equal(lastBookableDate, '2026-11-10');
  assert.equal(validateBookingDate(today, instant).valid, true);
  assert.equal(validateBookingDate(lastBookableDate, instant).valid, true);
  assert.match(validateBookingDate('2026-11-02', instant).reason, /Past/);
  assert.match(validateBookingDate('2026-11-11', instant).reason, /seven days/);
});

test('rejects invalid calendar dates and recognizes elapsed India-local slots', () => {
  const instant = new Date('2026-11-03T05:00:00.000Z');
  assert.equal(validateBookingDate('2026-02-30', instant).valid, false);
  assert.equal(isFutureSlot('2026-11-03', '10:31', instant), true);
  assert.equal(isFutureSlot('2026-11-03', '10:30', instant), false);
});
