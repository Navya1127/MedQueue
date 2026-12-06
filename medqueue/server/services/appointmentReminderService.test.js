const assert = require('node:assert/strict');
const test = require('node:test');

const {
  getAppointmentInstant,
  getDueReminderOffsets,
  startAppointmentReminderScheduler,
} = require('./appointmentReminderService');

const createSchedulerHarness = (env) => {
  const timer = { unrefCalled: false, unref() { this.unrefCalled = true; } };
  const calls = [];
  const logs = [];
  let scheduledInterval;
  let scheduledPoll;
  let clearedTimer;
  const stop = startAppointmentReminderScheduler(null, 250, {
    env,
    runReminderPoll: async (...args) => {
      calls.push(args);
      return { createdCount: 0 };
    },
    setIntervalFn: (poll, interval) => {
      scheduledPoll = poll;
      scheduledInterval = interval;
      return timer;
    },
    clearIntervalFn: (scheduledTimer) => {
      clearedTimer = scheduledTimer;
    },
    logger: { info: (message) => logs.push(message) },
  });

  return {
    calls,
    logs,
    timer,
    stop,
    get scheduledInterval() { return scheduledInterval; },
    get scheduledPoll() { return scheduledPoll; },
    get clearedTimer() { return clearedTimer; },
  };
};

const appointment = {
  appointmentDate: new Date('2027-01-02T00:00:00.000Z'),
  slotStart: '12:00',
  status: 'confirmed',
};

test('appointment slot times are interpreted in the configured India timezone', () => {
  assert.equal(getAppointmentInstant(appointment).toISOString(), '2027-01-02T06:30:00.000Z');
});

test('due reminder windows trigger once for the 24-hour and 1-hour reminders', () => {
  const appointmentAt = getAppointmentInstant(appointment);
  assert.deepEqual(getDueReminderOffsets(appointment, new Date(appointmentAt.getTime() - 24 * 60 * 60 * 1000)), ['24h']);
  assert.deepEqual(getDueReminderOffsets(appointment, new Date(appointmentAt.getTime() - 30 * 60 * 1000)), ['1h']);
  assert.deepEqual(getDueReminderOffsets(appointment, new Date(appointmentAt.getTime() - 30 * 60 * 60 * 1000)), []);
  assert.deepEqual(getDueReminderOffsets(appointment, new Date(appointmentAt.getTime() + 1)), []);
});

test('cancelled, completed, and invalid appointments never produce reminder jobs', () => {
  const now = new Date('2027-01-01T06:30:00.000Z');
  assert.deepEqual(getDueReminderOffsets({ ...appointment, status: 'cancelled' }, now), []);
  assert.deepEqual(getDueReminderOffsets({ ...appointment, status: 'completed' }, now), []);
  assert.deepEqual(getDueReminderOffsets({ ...appointment, slotStart: '25:99' }, now), []);
});

test('scheduler starts by default when the disable setting is absent and can be stopped', () => {
  const harness = createSchedulerHarness({});

  assert.equal(harness.scheduledInterval, 250);
  assert.equal(harness.calls.length, 1);
  assert.equal(harness.timer.unrefCalled, true);
  assert.deepEqual(harness.logs, ['[reminders] Scheduler started (interval 250ms).']);

  harness.stop();
  assert.equal(harness.clearedTimer, harness.timer);
});

test('scheduler does not poll or create a timer when explicitly disabled', () => {
  const harness = createSchedulerHarness({ DISABLE_REMINDER_SCHEDULER: 'true' });

  assert.equal(harness.scheduledInterval, undefined);
  assert.equal(harness.scheduledPoll, undefined);
  assert.equal(harness.calls.length, 0);
  assert.deepEqual(harness.logs, [
    '[reminders] Scheduler intentionally disabled by DISABLE_REMINDER_SCHEDULER=true.',
  ]);
});

test('scheduler starts when explicitly enabled', () => {
  const harness = createSchedulerHarness({ DISABLE_REMINDER_SCHEDULER: 'false' });

  assert.equal(harness.scheduledInterval, 250);
  assert.equal(harness.calls.length, 1);
  assert.deepEqual(harness.logs, ['[reminders] Scheduler started (interval 250ms).']);
});
