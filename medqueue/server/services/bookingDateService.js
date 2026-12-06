const INDIA_TIME_ZONE = 'Asia/Kolkata';
const MAX_BOOKING_DAYS_AHEAD = 7;

const getIndiaDateKey = (instant = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const getIndiaTime = (instant = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: INDIA_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.hour}:${values.minute}`;
};

const isValidDateKey = (dateKey) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey || '')) return false;
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === dateKey;
};

const addDaysToDateKey = (dateKey, days) => {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const getBookingDateWindow = (instant = new Date()) => {
  const today = getIndiaDateKey(instant);
  return { today, lastBookableDate: addDaysToDateKey(today, MAX_BOOKING_DAYS_AHEAD) };
};

const validateBookingDate = (dateKey, instant = new Date()) => {
  if (!isValidDateKey(dateKey)) return { valid: false, reason: 'Choose a valid appointment date.' };

  const { today, lastBookableDate } = getBookingDateWindow(instant);
  if (dateKey < today) return { valid: false, reason: 'Past appointment dates are not allowed.' };
  if (dateKey > lastBookableDate) return { valid: false, reason: 'Appointments can be booked up to seven days in advance.' };
  return { valid: true, today, lastBookableDate };
};

const dateKeyToUtcDate = (dateKey) => new Date(`${dateKey}T00:00:00.000Z`);

const isFutureSlot = (dateKey, startTime, instant = new Date()) => {
  const today = getIndiaDateKey(instant);
  return dateKey > today || (dateKey === today && startTime > getIndiaTime(instant));
};

module.exports = {
  INDIA_TIME_ZONE,
  MAX_BOOKING_DAYS_AHEAD,
  getIndiaDateKey,
  getIndiaTime,
  isValidDateKey,
  addDaysToDateKey,
  getBookingDateWindow,
  validateBookingDate,
  dateKeyToUtcDate,
  isFutureSlot,
};
