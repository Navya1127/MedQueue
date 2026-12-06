const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const { getClientOrigin } = require('./config/clientOrigin');
const { apiRateLimiter } = require('./middleware/rateLimiters');

const envPath = path.resolve(__dirname, '../../.env');
const envLoad = dotenv.config({ path: envPath });
if (envLoad.error && envLoad.error.code !== 'ENOENT') {
  console.warn(`[config] Unable to read workspace environment file at ${envPath}.`);
}

const { connectToDatabase } = require('./config/db');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const hospitalRoutes = require('./routes/hospitals');
const doctorRoutes = require('./routes/doctors');
const bookingRoutes = require('./routes/bookings');
const patientRoutes = require('./routes/patients');
const userRoutes = require('./routes/users');
const medicalRecordRoutes = require('./routes/medicalRecords');
const prescriptionRoutes = require('./routes/prescriptions');
const receiptRoutes = require('./routes/receipts');
const notificationRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');
const { initializeSocket } = require('./socket/socketHandler');
const { startAppointmentReminderScheduler } = require('./services/appointmentReminderService');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const httpServer = http.createServer(app);
const clientOrigin = getClientOrigin();
const corsOptions = {
  origin: clientOrigin,
  credentials: true,
};
const io = new Server(httpServer, {
  cors: corsOptions,
});
initializeSocket(io);
app.set('io', io);
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false);
app.use(helmet());
app.use(cors(corsOptions));
app.use('/api', apiRateLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to MedQueue API',
    version: '1.0.0',
  });
});

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/hospitals', hospitalRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/patients/dashboard', patientRoutes);
app.use('/api/users', userRoutes);
app.use('/api/medical-records', medicalRecordRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/receipts', receiptRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

connectToDatabase().then((connected) => {
  if (connected) startAppointmentReminderScheduler(io);
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MedQueue API running on http://localhost:${PORT}`);
  });
});
