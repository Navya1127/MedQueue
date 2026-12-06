const mongoose = require('mongoose');

const hospitalSchema = new mongoose.Schema(
  {
    slug: { type: String, unique: true, sparse: true, trim: true, lowercase: true },
    name: { type: String, required: true },
    city: { type: String, required: true },
    district: { type: String, required: true },
    state: { type: String, default: 'Andhra Pradesh' },
    address: { type: String },
    phone: { type: String },
    email: { type: String },
    departments: [{ type: String }],
    description: { type: String },
    imageUrl: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Hospital', hospitalSchema);
