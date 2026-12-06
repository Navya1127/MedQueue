const formatDate = (value) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date(value));
const formatBookingDate = (value) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
}).format(new Date(value));

export default function DigitalTokenCard({ booking }) {
  return (
    <section aria-label="Digital appointment token" className="overflow-hidden rounded-xl border border-teal-200 bg-white shadow-sm">
      <div className="bg-teal-900 px-5 py-5 text-white sm:px-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-100">Your digital token</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <span className="text-6xl font-bold leading-none">{booking.tokenNumber}</span>
          <span className="rounded-md bg-white/10 px-3 py-2 text-sm font-medium capitalize">{booking.status}</span>
        </div>
      </div>
      <div className="space-y-3 p-5 sm:p-7">
        <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Booking ID</p><p className="mt-1 break-all font-mono text-sm font-semibold text-slate-900">{booking.bookingId}</p></div>
        <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
             <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Patient</p><p className="mt-1 font-semibold text-slate-900">{booking.patientId?.name}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hospital</p><p className="mt-1 font-semibold text-slate-900">{booking.hospitalId?.name}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Department</p><p className="mt-1 font-semibold text-slate-900">{booking.department}</p></div>
          {booking.doctorId && <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Doctor</p><p className="mt-1 font-semibold text-slate-900">{booking.doctorId.fullName}</p></div>}
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Appointment</p><p className="mt-1 font-semibold text-slate-900">{formatDate(booking.appointmentDate)}</p><p className="text-sm text-slate-600">{booking.slotStart} - {booking.slotEnd}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p><p className="mt-1 font-semibold capitalize text-slate-900">{booking.status}</p></div>
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Booked on</p><p className="mt-1 font-semibold text-slate-900">{formatBookingDate(booking.createdAt)}</p></div>
        </div>
        <p className="border-t border-slate-100 pt-4 text-sm leading-6 text-slate-600">Please arrive a little before your appointment time. Keep your digital token available when you arrive.</p>
      </div>
    </section>
  );
}
