const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');

const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized. Missing JWT token.',
    });
  }

  const jwtSecret = process.env.JWT_SECRET?.trim();
  if (!jwtSecret) {
    return res.status(503).json({
      success: false,
      message: 'Authentication is unavailable because JWT_SECRET is not configured.',
    });
  }

  const token = authHeader.split(' ')[1];
  let decoded;

  try {
    decoded = jwt.verify(token, jwtSecret);
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token.',
    });
  }

  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Protected routes require a connected MongoDB database.',
    });
  }
  if (!mongoose.isValidObjectId(decoded.id)) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }

  try {
    const user = await User.findById(decoded.id).select('role isActive').lean();
    if (!user || user.isActive === false || user.role !== decoded.role) {
      return res.status(401).json({ success: false, message: 'This account is no longer authorized.' });
    }
    req.user = { ...decoded, id: String(user._id), role: user.role };
    return next();
  } catch (error) {
    console.error(`[auth] Protected account lookup failed (${error.name || 'Error'}).`);
    return res.status(503).json({
      success: false,
      message: 'The account could not be verified against MongoDB.',
    });
  }
};

module.exports = { protect };
