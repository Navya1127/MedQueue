import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';

import { useQueueSocket } from '../../contexts/useQueueSocket';
import { getPatientQueueStatus } from '../../services/bookingService';

const activeStatuses = ['confirmed', 'scheduled', 'checked-in', 'waiting', 'in_consultation', 'in-progress'];

export default function PatientQueueTracker({ booking }) {
  const { socket, connected } = useQueueSocket();
  const [queueStatus, setQueueStatus] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeStatuses.includes(booking.status)) return undefined;
    let active = true;
    getPatientQueueStatus(booking._id)
      .then((response) => {
        if (!active) return;
        setQueueStatus(response.data.data.queueStatus);
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Live queue status is unavailable.'); });
    return () => { active = false; };
  }, [booking._id, booking.status]);

  useEffect(() => {
    if (!socket) return undefined;
    const onQueueUpdate = (update) => {
      if (update.bookingId === booking.bookingId) {
        setQueueStatus(update);
        setError('');
      }
    };
    socket.on('patient:queue:update', onQueueUpdate);
    return () => socket.off('patient:queue:update', onQueueUpdate);
  }, [socket, booking.bookingId]);

  if (!activeStatuses.includes(booking.status)) return null;
  return (
    <div className="mt-4 rounded-lg border border-teal-100 bg-teal-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-900"><Activity aria-hidden="true" className="h-4 w-4" />Live queue</p><span className={`text-xs font-medium ${connected ? 'text-emerald-700' : 'text-amber-700'}`}>{connected ? 'Live' : 'Reconnecting'}</span></div>
      {error ? <p className="mt-2 text-xs text-slate-600">{error}</p> : queueStatus ? (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700"><span>{queueStatus.patientsAhead} patients ahead</span><span>Now consulting: {queueStatus.currentConsultingToken ?? 'None'}</span><span className="capitalize">{String(queueStatus.status).replaceAll('_', ' ')}</span>{queueStatus.estimatedWaitingMinutes != null && <span>Estimated wait: about {queueStatus.estimatedWaitingMinutes} min</span>}</div>
      ) : <p className="mt-2 text-xs text-slate-600">Loading your queue position…</p>}
    </div>
  );
}
