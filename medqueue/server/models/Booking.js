const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true, sparse: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true },
    department: { type: String, required: true, trim: true },
    slotId: { type: mongoose.Schema.Types.ObjectId, ref: 'SlotOverride', required: true },
    slotStart: { type: String, required: true },
    slotEnd: { type: String, required: true },
    appointmentDate: { type: Date, required: true },
    tokenNumber: { type: Number, required: true },
    tokenGroupKey: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    status: {
      type: String,
      enum: ['confirmed', 'waiting', 'in_consultation', 'completed', 'cancelled', 'missed', 'rescheduled', 'scheduled', 'checked-in', 'in-progress'],
      default: 'confirmed',
    },
    reasonForVisit: { type: String, trim: true, maxlength: 500 },
    consultationNotes: { type: String, trim: true, maxlength: 5000 },
    checkedInAt: { type: Date },
    consultationStartedAt: { type: Date },
    consultationCompletedAt: { type: Date },
    missedAt: { type: Date },
  },
  { timestamps: true }
);

bookingSchema.index(
  { tokenGroupKey: 1, tokenNumber: 1 },
  { unique: true, partialFilterExpression: { tokenGroupKey: { $type: 'string' } } }
);
bookingSchema.index(
  { patientId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
bookingSchema.index(
  { patientId: 1, slotId: 1 },
  { unique: true, partialFilterExpression: { status: 'confirmed' } }
);
bookingSchema.index({ patientId: 1, appointmentDate: 1, status: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
