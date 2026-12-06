import { Activity, Bell, CalendarDays, ClipboardList, HeartPulse, LogOut, Stethoscope } from 'lucide-react';
import { NavLink } from 'react-router-dom';

import { useAuth } from '../../contexts/useAuth';
import { useQueueSocket } from '../../contexts/useQueueSocket';
import NotificationBell from '../common/NotificationBell';

const doctorLinks = [
  { label: 'Overview', to: '/doctor-dashboard', icon: Activity },
  { label: "Today's schedule", to: '/doctor-dashboard/schedule', icon: CalendarDays },
  { label: 'Live queue', to: '/doctor-dashboard/queue', icon: ClipboardList },
  { label: 'Notifications', to: '/doctor-dashboard/notifications', icon: Bell },
];

export default function DoctorDashboardLayout({ children }) {
  const { user, doctor, logout } = useAuth();
  const currentUser = user || doctor;
  const { connected, error: socketError } = useQueueSocket();

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-800 lg:grid lg:grid-cols-[244px_minmax(0,1fr)]">
      <aside className="hidden border-r border-slate-200 bg-white lg:flex lg:flex-col">
        <div className="flex h-20 items-center gap-3 border-b border-slate-100 px-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><HeartPulse aria-hidden="true" className="h-5 w-5" /></span>
          <span><span className="block text-lg font-bold text-slate-900">MedQueue</span><span className="block text-xs text-slate-500">Doctor workspace</span></span>
        </div>
        <nav aria-label="Doctor dashboard" className="flex-1 space-y-1 px-3 py-5">
          {doctorLinks.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} end={to === '/doctor-dashboard'} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-teal-50 text-teal-900' : 'text-slate-600 hover:bg-slate-50'}`}><Icon aria-hidden="true" className="h-4 w-4" />{label}</NavLink>)}
        </nav>
        <div className="border-t border-slate-100 p-4"><p className="mb-1 truncate px-2 text-sm font-semibold text-slate-900">{currentUser?.name}</p><button type="button" onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50"><LogOut aria-hidden="true" className="h-4 w-4" />Log out</button></div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-800 lg:hidden"><Stethoscope aria-hidden="true" className="h-4 w-4" /></span><div><p className="text-xs font-medium text-slate-500">Doctor portal</p><p className="font-semibold text-slate-900">{currentUser?.name || 'Doctor'}</p></div></div>
            <div className={`hidden items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold sm:flex ${connected ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}><span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />{connected ? 'Live updates connected' : 'Reconnecting to live updates'}</div>
            <NotificationBell role="doctor" />
            <button type="button" onClick={logout} aria-label="Log out" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"><LogOut aria-hidden="true" className="h-4 w-4" /></button>
          </div>
          <nav aria-label="Doctor dashboard" className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2 lg:hidden">{doctorLinks.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} end={to === '/doctor-dashboard'} className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-teal-50 text-teal-900' : 'text-slate-600'}`}><Icon aria-hidden="true" className="h-4 w-4" />{label}</NavLink>)}</nav>
        </header>
        {socketError && <p role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:px-6 lg:px-8">Live updates unavailable: {socketError}. Data refreshes when you reload the schedule.</p>}
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
