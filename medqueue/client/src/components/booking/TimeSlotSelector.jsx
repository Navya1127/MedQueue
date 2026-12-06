import { Clock3 } from 'lucide-react';

const periodLabels = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' };
const statusLabels = {
  available: 'Available',
  'almost-full': 'Almost full',
  'fully-booked': 'Fully booked',
  unavailable: 'Unavailable',
};

export default function TimeSlotSelector({ slots, selectedSlot, onSelect, loading }) {
  const groups = ['morning', 'afternoon', 'evening'].map((period) => ({
    period,
    slots: slots.filter((slot) => slot.period === period),
  })).filter((group) => group.slots.length);

  return (
    <section aria-labelledby="slot-heading" className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <h2 id="slot-heading" className="text-lg font-semibold text-slate-900">Choose a time</h2>
        <Clock3 aria-hidden="true" className="h-5 w-5 text-teal-800" />
      </div>
      {loading ? (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-16 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : groups.length ? groups.map((group) => (
        <div key={group.period} className="mt-5">
          <h3 className="text-sm font-semibold text-slate-600">{periodLabels[group.period]}</h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {group.slots.map((slot) => {
              const selected = selectedSlot?.id === slot.id;
              const selectable = ['available', 'almost-full'].includes(slot.status);
              return (
                <button key={slot.id} type="button" disabled={!selectable} aria-pressed={selected} onClick={() => onSelect(slot)} className={`min-h-16 rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 ${selected ? 'border-teal-800 bg-teal-50 ring-2 ring-teal-100' : selectable ? 'border-slate-200 bg-white hover:border-teal-300' : 'border-slate-200'}`}>
                  <span className="block text-sm font-semibold">{slot.startTime} - {slot.endTime}</span>
                  <span className={`mt-1 block text-xs ${slot.status === 'almost-full' ? 'text-amber-700' : selectable ? 'text-emerald-700' : 'text-slate-500'}`}>{statusLabels[slot.status]}{selectable && slot.remainingCapacity ? ` · ${slot.remainingCapacity} left` : ''}</span>
                </button>
              );
            })}
          </div>
        </div>
      )) : (
        <p className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">{loading ? 'Loading time slots…' : 'Choose an available date to see configured times.'}</p>
      )}
    </section>
  );
}
