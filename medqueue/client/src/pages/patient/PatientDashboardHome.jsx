import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Bell, CalendarDays, ClipboardList, CircleCheck, CircleX } from 'lucide-react';
import { Link } from 'react-router-dom';

import AppointmentCard from '../../components/patient/AppointmentCard';
import DashboardSummaryCard from '../../components/patient/DashboardSummaryCard';
import EmptyState from '../../components/patient/EmptyState';
import NotificationItem from '../../components/patient/NotificationItem';
import { getPatientDashboard } from '../../services/patientService';

export default function PatientDashboardHome() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await getPatientDashboard();
      setDashboard(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Dashboard data could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getPatientDashboard()
      .then((response) => { if (active) setDashboard(response.data.data); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Dashboard data could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const removeCancelled = (bookingId) => {
    setDashboard((current) => current && ({
      ...current,
      upcomingAppointments: current.upcomingAppointments.filter((item) => item.bookingId !== bookingId),
      summary: { ...current.summary, upcomingAppointments: Math.max(0, current.summary.upcomingAppointments - 1), cancelledAppointments: current.summary.cancelledAppointments + 1 },
    }));
  };

  const markDashboardNotificationRead = (id) => {
    setDashboard((current) => {
      if (!current) return current;
      const notification = current.notifications.recent.find((item) => item._id === id);
      if (!notification || notification.isRead) return current;
      return {
        ...current,
        notifications: {
          ...current.notifications,
          unreadCount: Math.max(0, current.notifications.unreadCount - 1),
          recent: current.notifications.recent.map((item) => item._id === id ? { ...item, isRead: true } : item),
        },
      };
    });
  };

  const removeDashboardNotification = (id) => {
    setDashboard((current) => {
      if (!current) return current;
      const notification = current.notifications.recent.find((item) => item._id === id);
      return {
        ...current,
        notifications: {
          ...current.notifications,
          unreadCount: notification && !notification.isRead
            ? Math.max(0, current.notifications.unreadCount - 1)
            : current.notifications.unreadCount,
          recent: current.notifications.recent.filter((item) => item._id !== id),
        },
      };
    });
  };

  const summary = dashboard?.summary;

  return (
    <div className="space-y-7">
      <section className="flex flex-col justify-between gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Your health, organized</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Welcome{dashboard?.patient?.name ? `, ${dashboard.patient.name}` : ''}</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Keep track of your appointments, tokens, and patient records in one place.</p>
        </div>
        <Link to="/hospitals" className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-800 px-5 text-sm font-semibold text-white hover:bg-teal-900">Book OP appointment <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
      </section>

      {error && <div role="alert" className="flex flex-col justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:flex-row sm:items-center"><span>{error}</span><button type="button" onClick={() => { setError(''); setLoading(true); load(); }} className="self-start font-semibold underline sm:self-auto">Retry</button></div>}

      {loading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-slate-100" />)}</div> : summary && (
        <section aria-label="Patient summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DashboardSummaryCard label="Upcoming appointments" value={summary.upcomingAppointments} icon={CalendarDays} />
          <DashboardSummaryCard label="Completed visits" value={summary.completedVisits} icon={CircleCheck} tone="green" />
          <DashboardSummaryCard label="Cancelled appointments" value={summary.cancelledAppointments} icon={CircleX} tone="red" />
          <DashboardSummaryCard label="Medical records" value={summary.medicalRecords} icon={ClipboardList} tone="slate" />
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">Upcoming appointments</h2><p className="mt-1 text-sm text-slate-500">Your next scheduled visits and digital tokens.</p></div><Link to="/dashboard/bookings?status=upcoming" className="text-sm font-semibold text-teal-800 hover:text-teal-950">All bookings</Link></div>
        {loading ? <div className="h-36 animate-pulse rounded-xl bg-slate-100" /> : dashboard?.upcomingAppointments?.length ? <div className="space-y-3">{dashboard.upcomingAppointments.map((booking) => <AppointmentCard key={booking._id} booking={booking} compact onChanged={removeCancelled} />)}</div> : !error && <EmptyState title="No upcoming appointments" description="Your next appointment and digital token will appear here after you book." action={<Link to="/hospitals" className="inline-flex h-10 items-center rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900">Find a hospital</Link>} />}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="space-y-4">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Recent hospital visits</h2><p className="mt-1 text-sm text-slate-500">Completed appointments from your history.</p></div></div>
          {loading ? <div className="h-32 animate-pulse rounded-xl bg-slate-100" /> : dashboard?.recentVisits?.length ? <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">{dashboard.recentVisits.map((visit) => <div key={visit._id} className="flex items-center justify-between gap-4 px-4 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{visit.hospitalId?.name}</p><p className="mt-1 text-xs text-slate-500">{visit.department}{visit.doctorId?.fullName ? ` · ${visit.doctorId.fullName}` : ''}</p></div><time className="shrink-0 text-xs text-slate-500">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }).format(new Date(visit.appointmentDate))}</time></div>)}</div> : !error && <EmptyState title="No completed visits yet" description="Completed visits will be listed here." />}
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Recent notifications</h2><p className="mt-1 text-sm text-slate-500">Booking and care updates from MedQueue.</p></div><Link to="/dashboard/notifications" aria-label="All notifications" className="flex h-9 w-9 items-center justify-center rounded-lg text-teal-800 hover:bg-teal-50"><Bell aria-hidden="true" className="h-4 w-4" /></Link></div>
          {loading ? <div className="h-32 animate-pulse rounded-xl bg-slate-100" /> : dashboard?.notifications?.recent?.length ? <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">{dashboard.notifications.recent.slice(0, 3).map((notification) => <NotificationItem key={notification._id} notification={notification} onRead={markDashboardNotificationRead} onDelete={removeDashboardNotification} />)}</div> : !error && <EmptyState title="You're all caught up" description="New reminders and booking updates will appear here." />}
        </section>
      </div>
    </div>
  );
}
