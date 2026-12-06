# MedQueue

MedQueue is a hospital queue and appointment management web app with patient, doctor, and admin flows.

## Start the app

### Frontend

```bash
cd client
npm install
npm run dev -- --host 0.0.0.0
```

### Backend

```bash
cd server
npm install
npm run dev
```

Default API URL: http://localhost:5000
Frontend URL: http://localhost:5173

The local frontend uses `http://localhost:5000/api` by default. Production client builds require an explicit HTTPS `VITE_API_URL` ending in `/api`; set it in the build environment or a client-side Vite env file. Do not rely on the local fallback for deployment.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the Render Blueprint and production environment-variable requirements, and [RAILWAY_DEPLOYMENT.md](./RAILWAY_DEPLOYMENT.md) for Railway setup.

## Notes

- The app preserves the original MedQueue landing page design.
- Auth routes are protected server-side and role-aware.
- Authentication and database-backed features fail closed when MongoDB is unavailable; no demo accounts or fallback sessions are provided.
- The patient flow supports hospital, department, and doctor selection, appointment slot selection, booking confirmation, and token viewing when verified hospital and slot data is configured. No hospital or slot records have been fabricated or seeded.
- Hospital records must come from the original MedQueue requirements document. That document is not present in the workspace, so no hospital or department records have been fabricated or seeded.

## Hospital catalog

The catalog API is mounted at `/api/hospitals`, and the doctor directory is mounted at `/api/doctors`. Hospital list/search results are public catalog data; the discovery and selection pages require a patient login. Doctor responses only include public directory fields.

When the seven source records are available as a JSON array (or as `{ "hospitals": [...] }`), import them with:

```bash
cd server
npm run seed:hospitals -- path/to/hospitals.json
```

Each hospital record requires a unique `slug`, `name`, `city`, `district`, and a `departments` array. The importer validates exactly seven hospitals and upserts by slug without deleting unrelated database records. MongoDB must be configured before running it.

## Appointment booking

Booking APIs require a patient JWT. Administrators can configure hospital-specific appointment slots from the Admin Dashboard's Appointment slots section, backed by `POST /api/bookings/slots`. A slot requires `hospitalId`, `department`, `date` (`YYYY-MM-DD`), `startTime`, `endTime`, `period` (`morning`, `afternoon`, or `evening`), and `capacity`; `doctorId`, `lowCapacityThreshold`, and `status` (`available` or `blocked`) are optional. Assign a doctor when the appointment should appear in that doctor's queue; department-wide slots are not assigned to a doctor. No slot timetable or capacity has been fabricated because the original requirements document containing those rules is unavailable.

Booking confirmation uses MongoDB transactions to reserve capacity and increment the slot's token sequence together. Use a replica set (including MongoDB Atlas) for booking and cancellation; standalone MongoDB receives an explicit 503 response. Tokens increment per configured hospital/department/doctor/date/time slot and cancelled token numbers are not reused.

## Doctor dashboard and live queue

Doctor accounts must have a `Doctor` record whose `userId` matches the authenticated user. Doctor endpoints only include bookings assigned to that Doctor record. Queue status is stored on the existing Booking documents (`confirmed`/`scheduled`, `waiting`, `in_consultation`, `completed`, `cancelled`, and `missed`); there is no second queue-status collection. Status writes and cancellation capacity updates use MongoDB transactions and return 503 when transaction support is unavailable.

Authenticated doctor APIs are `GET /api/doctors/dashboard`, `GET /api/doctors/appointments`, `GET /api/doctors/queue`, and `PATCH /api/doctors/appointments/:id/status`. Patient queue tracking is `GET /api/bookings/:id/queue-status`. Socket.IO authenticates the JWT handshake and assigns private doctor/patient rooms server-side; clients cannot choose room names. Queue estimates are shown only when `averageConsultationMinutes` is configured on the doctor record.

## Admin dashboard

The admin portal is available at `/admin-dashboard`. All `/api/admin` endpoints require a valid admin JWT; patient and doctor accounts receive `403` responses. The dashboard provides operational counts, hospital and doctor directory management, appointment filters, and daily, hospital-wise, and doctor-wise summaries.

The management APIs are `GET /api/admin/overview`, `/hospitals`, `/doctors`, `/appointments`, and `/reports`. Hospitals and doctors can be created, edited, and activated/deactivated through the corresponding `POST` and `PATCH` routes. Doctor account passwords are hashed by the server and are never returned by management APIs.

Admin management data is MongoDB-backed. When MongoDB is unavailable, authentication and protected admin APIs fail closed; no demo login or read-only demo session is provided.

## Notifications and appointment reminders

Patient, doctor, and admin accounts can view their own notification history from their dashboard bell. The authenticated notification API is mounted at `/api/notifications`: `GET /` accepts `page`, `limit` (maximum 50), and `unread`; `GET /unread-count` returns the unread total; `PATCH /:id/read`, `PATCH /read-all`, and `DELETE /:id` manage the signed-in user's notifications. Admins can publish a system-wide announcement with `POST /announcements`, which targets all active accounts rather than a single hospital.

Notifications are stored in MongoDB with a unique event key for retry-safe delivery. Socket.IO authenticates the JWT and assigns the private user room on the server; clients cannot select another account's room. A MongoDB-backed worker polls active bookings once per minute for 24-hour and 1-hour reminders, resumes after restarts, and skips cancelled or completed appointments. The server must have a working MongoDB connection for notification APIs, real-time database-backed updates, and reminders. Email delivery is not configured.

Appointment confirmation/cancellation and doctor queue-status changes currently create notifications. The project does not yet have a prescription-writing or appointment-rescheduling workflow to trigger their corresponding notification types.
