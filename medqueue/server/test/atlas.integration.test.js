const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const express = require('express');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const { io: connectSocket } = require('../../client/node_modules/socket.io-client');
const test = require('node:test');

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');
const SlotOverride = require('../models/SlotOverride');
const Booking = require('../models/Booking');
const Notification = require('../models/Notification');
const authRoutes = require('../routes/auth');
const adminRoutes = require('../routes/admin');
const bookingRoutes = require('../routes/bookings');
const doctorRoutes = require('../routes/doctors');
const healthRoutes = require('../routes/health');
const hospitalRoutes = require('../routes/hospitals');
const notificationRoutes = require('../routes/notifications');
const patientRoutes = require('../routes/patients');
const userRoutes = require('../routes/users');
const { initializeSocket } = require('../socket/socketHandler');
const { getAppointmentInstant, processDueAppointmentReminders } = require('../services/appointmentReminderService');
const { notifyUser } = require('../services/notificationService');
const { dateKeyToUtcDate, getIndiaDateKey, addDaysToDateKey } = require('../services/bookingDateService');

const shouldRunLive = process.env.MEDQUEUE_RUN_ATLAS_INTEGRATION === '1'
  && Boolean(process.env.MONGO_URI?.trim())
  && Boolean(process.env.JWT_SECRET?.trim());

const parseResponse = async (response) => ({
  response,
  body: await response.json(),
});

const makeRequest = async (baseUrl, endpoint, { method = 'GET', token, body, headers = {} } = {}) => {
  const requestHeaders = { ...headers };
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
  return parseResponse(await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: requestHeaders,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }));
};

const waitForSocketEvent = (socket, eventName, timeoutMs = 7000) => new Promise((resolve, reject) => {
  const timeout = setTimeout(() => {
    socket.off(eventName, handleEvent);
    reject(new Error(`Timed out waiting for Socket.IO event ${eventName}.`));
  }, timeoutMs);
  const handleEvent = (payload) => {
    clearTimeout(timeout);
    socket.off(eventName, handleEvent);
    resolve(payload);
  };
  socket.on(eventName, handleEvent);
});

const waitForSocketReconnect = (socket, timeoutMs = 10000) => new Promise((resolve, reject) => {
  let disconnected = false;
  const cleanup = () => {
    clearTimeout(timeout);
    socket.off('disconnect', onDisconnect);
    socket.off('connect', onConnect);
  };
  const timeout = setTimeout(() => {
    cleanup();
    reject(new Error('Timed out waiting for the Socket.IO client to reconnect.'));
  }, timeoutMs);
  const onDisconnect = () => { disconnected = true; };
  const onConnect = () => {
    if (!disconnected) return;
    cleanup();
    resolve();
  };
  socket.on('disconnect', onDisconnect);
  socket.on('connect', onConnect);
});

const connectTestSocket = (url, token, { reconnection = false } = {}) => new Promise((resolve, reject) => {
  const socket = connectSocket(url, {
    auth: { token },
    reconnection,
    timeout: 5000,
  });
  const timer = setTimeout(() => {
    socket.disconnect();
    reject(new Error('Timed out connecting test Socket.IO client.'));
  }, 7000);
  const onConnectError = (error) => {
    clearTimeout(timer);
    socket.disconnect();
    reject(error);
  };
  socket.once('connect', () => {
    clearTimeout(timer);
    socket.off('connect_error', onConnectError);
    resolve(socket);
  });
  socket.once('connect_error', onConnectError);
});

test('Atlas-backed MedQueue workflows persist and clean up only tagged test records', {
  skip: !shouldRunLive,
}, async (t) => {
  const runId = crypto.randomUUID().replace(/-/g, '');
  const patientEmail = `phase9.patient.${runId}@example.test`;
  const secondPatientEmail = `phase9.patient2.${runId}@example.test`;
  const doctorEmail = `phase9.doctor.${runId}@example.test`;
  const otherDoctorEmail = `phase9.other-doctor.${runId}@example.test`;
  const adminEmail = `phase9.admin.${runId}@example.test`;
  const patientPassword = `Patient-${runId}-P9`;
  const secondPatientPassword = `Patient2-${runId}-P9`;
  const doctorPassword = `Doctor-${runId}-P9`;
  const otherDoctorPassword = `OtherDoctor-${runId}-P9`;
  const adminPassword = `Admin-${runId}-P9`;
  const hospitalSlug = `phase9-${runId}`;
  const userIds = [];
  const doctorIds = [];
  const hospitalIds = [];
  const slotIds = [];
  const bookingIds = [];
  const sockets = [];
  let server;
  let io;
  let baseUrl;

  const cleanup = async () => {
    for (const socket of sockets) socket.disconnect();
    if (io) await new Promise((resolve) => io.close(resolve));
    else if (server?.listening) await new Promise((resolve) => server.close(resolve));

    if (mongoose.connection.readyState !== 1) return;
    try {
      const cleanupCounts = {
        users: await User.countDocuments({ _id: { $in: userIds } }),
        hospitals: await Hospital.countDocuments({ _id: { $in: hospitalIds } }),
        doctors: await Doctor.countDocuments({ _id: { $in: doctorIds } }),
        slots: await SlotOverride.countDocuments({ _id: { $in: slotIds } }),
        bookings: await Booking.countDocuments({ _id: { $in: bookingIds } }),
        notifications: await Notification.countDocuments({ userId: { $in: userIds } }),
      };
      if (userIds.length) {
        await Notification.deleteMany({ userId: { $in: userIds } });
      }
      for (const id of bookingIds) await Booking.deleteOne({ _id: id });
      for (const id of slotIds) await SlotOverride.deleteOne({ _id: id });
      for (const id of doctorIds) await Doctor.deleteOne({ _id: id });
      for (const id of hospitalIds) await Hospital.deleteOne({ _id: id });
      for (const id of userIds) await User.deleteOne({ _id: id });
      assert.equal(await Booking.countDocuments({ _id: { $in: bookingIds } }), 0);
      assert.equal(await SlotOverride.countDocuments({ _id: { $in: slotIds } }), 0);
      assert.equal(await Doctor.countDocuments({ _id: { $in: doctorIds } }), 0);
      assert.equal(await Hospital.countDocuments({ _id: { $in: hospitalIds } }), 0);
      assert.equal(await User.countDocuments({ _id: { $in: userIds } }), 0);
      assert.equal(await Notification.countDocuments({ userId: { $in: userIds } }), 0);
      const total = Object.values(cleanupCounts).reduce((sum, count) => sum + count, 0);
      console.info(`[atlas-test] cleaned ${total} temporary records: ${JSON.stringify(cleanupCounts)}.`);
    } finally {
      await mongoose.disconnect();
    }
  };

  t.after(cleanup);
  await mongoose.connect(process.env.MONGO_URI.trim(), {
    dbName: 'medqueue',
    serverSelectionTimeoutMS: 10000,
  });
  assert.equal(mongoose.connection.name, 'medqueue');

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  server = http.createServer(app);
  io = new Server(server);
  initializeSocket(io);
  app.set('io', io);
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/hospitals', hospitalRoutes);
  app.use('/api/doctors', doctorRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/patients/dashboard', patientRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const health = await makeRequest(baseUrl, '/health');
  assert.equal(health.response.status, 200);
  assert.equal(health.body.database, 'connected');

  const admin = await User.create({
    name: `Phase 9 admin ${runId}`,
    email: adminEmail,
    password: await bcrypt.hash(adminPassword, 10),
    role: 'admin',
  });
  userIds.push(admin._id);
  const invalidAdminLogin = await makeRequest(baseUrl, '/auth/admin/login', {
    method: 'POST',
    body: { email: adminEmail, password: `incorrect-${runId}` },
  });
  assert.equal(invalidAdminLogin.response.status, 401);
  const adminLogin = await makeRequest(baseUrl, '/auth/admin/login', {
    method: 'POST',
    body: { email: adminEmail, password: adminPassword },
  });
  assert.equal(adminLogin.response.status, 200);
  assert.equal(adminLogin.body.user.role, 'admin');
  const adminToken = adminLogin.body.token;

  const patientPhone = String(crypto.randomInt(1000000000, 9999999999));
  const hospitalResult = await makeRequest(baseUrl, '/admin/hospitals', {
    method: 'POST',
    token: adminToken,
    body: {
      name: `Phase 9 Hospital ${runId}`,
      slug: hospitalSlug,
      city: 'Vijayawada',
      district: 'Krishna',
      state: 'Andhra Pradesh',
      departments: ['Cardiology'],
    },
  });
  assert.equal(hospitalResult.response.status, 201);
  const hospital = hospitalResult.body.data.hospital;
  hospitalIds.push(hospital._id);

  const patientRegistration = await makeRequest(baseUrl, '/auth/register', {
    method: 'POST',
    body: {
      fullName: `Phase 9 patient ${runId}`,
      email: patientEmail,
      mobile: patientPhone,
      password: patientPassword,
      confirmPassword: patientPassword,
      age: 30,
      gender: 'Other',
      address: 'Temporary integration record',
      termsAccepted: true,
    },
  });
  assert.equal(patientRegistration.response.status, 201);
  const patientId = patientRegistration.body.user.id;
  userIds.push(patientId);
  assert.equal(patientRegistration.body.user.password, undefined);
  const savedPatient = await User.findById(patientId).select('+password').lean();
  assert.notEqual(savedPatient.password, patientPassword);
  assert.equal(await bcrypt.compare(patientPassword, savedPatient.password), true);

  const duplicateEmail = await makeRequest(baseUrl, '/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Duplicate email test',
      email: patientEmail.toUpperCase(),
      mobile: String(crypto.randomInt(1000000000, 9999999999)),
      password: patientPassword,
      confirmPassword: patientPassword,
      age: 30,
      gender: 'Other',
      address: 'Temporary integration record',
      termsAccepted: true,
    },
  });
  assert.equal(duplicateEmail.response.status, 409);

  const invalidPatientLogin = await makeRequest(baseUrl, '/auth/login', {
    method: 'POST',
    body: { email: patientEmail, password: `incorrect-${runId}` },
  });
  assert.equal(invalidPatientLogin.response.status, 401);
  const patientLogin = await makeRequest(baseUrl, '/auth/login', {
    method: 'POST',
    body: { email: patientEmail.toUpperCase(), password: patientPassword },
  });
  assert.equal(patientLogin.response.status, 200);
  assert.equal(patientLogin.body.mode, 'database');
  const patientToken = patientLogin.body.token;

  const doctorCreation = await makeRequest(baseUrl, '/admin/doctors', {
    method: 'POST',
    token: adminToken,
    body: {
      fullName: `Phase 9 doctor ${runId}`,
      email: doctorEmail,
      password: doctorPassword,
      specialisation: 'Cardiology',
      department: 'Cardiology',
      hospitalId: hospital._id,
      experience: 5,
      averageConsultationMinutes: 10,
    },
  });
  assert.equal(doctorCreation.response.status, 201);
  const doctor = doctorCreation.body.data.doctor;
  doctorIds.push(doctor._id);
  userIds.push(doctor.userId._id);
  const savedDoctor = await Doctor.findById(doctor._id).lean();
  assert.equal(String(savedDoctor.userId), doctor.userId._id);

  const doctorLogin = await makeRequest(baseUrl, '/auth/doctor/login', {
    method: 'POST',
    body: { email: doctorEmail, password: `incorrect-${runId}` },
  });
  assert.equal(doctorLogin.response.status, 401);
  const validDoctorLogin = await makeRequest(baseUrl, '/auth/doctor/login', {
    method: 'POST',
    body: { email: doctorEmail, password: doctorPassword },
  });
  assert.equal(validDoctorLogin.response.status, 200);
  const doctorToken = validDoctorLogin.body.token;

  const otherDoctorCreation = await makeRequest(baseUrl, '/admin/doctors', {
    method: 'POST',
    token: adminToken,
    body: {
      fullName: `Phase 9 other doctor ${runId}`,
      email: otherDoctorEmail,
      password: otherDoctorPassword,
      specialisation: 'Cardiology',
      department: 'Cardiology',
      hospitalId: hospital._id,
      experience: 4,
      averageConsultationMinutes: 10,
    },
  });
  assert.equal(otherDoctorCreation.response.status, 201);
  const otherDoctor = otherDoctorCreation.body.data.doctor;
  doctorIds.push(otherDoctor._id);
  userIds.push(otherDoctor.userId._id);

  const duplicatePhone = await makeRequest(baseUrl, '/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Duplicate phone test',
      email: `phase9.duplicate-phone.${runId}@example.test`,
      mobile: patientPhone,
      password: patientPassword,
      confirmPassword: patientPassword,
      age: 30,
      gender: 'Other',
      address: 'Temporary integration record',
      termsAccepted: true,
    },
  });
  assert.equal(duplicatePhone.response.status, 409);
  const injectionEmail = await makeRequest(baseUrl, '/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Invalid email test',
      email: { $ne: null },
      mobile: String(crypto.randomInt(1000000000, 9999999999)),
      password: patientPassword,
      confirmPassword: patientPassword,
      age: 30,
      gender: 'Other',
      address: 'Temporary integration record',
      termsAccepted: true,
    },
  });
  assert.equal(injectionEmail.response.status, 400);

  const patientProfile = await makeRequest(baseUrl, '/users/profile', { token: patientToken });
  assert.equal(patientProfile.response.status, 200);
  const currentUser = await makeRequest(baseUrl, '/auth/me', { token: patientToken });
  assert.equal(currentUser.response.status, 200);
  assert.equal(currentUser.body.user.role, 'patient');
  const tamperedToken = await makeRequest(baseUrl, '/users/profile', {
    token: `${patientToken.slice(0, -1)}${patientToken.endsWith('a') ? 'b' : 'a'}`,
  });
  assert.equal(tamperedToken.response.status, 401);
  const profileUpdate = await makeRequest(baseUrl, '/users/profile', {
    method: 'PATCH',
    token: patientToken,
    body: { name: `Updated patient ${runId}`, address: 'Updated temporary test address' },
  });
  assert.equal(profileUpdate.response.status, 200);
  assert.equal((await User.findById(patientId).lean()).name, `Updated patient ${runId}`);

  const doctorProfile = await makeRequest(baseUrl, '/doctors/profile', { token: doctorToken });
  assert.equal(doctorProfile.response.status, 200);
  const updatedDoctorProfile = await makeRequest(baseUrl, '/doctors/profile', {
    method: 'PATCH',
    token: doctorToken,
    body: {
      fullName: `Updated doctor ${runId}`,
      phone: String(crypto.randomInt(1000000000, 9999999999)),
      isAvailable: false,
    },
  });
  assert.equal(updatedDoctorProfile.response.status, 200);
  assert.equal(updatedDoctorProfile.body.data.doctor.fullName, `Updated doctor ${runId}`);
  assert.equal(updatedDoctorProfile.body.data.doctor.isAvailable, false);
  const unavailableDoctors = await makeRequest(baseUrl, `/hospitals/${hospital._id}/doctors?department=Cardiology`);
  assert.equal(unavailableDoctors.response.status, 200);
  assert.equal(unavailableDoctors.body.data.doctors.some((item) => item._id === doctor._id), false);
  const restoreDoctorAvailability = await makeRequest(baseUrl, '/doctors/profile', {
    method: 'PATCH',
    token: doctorToken,
    body: { isAvailable: true },
  });
  assert.equal(restoreDoctorAvailability.response.status, 200);
  assert.equal(restoreDoctorAvailability.body.data.doctor.isAvailable, true);

  const secondPatientPhone = String(crypto.randomInt(1000000000, 9999999999));
  const secondPatientRegistration = await makeRequest(baseUrl, '/auth/register', {
    method: 'POST',
    body: {
      fullName: `Phase 9 second patient ${runId}`,
      email: secondPatientEmail,
      mobile: secondPatientPhone,
      password: secondPatientPassword,
      confirmPassword: secondPatientPassword,
      age: 31,
      gender: 'Other',
      address: 'Temporary integration record',
      termsAccepted: true,
    },
  });
  assert.equal(secondPatientRegistration.response.status, 201);
  const secondPatientId = secondPatientRegistration.body.user.id;
  userIds.push(secondPatientId);
  const secondPatientLogin = await makeRequest(baseUrl, '/auth/login', {
    method: 'POST',
    body: { email: secondPatientEmail, password: secondPatientPassword },
  });
  assert.equal(secondPatientLogin.response.status, 200);
  const secondPatientToken = secondPatientLogin.body.token;

  const adminAccess = await makeRequest(baseUrl, '/admin/overview', { token: adminToken });
  assert.equal(adminAccess.response.status, 200);
  for (const token of [patientToken, doctorToken]) {
    const forbidden = await makeRequest(baseUrl, '/admin/overview', { token });
    assert.equal(forbidden.response.status, 403);
  }
  const patientDoctorAccess = await makeRequest(baseUrl, '/doctors/dashboard', { token: patientToken });
  assert.equal(patientDoctorAccess.response.status, 403);
  const doctorPatientAccess = await makeRequest(baseUrl, '/patients/dashboard', { token: doctorToken });
  assert.equal(doctorPatientAccess.response.status, 403);
  const patientAdminList = await makeRequest(baseUrl, '/admin/patients?search=phase9');
  assert.equal(patientAdminList.response.status, 401);
  const adminPatients = await makeRequest(baseUrl, `/admin/patients?search=${encodeURIComponent(runId)}`, { token: adminToken });
  assert.equal(adminPatients.response.status, 200);
  assert.ok(adminPatients.body.data.patients.some((item) => item._id === patientId));

  const selectedHospital = await makeRequest(baseUrl, `/hospitals/${hospital._id}`);
  assert.equal(selectedHospital.response.status, 200);
  const selectedDoctors = await makeRequest(baseUrl, `/hospitals/${hospital._id}/doctors?department=Cardiology`);
  assert.equal(selectedDoctors.response.status, 200);
  assert.ok(selectedDoctors.body.data.doctors.some((item) => item._id === doctor._id));

  const appointmentDate = addDaysToDateKey(getIndiaDateKey(), 1);
  const firstSlot = await makeRequest(baseUrl, '/bookings/slots', {
    method: 'POST',
    token: adminToken,
    body: {
      hospitalId: hospital._id,
      department: 'Cardiology',
      doctorId: doctor._id,
      date: appointmentDate,
      startTime: '10:00',
      endTime: '10:30',
      period: 'morning',
      capacity: 2,
    },
  });
  assert.equal(firstSlot.response.status, 201);
  const slotId = firstSlot.body.data.slot.id;
  slotIds.push(slotId);

  const overlappingSlot = await makeRequest(baseUrl, '/bookings/slots', {
    method: 'POST',
    token: adminToken,
    body: {
      hospitalId: hospital._id,
      department: 'Cardiology',
      doctorId: doctor._id,
      date: appointmentDate,
      startTime: '10:15',
      endTime: '10:45',
      period: 'morning',
      capacity: 2,
    },
  });
  assert.equal(overlappingSlot.response.status, 409);

  const availableDates = await makeRequest(baseUrl, `/bookings/available-dates?hospitalId=${hospital._id}&department=Cardiology&doctorId=${doctor._id}`, { token: patientToken });
  assert.equal(availableDates.response.status, 200);
  assert.ok(availableDates.body.data.dates.some((item) => item.date === appointmentDate));
  const availableSlots = await makeRequest(baseUrl, `/bookings/available-slots?hospitalId=${hospital._id}&department=Cardiology&doctorId=${doctor._id}&date=${appointmentDate}`, { token: patientToken });
  assert.equal(availableSlots.response.status, 200);
  assert.ok(availableSlots.body.data.slots.some((item) => item.id === slotId));

  await assert.rejects(
    connectTestSocket(baseUrl.replace(/\/api$/, ''), undefined),
    /Authentication required\./,
  );
  const patientSocket = await connectTestSocket(baseUrl.replace(/\/api$/, ''), patientToken);
  const secondPatientSocket = await connectTestSocket(baseUrl.replace(/\/api$/, ''), secondPatientToken);
  const doctorSocket = await connectTestSocket(baseUrl.replace(/\/api$/, ''), doctorToken);
  const adminSocket = await connectTestSocket(baseUrl.replace(/\/api$/, ''), adminToken);
  sockets.push(patientSocket, secondPatientSocket, doctorSocket, adminSocket);
  let patientNotificationEvents = 0;
  let secondPatientNotificationEvents = 0;
  const patientNotificationTypes = [];
  const doctorNotificationTypes = [];
  patientSocket.on('notification:new', ({ notification }) => {
    patientNotificationEvents += 1;
    patientNotificationTypes.push(notification.type);
  });
  secondPatientSocket.on('notification:new', () => { secondPatientNotificationEvents += 1; });
  doctorSocket.on('notification:new', ({ notification }) => doctorNotificationTypes.push(notification.type));

  patientSocket.emit('join', `user:${secondPatientId}`);
  const otherPatientNotification = waitForSocketEvent(secondPatientSocket, 'notification:new');
  const patientEventsBeforeRoomSpoof = patientNotificationEvents;
  const roomSpoofNotification = await notifyUser(io, {
    userId: secondPatientId,
    userRole: 'patient',
    type: 'system',
    title: `Phase 9 private-room test ${runId}`,
    message: `Temporary private-room test ${runId}`,
    dedupeKey: `phase9:${runId}:private-room`,
  });
  assert.equal(roomSpoofNotification.created, true);
  assert.equal((await otherPatientNotification).notification.title, `Phase 9 private-room test ${runId}`);
  assert.equal(patientNotificationEvents, patientEventsBeforeRoomSpoof);
  const storedRoomSpoofNotification = await Notification.findOne({
    dedupeKey: `phase9:${runId}:private-room`,
  }).lean();
  assert.equal(String(storedRoomSpoofNotification.userId), String(secondPatientId));
  assert.equal(storedRoomSpoofNotification.userRole, 'patient');
  const secondPatientEventsBeforeBooking = secondPatientNotificationEvents;

  const patientBookingNotification = waitForSocketEvent(patientSocket, 'notification:new');
  const doctorBookingNotification = waitForSocketEvent(doctorSocket, 'notification:new');
  const idempotencyKey = `phase9-${runId}-booking`;
  const bookingRequest = {
    hospitalId: hospital._id,
    department: 'Cardiology',
    doctorId: doctor._id,
    slotId,
    appointmentDate,
    idempotencyKey,
  };
  const bookingResponse = await makeRequest(baseUrl, '/bookings', {
    method: 'POST',
    token: patientToken,
    body: bookingRequest,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  assert.equal(bookingResponse.response.status, 201);
  const booking = bookingResponse.body.data.booking;
  bookingIds.push(booking._id);
  assert.equal(booking.tokenNumber, 1);
  assert.equal((await SlotOverride.findById(slotId).lean()).activeBookingCount, 1);
  assert.equal((await patientBookingNotification).notification.type, 'appointment-confirmed');
  assert.equal((await doctorBookingNotification).notification.type, 'appointment-booked');
  assert.deepEqual(patientNotificationTypes, ['appointment-confirmed']);
  assert.deepEqual(doctorNotificationTypes, ['appointment-booked']);
  assert.equal(secondPatientNotificationEvents, secondPatientEventsBeforeBooking);

  const bookingReplay = await makeRequest(baseUrl, '/bookings', {
    method: 'POST',
    token: patientToken,
    body: bookingRequest,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  assert.equal(bookingReplay.response.status, 200);
  assert.equal(bookingReplay.body.data.booking._id, booking._id);
  const duplicateSlotBooking = await makeRequest(baseUrl, '/bookings', {
    method: 'POST',
    token: patientToken,
    body: { ...bookingRequest, idempotencyKey: `phase9-${runId}-duplicate` },
  });
  assert.equal(duplicateSlotBooking.response.status, 409);
  const invalidBooking = await makeRequest(baseUrl, '/bookings', {
    method: 'POST',
    token: patientToken,
    body: { ...bookingRequest, idempotencyKey: `phase9-${runId}-invalid`, appointmentDate: 'invalid' },
  });
  assert.equal(invalidBooking.response.status, 400);

  const secondPatientBookingNotification = waitForSocketEvent(secondPatientSocket, 'notification:new');
  const secondBooking = await makeRequest(baseUrl, '/bookings', {
    method: 'POST',
    token: secondPatientToken,
    body: {
      ...bookingRequest,
      idempotencyKey: `phase9-${runId}-second-booking`,
    },
  });
  assert.equal(secondBooking.response.status, 201);
  const secondBookingId = secondBooking.body.data.booking._id;
  bookingIds.push(secondBookingId);
  assert.equal(secondBooking.body.data.booking.tokenNumber, 2);
  assert.equal((await SlotOverride.findById(slotId).lean()).activeBookingCount, 2);
  assert.equal((await secondPatientBookingNotification).notification.type, 'appointment-confirmed');
  assert.deepEqual(patientNotificationTypes, ['appointment-confirmed']);
  assert.deepEqual(doctorNotificationTypes, ['appointment-booked', 'appointment-booked']);
  const storedFirstBooking = await Booking.findById(booking._id).lean();
  assert.equal(storedFirstBooking.tokenNumber, 1);
  assert.equal(storedFirstBooking.status, 'confirmed');

  let dashboardFixtureIndex = 0;
  const createDashboardFixture = async ({ dateKey, startTime, status, doctorId = doctor._id }) => {
    const fixtureKey = `${runId}:dashboard:${dashboardFixtureIndex}`;
    dashboardFixtureIndex += 1;
    const [hour, minute] = startTime.split(':').map(Number);
    const endMinutes = (hour * 60) + minute + 30;
    const endTime = `${String(Math.floor(endMinutes / 60) % 24).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
    const slot = await SlotOverride.create({
      doctorId,
      hospitalId: hospital._id,
      department: 'Cardiology',
      date: dateKeyToUtcDate(dateKey),
      slotTime: `${startTime}-${endTime}`,
      startTime,
      endTime,
      period: 'morning',
      capacity: 1,
      activeBookingCount: ['confirmed', 'scheduled', 'checked-in', 'waiting'].includes(status) ? 1 : 0,
      nextTokenNumber: 1,
      scheduleKey: fixtureKey,
      isActive: true,
      status: 'available',
    });
    slotIds.push(slot._id);
    const fixture = await Booking.create({
      bookingId: `MQ-P9-${runId.slice(0, 10)}-${dashboardFixtureIndex}`,
      patientId,
      doctorId,
      hospitalId: hospital._id,
      department: 'Cardiology',
      slotId: slot._id,
      slotStart: startTime,
      slotEnd: endTime,
      appointmentDate: dateKeyToUtcDate(dateKey),
      tokenNumber: 1,
      tokenGroupKey: fixtureKey,
      idempotencyKey: fixtureKey,
      status,
    });
    bookingIds.push(fixture._id);
    return fixture;
  };

  const todayDate = getIndiaDateKey();
  const laterDate = addDaysToDateKey(appointmentDate, 1);
  const todayFixture = await createDashboardFixture({ dateKey: todayDate, startTime: '12:00', status: 'confirmed' });
  const midnightFixture = await createDashboardFixture({ dateKey: appointmentDate, startTime: '00:00', status: 'confirmed' });
  const afterMidnightFixture = await createDashboardFixture({ dateKey: appointmentDate, startTime: '00:30', status: 'confirmed' });
  const laterDateFixture = await createDashboardFixture({ dateKey: laterDate, startTime: '09:00', status: 'scheduled' });
  const completedFixture = await createDashboardFixture({ dateKey: appointmentDate, startTime: '01:00', status: 'completed' });
  const cancelledFixture = await createDashboardFixture({ dateKey: appointmentDate, startTime: '01:30', status: 'cancelled' });
  const otherDoctorFixture = await createDashboardFixture({
    dateKey: appointmentDate,
    startTime: '02:00',
    status: 'confirmed',
    doctorId: otherDoctor._id,
  });

  const fullSlots = await makeRequest(baseUrl, `/bookings/available-slots?hospitalId=${hospital._id}&department=Cardiology&doctorId=${doctor._id}&date=${appointmentDate}`, { token: patientToken });
  assert.equal(fullSlots.response.status, 200);
  assert.equal(fullSlots.body.data.slots.find((item) => item.id === slotId).status, 'fully-booked');
  const capacityPatientEmail = `phase9.capacity.${runId}@example.test`;
  const capacityPatientPassword = `Capacity-${runId}-P9`;
  const capacityPatientRegistration = await makeRequest(baseUrl, '/auth/register', {
    method: 'POST',
    body: {
      fullName: `Phase 9 capacity patient ${runId}`,
      email: capacityPatientEmail,
      mobile: String(crypto.randomInt(1000000000, 9999999999)),
      password: capacityPatientPassword,
      confirmPassword: capacityPatientPassword,
      age: 32,
      gender: 'Other',
      address: 'Temporary integration record',
      termsAccepted: true,
    },
  });
  assert.equal(capacityPatientRegistration.response.status, 201);
  const capacityPatientId = capacityPatientRegistration.body.user.id;
  userIds.push(capacityPatientId);
  const capacityPatientLogin = await makeRequest(baseUrl, '/auth/login', {
    method: 'POST',
    body: { email: capacityPatientEmail, password: capacityPatientPassword },
  });
  assert.equal(capacityPatientLogin.response.status, 200);
  const unavailableSlotBooking = await makeRequest(baseUrl, '/bookings', {
    method: 'POST',
    token: capacityPatientLogin.body.token,
    body: { ...bookingRequest, idempotencyKey: `phase9-${runId}-full-slot` },
  });
  assert.equal(unavailableSlotBooking.response.status, 409);

  const patientBookings = await makeRequest(baseUrl, '/bookings/my-bookings', { token: patientToken });
  assert.equal(patientBookings.response.status, 200);
  assert.ok(patientBookings.body.data.bookings.some((item) => item._id === booking._id));
  const patientDashboard = await makeRequest(baseUrl, '/patients/dashboard', { token: patientToken });
  assert.equal(patientDashboard.response.status, 200);
  assert.ok(patientDashboard.body.data.upcomingAppointments.some((item) => item._id === booking._id));
  const doctorDashboard = await makeRequest(baseUrl, '/doctors/dashboard', { token: doctorToken });
  assert.equal(doctorDashboard.response.status, 200);
  const doctorDashboardAppointmentIds = doctorDashboard.body.data.upcomingAppointments.map((item) => item._id);
  const expectedUpcomingIds = [
    booking._id,
    secondBookingId,
    midnightFixture.id,
    afterMidnightFixture.id,
    laterDateFixture.id,
  ].sort();
  assert.deepEqual(doctorDashboardAppointmentIds.slice().sort(), expectedUpcomingIds);
  assert.equal(doctorDashboard.body.data.summary.upcomingAppointments, expectedUpcomingIds.length);
  assert.ok(doctorDashboard.body.data.todayAppointments.some((item) => item._id === todayFixture.id));
  assert.equal(doctorDashboardAppointmentIds.includes(todayFixture.id), false);
  assert.equal(doctorDashboardAppointmentIds.includes(completedFixture.id), false);
  assert.equal(doctorDashboardAppointmentIds.includes(cancelledFixture.id), false);
  assert.equal(doctorDashboardAppointmentIds.includes(otherDoctorFixture.id), false);
  const doctorAppointments = await makeRequest(baseUrl, `/doctors/appointments?date=${appointmentDate}&status=booked`, { token: doctorToken });
  assert.equal(doctorAppointments.response.status, 200);
  const tomorrowDoctorAppointmentIds = doctorAppointments.body.data.appointments.map((item) => item._id).sort();
  assert.deepEqual(tomorrowDoctorAppointmentIds, [
    booking._id,
    secondBookingId,
    midnightFixture.id,
    afterMidnightFixture.id,
  ].sort());
  const laterDateAppointments = await makeRequest(baseUrl, `/doctors/appointments?date=${laterDate}&status=booked`, { token: doctorToken });
  assert.equal(laterDateAppointments.response.status, 200);
  assert.deepEqual(laterDateAppointments.body.data.appointments.map((item) => item._id), [laterDateFixture.id]);
  const doctorQueue = await makeRequest(baseUrl, `/doctors/queue?date=${appointmentDate}`, { token: doctorToken });
  assert.equal(doctorQueue.response.status, 200);
  const assignedQueue = doctorQueue.body.data.queues.find((item) => String(item.slotId) === String(slotId));
  assert.ok(assignedQueue);
  assert.equal(assignedQueue.queue.bookedPatients, 2);

  const appointmentAt = getAppointmentInstant({
    appointmentDate: dateKeyToUtcDate(appointmentDate),
    slotStart: '10:00',
    status: 'confirmed',
  });
  const reminderNow = new Date(appointmentAt.getTime() - (23 * 60 * 60 * 1000));
  const patient24HourReminder = waitForSocketEvent(patientSocket, 'notification:new');
  const doctor24HourReminder = waitForSocketEvent(doctorSocket, 'notification:new');
  const reminderRun = await processDueAppointmentReminders(reminderNow, io, { bookingIds: [booking._id] });
  assert.equal(reminderRun.createdCount, 2);
  assert.equal((await patient24HourReminder).notification.type, 'appointment-reminder');
  assert.equal((await doctor24HourReminder).notification.type, 'appointment-reminder');
  const repeatedReminderRun = await processDueAppointmentReminders(reminderNow, io, { bookingIds: [booking._id] });
  assert.equal(repeatedReminderRun.createdCount, 0);
  const oneHourReminderNow = new Date(appointmentAt.getTime() - (30 * 60 * 1000));
  const patient1HourReminder = waitForSocketEvent(patientSocket, 'notification:new');
  const doctor1HourReminder = waitForSocketEvent(doctorSocket, 'notification:new');
  const oneHourReminder = await processDueAppointmentReminders(oneHourReminderNow, io, { bookingIds: [booking._id] });
  assert.equal(oneHourReminder.createdCount, 2);
  assert.equal((await patient1HourReminder).notification.type, 'appointment-reminder');
  assert.equal((await doctor1HourReminder).notification.type, 'appointment-reminder');
  const repeatedOneHourReminder = await processDueAppointmentReminders(oneHourReminderNow, io, { bookingIds: [booking._id] });
  assert.equal(repeatedOneHourReminder.createdCount, 0);

  const queueUpdate = waitForSocketEvent(doctorSocket, 'doctor:queue:update');
  const patientQueueUpdate = waitForSocketEvent(patientSocket, 'patient:queue:update');
  const secondPatientQueueUpdate = waitForSocketEvent(secondPatientSocket, 'patient:queue:update');
  const waiting = await makeRequest(baseUrl, `/doctors/appointments/${booking._id}/status`, {
    method: 'PATCH',
    token: doctorToken,
    body: { status: 'waiting' },
  });
  assert.equal(waiting.response.status, 200);
  assert.equal((await queueUpdate).date, appointmentDate);
  assert.equal((await patientQueueUpdate).status, 'waiting');
  assert.equal((await secondPatientQueueUpdate).patientsAhead, 1);
  assert.equal((await Booking.findById(booking._id).lean()).status, 'waiting');
  const patientDashboardAfterQueueUpdate = await makeRequest(baseUrl, '/patients/dashboard', { token: patientToken });
  assert.equal(patientDashboardAfterQueueUpdate.response.status, 200);
  assert.equal(patientDashboardAfterQueueUpdate.body.data.upcomingAppointments.find((item) => item._id === booking._id).status, 'waiting');
  const doctorQueueAfterUpdate = await makeRequest(baseUrl, `/doctors/queue?date=${appointmentDate}`, { token: doctorToken });
  assert.equal(doctorQueueAfterUpdate.response.status, 200);
  const updatedAssignedQueue = doctorQueueAfterUpdate.body.data.queues.find((item) => String(item.slotId) === String(slotId));
  assert.equal(updatedAssignedQueue.queue.totalWaitingPatients, 1);
  const patientQueue = await makeRequest(baseUrl, `/bookings/${booking._id}/queue-status`, { token: patientToken });
  assert.equal(patientQueue.response.status, 200);
  assert.equal(patientQueue.body.data.queueStatus.status, 'waiting');
  const secondPatientQueue = await makeRequest(baseUrl, `/bookings/${secondBookingId}/queue-status`, { token: secondPatientToken });
  assert.equal(secondPatientQueue.response.status, 200);
  assert.equal(secondPatientQueue.body.data.queueStatus.patientsAhead, 1);

  const doctorNotifications = await makeRequest(baseUrl, '/notifications', { token: doctorToken });
  assert.equal(doctorNotifications.response.status, 200);
  assert.ok(doctorNotifications.body.data.notifications.some((item) => item.relatedAppointmentId === booking._id));
  assert.ok(await Notification.findOne({ userId: doctor.userId._id, relatedAppointmentId: booking._id, type: 'appointment-booked' }).lean());
  const patientNotifications = await makeRequest(baseUrl, '/notifications', { token: patientToken });
  assert.equal(patientNotifications.response.status, 200);
  const bookingNotification = patientNotifications.body.data.notifications.find((item) => item.type === 'appointment-confirmed');
  assert.ok(bookingNotification);
  const storedPatientNotification = await Notification.findOne({
    _id: bookingNotification._id,
    userId: patientId,
    type: 'appointment-confirmed',
  }).lean();
  assert.ok(storedPatientNotification);
  assert.equal(storedPatientNotification.userRole, 'patient');
  const storedDoctorNotification = await Notification.findOne({
    userId: doctor.userId._id,
    relatedAppointmentId: booking._id,
    type: 'appointment-booked',
  }).lean();
  assert.ok(storedDoctorNotification);
  assert.equal(storedDoctorNotification.userRole, 'doctor');
  const unreadBeforeMarking = await makeRequest(baseUrl, '/notifications/unread-count', { token: patientToken });
  assert.equal(unreadBeforeMarking.response.status, 200);
  assert.ok(unreadBeforeMarking.body.data.unreadCount > 0);
  const markRead = await makeRequest(baseUrl, `/notifications/${bookingNotification._id}/read`, {
    method: 'PATCH',
    token: patientToken,
  });
  assert.equal(markRead.response.status, 200);
  assert.equal(markRead.body.data.notification.isRead, true);
  const unreadCount = await makeRequest(baseUrl, '/notifications/unread-count', { token: patientToken });
  assert.equal(unreadCount.response.status, 200);
  assert.equal(unreadCount.body.data.unreadCount, unreadBeforeMarking.body.data.unreadCount - 1);

  const adminNotification = waitForSocketEvent(adminSocket, 'notification:new');
  const patientEventsBeforeAdminNotice = patientNotificationEvents;
  const secondPatientEventsBeforeAdminNotice = secondPatientNotificationEvents;
  const adminNotice = await notifyUser(io, {
    userId: admin._id,
    userRole: 'admin',
    type: 'system',
    title: 'Phase 9 test notification',
    message: `Temporary notification ${runId}`,
    dedupeKey: `phase9:${runId}:admin-notification`,
  });
  assert.equal(adminNotice.created, true);
  assert.equal((await adminNotification).notification.title, 'Phase 9 test notification');
  assert.equal(patientNotificationEvents, patientEventsBeforeAdminNotice);
  assert.equal(secondPatientNotificationEvents, secondPatientEventsBeforeAdminNotice);
  const adminNotifications = await makeRequest(baseUrl, '/notifications', { token: adminToken });
  assert.equal(adminNotifications.response.status, 200);
  const adminNoticeRecord = adminNotifications.body.data.notifications.find((item) => item.title === 'Phase 9 test notification');
  assert.ok(adminNoticeRecord);
  const adminNoticeRead = await makeRequest(baseUrl, `/notifications/${adminNoticeRecord._id}/read`, {
    method: 'PATCH',
    token: adminToken,
  });
  assert.equal(adminNoticeRead.response.status, 200);
  assert.equal(adminNoticeRead.body.data.notification.isRead, true);
  assert.equal((await Notification.findById(adminNoticeRecord._id).lean()).isRead, true);

  const forbiddenAnnouncement = await makeRequest(baseUrl, '/notifications/announcements', {
    method: 'POST',
    token: patientToken,
    body: { title: `Phase 9 unauthorized ${runId}`, message: 'Temporary test only.' },
  });
  assert.equal(forbiddenAnnouncement.response.status, 403);

  const announcementTitle = `Phase 9 announcement ${runId}`;
  const announcementMessage = `Temporary announcement ${runId}`;
  const originalUserFind = User.find;
  let announcementRecipientsScoped = false;
  try {
    User.find = function findTemporaryAnnouncementRecipients(filter) {
      if (
        filter?.isActive !== true
        || !Array.isArray(filter.role?.$in)
        || !filter.role.$in.every((role) => ['patient', 'doctor', 'admin'].includes(role))
      ) {
        throw new Error('Announcement test attempted an unscoped recipient query.');
      }
      announcementRecipientsScoped = true;
      return originalUserFind.call(this, {
        ...filter,
        _id: { $in: userIds },
      });
    };

    const patientAnnouncement = waitForSocketEvent(patientSocket, 'notification:new');
    const secondPatientAnnouncement = waitForSocketEvent(secondPatientSocket, 'notification:new');
    const doctorAnnouncement = waitForSocketEvent(doctorSocket, 'notification:new');
    const adminAnnouncement = waitForSocketEvent(adminSocket, 'notification:new');
    const announcementResponse = await makeRequest(baseUrl, '/notifications/announcements', {
      method: 'POST',
      token: adminToken,
      body: { title: announcementTitle, message: announcementMessage },
      headers: { 'Idempotency-Key': `phase9-${runId}-announce` },
    });
    assert.equal(announcementResponse.response.status, 201);
    assert.equal(announcementRecipientsScoped, true);
    assert.equal(announcementResponse.body.data.recipientCount, userIds.length);
    for (const event of [
      await patientAnnouncement,
      await secondPatientAnnouncement,
      await doctorAnnouncement,
      await adminAnnouncement,
    ]) {
      assert.equal(event.notification.title, announcementTitle);
      assert.equal(event.notification.type, 'hospital-announcement');
    }

    const announcementRecords = await Notification.find({
      userId: { $in: userIds },
      title: announcementTitle,
    }).lean();
    assert.equal(announcementRecords.length, userIds.length);
    assert.deepEqual(
      announcementRecords.map((record) => String(record.userId)).sort(),
      userIds.map(String).sort(),
    );
    assert.equal(await Notification.countDocuments({
      title: announcementTitle,
      userId: { $nin: userIds },
    }), 0);
  } finally {
    User.find = originalUserFind;
  }

  const inConsultation = await makeRequest(baseUrl, `/doctors/appointments/${booking._id}/status`, {
    method: 'PATCH',
    token: doctorToken,
    body: { status: 'in_consultation' },
  });
  assert.equal(inConsultation.response.status, 200);
  const secondPatientConsultationQueueUpdate = waitForSocketEvent(secondPatientSocket, 'patient:queue:update');
  const completed = await makeRequest(baseUrl, `/doctors/appointments/${booking._id}/status`, {
    method: 'PATCH',
    token: doctorToken,
    body: { status: 'completed' },
  });
  assert.equal(completed.response.status, 200);
  assert.equal((await Booking.findById(booking._id).lean()).status, 'completed');
  assert.equal((await secondPatientConsultationQueueUpdate).patientsAhead, 0);
  const secondPatientQueueAfterCompletion = await makeRequest(baseUrl, `/bookings/${secondBookingId}/queue-status`, { token: secondPatientToken });
  assert.equal(secondPatientQueueAfterCompletion.response.status, 200);
  assert.equal(secondPatientQueueAfterCompletion.body.data.queueStatus.patientsAhead, 0);

  const secondSlot = await makeRequest(baseUrl, '/bookings/slots', {
    method: 'POST',
    token: adminToken,
    body: {
      hospitalId: hospital._id,
      department: 'Cardiology',
      doctorId: doctor._id,
      date: appointmentDate,
      startTime: '11:00',
      endTime: '11:30',
      period: 'morning',
      capacity: 1,
    },
  });
  assert.equal(secondSlot.response.status, 201);
  const secondSlotId = secondSlot.body.data.slot.id;
  slotIds.push(secondSlotId);
  const cancellationBooking = await makeRequest(baseUrl, '/bookings', {
    method: 'POST',
    token: patientToken,
    body: {
      hospitalId: hospital._id,
      department: 'Cardiology',
      doctorId: doctor._id,
      slotId: secondSlotId,
      appointmentDate,
      idempotencyKey: `phase9-${runId}-admin-cancel`,
    },
  });
  assert.equal(cancellationBooking.response.status, 201);
  bookingIds.push(cancellationBooking.body.data.booking._id);
  const adminCancellation = await makeRequest(baseUrl, `/admin/appointments/${cancellationBooking.body.data.booking._id}/cancel`, {
    method: 'PATCH',
    token: adminToken,
  });
  assert.equal(adminCancellation.response.status, 200);
  assert.equal((await Booking.findById(cancellationBooking.body.data.booking._id).lean()).status, 'cancelled');
  assert.equal((await SlotOverride.findById(secondSlotId).lean()).activeBookingCount, 0);

  const thirdSlot = await makeRequest(baseUrl, '/bookings/slots', {
    method: 'POST',
    token: adminToken,
    body: {
      hospitalId: hospital._id,
      department: 'Cardiology',
      doctorId: doctor._id,
      date: appointmentDate,
      startTime: '12:00',
      endTime: '12:30',
      period: 'afternoon',
      capacity: 1,
    },
  });
  assert.equal(thirdSlot.response.status, 201);
  const thirdSlotId = thirdSlot.body.data.slot.id;
  slotIds.push(thirdSlotId);
  const patientCancellationBooking = await makeRequest(baseUrl, '/bookings', {
    method: 'POST',
    token: patientToken,
    body: {
      hospitalId: hospital._id,
      department: 'Cardiology',
      doctorId: doctor._id,
      slotId: thirdSlotId,
      appointmentDate,
      idempotencyKey: `phase9-${runId}-patient-cancel`,
    },
  });
  assert.equal(patientCancellationBooking.response.status, 201);
  const patientCancellationId = patientCancellationBooking.body.data.booking._id;
  bookingIds.push(patientCancellationId);
  const patientCancellation = await makeRequest(baseUrl, `/bookings/${patientCancellationId}/cancel`, {
    method: 'PATCH',
    token: patientToken,
  });
  assert.equal(patientCancellation.response.status, 200);
  assert.equal((await Booking.findById(patientCancellationId).lean()).status, 'cancelled');
  assert.equal((await SlotOverride.findById(thirdSlotId).lean()).activeBookingCount, 0);

  const adminAppointments = await makeRequest(baseUrl, `/admin/appointments?search=${encodeURIComponent(runId)}`, { token: adminToken });
  assert.equal(adminAppointments.response.status, 200);
  assert.ok(adminAppointments.body.data.bookings.some((item) => item._id === booking._id));

  const disablePatient = await makeRequest(baseUrl, `/admin/patients/${patientId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: false },
  });
  assert.equal(disablePatient.response.status, 200);
  const inactiveProfile = await makeRequest(baseUrl, '/users/profile', { token: patientToken });
  assert.equal(inactiveProfile.response.status, 401);
  const reenablePatient = await makeRequest(baseUrl, `/admin/patients/${patientId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: true },
  });
  assert.equal(reenablePatient.response.status, 200);

  const reconnectingSocket = await connectTestSocket(baseUrl.replace(/\/api$/, ''), patientToken, { reconnection: true });
  sockets.push(reconnectingSocket);
  const reconnectDedupeKey = `phase9:${runId}:reconnect-notification`;
  const reconnectPayload = {
    userId: patientId,
    userRole: 'patient',
    type: 'system',
    title: `Phase 9 reconnect test ${runId}`,
    message: `Temporary reconnect test ${runId}`,
    dedupeKey: reconnectDedupeKey,
  };
  const firstReconnectDelivery = waitForSocketEvent(reconnectingSocket, 'notification:new');
  const firstReconnectNotice = await notifyUser(io, reconnectPayload);
  assert.equal(firstReconnectNotice.created, true);
  assert.equal((await firstReconnectDelivery).notification.title, reconnectPayload.title);
  assert.equal(await Notification.countDocuments({ dedupeKey: reconnectDedupeKey }), 1);

  const reconnectComplete = waitForSocketReconnect(reconnectingSocket);
  reconnectingSocket.io.engine.close();
  await reconnectComplete;
  assert.equal(reconnectingSocket.connected, true);
  assert.equal(await Notification.countDocuments({ dedupeKey: reconnectDedupeKey }), 1);

  let duplicateReconnectEvents = 0;
  reconnectingSocket.on('notification:new', () => { duplicateReconnectEvents += 1; });
  const duplicateReconnectNotice = await notifyUser(io, reconnectPayload);
  assert.equal(duplicateReconnectNotice.created, false);
  assert.equal(await Notification.countDocuments({ dedupeKey: reconnectDedupeKey }), 1);
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(duplicateReconnectEvents, 0);

  const postReconnectDelivery = waitForSocketEvent(reconnectingSocket, 'notification:new');
  const postReconnectNotice = await notifyUser(io, {
    ...reconnectPayload,
    title: `Phase 9 post-reconnect test ${runId}`,
    dedupeKey: `${reconnectDedupeKey}:after`,
  });
  assert.equal(postReconnectNotice.created, true);
  assert.equal((await postReconnectDelivery).notification.title, `Phase 9 post-reconnect test ${runId}`);
  const storedReconnectNotice = await Notification.findOne({ dedupeKey: reconnectDedupeKey }).lean();
  assert.equal(String(storedReconnectNotice.userId), String(patientId));
  assert.equal(storedReconnectNotice.userRole, 'patient');

  const emailProviderResult = await makeRequest(baseUrl, '/auth/forgot-password', {
    method: 'POST',
    body: { email: patientEmail },
  });
  assert.equal(emailProviderResult.response.status, 501);
  assert.equal(emailProviderResult.body.success, false);
  const passwordResetResult = await makeRequest(baseUrl, '/auth/reset-password', {
    method: 'POST',
    body: { token: patientToken, newPassword: `Reset-${runId}-P9` },
  });
  assert.equal(passwordResetResult.response.status, 501);
  assert.equal(passwordResetResult.body.success, false);

  for (const socket of sockets) socket.disconnect();
  sockets.length = 0;
  await new Promise((resolve) => io.close(resolve));
  io = null;
  const restartedApp = express();
  restartedApp.use(express.json({ limit: '1mb' }));
  restartedApp.use('/api/auth', authRoutes);
  restartedApp.use('/api/notifications', notificationRoutes);
  server = http.createServer(restartedApp);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  const notificationsAfterListenerRestart = await makeRequest(baseUrl, '/notifications?limit=50', { token: patientToken });
  assert.equal(notificationsAfterListenerRestart.response.status, 200);
  assert.ok(notificationsAfterListenerRestart.body.data.notifications.some((item) => item._id === bookingNotification._id));
  const persistedAfterListenerRestart = await Notification.findById(bookingNotification._id).lean();
  assert.ok(persistedAfterListenerRestart);
  assert.equal(persistedAfterListenerRestart.isRead, true);

});
