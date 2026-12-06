const formatDate = (dateKey) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date(`${dateKey}T00:00:00.000Z`));

export default function BookingSummary({ patientName, hospital, department, doctor, date, slot }) {
  const rows = [
    ['Patient', patientName],
    ['Hospital', hospital?.name],
    ['Department', department],
    ...(doctor ? [['Doctor', doctor.fullName]] : []),
    ['Appointment date', date ? formatDate(date) : ''],
    ['Appointment time', slot ? `${slot.startTime} - ${slot.endTime}` : ''],
  ];

  return (
    <dl className="divide-y divide-slate-100">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[minmax(110px,0.7fr)_1fr] gap-3 py-3">
          <dt className="text-sm text-slate-500">{label}</dt>
          <dd className="break-words text-right text-sm font-semibold text-slate-900">{value || 'Not provided'}</dd>
        </div>
      ))}
    </dl>
  );
}
