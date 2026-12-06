import { Bell, CheckCheck, LoaderCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useQueueSocket } from '../../contexts/useQueueSocket';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService';

const HISTORY_PATH = {
  patient: '/dashboard/notifications',
  doctor: '/doctor-dashboard/notifications',
  admin: '/admin-dashboard/notifications',
};

const timeLabel = (value) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(new Date(value));

export default function NotificationBell({ role }) {
  const { socket } = useQueueSocket();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const historyPath = HISTORY_PATH[role];

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listResponse, countResponse] = await Promise.all([
        getNotifications({ page: 1, limit: 5 }),
        getUnreadNotificationCount(),
      ]);
      setNotifications(listResponse.data.data.notifications || []);
      setUnreadCount(countResponse.data.data.unreadCount || 0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Notifications could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const handleNewNotification = ({ notification, unreadCount: count }) => {
      if (Number.isInteger(count)) setUnreadCount(count);
      if (notification && open) {
        setNotifications((current) => [notification, ...current.filter((item) => item._id !== notification._id)].slice(0, 5));
      }
    };
    const handleUnreadCount = ({ unreadCount: count }) => {
      if (Number.isInteger(count)) setUnreadCount(count);
    };
    socket.on('notification:new', handleNewNotification);
    socket.on('notification:unread-count', handleUnreadCount);
    return () => {
      socket.off('notification:new', handleNewNotification);
      socket.off('notification:unread-count', handleUnreadCount);
    };
  }, [socket, open]);

  const markRead = async (id) => {
    setWorking(true);
    setError('');
    try {
      await markNotificationRead(id);
      setNotifications((current) => current.map((item) => item._id === id ? { ...item, isRead: true } : item));
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Notification could not be updated.');
    } finally {
      setWorking(false);
    }
  };

  const markAllRead = async () => {
    setWorking(true);
    setError('');
    try {
      await markAllNotificationsRead();
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Notifications could not be updated.');
    } finally {
      setWorking(false);
    }
  };

  if (!historyPath) return null;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        onClick={() => {
          const nextOpen = !open;
          setOpen(nextOpen);
          if (nextOpen) void loadNotifications();
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
      >
        <Bell aria-hidden="true" className="h-5 w-5" />
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-5 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <section aria-label="Recent notifications" className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div><h2 className="font-semibold text-slate-900">Notifications</h2><p className="text-xs text-slate-500">{unreadCount} unread</p></div>
            <button type="button" disabled={!unreadCount || working} onClick={markAllRead} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 disabled:opacity-50"><CheckCheck aria-hidden="true" className="h-4 w-4" />Mark all read</button>
          </div>
          {error && <p role="alert" className="px-4 py-3 text-sm text-red-700">{error}</p>}
          {loading ? <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" />Loading notifications</div> : notifications.length ? (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {notifications.map((item) => (
                <li key={item._id} className={`px-4 py-3 ${item.isRead ? '' : 'bg-teal-50/50'}`}>
                  <div className="flex items-start justify-between gap-3"><p className="text-sm font-semibold text-slate-900">{item.title}</p>{!item.isRead && <button type="button" disabled={working} onClick={() => markRead(item._id)} className="shrink-0 text-xs font-semibold text-teal-800 disabled:opacity-50">Mark read</button>}</div>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.message}</p>
                  <time className="mt-1 block text-xs text-slate-400">{timeLabel(item.createdAt)}</time>
                </li>
              ))}
            </ul>
          ) : !error && <p className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</p>}
          <Link to={historyPath} onClick={() => setOpen(false)} className="block border-t border-slate-100 px-4 py-3 text-center text-sm font-semibold text-teal-800 hover:bg-teal-50">View notification history</Link>
        </section>
      )}
    </div>
  );
}
