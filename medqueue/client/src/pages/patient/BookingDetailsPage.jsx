import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import BookingStatusBadge from '../../components/patient/BookingStatusBadge';
import PatientQueueTracker from '../../components/patient/PatientQueueTracker';
import DigitalTokenCard from '../../components/booking/DigitalTokenCard';
import DownloadBookingPdfButton from '../../components/booking/DownloadBookingPdfButton';
import { cancelBooking, getBooking } from '../../services/bookingService';

export default function BookingDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    getBooking(id)
      .then((response) => { if (active) setBooking(response.data.data.booking); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Booking details could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const handleCancel = async () => {
    if (!booking || !window.confirm(`Cancel appointment ${booking.bookingId}?`)) return;
    setCancelling(true);
    setError('');
    try {
      const response = await cancelBooking(booking.bookingId);
      setBooking((current) => ({ ...current, ...response.data.data.booking, status: 'cancelled' }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Appointment could not be cancelled.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link to="/dashboard/bookings" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-800"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to bookings</Link>
      {loading ? <div className="h-80 animate-pulse rounded-xl bg-slate-100" /> : error && !booking ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div> : booking && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Booking details</p><h2 className="mt-1 text-2xl font-bold text-slate-900">{booking.hospitalId?.name}</h2></div><BookingStatusBadge status={booking.status} /></div>
          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto]">
            <DigitalTokenCard booking={booking} />
            <div className="flex flex-wrap items-start gap-2 xl:flex-col">
              <DownloadBookingPdfButton bookingId={booking.bookingId} />
              {['confirmed', 'scheduled'].includes(booking.status) && <button type="button" onClick={handleCancel} disabled={cancelling} className="inline-flex h-11 items-center justify-center rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{cancelling ? 'Cancelling…' : 'Cancel appointment'}</button>}
              <button type="button" onClick={() => navigate('/dashboard/bookings')} className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-white">All bookings</button>
            </div>
          </div>
          <PatientQueueTracker booking={booking} />
        </>
      )}
    </div>
  );
}
