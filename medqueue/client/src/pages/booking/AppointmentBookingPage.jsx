import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarCheck2, LoaderCircle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import BookingStepper from '../../components/booking/BookingStepper';
import BookingSummary from '../../components/booking/BookingSummary';
import DatePicker from '../../components/booking/DatePicker';
import TimeSlotSelector from '../../components/booking/TimeSlotSelector';
import { useCareSelection } from '../../contexts/useCareSelection';
import { useAuth } from '../../contexts/useAuth';
import { createBooking, getAvailableDates, getAvailableSlots } from '../../services/bookingService';

const createRequestKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function AppointmentBookingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { selection } = useCareSelection();
  const hospital = selection.hospital;
  const department = selection.department;
  const doctor = selection.doctor;
  const scope = useMemo(
    () => hospital && department ? { hospitalId: hospital._id, department, ...(doctor?._id ? { doctorId: doctor._id } : {}) } : null,
    [hospital, department, doctor]
  );

  const [dates, setDates] = useState([]);
  const [dateWindow, setDateWindow] = useState({ today: '', lastBookableDate: '' });
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loadedDateScope, setLoadedDateScope] = useState('');
  const [loadedSlotRequest, setLoadedSlotRequest] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState('');
  const requestKey = useRef(createRequestKey());
  const dateScopeKey = scope ? `${scope.hospitalId}:${scope.department}:${scope.doctorId || ''}` : '';
  const slotRequestKey = selectedDate ? `${dateScopeKey}:${selectedDate}` : '';
  const loadingDates = Boolean(scope && loadedDateScope !== dateScopeKey);
  const loadingSlots = Boolean(selectedDate && loadedSlotRequest !== slotRequestKey);

  useEffect(() => {
    if (!hospital?._id) navigate('/hospitals', { replace: true });
    else if (!department) navigate(`/hospitals/${hospital._id}/departments`, { replace: true });
  }, [hospital?._id, department, navigate]);

  useEffect(() => {
    if (!scope) return undefined;
    let active = true;
    getAvailableDates(scope)
      .then((response) => {
        if (!active) return;
        setError('');
        setDates(response.data.data.dates || []);
        setDateWindow({ today: response.data.data.today, lastBookableDate: response.data.data.lastBookableDate });
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Appointment dates could not be loaded.'); })
      .finally(() => { if (active) setLoadedDateScope(dateScopeKey); });
    return () => { active = false; };
  }, [scope, dateScopeKey]);

  useEffect(() => {
    if (!scope || !selectedDate) {
      return undefined;
    }
    let active = true;
    getAvailableSlots({ ...scope, date: selectedDate })
      .then((response) => {
        if (!active) return;
        setError('');
        setSlots(response.data.data.slots || []);
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Time slots could not be loaded.'); })
      .finally(() => { if (active) setLoadedSlotRequest(slotRequestKey); });
    return () => { active = false; };
  }, [scope, selectedDate, slotRequestKey]);

  const chooseDate = (date) => {
    if (date !== selectedDate) requestKey.current = createRequestKey();
    setSelectedDate(date);
    setSelectedSlot(null);
    setSlots([]);
    setError('');
    setStep(1);
  };

  const chooseSlot = (slot) => {
    if (slot.id !== selectedSlot?.id) requestKey.current = createRequestKey();
    setSelectedSlot(slot);
  };

  const refreshSlots = async () => {
    if (!scope || !selectedDate) return;
    try {
      const response = await getAvailableSlots({ ...scope, date: selectedDate });
      setSlots(response.data.data.slots || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Time slots could not be refreshed.');
    }
  };

  const confirmBooking = async () => {
    if (!scope || !selectedDate || !selectedSlot || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await createBooking({
        ...scope,
        slotId: selectedSlot.id,
        appointmentDate: selectedDate,
      }, requestKey.current);
      navigate(`/bookings/${response.data.data.booking.bookingId}/success`, { replace: true });
    } catch (requestError) {
      const message = requestError.response?.data?.message || 'The appointment could not be confirmed.';
      setError(message);
      setConfirmOpen(false);
      if (requestError.response?.status === 409) {
        setSelectedSlot(null);
        await refreshSlots();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const ready = Boolean(hospital && department);

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-800">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <Link to={hospital?._id ? `/hospitals/${hospital._id}/doctors` : '/hospitals'} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-800"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Edit care selection</Link>
        <div className="mt-5 border-b border-slate-200 pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-800">Outpatient appointment</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Choose your appointment time</h1>
          <p className="mt-2 text-slate-600">{hospital?.name || 'Selected hospital'} · {department || 'Selected department'}{doctor?.fullName ? ` · ${doctor.fullName}` : ''}</p>
        </div>

        {ready ? <div className="mt-7">
          <BookingStepper activeStep={step} />
          {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

          {step === 1 ? (
            <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <DatePicker dates={dates} dateWindow={dateWindow} selectedDate={selectedDate} onSelect={chooseDate} loading={loadingDates} />
                <TimeSlotSelector slots={slots} selectedSlot={selectedSlot} onSelect={chooseSlot} loading={loadingSlots} />
              </div>
              <aside className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">Your selection</h2>
                <div className="mt-3 space-y-1 text-sm leading-6 text-slate-600">
                  <p className="font-medium text-slate-900">{hospital?.name}</p>
                  <p>{department}</p>
                  {doctor?.fullName && <p>{doctor.fullName}</p>}
                  {selectedDate && <p>{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }).format(new Date(`${selectedDate}T00:00:00.000Z`))}</p>}
                  {selectedSlot && <p>{selectedSlot.startTime} - {selectedSlot.endTime}</p>}
                </div>
                <button type="button" disabled={!selectedDate || !selectedSlot || submitting} onClick={() => setStep(2)} className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-300">
                  Review appointment <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </aside>
            </div>
          ) : (
            <section className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-800"><CalendarCheck2 aria-hidden="true" className="h-5 w-5" /></div>
                <div><h2 className="text-lg font-semibold text-slate-900">Review appointment details</h2><p className="text-sm text-slate-500">Confirm only when the details are correct.</p></div>
              </div>
              <div className="py-3"><BookingSummary patientName={user?.name} hospital={hospital} department={department} doctor={doctor} date={selectedDate} slot={selectedSlot} /></div>
              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
                <button type="button" onClick={() => setStep(1)} className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Back / Edit</button>
                <button type="button" onClick={() => setConfirmOpen(true)} disabled={submitting} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-teal-800 px-5 text-sm font-semibold text-white hover:bg-teal-900 disabled:opacity-60">Confirm booking</button>
              </div>
            </section>
          )}
        </div> : <div className="flex min-h-56 items-center justify-center text-sm text-slate-600"><LoaderCircle aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />Loading selection…</div>}
      </main>
      <Footer />

      {confirmOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
        <section role="dialog" aria-modal="true" aria-labelledby="confirm-booking-heading" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
          <h2 id="confirm-booking-heading" className="text-xl font-semibold text-slate-900">Confirm this appointment?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">A token will be issued only after the server confirms the booking. This slot may be taken by another patient before confirmation.</p>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setConfirmOpen(false)} disabled={submitting} className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Go back</button>
            <button type="button" onClick={confirmBooking} disabled={submitting} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white disabled:opacity-60">
              {submitting && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}{submitting ? 'Confirming…' : 'Confirm booking'}
            </button>
          </div>
        </section>
      </div>}
    </div>
  );
}
