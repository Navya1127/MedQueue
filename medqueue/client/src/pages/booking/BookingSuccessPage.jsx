import { useEffect, useState } from 'react';
import { ArrowRight, CircleCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import PatientQueueTracker from '../../components/patient/PatientQueueTracker';
import DigitalTokenCard from '../../components/booking/DigitalTokenCard';
import DownloadBookingPdfButton from '../../components/booking/DownloadBookingPdfButton';
import { getBooking } from '../../services/bookingService';

export default function BookingSuccessPage() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getBooking(id)
      .then((response) => { if (active) setBooking(response.data.data.booking); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Booking details could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-800">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        {loading ? <div className="h-80 animate-pulse rounded-xl bg-slate-100" /> : error ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">{error}</div>
        ) : booking && (
          <>
            <div className="mb-7 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><CircleCheck aria-hidden="true" className="h-8 w-8" /></div>
              <h1 className="mt-4 text-3xl font-bold text-slate-900">Appointment confirmed</h1>
              <p className="mt-2 text-slate-600">Your booking was confirmed by MedQueue. Keep the token details available.</p>
            </div>
            <DigitalTokenCard booking={booking} />
            <PatientQueueTracker booking={booking} />
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <DownloadBookingPdfButton bookingId={booking.bookingId} />
              <div className="grid gap-2 sm:grid-cols-2">
                <Link to="/bookings" className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-white">View my bookings <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
                <Link to="/dashboard" className="inline-flex h-11 items-center justify-center rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900">Patient dashboard</Link>
              </div>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
