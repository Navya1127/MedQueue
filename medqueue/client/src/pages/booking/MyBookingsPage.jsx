import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';

import AppointmentCard from '../../components/patient/AppointmentCard';
import EmptyState from '../../components/patient/EmptyState';
import { getMyBookings } from '../../services/bookingService';

const tabs = [
  { label: 'All bookings', value: 'all' },
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
];

export default function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedStatus = searchParams.get('status');
  const initialStatus = tabs.some((tab) => tab.value === requestedStatus) ? requestedStatus : 'all';
  const [bookings, setBookings] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [status, setStatus] = useState(initialStatus);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const loading = bookings === null && !error;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    getMyBookings({ status, search: debouncedSearch, page, limit: 10 })
      .then((response) => {
        if (!active) return;
        setBookings(response.data.data.bookings || []);
        setPagination(response.data.data.pagination || { page: 1, pages: 0, total: 0 });
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Bookings could not be loaded.'); });
    return () => { active = false; };
  }, [status, debouncedSearch, page, refresh]);

  const selectTab = (nextStatus) => {
    setStatus(nextStatus);
    setBookings(null);
    setError('');
    setSearchParams(nextStatus === 'all' ? {} : { status: nextStatus }, { replace: true });
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Your appointments</p><h2 className="mt-1 text-2xl font-bold text-slate-900">My bookings</h2><p className="mt-1 text-sm text-slate-500">{pagination.total} bookings</p></div>
        <Link to="/hospitals" className="inline-flex h-10 items-center justify-center rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900">Book an appointment</Link>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Booking status">
        {tabs.map((tab) => <button key={tab.value} type="button" role="tab" aria-selected={status === tab.value} onClick={() => selectTab(tab.value)} className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold ${status === tab.value ? 'border-teal-800 text-teal-900' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{tab.label}</button>)}
      </div>

      <label className="relative block max-w-xl">
        <span className="sr-only">Search hospital or booking ID</span>
        <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input value={search} onChange={(event) => { setSearch(event.target.value); setBookings(null); setError(''); setPage(1); }} placeholder="Search hospital or booking ID" className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
      </label>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {loading ? <div className="space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-32 animate-pulse rounded-xl bg-slate-100" />)}</div> : bookings?.length ? (
        <div className="space-y-3">{bookings.map((booking) => <AppointmentCard key={booking._id} booking={booking} onChanged={() => { setBookings(null); setError(''); setRefresh((value) => value + 1); }} />)}</div>
      ) : !error && <EmptyState title={debouncedSearch ? 'No matching bookings' : 'No bookings in this view'} description={debouncedSearch ? 'Try another hospital name or booking ID.' : 'Your appointments will appear here when they are created.'} action={!debouncedSearch && <Link to="/hospitals" className="inline-flex h-10 items-center rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900">Find a hospital</Link>} />}

      {pagination.pages > 1 && <div className="flex items-center justify-between border-t border-slate-200 pt-4"><p className="text-sm text-slate-500">Page {pagination.page} of {pagination.pages}</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => { setBookings(null); setPage((value) => value - 1); }} className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-semibold disabled:opacity-40">Previous</button><button type="button" disabled={page >= pagination.pages || loading} onClick={() => { setBookings(null); setPage((value) => value + 1); }} className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-semibold disabled:opacity-40">Next</button></div></div>}
    </div>
  );
}
