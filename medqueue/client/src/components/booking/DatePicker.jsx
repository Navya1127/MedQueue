import { CalendarDays } from 'lucide-react';

const displayDate = (dateKey) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
}).format(new Date(`${dateKey}T00:00:00.000Z`));

const getDateRange = ({ today, lastBookableDate }) => {
  if (!today || !lastBookableDate) return [];
  const dates = [];
  const cursor = new Date(`${today}T00:00:00.000Z`);
  const end = new Date(`${lastBookableDate}T00:00:00.000Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
};

export default function DatePicker({ dates, dateWindow, selectedDate, onSelect, loading }) {
  const availableDates = new Map(dates.map((item) => [item.date, item]));
  const calendarDays = getDateRange(dateWindow);
  return (
    <section aria-labelledby="date-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="date-heading" className="text-lg font-semibold text-slate-900">Choose an appointment date</h2>
        <CalendarDays aria-hidden="true" className="h-5 w-5 text-teal-800" />
      </div>
      {loading ? (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-16 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : calendarDays.length ? (
        <>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {calendarDays.map((date) => {
            const available = availableDates.get(date);
            const selected = selectedDate === date;
            return (
              <button key={date} type="button" disabled={!available} aria-pressed={selected} onClick={() => onSelect(date)} className={`min-h-16 rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-400 ${selected ? 'border-teal-800 bg-teal-50 ring-2 ring-teal-100' : available ? 'border-slate-200 bg-white hover:border-teal-300' : 'border-slate-200'}`}>
                <span className={`block text-sm font-semibold ${available ? 'text-slate-900' : 'text-slate-400'}`}>{displayDate(date)}</span>
                <span className={`mt-1 block text-xs ${available ? 'text-slate-500' : 'text-slate-400'}`}>{available ? `${available.availableSlots} ${available.availableSlots === 1 ? 'time' : 'times'} available` : 'Unavailable'}</span>
              </button>
            );
          })}
        </div>
        {!dates.length && <p className="mt-3 text-sm text-slate-600">No appointment slots are configured in this date range.</p>}
        </>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">{loading ? 'Loading dates…' : 'No dates are available for this selection yet.'}</div>
      )}
    </section>
  );
}
