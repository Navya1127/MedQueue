const variants = {
  confirmed: 'bg-emerald-50 text-emerald-800',
  scheduled: 'bg-emerald-50 text-emerald-800',
  completed: 'bg-slate-100 text-slate-700',
  cancelled: 'bg-red-50 text-red-700',
  rescheduled: 'bg-amber-50 text-amber-800',
  'checked-in': 'bg-blue-50 text-blue-800',
  'in-progress': 'bg-blue-50 text-blue-800',
};

export default function BookingStatusBadge({ status }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${variants[status] || 'bg-slate-100 text-slate-700'}`}>{String(status || 'unknown').replaceAll('-', ' ')}</span>;
}
