const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const test = require('node:test');

const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { adminLogin, doctorLogin, loginUser } = require('./authController');

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test('patient, doctor, and admin login use generic rejection responses for invalid accounts', async () => {
  const previousReadyState = mongoose.connection.readyState;
  const previousSecret = process.env.JWT_SECRET;
  const originalFindOne = User.findOne;
  const originalDoctorExists = Doctor.exists;

  mongoose.connection.readyState = 1;
  process.env.JWT_SECRET = 'test-only-login-secret';

  const attempt = async (login, user) => {
    User.findOne = () => ({
      select: () => ({
        lean: async () => user,
      }),
    });
    const response = makeResponse();
    await login({ body: { email: 'account@example.test', password: 'wrong-password' } }, response);
    return response;
  };

  try {
    const patientUnknownAccount = await attempt(loginUser, null);
    const patientInactiveAccount = await attempt(loginUser, {
      _id: new mongoose.Types.ObjectId(),
      password: await bcrypt.hash('correct-password', 4),
      isActive: false,
    });
    const patientWrongPassword = await attempt(loginUser, {
      _id: new mongoose.Types.ObjectId(),
      password: await bcrypt.hash('correct-password', 4),
      isActive: true,
    });
    const doctorUnknownAccount = await attempt(doctorLogin, null);
    const doctorInactiveAccount = await attempt(doctorLogin, {
      _id: new mongoose.Types.ObjectId(),
      password: await bcrypt.hash('correct-password', 4),
      isActive: false,
    });
    const doctorWrongPassword = await attempt(doctorLogin, {
      _id: new mongoose.Types.ObjectId(),
      password: await bcrypt.hash('correct-password', 4),
      isActive: true,
    });

    Doctor.exists = async () => true;
    const adminUnknownAccount = await attempt(adminLogin, null);
    const adminInactiveAccount = await attempt(adminLogin, {
      _id: new mongoose.Types.ObjectId(),
      password: await bcrypt.hash('correct-password', 4),
      isActive: false,
    });
    const adminWrongPassword = await attempt(adminLogin, {
      _id: new mongoose.Types.ObjectId(),
      password: await bcrypt.hash('correct-password', 4),
      isActive: true,
    });

    assert.equal(patientUnknownAccount.statusCode, 401);
    assert.deepEqual(patientUnknownAccount.body, {
      success: false,
      message: 'Invalid email or password.',
    });
    assert.equal(patientInactiveAccount.statusCode, 401);
    assert.deepEqual(patientInactiveAccount.body, patientUnknownAccount.body);
    assert.equal(patientWrongPassword.statusCode, 401);
    assert.deepEqual(patientWrongPassword.body, patientUnknownAccount.body);
    assert.equal(doctorUnknownAccount.statusCode, 401);
    assert.deepEqual(doctorUnknownAccount.body, patientUnknownAccount.body);
    assert.equal(doctorInactiveAccount.statusCode, 401);
    assert.deepEqual(doctorInactiveAccount.body, patientUnknownAccount.body);
    assert.equal(doctorWrongPassword.statusCode, 401);
    assert.deepEqual(doctorWrongPassword.body, patientUnknownAccount.body);
    assert.equal(adminUnknownAccount.statusCode, 401);
    assert.deepEqual(adminUnknownAccount.body, patientUnknownAccount.body);
    assert.equal(adminInactiveAccount.statusCode, 401);
    assert.deepEqual(adminInactiveAccount.body, patientUnknownAccount.body);
    assert.equal(adminWrongPassword.statusCode, 401);
    assert.deepEqual(adminWrongPassword.body, patientUnknownAccount.body);
  } finally {
    User.findOne = originalFindOne;
    Doctor.exists = originalDoctorExists;
    mongoose.connection.readyState = previousReadyState;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});
