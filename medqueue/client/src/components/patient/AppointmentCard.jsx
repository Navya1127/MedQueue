import { CalendarClock, MapPin, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';

import BookingStatusBadge from './BookingStatusBadge';
import DownloadBookingPdfButton from '../booking/DownloadBookingPdfButton';
import PatientQueueTracker from './PatientQueueTracker';
import { cancelBooking } from '../../services/bookingService';
import { useState } from 'react';

const formatDate = (value) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
}).format(new Date(value));

export default function AppointmentCard({ booking, onChanged, compact = false }) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const canCancel = ['confirmed', 'scheduled'].includes(booking.status);

  const handleCancel = async () => {
    if (!window.confirm(`Cancel appointment ${booking.bookingId}?`)) return;
    setCancelling(true);
    setError('');
    try {
      await cancelBooking(booking.bookingId);
      onChanged?.(booking.bookingId);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Appointment could not be cancelled.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-900">{booking.hospitalId?.name || 'Hospital details unavailable'}</h3><BookingStatusBadge status={booking.status} /></div>
          <p className="mt-1 text-sm text-slate-600">{booking.department}{booking.doctorId?.fullName ? ` · ${booking.doctorId.fullName}` : ''}</p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5"><CalendarClock aria-hidden="true" className="h-4 w-4 text-teal-800" />{formatDate(booking.appointmentDate)} · {booking.slotStart} - {booking.slotEnd}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="h-4 w-4 text-teal-800" />Token {booking.tokenNumber}</span>
            {booking.doctorId?.fullName && <span className="inline-flex items-center gap-1.5"><Stethoscope aria-hidden="true" className="h-4 w-4 text-teal-800" />{booking.doctorId.fullName}</span>}
          </div>
          {!compact && <p className="mt-2 text-xs text-slate-500">Booking ID: {booking.bookingId}</p>}
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Link to={`/dashboard/bookings/${booking.bookingId}`} className="inline-flex h-9 items-center rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">View details</Link>
          <DownloadBookingPdfButton bookingId={booking.bookingId} />
          {canCancel && <button type="button" onClick={handleCancel} disabled={cancelling} className="inline-flex h-9 items-center rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">{cancelling ? 'Cancelling…' : 'Cancel'}</button>}
        </div>
      </div>
      <PatientQueueTracker booking={booking} />
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </article>
  );
}
