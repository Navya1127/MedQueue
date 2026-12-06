import { useEffect, useState } from 'react';
import { CheckCheck } from 'lucide-react';

import EmptyState from '../../components/patient/EmptyState';
import NotificationItem from '../../components/patient/NotificationItem';
import { useAuth } from '../../contexts/useAuth';
import { getNotifications, markAllNotificationsRead } from '../../services/notificationService';

const PAGE_SIZE = 20;

export default function NotificationsPage() {
  const { user, doctor } = useAuth();
  const role = doctor?.role || user?.role || 'patient';
  const [notifications, setNotifications] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pagination, setPagination] = useState({ page: 1, pages: 0 });
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const loading = notifications === null && !error;

  useEffect(() => {
    let active = true;
    getNotifications({ page, limit: PAGE_SIZE, ...(unreadOnly ? { unread: true } : {}) })
      .then((response) => {
        if (!active) return;
        const data = response.data.data;
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
        setPagination(data.pagination || { page: 1, pages: 0 });
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Notifications could not be loaded.'); });
    return () => { active = false; };
  }, [page, unreadOnly, refresh]);

  const onRead = (id) => {
    const notification = notifications?.find((item) => item._id === id);
    if (!notification || notification.isRead) return;
    setNotifications((current) => current?.map((item) => item._id === id ? { ...item, isRead: true } : item) || []);
    setUnreadCount((count) => Math.max(0, count - 1));
  };

  const onDelete = async (id) => {
    const notification = notifications?.find((item) => item._id === id);
    setNotifications((current) => current?.filter((item) => item._id !== id) || []);
    if (notification && !notification.isRead) setUnreadCount((count) => Math.max(0, count - 1));
    try {
      const response = await getNotifications({ page, limit: PAGE_SIZE, ...(unreadOnly ? { unread: true } : {}) });
      const nextPagination = response.data.data.pagination || { page: 1, pages: 0 };
      setPagination(nextPagination);
      if (page > Math.max(1, nextPagination.pages)) {
        setPage(Math.max(1, nextPagination.pages));
        setNotifications(null);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The notification was deleted, but history could not be refreshed.');
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    setError('');
    try {
      await markAllNotificationsRead();
      setNotifications((current) => unreadOnly ? [] : (current || []).map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Notifications could not be updated.');
    } finally {
      setMarkingAll(false);
    }
  };

  const toggleUnread = () => {
    setUnreadOnly((value) => !value);
    setPage(1);
    setNotifications(null);
    setError('');
  };
  const retry = () => { setError(''); setNotifications(null); setRefresh((value) => value + 1); };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Care updates</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Notifications</h2><p className="mt-1 text-sm text-slate-500">{unreadCount} unread</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={unreadOnly} onClick={toggleUnread} className={`h-10 rounded-lg border px-3 text-sm font-semibold ${unreadOnly ? 'border-teal-800 bg-teal-50 text-teal-900' : 'border-slate-300 text-slate-700'}`}>{unreadOnly ? 'Unread only' : 'All notifications'}</button>
          <button type="button" disabled={!unreadCount || markingAll || loading} onClick={markAllRead} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-white disabled:opacity-50"><CheckCheck aria-hidden="true" className="h-4 w-4" />Mark all read</button>
        </div>
      </header>
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}<button type="button" onClick={retry} className="ml-3 font-semibold underline">Retry</button></div>}
      {loading ? <div className="h-56 animate-pulse rounded-xl bg-slate-100" /> : notifications?.length ? (
        <>
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {notifications.map((notification) => <NotificationItem key={notification._id} notification={notification} onRead={onRead} onDelete={onDelete} />)}
          </section>
          {pagination.pages > 1 && <div className="flex items-center justify-between"><button type="button" disabled={page <= 1} onClick={() => { setPage((value) => value - 1); setNotifications(null); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-40">Previous</button><span className="text-sm text-slate-600">Page {pagination.page} of {pagination.pages}</span><button type="button" disabled={page >= pagination.pages} onClick={() => { setPage((value) => value + 1); setNotifications(null); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-40">Next</button></div>}
        </>
      ) : !error && <EmptyState title={unreadOnly ? 'No unread notifications' : 'No notifications yet'} description={`Appointment reminders and updates for your ${role} account will appear here.`} />}
    </div>
  );
}
