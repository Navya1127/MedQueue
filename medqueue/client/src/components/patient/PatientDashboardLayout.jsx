import {
  Bell,
  CalendarDays,
  ClipboardList,
  FileText,
  HeartPulse,
  House,
  LogOut,
  ReceiptText,
  UserRound,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';

import { useAuth } from '../../contexts/useAuth';
import NotificationBell from '../common/NotificationBell';

const navigation = [
  { label: 'Overview', to: '/dashboard', icon: House, end: true },
  { label: 'My bookings', to: '/dashboard/bookings', icon: CalendarDays },
  { label: 'Medical records', to: '/dashboard/records', icon: ClipboardList },
  { label: 'Prescriptions', to: '/dashboard/prescriptions', icon: FileText },
  { label: 'Receipts', to: '/dashboard/receipts', icon: ReceiptText },
  { label: 'Notifications', to: '/dashboard/notifications', icon: Bell },
  { label: 'Profile settings', to: '/dashboard/profile', icon: UserRound },
];

const getPageTitle = (pathname) => navigation.find((item) => item.to === pathname)?.label ||
  (pathname.startsWith('/dashboard/bookings/') ? 'Booking details' : pathname.startsWith('/dashboard/records/') ? 'Record details' : 'Patient dashboard');

function NavigationLinks({ mobile = false }) {
  return (
    <nav aria-label="Patient dashboard" className={mobile ? 'flex min-w-max gap-1 px-4 pb-3' : 'space-y-1 px-3'}>
      {navigation.map(({ label, to, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-teal-50 text-teal-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'} ${mobile ? 'whitespace-nowrap' : ''}`}>
          <Icon aria-hidden="true" className="h-4 w-4 shrink-0" /><span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function PatientDashboardLayout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const title = getPageTitle(location.pathname);

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-800 lg:grid lg:grid-cols-[244px_minmax(0,1fr)]">
      <aside className="hidden border-r border-slate-200 bg-white lg:flex lg:flex-col">
        <NavLink to="/dashboard" className="flex h-20 items-center gap-3 border-b border-slate-100 px-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><HeartPulse aria-hidden="true" className="h-5 w-5" /></span>
          <span><span className="block text-lg font-bold text-slate-900">MedQueue</span><span className="block text-xs text-slate-500">Patient space</span></span>
        </NavLink>
        <div className="flex-1 py-5"><NavigationLinks /></div>
        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 truncate px-2 text-sm font-semibold text-slate-800">{user?.name || 'Patient'}</div>
          <button type="button" onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"><LogOut aria-hidden="true" className="h-4 w-4" />Log out</button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-800 lg:hidden"><HeartPulse aria-hidden="true" className="h-5 w-5" /></span>
              <div><p className="text-xs font-medium text-slate-500">Patient portal</p><h1 className="text-base font-semibold text-slate-900">{title}</h1></div>
            </div>
            <div className="hidden max-w-[220px] truncate text-sm font-medium text-slate-600 sm:block">{user?.name}</div>
            <NotificationBell role="patient" />
            <button type="button" onClick={logout} aria-label="Log out" title="Log out" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"><LogOut aria-hidden="true" className="h-4 w-4" /></button>
          </div>
          <div className="overflow-x-auto border-t border-slate-100 lg:hidden"><NavigationLinks mobile /></div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
