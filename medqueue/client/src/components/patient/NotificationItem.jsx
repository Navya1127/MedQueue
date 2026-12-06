import { Bell, Check, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { deleteNotification, markNotificationRead } from '../../services/notificationService';

const timeLabel = (value) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(new Date(value));

export default function NotificationItem({ notification, onRead, onDelete }) {
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const markRead = async () => {
    setLoading(true);
    setError('');
    try {
      await markNotificationRead(notification._id);
      onRead?.(notification._id);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update this notification.');
    } finally {
      setLoading(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteNotification(notification._id);
      onDelete?.(notification._id);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not delete this notification.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <article className={`flex gap-4 border-b border-slate-100 px-4 py-4 last:border-b-0 sm:px-5 ${notification.isRead ? 'bg-white' : 'bg-teal-50/50'}`}>
      <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${notification.isRead ? 'bg-slate-100 text-slate-500' : 'bg-teal-100 text-teal-800'}`}><Bell aria-hidden="true" className="h-4 w-4" /></div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold text-slate-900">{notification.title}</h3><time className="text-xs text-slate-500">{timeLabel(notification.createdAt)}</time></div>
        <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">{notification.message}</p>
        <p className="mt-2 text-xs font-medium capitalize text-slate-500">{String(notification.type || 'system').replaceAll('-', ' ')}</p>
        {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
      </div>
      <div className="flex shrink-0 items-start gap-1">
        {!notification.isRead && <button type="button" title="Mark as read" aria-label="Mark as read" disabled={loading || deleting} onClick={markRead} className="flex h-9 w-9 items-center justify-center rounded-lg text-teal-800 hover:bg-teal-100 disabled:opacity-50"><Check aria-hidden="true" className="h-4 w-4" /></button>}
        <button type="button" title="Delete notification" aria-label="Delete notification" disabled={loading || deleting} onClick={remove} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Trash2 aria-hidden="true" className="h-4 w-4" /></button>
      </div>
    </article>
  );
}
