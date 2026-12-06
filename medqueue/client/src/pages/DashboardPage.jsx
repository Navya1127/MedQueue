import { useAuth } from '../contexts/useAuth';
import { Link } from 'react-router-dom';

export default function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-soft p-8 text-text">
      <div className="mx-auto max-w-4xl rounded-[32px] border border-slate-200 bg-white p-8 shadow-soft">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Welcome</p>
            <h1 className="mt-2 text-3xl font-black text-navy">{user?.name || 'User'}</h1>
          </div>
          <button onClick={logout} className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Logout</button>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm text-slate-500">Role</p>
            <p className="mt-2 text-xl font-bold capitalize text-navy">{user?.role}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm text-slate-500">Email</p>
            <p className="mt-2 text-xl font-bold text-navy">{user?.email}</p>
          </div>
        </div>

        {user?.role === 'patient' && (
          <div className="mt-8 border-t border-slate-200 pt-6">
            <h2 className="text-xl font-bold text-navy">Find care</h2>
            <p className="mt-2 text-sm text-slate-600">Browse configured hospitals and choose a department and doctor.</p>
            <Link to="/hospitals" className="mt-4 inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-blue-700">
              Explore hospitals
            </Link>
            <Link to="/bookings" className="ml-3 mt-4 inline-flex items-center justify-center rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              My bookings
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
