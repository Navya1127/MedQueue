import { useState } from 'react';
import { CalendarClock, CircleCheck, UserRound } from 'lucide-react';

const labels = {
  confirmed: 'Booked',
  scheduled: 'Booked',
  'checked-in': 'Checked in',
  waiting: 'Waiting',
  in_consultation: 'In consultation',
  'in-progress': 'In consultation',
  completed: 'Completed',
  cancelled: 'Cancelled',
  missed: 'Missed',
  rescheduled: 'Rescheduled',
};

const stateClasses = {
  confirmed: 'bg-blue-50 text-blue-800',
  scheduled: 'bg-blue-50 text-blue-800',
  'checked-in': 'bg-amber-50 text-amber-800',
  waiting: 'bg-orange-50 text-orange-800',
  in_consultation: 'bg-teal-50 text-teal-900',
  'in-progress': 'bg-teal-50 text-teal-900',
  completed: 'bg-emerald-50 text-emerald-800',
  cancelled: 'bg-slate-100 text-slate-600',
  missed: 'bg-red-50 text-red-700',
  rescheduled: 'bg-violet-50 text-violet-800',
};

export default function DoctorAppointmentCard({ appointment, onUpdate, busy }) {
  const [notes, setNotes] = useState(appointment.consultationNotes || '');
  const status = appointment.status;
  const actionButtons = [];
  if (['confirmed', 'scheduled', 'checked-in'].includes(status)) actionButtons.push({ label: status === 'checked-in' ? 'Add to waiting queue' : 'Check in', next: 'waiting', style: 'border-amber-200 text-amber-900 hover:bg-amber-50' });
  if (status === 'waiting') actionButtons.push({ label: 'Start consultation', next: 'in_consultation', style: 'bg-teal-800 text-white hover:bg-teal-900' });
  if (['confirmed', 'scheduled', 'checked-in', 'waiting'].includes(status)) actionButtons.push({ label: 'Mark missed', next: 'missed', style: 'border-red-200 text-red-700 hover:bg-red-50' });
  if (['confirmed', 'scheduled', 'checked-in', 'waiting'].includes(status)) actionButtons.push({ label: 'Cancel', next: 'cancelled', style: 'border-slate-300 text-slate-700 hover:bg-slate-50' });
  if (['in_consultation', 'in-progress'].includes(status)) actionButtons.push({ label: 'Complete consultation', next: 'completed', style: 'bg-emerald-700 text-white hover:bg-emerald-800' });

  const changeStatus = (nextStatus) => {
    const action = nextStatus === 'completed' ? 'Complete this consultation' : nextStatus === 'cancelled' ? 'Cancel this appointment' : nextStatus === 'missed' ? 'Mark this appointment as missed' : nextStatus === 'in_consultation' ? 'Start this consultation' : 'Check in this patient';
    if (!window.confirm(`${action}?`)) return;
    onUpdate(appointment._id, nextStatus, nextStatus === 'completed' ? { consultationNotes: notes } : {});
  };

  const displayTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }).format(new Date(appointment.appointmentDate));

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-900">{appointment.patientId?.name || appointment.patientName || 'Patient'}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${stateClasses[status] || 'bg-slate-100 text-slate-700'}`}>{labels[status] || status}</span></div>
          <p className="mt-1 text-sm text-slate-600">{appointment.department}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600"><span className="inline-flex items-center gap-1.5"><CalendarClock aria-hidden="true" className="h-4 w-4 text-teal-800" />{displayTime} · {appointment.slotStart}–{appointment.slotEnd}</span><span className="inline-flex items-center gap-1.5"><UserRound aria-hidden="true" className="h-4 w-4 text-teal-800" />Token {appointment.tokenNumber}</span></div>
          <p className="mt-2 text-sm text-slate-600"><span className="font-medium text-slate-700">Reason:</span> {appointment.reasonForVisit || 'Not provided'}</p>
        </div>
      </div>
      {['in_consultation', 'in-progress'].includes(status) && <label className="mt-4 block text-sm font-medium text-slate-700">Consultation notes<textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={5000} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" placeholder="Add notes before completing this consultation" /></label>}
      {!!actionButtons.length && <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">{actionButtons.map((action) => <button key={action.next} type="button" disabled={busy} onClick={() => changeStatus(action.next)} className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold disabled:opacity-50 ${action.style}`}>{action.next === 'completed' && <CircleCheck aria-hidden="true" className="h-4 w-4" />}{busy ? 'Saving…' : action.label}</button>)}</div>}
    </article>
  );
}
