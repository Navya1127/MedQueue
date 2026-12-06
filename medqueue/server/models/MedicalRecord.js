const mongoose = require('mongoose');

const medicalRecordSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital' },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    title: { type: String, trim: true },
    documentType: { type: String, enum: ['prescription', 'lab-report', 'xray-report', 'receipt', 'other'], default: 'other' },
    receiptNumber: { type: String, trim: true },
    fileName: { type: String, trim: true },
    storageKey: { type: String, select: false },
    visitDate: { type: Date },
    diagnosis: { type: String },
    prescription: { type: String },
    notes: { type: String },
  },
  { timestamps: true }
);

medicalRecordSchema.index({ patientId: 1, visitDate: -1, createdAt: -1 });

module.exports = mongoose.model('MedicalRecord', medicalRecordSchema);
