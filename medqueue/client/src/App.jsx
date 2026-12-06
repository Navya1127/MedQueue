import { lazy, Suspense } from 'react';
import { HeartPulse } from 'lucide-react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';

import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ProtectedRoute from './components/common/ProtectedRoute';
import { useAuth } from './contexts/useAuth';

const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const DoctorLoginPage = lazy(() => import('./pages/auth/DoctorLoginPage'));
const AdminLoginPage = lazy(() => import('./pages/auth/AdminLoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const HospitalDiscoveryPage = lazy(() => import('./pages/hospitals/HospitalDiscoveryPage'));
const HospitalDetailsPage = lazy(() => import('./pages/hospitals/HospitalDetailsPage'));
const DepartmentSelectionPage = lazy(() => import('./pages/hospitals/DepartmentSelectionPage'));
const DoctorSelectionPage = lazy(() => import('./pages/hospitals/DoctorSelectionPage'));
const AppointmentBookingPage = lazy(() => import('./pages/booking/AppointmentBookingPage'));
const BookingSuccessPage = lazy(() => import('./pages/booking/BookingSuccessPage'));
const MyBookingsPage = lazy(() => import('./pages/booking/MyBookingsPage'));
const PatientDashboardLayout = lazy(() => import('./components/patient/PatientDashboardLayout'));
const PatientDashboardHome = lazy(() => import('./pages/patient/PatientDashboardHome'));
const BookingDetailsPage = lazy(() => import('./pages/patient/BookingDetailsPage'));
const MedicalRecordsPage = lazy(() => import('./pages/patient/MedicalRecordsPage'));
const MedicalRecordDetailsPage = lazy(() => import('./pages/patient/MedicalRecordDetailsPage'));
const PrescriptionsPage = lazy(() => import('./pages/patient/PrescriptionsPage'));
const ReceiptsPage = lazy(() => import('./pages/patient/ReceiptsPage'));
const NotificationsPage = lazy(() => import('./pages/patient/NotificationsPage'));
const ProfileSettingsPage = lazy(() => import('./pages/patient/ProfileSettingsPage'));
const DoctorDashboardPage = lazy(() => import('./pages/doctor/DoctorDashboardPage'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const DoctorNotificationsPage = lazy(() => import('./pages/doctor/DoctorNotificationsPage'));
const AdminNotificationsPage = lazy(() => import('./pages/admin/AdminNotificationsPage'));

function AppRoutes() {
  const { user, doctor, isDemoMode, loading } = useAuth();
  const location = useLocation();
  const currentUser = user || doctor;
  const homeForCurrentUser = currentUser?.role === 'admin'
    ? '/admin-dashboard'
    : currentUser?.role === 'doctor'
      ? '/doctor-dashboard'
      : '/dashboard';

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-soft text-slate-500">Verifying your secure session…</div>;
  }

  return (
    <>
    {isDemoMode && currentUser && (
      <div role="status" className="sticky top-0 z-[60] border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 sm:text-sm">
        Demo mode — MongoDB is not connected. Data-dependent features may be unavailable, and changes will not persist.
      </div>
    )}
    <Suspense fallback={<div role="status" className="flex min-h-screen items-center justify-center bg-soft text-slate-500">Loading page...</div>}>
      <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={currentUser ? <Navigate to={location.state?.from?.pathname || homeForCurrentUser} replace /> : <LoginPage />} />
      <Route path="/register" element={currentUser ? <Navigate to={homeForCurrentUser} replace /> : <RegisterPage />} />
      <Route path="/doctor-login" element={currentUser ? <Navigate to={homeForCurrentUser} replace /> : <DoctorLoginPage />} />
      <Route path="/admin-login" element={currentUser ? <Navigate to={homeForCurrentUser} replace /> : <AdminLoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route
        path="/hospitals"
        element={
          <ProtectedRoute allowedRoles={['patient']}>
            <HospitalDiscoveryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hospitals/:id"
        element={
          <ProtectedRoute allowedRoles={['patient']}>
            <HospitalDetailsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hospitals/:id/departments"
        element={
          <ProtectedRoute allowedRoles={['patient']}>
            <DepartmentSelectionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hospitals/:id/doctors"
        element={
          <ProtectedRoute allowedRoles={['patient']}>
            <DoctorSelectionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/booking"
        element={
          <ProtectedRoute allowedRoles={['patient']}>
            <AppointmentBookingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute allowedRoles={['patient']}>
            <Navigate to="/dashboard/bookings" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings/:id/success"
        element={
          <ProtectedRoute allowedRoles={['patient']}>
            <BookingSuccessPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard"
        element={currentUser?.role === 'patient' || !currentUser ? (
            <PatientDashboardRoute><PatientDashboardHome /></PatientDashboardRoute>
          ) : (
            <Navigate to={homeForCurrentUser} replace />
          )}
      />
      <Route path="/dashboard/bookings" element={<PatientDashboardRoute><MyBookingsPage /></PatientDashboardRoute>} />
      <Route path="/dashboard/bookings/:id" element={<PatientDashboardRoute><BookingDetailsPage /></PatientDashboardRoute>} />
      <Route path="/dashboard/records" element={<PatientDashboardRoute><MedicalRecordsPage /></PatientDashboardRoute>} />
      <Route path="/dashboard/records/:id" element={<PatientDashboardRoute><MedicalRecordDetailsPage /></PatientDashboardRoute>} />
      <Route path="/dashboard/prescriptions" element={<PatientDashboardRoute><PrescriptionsPage /></PatientDashboardRoute>} />
      <Route path="/dashboard/receipts" element={<PatientDashboardRoute><ReceiptsPage /></PatientDashboardRoute>} />
      <Route path="/dashboard/notifications" element={<PatientDashboardRoute><NotificationsPage /></PatientDashboardRoute>} />
      <Route path="/dashboard/profile" element={<PatientDashboardRoute><ProfileSettingsPage /></PatientDashboardRoute>} />

      <Route
        path="/doctor-dashboard"
        element={
          <ProtectedRoute allowedRoles={['doctor']} redirectPath="/doctor-login">
            <DoctorDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor-dashboard/schedule"
        element={
          <ProtectedRoute allowedRoles={['doctor']} redirectPath="/doctor-login">
            <DoctorDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor-dashboard/queue"
        element={
          <ProtectedRoute allowedRoles={['doctor']} redirectPath="/doctor-login">
            <DoctorDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/doctor-dashboard/notifications"
        element={
          <ProtectedRoute allowedRoles={['doctor']} redirectPath="/doctor-login">
            <DoctorNotificationsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin-dashboard"
        element={
          <ProtectedRoute allowedRoles={['admin']} redirectPath="/admin-login">
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin-dashboard/notifications"
        element={
          <ProtectedRoute allowedRoles={['admin']} redirectPath="/admin-login">
            <AdminNotificationsPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    </>
  );
}

function PatientDashboardRoute({ children }) {
  return (
    <ProtectedRoute allowedRoles={['patient']}>
      <PatientDashboardLayout>{children}</PatientDashboardLayout>
    </ProtectedRoute>
  );
}

function HomePage() {
  const { user, doctor } = useAuth();
  const currentUser = user || doctor;
  const dashboardPath = currentUser?.role === 'admin'
    ? '/admin-dashboard'
    : currentUser?.role === 'doctor'
      ? '/doctor-dashboard'
      : '/dashboard';
  const primaryAction = currentUser
    ? { to: dashboardPath, label: 'Open dashboard' }
    : { to: '/register', label: 'Book an Appointment' };
  const secondaryAction = currentUser?.role === 'patient'
    ? { to: '/hospitals', label: 'Explore Hospitals' }
    : { to: '/#how-it-works', label: 'How It Works' };
  const finalSecondaryAction = currentUser
    ? secondaryAction
    : { to: '/doctor-login', label: 'Doctor Portal' };

  return (
    <div className="min-h-screen bg-soft text-text">
      <Navbar />

      <main id="home" className="bg-hero">
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-24">
          <div className="space-y-7">
            <div className="inline-flex items-center rounded-full border border-blue-100 bg-white/80 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary shadow-sm">
              Trusted care, smarter queues
            </div>

            <div>
              <h1 className="max-w-xl text-4xl font-black tracking-tight text-navy sm:text-5xl lg:text-6xl">
                Healthcare Appointments, Without the Waiting.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
                Book your hospital appointments online, receive digital tokens and track your queue in real time with MedQueue.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link to={primaryAction.to} className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-blue-700">{primaryAction.label}</Link>
              <Link to={secondaryAction.to} className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">{secondaryAction.label}</Link>
            </div>

            <div className="grid max-w-md gap-4 sm:grid-cols-3">
              {[
                { value: '01', label: 'Online booking' },
                { value: '02', label: 'Digital tokens' },
                { value: '03', label: 'Queue updates' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm">
                  <div className="text-2xl font-bold text-navy">{stat.value}</div>
                  <div className="mt-1 text-xs text-slate-600">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[32px] border border-white/80 bg-white p-5 shadow-soft sm:p-6">
            <div className="rounded-[28px] bg-slate-50 p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Your care journey</p>
                  <h3 className="mt-2 text-2xl font-bold text-navy">A clearer path to your visit</h3>
                </div>
                <div className="rounded-2xl bg-primary/10 p-3 text-primary"><HeartPulse aria-hidden="true" className="h-6 w-6" /></div>
              </div>

              <div className="mt-7 space-y-4">
                {[
                  { title: 'Choose your care', text: 'Select a hospital, department, and doctor.' },
                  { title: 'Book your appointment', text: 'Choose an available date and time slot.' },
                  { title: 'Follow your queue', text: 'Check your token and updates from your dashboard.' },
                ].map((step, index) => (
                  <div key={step.title} className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <p className="font-semibold text-navy">{step.title}</p>
                      <p className="mt-1 text-sm text-slate-500">{step.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-5 px-4 py-6 text-sm font-medium text-slate-500 sm:px-6 lg:px-8">
            {['Trusted hospital discovery', 'Smart queue updates', 'Secure digital records'].map((item) => (
              <span key={item} className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2">{item}</span>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="mb-3 inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary">How it works</p>
            <h2 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">A simpler hospital visit in three steps</h2>
            <p className="mt-4 text-base text-slate-600">A patient-first booking flow designed to reduce stress and save time at every stage.</p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { title: 'Choose your hospital', text: 'Find nearby trusted healthcare centres and departments with ease.' },
              { title: 'Book your OP appointment', text: 'Schedule visits in seconds and select doctors that fit your needs.' },
              { title: 'Track your token and queue', text: 'Follow live queue updates and stay informed without waiting in line.' },
            ].map((step, index) => (
              <div key={step.title} className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-soft">
                <div className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-primary">Step {index + 1}</div>
                <h3 className="text-2xl font-bold text-navy">{step.title}</h3>
                <p className="mt-3 text-base leading-7 text-slate-600">{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="about" className="bg-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="mb-3 inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary">Key features</p>
              <h2 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">Everything patients need in one modern healthcare experience</h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {[
                { title: 'Easy OP Booking', text: 'Book appointments in minutes with a clean, low-friction experience.' },
                { title: 'Digital Token Generation', text: 'Receive smart queue tokens and avoid confusion at hospital counters.' },
                { title: 'Live Queue Tracking', text: 'See progress in real time and plan your arrival with confidence.' },
                { title: 'Emergency Notifications', text: 'Get timely updates for delays, emergencies, and queue changes.' },
                { title: 'Medical Records', text: 'Access prescriptions and prior visit summaries from one place.' },
                { title: 'Multiple Language Support', text: 'Stay comfortable with a patient-friendly multilingual experience.' },
              ].map((feature) => (
                <div key={feature.title} className="rounded-[28px] border border-slate-200 bg-slate-50 p-6">
                  <h3 className="text-xl font-bold text-navy">{feature.title}</h3>
                  <p className="mt-3 text-base leading-7 text-slate-600">{feature.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="mb-3 inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary">Benefits</p>
            <h2 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">Built for better care coordination</h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              { title: 'For Patients', text: 'Save time, reduce travel uncertainty, and feel more confident before every clinic visit.' },
              { title: 'For Doctors', text: 'Keep OP visits structured, organised, and easier to manage across busy schedules.' },
              { title: 'For Hospitals', text: 'Improve patient flow, reduce waiting congestion, and enhance digital service quality.' },
            ].map((benefit) => (
              <div key={benefit.title} className="rounded-[30px] border border-slate-200 bg-white p-7 shadow-soft">
                <h3 className="text-2xl font-bold text-navy">{benefit.title}</h3>
                <p className="mt-4 text-base leading-7 text-slate-600">{benefit.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-slate-950 py-20 text-white">
          <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-blue-200">Ready to begin?</p>
            <h2 className="text-3xl font-black tracking-tight sm:text-5xl">Make every hospital visit smoother and more predictable.</h2>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-300">Help patients reach the right doctor faster while building a more efficient healthcare experience.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link to={primaryAction.to} className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">{primaryAction.label}</Link>
              <Link to={finalSecondaryAction.to} className="rounded-full border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800">{finalSecondaryAction.label}</Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default AppRoutes;
