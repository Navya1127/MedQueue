const mongoose = require('mongoose');

const slotOverrideSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true },
    department: { type: String, required: true, trim: true },
    date: { type: Date, required: true },
    slotTime: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    period: { type: String, enum: ['morning', 'afternoon', 'evening'], required: true },
    capacity: { type: Number, required: true, min: 1 },
    activeBookingCount: { type: Number, default: 0, min: 0 },
    nextTokenNumber: { type: Number, default: 0, min: 0 },
    lowCapacityThreshold: { type: Number, min: 1 },
    scheduleKey: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    status: { type: String, enum: ['available', 'booked', 'blocked'], default: 'available' },
  },
  { timestamps: true }
);

slotOverrideSchema.index({ scheduleKey: 1 }, { unique: true, partialFilterExpression: { scheduleKey: { $type: 'string' } } });
slotOverrideSchema.index({ hospitalId: 1, department: 1, date: 1, status: 1 });
slotOverrideSchema.index({ doctorId: 1, date: 1, status: 1 });

module.exports = mongoose.model('SlotOverride', slotOverrideSchema);
