import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

import NotificationBell from '../../components/common/NotificationBell';
import NotificationsPage from '../patient/NotificationsPage';

export default function AdminNotificationsPage() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <Link to="/admin-dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-teal-800"><ArrowLeft aria-hidden="true" className="h-4 w-4" />Admin dashboard</Link>
          <NotificationBell role="admin" />
        </header>
        <NotificationsPage />
      </div>
    </div>
  );
}
