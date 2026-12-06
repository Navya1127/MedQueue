const PDFDocument = require('pdfkit');

const buildAppointmentPdf = (booking) => new Promise((resolve, reject) => {
  const document = new PDFDocument({ size: 'A4', margin: 52, compress: false, info: { Title: `MedQueue appointment ${booking.bookingId}` } });
  const chunks = [];
  document.on('data', (chunk) => chunks.push(chunk));
  document.on('end', () => resolve(Buffer.concat(chunks)));
  document.on('error', reject);

  const hospital = booking.hospitalId || {};
  const doctor = booking.doctorId || null;
  const patient = booking.patientId || {};
  const appointmentDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(booking.appointmentDate);

  document.rect(0, 0, document.page.width, 118).fill('#102a43');
  document.fillColor('#ffffff').fontSize(24).font('Helvetica-Bold').text('MedQueue', 52, 42);
  document.fillColor('#dbeafe').fontSize(10).font('Helvetica').text('APPOINTMENT CONFIRMATION', 52, 78, { characterSpacing: 1.2 });

  document.moveDown(5);
  document.fillColor('#102a43').fontSize(14).font('Helvetica-Bold').text('Digital token', 52, 148);
  document.fontSize(42).text(String(booking.tokenNumber).padStart(2, '0'), 52, 170);
  document.fillColor('#64748b').fontSize(10).font('Helvetica').text(`Booking ID  ${booking.bookingId}`, 52, 222);

  const rows = [
    ['Patient', patient.name || 'Patient'],
    ['Hospital', hospital.name || 'Hospital'],
    ['Department', booking.department],
    ...(doctor ? [['Doctor', doctor.fullName]] : []),
    ['Appointment date', appointmentDate],
    ['Appointment time', `${booking.slotStart} - ${booking.slotEnd}`],
    ['Status', booking.status],
  ];

  let y = 274;
  rows.forEach(([label, value]) => {
    document.fillColor('#64748b').fontSize(10).font('Helvetica').text(label.toUpperCase(), 52, y, { width: 150 });
    document.fillColor('#172b4d').fontSize(12).font('Helvetica-Bold').text(String(value), 210, y - 1, { width: 330 });
    document.moveTo(52, y + 28).lineTo(543, y + 28).strokeColor('#e2e8f0').stroke();
    y += 46;
  });

  document.fillColor('#475569').fontSize(10).font('Helvetica').text('Please arrive a little before your appointment time and keep this confirmation available.', 52, y + 12, { width: 480, lineGap: 4 });
  document.end();
});

module.exports = { buildAppointmentPdf };
