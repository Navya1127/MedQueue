const assert = require('node:assert/strict');
const test = require('node:test');

const { buildAppointmentPdf } = require('./pdfService');

test('generates a PDF from confirmed booking details without including phone or address', async () => {
  const pdf = await buildAppointmentPdf({
    bookingId: 'MQ-TEST-0001',
    tokenNumber: 12,
    patientId: { name: 'Test Patient', phone: '9999999999', address: 'Private Address' },
    hospitalId: { name: 'Test Hospital' },
    department: 'Test Department',
    doctorId: { fullName: 'Test Doctor' },
    appointmentDate: new Date('2026-11-03T00:00:00.000Z'),
    slotStart: '09:00',
    slotEnd: '09:20',
    status: 'confirmed',
  });

  const content = pdf.toString('latin1');
  const extractedText = [...content.matchAll(/<([\da-fA-F]+)>/g)]
    .map(([, hex]) => Buffer.from(hex, 'hex').toString('utf8'))
    .join('');
  assert.equal(content.startsWith('%PDF-'), true);
  assert.match(extractedText, /MQ-TEST-0001/);
  assert.match(extractedText, /Test Patient/);
  assert.doesNotMatch(extractedText, /9999999999|Private Address/);
});
