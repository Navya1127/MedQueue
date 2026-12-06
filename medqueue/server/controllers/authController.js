const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const User = require('../models/User');
const Doctor = require('../models/Doctor');

const isMongoReady = () => mongoose.connection.readyState === 1;
const getJwtSecret = () => process.env.JWT_SECRET?.trim();
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const requireAuthConfiguration = (res) => {
  if (!getJwtSecret()) {
    res.status(503).json({ success: false, message: 'Authentication is unavailable because JWT_SECRET is not configured.' });
    return false;
  }
  if (!isMongoReady()) {
    res.status(503).json({ success: false, message: 'Authentication requires a connected MongoDB database.' });
    return false;
  }
  return true;
};

const invalidLoginCredentials = (res) => res.status(401).json({
  success: false,
  message: 'Invalid email or password.',
});

const signToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  age: user.age,
  gender: user.gender,
  address: user.address,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const isValidPhone = (value) => /^[0-9]{10}$/.test(value);

const registerUser = async (req, res) => {
  try {
    const {
      fullName,
      email,
      mobile,
      password,
      confirmPassword,
      age,
      gender,
      address,
      termsAccepted,
    } = req.body || {};

    if (
      typeof fullName !== 'string' || !fullName.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof mobile !== 'string' || !mobile.trim() ||
      typeof password !== 'string' || !password ||
      typeof confirmPassword !== 'string' || !confirmPassword ||
      age === undefined || age === null || age === '' ||
      typeof gender !== 'string' || !gender.trim() ||
      typeof address !== 'string' || !address.trim()
    ) {
      return res.status(400).json({ success: false, message: 'Please fill in all required fields.' });
    }

    const normalizedEmail = email.trim().toLocaleLowerCase();
    const normalizedPhone = mobile.trim();
    if (normalizedEmail.length > 254 || !isValidEmail(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }

    if (!isValidPhone(normalizedPhone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit mobile number.' });
    }

    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters and no more than 72 bytes.' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    const normalizedName = fullName.trim();
    const normalizedGender = gender.trim();
    const normalizedAddress = address.trim();
    const numericAge = Number(age);
    if (normalizedName.length > 120 || !Number.isInteger(numericAge) || numericAge < 1 || numericAge > 120) {
      return res.status(400).json({ success: false, message: 'Enter a name of 120 characters or fewer and a whole-number age between 1 and 120.' });
    }
    if (normalizedGender.length > 40 || normalizedAddress.length > 500) {
      return res.status(400).json({ success: false, message: 'Gender must be 40 characters or fewer and address must be 500 characters or fewer.' });
    }

    if (termsAccepted !== true) {
      return res.status(400).json({ success: false, message: 'You must accept the terms and conditions.' });
    }

    if (!isMongoReady()) {
      return res.status(503).json({
        success: false,
        message: 'Patient registration requires MongoDB. Configure MONGO_URI and restart the API before registering.',
      });
    }

    const existingUser = await User.findOne({
      $or: [
        { email: new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i') },
        { phone: normalizedPhone },
      ],
    });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'A user with this email or mobile number already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      password: hashedPassword,
      age: numericAge,
      gender: normalizedGender,
      address: normalizedAddress,
      role: 'patient',
    });

    return res.status(201).json({
      success: true,
      message: 'Registration successful. Please login to continue.',
      user: sanitizeUser(user.toObject ? user.toObject() : user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'A user with this email or mobile number already exists.' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: 'Registration details are invalid.' });
    }
    console.error(`[auth] Patient registration failed (${error.name || 'Error'}).`);
    return res.status(500).json({ success: false, message: 'Registration failed.' });
  }
};

const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    if (!requireAuthConfiguration(res)) return;
    const normalizedEmail = email.trim().toLocaleLowerCase();
    const user = await User.findOne({
      email: new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i'),
      role: 'patient',
    }).select('+password').lean();

    if (!user || user.isActive === false) return invalidLoginCredentials(res);

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return invalidLoginCredentials(res);

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      mode: 'database',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error(`[auth] Patient login failed (${error.name || 'Error'}).`);
    return res.status(500).json({ success: false, message: 'Login failed.' });
  }
};

const doctorLogin = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    if (!requireAuthConfiguration(res)) return;
    const normalizedEmail = email.trim().toLocaleLowerCase();
    const user = await User.findOne({
      email: new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i'),
      role: 'doctor',
    }).select('+password').lean();

    if (!user || user.isActive === false) return invalidLoginCredentials(res);

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return invalidLoginCredentials(res);

    if (!await Doctor.exists({ userId: user._id })) {
      return invalidLoginCredentials(res);
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: 'Doctor login successful.',
      mode: 'database',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error(`[auth] Doctor login failed (${error.name || 'Error'}).`);
    return res.status(500).json({ success: false, message: 'Doctor login failed.' });
  }
};

const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    if (!requireAuthConfiguration(res)) return;
    const normalizedEmail = email.trim().toLocaleLowerCase();
    const user = await User.findOne({
      email: new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i'),
      role: 'admin',
    }).select('+password').lean();

    if (!user || user.isActive === false) return invalidLoginCredentials(res);

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return invalidLoginCredentials(res);

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      message: 'Admin login successful.',
      mode: 'database',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error(`[auth] Admin login failed (${error.name || 'Error'}).`);
    return res.status(500).json({ success: false, message: 'Admin login failed.' });
  }
};

const getCurrentUser = async (req, res) => {
  try {
    if (!isMongoReady()) {
      return res.status(503).json({ success: false, message: 'Current account data requires a connected MongoDB database.' });
    }
    const userId = req.user.id;
    const user = await User.findById(userId).lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error(`[auth] Current account lookup failed (${error.name || 'Error'}).`);
    return res.status(500).json({ success: false, message: 'Unable to fetch current user.' });
  }
};

const forgotPassword = async (req, res) => {
  return res.status(501).json({
    success: false,
    message: 'Password recovery is unavailable because a verified email delivery flow is not configured.',
  });
};

const resetPassword = async (req, res) => {
  return res.status(501).json({
    success: false,
    message: 'Password recovery is unavailable because a verified email delivery flow is not configured.',
  });
};

module.exports = {
  registerUser,
  loginUser,
  doctorLogin,
  adminLogin,
  getCurrentUser,
  forgotPassword,
  resetPassword,
};
