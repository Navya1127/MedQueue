import { useEffect, useState } from 'react';
import { CalendarCheck2, CheckCircle, Clock3, Search, Users } from 'lucide-react';
import { useLocation } from 'react-router-dom';

import DoctorAppointmentCard from '../../components/doctor/DoctorAppointmentCard';
import EmptyState from '../../components/patient/EmptyState';
import { useQueueSocket } from '../../contexts/useQueueSocket';
import DoctorDashboardLayout from '../../components/doctor/DoctorDashboardLayout';
import { getDoctorAppointments, getDoctorDashboard, getDoctorQueue, updateAppointmentStatus } from '../../services/doctorService';

const todayInIndia = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};
const isValidDateKey = (dateKey) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey || '')) return false;
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === dateKey;
};
const statusOptions = [
  { label: 'All statuses', value: 'all' },
  { label: 'Booked', value: 'booked' },
  { label: 'Waiting', value: 'waiting' },
  { label: 'In consultation', value: 'in_consultation' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Missed', value: 'missed' },
];

const formatDate = (dateKey) => {
  if (!isValidDateKey(dateKey)) return 'Choose a date';
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(date);
};

function SummaryCard({ label, value, icon: Icon, tone }) {
  const tones = { blue: 'bg-blue-50 text-blue-800', orange: 'bg-orange-50 text-orange-800', green: 'bg-emerald-50 text-emerald-800', teal: 'bg-teal-50 text-teal-900' };
  return <article className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div><p className="text-sm font-medium text-slate-600">{label}</p><p className="mt-2 text-3xl font-bold text-slate-900">{value}</p></div><span className={`flex h-10 w-10 items-center justify-center rounded-lg ${tones[tone]}`}><Icon aria-hidden="true" className="h-5 w-5" /></span></article>;
}

export default function DoctorDashboardPage() {
  const location = useLocation();
  const { socket, connected } = useQueueSocket();
  const [dashboard, setDashboard] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [queues, setQueues] = useState([]);
  const [selectedDate, setSelectedDate] = useState(todayInIndia);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [loadedScheduleKey, setLoadedScheduleKey] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [updatingId, setUpdatingId] = useState('');
  const [dashboardError, setDashboardError] = useState('');
  const [scheduleError, setScheduleError] = useState('');

  const pageMode = location.pathname.endsWith('/queue') ? 'queue' : location.pathname.endsWith('/schedule') ? 'schedule' : 'overview';
  const scheduleRequestKey = `${selectedDate}:${status}:${debouncedSearch}:${refresh}`;
  const scheduleLoading = loadedScheduleKey !== scheduleRequestKey;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    getDoctorDashboard()
      .then((response) => { if (active) setDashboard(response.data.data); })
      .catch((requestError) => { if (active) setDashboardError(requestError.response?.data?.message || 'Doctor dashboard could not be loaded.'); })
      .finally(() => { if (active) setDashboardLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    const params = { date: selectedDate, status, search: debouncedSearch, limit: 50 };
    Promise.all([
        getDoctorAppointments(params),
        getDoctorQueue({ date: selectedDate }),
      ])
      .then(([appointmentResponse, queueResponse]) => {
        if (!active) return;
        setScheduleError('');
        setAppointments(appointmentResponse.data.data.appointments || []);
        setQueues(queueResponse.data.data.queues || []);
      })
      .catch((requestError) => { if (active) setScheduleError(requestError.response?.data?.message || 'Doctor schedule could not be loaded.'); })
      .finally(() => { if (active) setLoadedScheduleKey(scheduleRequestKey); });
    return () => { active = false; };
  }, [selectedDate, status, debouncedSearch, refresh, scheduleRequestKey]);

  useEffect(() => {
    if (!socket) return undefined;
    const onQueueUpdate = (update) => {
      if (update.date === selectedDate) setQueues(update.queues || []);
      if (update.date === todayInIndia()) {
        setDashboard((current) => (current ? { ...current, queues: update.queues || [] } : current));
      }
    };
    socket.on('doctor:queue:update', onQueueUpdate);
    return () => socket.off('doctor:queue:update', onQueueUpdate);
  }, [socket, selectedDate]);

  const changeStatus = async (id, nextStatus, payload = {}) => {
    setUpdatingId(id);
    setScheduleError('');
    try {
      const response = await updateAppointmentStatus(id, { status: nextStatus, ...payload });
      setAppointments((current) => current.map((booking) => booking._id === id ? response.data.data.booking : booking));
      setRefresh((current) => current + 1);
    } catch (requestError) {
      setScheduleError(requestError.response?.data?.message || 'Appointment status could not be updated.');
    } finally {
      setUpdatingId('');
    }
  };

  const title = pageMode === 'queue' ? 'Live queue' : pageMode === 'schedule' ? "Today's schedule" : 'Doctor overview';
  const summary = dashboard?.summary;
  const todayQueues = dashboard?.queues || [];
  const queueToRender = pageMode === 'queue' ? queues : todayQueues;

  return (
    <DoctorDashboardLayout>
      <div className="space-y-7">
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-7">
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Doctor workspace</p><h1 className="mt-1 text-2xl font-bold text-slate-900">{title}</h1><p className="mt-1 text-sm text-slate-600">{dashboard?.doctor?.specialisation || dashboard?.doctor?.department || 'Appointment and queue management'}</p><p className="mt-1 text-sm text-slate-500">{dashboard?.doctor?.hospitalId?.name || 'Hospital assignment'}</p></div>
          <div className="flex flex-wrap items-end gap-3"><label className="text-xs font-medium text-slate-500">Schedule date<input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value || todayInIndia())} className="mt-1 block h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-800" /></label><span className={`mb-1 rounded-full px-3 py-2 text-xs font-semibold ${connected ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{connected ? 'Live' : 'Live updates offline'}</span></div>
        </section>

        {dashboardError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{dashboardError}</div>}
        {scheduleError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{scheduleError}</div>}

        {pageMode === 'overview' && (dashboardLoading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-slate-100" />)}</div> : summary && (
          <section aria-label="Today's summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Today's appointments" value={summary.todayAppointments} icon={CalendarCheck2} tone="blue" />
            <SummaryCard label="Completed" value={summary.completedAppointments} icon={CheckCircle} tone="green" />
            <SummaryCard label="Waiting patients" value={summary.waitingPatients} icon={Users} tone="orange" />
            <SummaryCard label="Upcoming appointments" value={summary.upcomingAppointments} icon={Clock3} tone="teal" />
          </section>
        ))}

        {pageMode !== 'queue' && (
          <section className="space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><h2 className="text-lg font-semibold text-slate-900">{pageMode === 'schedule' ? 'Appointment schedule' : `Schedule · ${formatDate(selectedDate)}`}</h2><p className="mt-1 text-sm text-slate-500">Only appointments assigned to your doctor profile or department are shown.</p></div><div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative"><span className="sr-only">Search patient or token</span><Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Patient or token" className="h-10 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm sm:w-48" /></label>
              <label><span className="sr-only">Filter status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm sm:w-44">{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            </div></div>
            {scheduleLoading ? <div className="space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-xl bg-slate-100" />)}</div> : appointments.length ? <div className="space-y-3">{appointments.map((appointment) => <DoctorAppointmentCard key={appointment._id} appointment={appointment} busy={updatingId === appointment._id} onUpdate={changeStatus} />)}</div> : !scheduleError && <EmptyState title="No appointments for this schedule" description="Appointments assigned to your doctor profile will appear here." />}
          </section>
        )}

        {pageMode !== 'schedule' && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">Queue by appointment slot</h2><p className="mt-1 text-sm text-slate-500">Estimated wait times appear only when a consultation duration is configured.</p></div></div>
            {scheduleLoading && pageMode === 'queue' ? <div className="h-36 animate-pulse rounded-xl bg-slate-100" /> : queueToRender.length ? <div className="grid gap-4 xl:grid-cols-2">{queueToRender.map((slot) => <article key={slot.slotId || `${slot.department}-${slot.slotStart}`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-slate-900">{slot.slotStart} - {slot.slotEnd}</h3><p className="text-sm text-slate-500">{slot.department}</p></div><span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-800">{slot.queue.totalWaitingPatients} waiting</span></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><div><p className="text-xs text-slate-500">Now consulting</p><p className="mt-1 text-sm font-semibold text-slate-900">{slot.queue.currentlyConsulting ? `#${slot.queue.currentlyConsulting.tokenNumber} ${slot.queue.currentlyConsulting.patientName}` : 'None'}</p></div><div><p className="text-xs text-slate-500">Next</p><p className="mt-1 text-sm font-semibold text-slate-900">{slot.queue.nextPatient ? `#${slot.queue.nextPatient.tokenNumber} ${slot.queue.nextPatient.patientName}` : 'No one waiting'}</p></div><div><p className="text-xs text-slate-500">Completed</p><p className="mt-1 text-sm font-semibold text-slate-900">{slot.queue.completedConsultations}</p></div></div>{slot.queue.estimatedWaitingMinutes != null && <p className="mt-3 text-xs text-slate-500">Estimated wait: about {slot.queue.estimatedWaitingMinutes} minutes</p>}</article>)}</div> : !scheduleError && <EmptyState title="No active queues" description="Queue status will appear when appointments are assigned to a schedule slot." />}
          </section>
        )}
      </div>
    </DoctorDashboardLayout>
  );
}
