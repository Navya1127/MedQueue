const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userRole: { type: String, enum: ['patient', 'doctor', 'admin'], required: true },
    type: {
      type: String,
      enum: [
        'token', 'reminder', 'alert', 'system', 'booking-confirmation', 'booking-cancellation',
        'booking-completed', 'booking-rescheduled', 'emergency', 'delay', 'queue',
        'appointment-booked', 'appointment-confirmed', 'appointment-cancelled',
        'appointment-rescheduled', 'appointment-reminder', 'doctor-update',
        'queue-update', 'prescription-available', 'hospital-announcement',
      ],
      default: 'system',
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    relatedAppointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    dedupeKey: { type: String, trim: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, userRole: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, userRole: 1, isRead: 1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } });

module.exports = mongoose.model('Notification', notificationSchema);
