const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const Doctor = require('../models/Doctor');
const User = require('../models/User');

const initializeSocket = (io) => {
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required.'));
    const jwtSecret = process.env.JWT_SECRET?.trim();
    if (!jwtSecret) return next(new Error('Live updates are unavailable because authentication is not configured.'));

    let decoded;
    try {
      decoded = jwt.verify(token, jwtSecret);
    } catch (error) {
      return next(new Error('Invalid or expired authentication token.'));
    }

    if (!mongoose.isValidObjectId(decoded.id) || mongoose.connection.readyState !== 1) {
      return next(new Error('A database-backed account is required for live updates.'));
    }

    try {
      if (decoded.role === 'patient') {
        const patient = await User.findOne({ _id: decoded.id, role: 'patient', isActive: true }).select('_id').lean();
        if (!patient) return next(new Error('Active patient account not found.'));
        socket.data.user = { id: String(patient._id), role: 'patient' };
      } else if (decoded.role === 'doctor') {
        const account = await User.findOne({ _id: decoded.id, role: 'doctor', isActive: true }).select('_id').lean();
        if (!account) return next(new Error('Active doctor account not found.'));
        const doctor = await Doctor.findOne({ userId: decoded.id }).select('_id userId').lean();
        if (!doctor) return next(new Error('Doctor profile is not configured for this account.'));
        socket.data.user = { id: String(decoded.id), role: 'doctor', doctorId: String(doctor._id) };
      } else if (decoded.role === 'admin') {
        const admin = await User.findOne({ _id: decoded.id, role: 'admin', isActive: true }).select('_id').lean();
        if (!admin) return next(new Error('Active admin account not found.'));
        socket.data.user = { id: String(admin._id), role: 'admin' };
      } else {
        return next(new Error('Live updates are not available for this role.'));
      }
      return next();
    } catch (error) {
      return next(new Error('Unable to verify live queue access.'));
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket.data;
    socket.join(`user:${user.id}`);
    if (user.role === 'doctor') socket.join(`doctor:${user.doctorId}`);
    if (user.role === 'patient') socket.join(`patient:${user.id}`);

    socket.on('disconnect', (reason) => {
      if (process.env.NODE_ENV !== 'production') console.info(`[socket] Client disconnected (${reason}).`);
    });
  });
};

module.exports = { initializeSocket };
