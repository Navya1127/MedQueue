import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  CheckCircle2,
  CircleAlert,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/useAuth';
import NotificationBell from '../../components/common/NotificationBell';
import {
  createAdminDoctor,
  createAdminHospital,
  configureAdminSlot,
  cancelAdminAppointment,
  getAdminAppointments,
  getAdminDoctors,
  getAdminHospitals,
  getAdminOverview,
  getAdminPatients,
  getAdminReports,
  setAdminDoctorStatus,
  setAdminHospitalStatus,
  setAdminPatientStatus,
  updateAdminDoctor,
  updateAdminHospital,
} from '../../services/adminService';
import { publishHospitalAnnouncement } from '../../services/notificationService';

const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'hospitals', label: 'Hospitals', icon: Building2 },
  { id: 'doctors', label: 'Doctors', icon: Stethoscope },
  { id: 'slots', label: 'Appointment slots', icon: CalendarDays },
  { id: 'patients', label: 'Patients', icon: Users },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'reports', label: 'Reports', icon: ChartNoAxesCombined },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
];

const emptyHospitalForm = {
  name: '',
  city: '',
  district: '',
  state: 'Andhra Pradesh',
  address: '',
  phone: '',
  email: '',
  departments: '',
  description: '',
};

const emptyDoctorForm = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  specialisation: '',
  department: '',
  hospitalId: '',
  qualification: '',
  experience: '0',
};

const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const emptySlotForm = {
  hospitalId: '',
  department: '',
  doctorId: '',
  date: '',
  startTime: '09:00',
  endTime: '09:30',
  period: 'morning',
  capacity: '10',
};
const errorText = (error) => error.response?.data?.message || 'The request could not be completed.';
const classInput = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100';
const classLabel = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500';

function Field({ label, children }) {
  return <label className="block"><span className={classLabel}>{label}</span>{children}</label>;
}

function StatCard({ label, value, icon: Icon, tone }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value ?? '—'}</p>
        </div>
        <div className={`rounded-xl p-3 ${tone}`}><Icon size={20} /></div>
      </div>
    </div>
  );
}

function EmptyState({ children }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">{children}</div>;
}

function AnnouncementComposer({ disabled }) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const idempotencyKey = useRef('');

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      if (!idempotencyKey.current) idempotencyKey.current = globalThis.crypto.randomUUID();
      const response = await publishHospitalAnnouncement({ title, message }, idempotencyKey.current);
      setFeedback(`Announcement sent to ${response.data.data.recipientCount} active account(s).`);
      setTitle('');
      setMessage('');
      idempotencyKey.current = '';
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div><h2 className="font-semibold text-slate-900">Publish a hospital announcement</h2><p className="mt-1 text-sm text-slate-500">This message will be saved as a notification for all active patient, doctor, and admin accounts.</p></div>
      <Field label="Title"><input className={classInput} maxLength={120} required value={title} onChange={(event) => setTitle(event.target.value)} disabled={disabled || saving} /></Field>
      <Field label="Message"><textarea className={`${classInput} min-h-36 resize-y`} maxLength={2000} required value={message} onChange={(event) => setMessage(event.target.value)} disabled={disabled || saving} /></Field>
      {feedback && <p role="status" className="text-sm text-emerald-700">{feedback}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={disabled || saving} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? 'Publishing…' : 'Publish announcement'}</button>
    </form>
  );
}

export default function AdminDashboardPage() {
  const { user, logout, isDemoMode } = useAuth();
  const [section, setSection] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [cancellingAppointmentId, setCancellingAppointmentId] = useState('');
  const [appointmentPagination, setAppointmentPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [appointmentPage, setAppointmentPage] = useState(1);
  const [reports, setReports] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hospitalForm, setHospitalForm] = useState(emptyHospitalForm);
  const [doctorForm, setDoctorForm] = useState(emptyDoctorForm);
  const [slotForm, setSlotForm] = useState(emptySlotForm);
  const [savingSlot, setSavingSlot] = useState(false);
  const [editingHospital, setEditingHospital] = useState('');
  const [editingDoctor, setEditingDoctor] = useState('');
  const [appointmentFilters, setAppointmentFilters] = useState({ search: '', date: '', hospitalId: '', doctorId: '', status: 'all' });
  const [patientSearch, setPatientSearch] = useState('');
  const [reportDate, setReportDate] = useState(todayInIndia);
  const appointmentFiltersRef = useRef(appointmentFilters);
  const appointmentPageRef = useRef(appointmentPage);
  const patientSearchRef = useRef(patientSearch);
  const reportDateRef = useRef(reportDate);

  useEffect(() => {
    appointmentFiltersRef.current = appointmentFilters;
    appointmentPageRef.current = appointmentPage;
    patientSearchRef.current = patientSearch;
    reportDateRef.current = reportDate;
  }, [appointmentFilters, appointmentPage, patientSearch, reportDate]);

  const loadSection = useCallback(async (target, filters = appointmentFiltersRef.current, reportDay = reportDateRef.current) => {
    try {
      if (target === 'overview') {
        const response = await getAdminOverview();
        setOverview(response.data.data);
      } else if (target === 'hospitals') {
        const response = await getAdminHospitals();
        setHospitals(response.data.data.hospitals);
      } else if (target === 'doctors') {
        const [doctorResponse, hospitalResponse] = await Promise.all([getAdminDoctors(), getAdminHospitals()]);
        setDoctors(doctorResponse.data.data.doctors);
        setHospitals(hospitalResponse.data.data.hospitals);
      } else if (target === 'slots') {
        const [doctorResponse, hospitalResponse] = await Promise.all([getAdminDoctors(), getAdminHospitals()]);
        setDoctors(doctorResponse.data.data.doctors);
        setHospitals(hospitalResponse.data.data.hospitals);
      } else if (target === 'patients') {
        const response = await getAdminPatients({ search: patientSearchRef.current, limit: 100 });
        setPatients(response.data.data.patients);
      } else if (target === 'appointments') {
        const page = Number(filters.page || appointmentPageRef.current);
        const [appointmentResponse, hospitalResponse, doctorResponse] = await Promise.all([
          getAdminAppointments({ ...filters, page }),
          getAdminHospitals(),
          getAdminDoctors(),
        ]);
        setAppointments(appointmentResponse.data.data.bookings);
        setAppointmentPagination(appointmentResponse.data.data.pagination);
        setAppointmentPage(page);
        setHospitals(hospitalResponse.data.data.hospitals);
        setDoctors(doctorResponse.data.data.doctors);
      } else if (target === 'reports') {
        const response = await getAdminReports(reportDay);
        setReports(response.data.data);
      }
      setError('');
      setDemoMode(false);
    } catch (requestError) {
      if (requestError.response?.data?.mode === 'demo') setDemoMode(true);
      setError(errorText(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadSection(section);
    });
    return () => {
      active = false;
    };
  }, [section, loadSection]);

  const resetHospitalForm = () => {
    setHospitalForm(emptyHospitalForm);
    setEditingHospital('');
  };

  const resetDoctorForm = () => {
    setDoctorForm(emptyDoctorForm);
    setEditingDoctor('');
  };

  const submitHospital = async (event) => {
    event.preventDefault();
    const payload = {
      ...hospitalForm,
      departments: hospitalForm.departments.split(',').map((item) => item.trim()).filter(Boolean),
    };
    try {
      if (editingHospital) await updateAdminHospital(editingHospital, payload);
      else await createAdminHospital(payload);
      toast.success(editingHospital ? 'Hospital updated.' : 'Hospital added.');
      resetHospitalForm();
      await loadSection('hospitals');
    } catch (requestError) {
      toast.error(errorText(requestError));
    }
  };

  const editHospital = (hospital) => {
    setEditingHospital(hospital._id);
    setHospitalForm({
      name: hospital.name || '',
      city: hospital.city || '',
      district: hospital.district || '',
      state: hospital.state || 'Andhra Pradesh',
      address: hospital.address || '',
      phone: hospital.phone || '',
      email: hospital.email || '',
      departments: (hospital.departments || []).join(', '),
      description: hospital.description || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submitDoctor = async (event) => {
    event.preventDefault();
    const payload = { ...doctorForm, experience: Number(doctorForm.experience) };
    if (!payload.password) delete payload.password;
    try {
      if (editingDoctor) await updateAdminDoctor(editingDoctor, payload);
      else await createAdminDoctor(payload);
      toast.success(editingDoctor ? 'Doctor profile updated.' : 'Doctor account added.');
      resetDoctorForm();
      await loadSection('doctors');
    } catch (requestError) {
      toast.error(errorText(requestError));
    }
  };

  const submitSlot = async (event) => {
    event.preventDefault();
    setSavingSlot(true);
    try {
      const payload = {
        ...slotForm,
        doctorId: slotForm.doctorId || undefined,
        capacity: Number(slotForm.capacity),
      };
      const response = await configureAdminSlot(payload);
      toast.success(response.data.message || 'Appointment slot configured.');
    } catch (requestError) {
      toast.error(errorText(requestError));
    } finally {
      setSavingSlot(false);
    }
  };

  const editDoctor = (doctor) => {
    setEditingDoctor(doctor._id);
    setDoctorForm({
      fullName: doctor.fullName || '',
      email: doctor.userId?.email || '',
      password: '',
      phone: doctor.userId?.phone || '',
      specialisation: doctor.specialisation || '',
      department: doctor.department || '',
      hospitalId: doctor.hospitalId?._id || '',
      qualification: doctor.qualification || '',
      experience: String(doctor.experience || 0),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleHospital = async (hospital) => {
    try {
      await setAdminHospitalStatus(hospital._id, !hospital.isActive);
      toast.success(`Hospital ${hospital.isActive ? 'deactivated' : 'activated'}.`);
      await loadSection('hospitals');
    } catch (requestError) {
      toast.error(errorText(requestError));
    }
  };

  const toggleDoctor = async (doctor) => {
    try {
      await setAdminDoctorStatus(doctor._id, !doctor.userId?.isActive);
      toast.success(`Doctor account ${doctor.userId?.isActive ? 'deactivated' : 'activated'}.`);
      await loadSection('doctors');
    } catch (requestError) {
      toast.error(errorText(requestError));
    }
  };

  const togglePatient = async (patient) => {
    try {
      await setAdminPatientStatus(patient._id, !patient.isActive);
      toast.success(`Patient account ${patient.isActive ? 'deactivated' : 'activated'}.`);
      await loadSection('patients');
    } catch (requestError) {
      toast.error(errorText(requestError));
    }
  };

  const submitPatientSearch = (event) => {
    event.preventDefault();
    setLoading(true);
    loadSection('patients');
  };

  const cancelAppointment = async (booking) => {
    if (!window.confirm(`Cancel appointment ${booking.bookingId}?`)) return;
    setCancellingAppointmentId(booking._id);
    try {
      await cancelAdminAppointment(booking._id);
      toast.success('Appointment cancelled.');
      await loadSection('appointments');
    } catch (requestError) {
      toast.error(errorText(requestError));
    } finally {
      setCancellingAppointmentId('');
    }
  };

  const submitAppointmentFilters = (event) => {
    event.preventDefault();
    setLoading(true);
    loadSection('appointments', { ...appointmentFilters, page: 1 });
  };

  const activeSection = navigation.find((item) => item.id === section);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-2.5 text-white"><ShieldCheck size={21} /></div>
            <div><p className="text-sm font-bold text-slate-900">MedQueue</p><p className="text-xs text-slate-500">Administration</p></div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:block">{user?.name || 'Administrator'}</span>
            <NotificationBell role="admin" />
            <button onClick={() => logout()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              <LogOut size={16} /><span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[230px_minmax(0,1fr)] lg:px-8">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <p className="px-3 pb-3 pt-2 text-xs font-bold uppercase tracking-wider text-slate-400">Workspace</p>
          <nav className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
            {navigation.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => {
                  if (id === section) {
                    setLoading(true);
                    loadSection(id);
                  } else {
                    setLoading(true);
                    setSection(id);
                  }
                }}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${section === id ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <Icon size={17} />{label}
              </button>
            ))}
          </nav>
          <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
            <div className="mb-1 flex items-center gap-2 font-semibold text-slate-700"><Activity size={14} /> Operations console</div>
            Manage hospital directory, clinical accounts, appointment activity, and reports.
          </div>
        </aside>

        <main className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-blue-600">Admin workspace</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{activeSection?.label}</h1>
              <p className="mt-1 text-sm text-slate-500">Manage MedQueue operations and service data.</p>
            </div>
            <button onClick={() => { setLoading(true); loadSection(section); }} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-50">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />Refresh
            </button>
          </div>

          {demoMode && !isDemoMode && (
            <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
              <CircleAlert className="mt-0.5 shrink-0" size={19} />
              <div><p className="font-semibold">Demo mode — read-only</p><p className="mt-1 text-sm text-amber-800">{error} Connect MongoDB to view real records or save management changes. No sample metrics or records are being fabricated.</p></div>
            </div>
          )}
          {error && !demoMode && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
          )}

          {section === 'overview' && (
            <section className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard label="Registered patients" value={overview?.totalPatients} icon={Users} tone="bg-sky-50 text-sky-700" />
                <StatCard label="Doctors" value={overview?.totalDoctors} icon={Stethoscope} tone="bg-violet-50 text-violet-700" />
                <StatCard label="Hospitals" value={overview?.totalHospitals} icon={Building2} tone="bg-emerald-50 text-emerald-700" />
                <StatCard label="Today's appointments" value={overview?.todaysAppointments} icon={CalendarDays} tone="bg-blue-50 text-blue-700" />
                <StatCard label="Completed today" value={overview?.completedAppointments} icon={CheckCircle2} tone="bg-teal-50 text-teal-700" />
                <StatCard label="Pending today" value={overview?.pendingAppointments} icon={Activity} tone="bg-amber-50 text-amber-700" />
              </div>
              {!overview && !demoMode && !loading && <EmptyState>Overview data is not available yet.</EmptyState>}
            </section>
          )}

          {section === 'hospitals' && (
            <section className="space-y-5">
              <form onSubmit={submitHospital} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div><h2 className="font-semibold text-slate-900">{editingHospital ? 'Edit hospital' : 'Add hospital'}</h2><p className="mt-1 text-sm text-slate-500">Keep directory details and departments up to date.</p></div>
                  {editingHospital && <button type="button" onClick={resetHospitalForm} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Cancel edit"><X size={18} /></button>}
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[
                    ['name', 'Hospital name', true], ['city', 'City', true], ['district', 'District', true],
                    ['state', 'State', false], ['phone', 'Phone', false], ['email', 'Email', false],
                    ['address', 'Address', false], ['departments', 'Departments (comma-separated)', true],
                    ['description', 'Description', false],
                  ].map(([name, label, required]) => (
                    <Field key={name} label={label}>
                      <input className={classInput} required={required} value={hospitalForm[name]} onChange={(event) => setHospitalForm((previous) => ({ ...previous, [name]: event.target.value }))} disabled={demoMode} />
                    </Field>
                  ))}
                </div>
                <div className="mt-4 flex gap-2">
                  <button disabled={demoMode || loading} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Plus size={16} />{editingHospital ? 'Save changes' : 'Add hospital'}</button>
                  {editingHospital && <button type="button" onClick={resetHospitalForm} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button>}
                </div>
              </form>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Hospital directory</h2></div>
                {hospitals.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Hospital</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Departments</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{hospitals.map((hospital) => <tr key={hospital._id}>
                    <td className="px-5 py-4"><p className="font-semibold text-slate-800">{hospital.name}</p><p className="text-xs text-slate-500">{hospital.email || hospital.phone || 'Contact not provided'}</p></td>
                    <td className="px-5 py-4">{hospital.city}, {hospital.district}</td>
                    <td className="max-w-xs px-5 py-4 text-slate-600">{(hospital.departments || []).join(', ') || '—'}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${hospital.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{hospital.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td className="px-5 py-4"><div className="flex gap-2">
                      <button disabled={demoMode} onClick={() => editHospital(hospital)} className="rounded-lg p-2 text-blue-700 hover:bg-blue-50 disabled:opacity-40" aria-label={`Edit ${hospital.name}`}><Pencil size={16} /></button>
                      <button disabled={demoMode} onClick={() => toggleHospital(hospital)} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40">{hospital.isActive ? 'Deactivate' : 'Activate'}</button>
                    </div></td>
                  </tr>)}</tbody>
                </table></div> : <div className="p-5"><EmptyState>{loading ? 'Loading hospitals…' : demoMode ? 'Hospital records require MongoDB.' : 'No hospitals are registered.'}</EmptyState></div>}
              </div>
            </section>
          )}

          {section === 'doctors' && (
            <section className="space-y-5">
              <form onSubmit={submitDoctor} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div><h2 className="font-semibold text-slate-900">{editingDoctor ? 'Edit doctor profile' : 'Add doctor account'}</h2><p className="mt-1 text-sm text-slate-500">{editingDoctor ? 'Update profile and hospital assignment.' : 'A secure login account will be created for this clinician.'}</p></div>
                  {editingDoctor && <button type="button" onClick={resetDoctorForm} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Cancel edit"><X size={18} /></button>}
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field label="Full name"><input required className={classInput} value={doctorForm.fullName} onChange={(event) => setDoctorForm((previous) => ({ ...previous, fullName: event.target.value }))} disabled={demoMode} /></Field>
                  <Field label="Email"><input required type="email" className={classInput} value={doctorForm.email} onChange={(event) => setDoctorForm((previous) => ({ ...previous, email: event.target.value }))} disabled={demoMode} /></Field>
                  {!editingDoctor && <Field label="Temporary password (8+ characters)"><input required minLength={8} type="password" className={classInput} value={doctorForm.password} onChange={(event) => setDoctorForm((previous) => ({ ...previous, password: event.target.value }))} disabled={demoMode} /></Field>}
                  <Field label="Mobile (10 digits)"><input className={classInput} inputMode="numeric" maxLength={10} value={doctorForm.phone} onChange={(event) => setDoctorForm((previous) => ({ ...previous, phone: event.target.value }))} disabled={demoMode} /></Field>
                  <Field label="Specialisation"><input required className={classInput} value={doctorForm.specialisation} onChange={(event) => setDoctorForm((previous) => ({ ...previous, specialisation: event.target.value }))} disabled={demoMode} /></Field>
                  <Field label="Hospital"><select required className={classInput} value={doctorForm.hospitalId} onChange={(event) => setDoctorForm((previous) => ({ ...previous, hospitalId: event.target.value, department: '' }))} disabled={demoMode}><option value="">Select hospital</option>{hospitals.filter((hospital) => hospital.isActive).map((hospital) => <option key={hospital._id} value={hospital._id}>{hospital.name}</option>)}</select></Field>
                  <Field label="Department"><select required className={classInput} value={doctorForm.department} onChange={(event) => setDoctorForm((previous) => ({ ...previous, department: event.target.value }))} disabled={demoMode || !doctorForm.hospitalId}><option value="">Select department</option>{(hospitals.find((hospital) => hospital._id === doctorForm.hospitalId)?.departments || []).map((department) => <option key={department} value={department}>{department}</option>)}</select></Field>
                  <Field label="Qualification"><input className={classInput} value={doctorForm.qualification} onChange={(event) => setDoctorForm((previous) => ({ ...previous, qualification: event.target.value }))} disabled={demoMode} /></Field>
                  <Field label="Experience (years)"><input type="number" min="0" max="80" className={classInput} value={doctorForm.experience} onChange={(event) => setDoctorForm((previous) => ({ ...previous, experience: event.target.value }))} disabled={demoMode} /></Field>
                </div>
                <div className="mt-4 flex gap-2">
                  <button disabled={demoMode || loading} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Plus size={16} />{editingDoctor ? 'Save changes' : 'Add doctor'}</button>
                  {editingDoctor && <button type="button" onClick={resetDoctorForm} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button>}
                </div>
              </form>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Doctor directory</h2></div>
                {doctors.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Doctor</th><th className="px-5 py-3">Hospital / department</th><th className="px-5 py-3">Experience</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{doctors.map((doctor) => <tr key={doctor._id}>
                    <td className="px-5 py-4"><p className="font-semibold text-slate-800">{doctor.fullName}</p><p className="text-xs text-slate-500">{doctor.userId?.email} · {doctor.specialisation}</p></td>
                    <td className="px-5 py-4">{doctor.hospitalId?.name || 'Unassigned'}<p className="text-xs text-slate-500">{doctor.department || '—'}</p></td>
                    <td className="px-5 py-4">{doctor.experience || 0} years</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${doctor.userId?.isActive && doctor.isAvailable ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{doctor.userId?.isActive && doctor.isAvailable ? 'Active' : 'Inactive'}</span></td>
                    <td className="px-5 py-4"><div className="flex gap-2">
                      <button disabled={demoMode} onClick={() => editDoctor(doctor)} className="rounded-lg p-2 text-blue-700 hover:bg-blue-50 disabled:opacity-40" aria-label={`Edit ${doctor.fullName}`}><Pencil size={16} /></button>
                      <button disabled={demoMode} onClick={() => toggleDoctor(doctor)} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40">{doctor.userId?.isActive ? 'Deactivate' : 'Activate'}</button>
                    </div></td>
                  </tr>)}</tbody>
                </table></div> : <div className="p-5"><EmptyState>{loading ? 'Loading doctors…' : demoMode ? 'Doctor records require MongoDB.' : 'No doctors are registered.'}</EmptyState></div>}
              </div>
            </section>
          )}

          {section === 'slots' && (
            <section className="space-y-5">
              <form onSubmit={submitSlot} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4">
                  <h2 className="font-semibold text-slate-900">Configure an appointment slot</h2>
                  <p className="mt-1 text-sm text-slate-500">Patients can book only after an active slot is configured for the selected hospital and department.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field label="Hospital">
                    <select required className={classInput} value={slotForm.hospitalId} onChange={(event) => setSlotForm((previous) => ({ ...previous, hospitalId: event.target.value, department: '', doctorId: '' }))} disabled={demoMode || savingSlot}>
                      <option value="">Select hospital</option>
                      {hospitals.filter((hospital) => hospital.isActive).map((hospital) => <option key={hospital._id} value={hospital._id}>{hospital.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Department">
                    <select required className={classInput} value={slotForm.department} onChange={(event) => setSlotForm((previous) => ({ ...previous, department: event.target.value, doctorId: '' }))} disabled={demoMode || savingSlot || !slotForm.hospitalId}>
                      <option value="">Select department</option>
                      {(hospitals.find((hospital) => hospital._id === slotForm.hospitalId)?.departments || []).map((department) => <option key={department} value={department}>{department}</option>)}
                    </select>
                  </Field>
                  <Field label="Doctor (recommended)">
                    <select className={classInput} value={slotForm.doctorId} onChange={(event) => setSlotForm((previous) => ({ ...previous, doctorId: event.target.value }))} disabled={demoMode || savingSlot || !slotForm.department}>
                      <option value="">Department-wide (no doctor assigned)</option>
                      {doctors.filter((doctor) => doctor.isAvailable && doctor.userId?.isActive === true && doctor.hospitalId?._id === slotForm.hospitalId && doctor.department?.toLocaleLowerCase() === slotForm.department.toLocaleLowerCase()).map((doctor) => <option key={doctor._id} value={doctor._id}>{doctor.fullName}</option>)}
                    </select>
                    <span className="mt-1 block text-xs text-slate-500">Assign a doctor for the appointment to appear in that doctor’s queue.</span>
                  </Field>
                  <Field label="Date">
                    <input type="date" required min={todayInIndia()} className={classInput} value={slotForm.date} onChange={(event) => setSlotForm((previous) => ({ ...previous, date: event.target.value }))} disabled={demoMode || savingSlot} />
                  </Field>
                  <Field label="Period">
                    <select required className={classInput} value={slotForm.period} onChange={(event) => setSlotForm((previous) => ({ ...previous, period: event.target.value }))} disabled={demoMode || savingSlot}>
                      <option value="morning">Morning</option>
                      <option value="afternoon">Afternoon</option>
                      <option value="evening">Evening</option>
                    </select>
                  </Field>
                  <Field label="Capacity">
                    <input type="number" required min="1" step="1" className={classInput} value={slotForm.capacity} onChange={(event) => setSlotForm((previous) => ({ ...previous, capacity: event.target.value }))} disabled={demoMode || savingSlot} />
                  </Field>
                  <Field label="Start time">
                    <input type="time" required className={classInput} value={slotForm.startTime} onChange={(event) => setSlotForm((previous) => ({ ...previous, startTime: event.target.value }))} disabled={demoMode || savingSlot} />
                  </Field>
                  <Field label="End time">
                    <input type="time" required className={classInput} value={slotForm.endTime} onChange={(event) => setSlotForm((previous) => ({ ...previous, endTime: event.target.value }))} disabled={demoMode || savingSlot} />
                  </Field>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="submit" disabled={demoMode || loading || savingSlot || hospitals.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                    <Plus size={16} />{savingSlot ? 'Saving slot…' : 'Configure slot'}
                  </button>
                  {!hospitals.some((hospital) => hospital.isActive) && <span className="text-sm text-slate-500">Add an active hospital before configuring slots.</span>}
                </div>
              </form>
            </section>
          )}

          {section === 'patients' && (
            <section className="space-y-5">
              <form onSubmit={submitPatientSearch} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
                <label className="flex-1">
                  <span className="sr-only">Search patients</span>
                  <input className={classInput} maxLength={100} placeholder="Search patient name, email or phone" value={patientSearch} onChange={(event) => setPatientSearch(event.target.value)} />
                </label>
                <button disabled={loading} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">Search patients</button>
              </form>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Patient accounts</h2></div>
                {patients.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Patient</th><th className="px-5 py-3">Phone</th><th className="px-5 py-3">Created</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{patients.map((patient) => <tr key={patient._id}>
                    <td className="px-5 py-4"><p className="font-semibold text-slate-800">{patient.name}</p><p className="text-xs text-slate-500">{patient.email}</p></td>
                    <td className="px-5 py-4">{patient.phone || '—'}</td>
                    <td className="px-5 py-4">{patient.createdAt ? new Date(patient.createdAt).toLocaleDateString() : '—'}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${patient.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{patient.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td className="px-5 py-4"><button disabled={demoMode || loading} onClick={() => togglePatient(patient)} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40">{patient.isActive ? 'Deactivate' : 'Activate'}</button></td>
                  </tr>)}</tbody>
                </table></div> : <div className="p-5"><EmptyState>{loading ? 'Loading patients…' : demoMode ? 'Patient records require MongoDB.' : 'No patient accounts match this search.'}</EmptyState></div>}
              </div>
            </section>
          )}

          {section === 'appointments' && (
            <section className="space-y-5">
              <form onSubmit={submitAppointmentFilters} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-6">
                <label className="relative block xl:col-span-2"><span className="sr-only">Search patient or token</span><Search className="absolute left-3 top-3 text-slate-400" size={17} /><input className={`${classInput} pl-10`} placeholder="Patient, booking or token" value={appointmentFilters.search} onChange={(event) => setAppointmentFilters((previous) => ({ ...previous, search: event.target.value }))} /></label>
                <Field label="Date"><input type="date" className={classInput} value={appointmentFilters.date} onChange={(event) => setAppointmentFilters((previous) => ({ ...previous, date: event.target.value }))} /></Field>
                <Field label="Hospital"><select className={classInput} value={appointmentFilters.hospitalId} onChange={(event) => setAppointmentFilters((previous) => ({ ...previous, hospitalId: event.target.value }))}><option value="">All hospitals</option>{hospitals.map((hospital) => <option key={hospital._id} value={hospital._id}>{hospital.name}</option>)}</select></Field>
                <Field label="Doctor"><select className={classInput} value={appointmentFilters.doctorId} onChange={(event) => setAppointmentFilters((previous) => ({ ...previous, doctorId: event.target.value }))}><option value="">All doctors</option>{doctors.map((doctor) => <option key={doctor._id} value={doctor._id}>{doctor.fullName}</option>)}</select></Field>
                <Field label="Status"><select className={classInput} value={appointmentFilters.status} onChange={(event) => setAppointmentFilters((previous) => ({ ...previous, status: event.target.value }))}><option value="all">All statuses</option>{['confirmed', 'scheduled', 'checked-in', 'waiting', 'in_consultation', 'completed', 'cancelled', 'missed'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></Field>
                <button className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 xl:col-start-6">Apply filters</button>
              </form>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">Appointment activity</h2></div>
                {appointments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Booking / token</th><th className="px-5 py-3">Patient</th><th className="px-5 py-3">Hospital / doctor</th><th className="px-5 py-3">Date / time</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{appointments.map((booking) => <tr key={booking._id}>
                    <td className="px-5 py-4"><p className="font-semibold text-slate-800">{booking.bookingId}</p><p className="text-xs text-slate-500">Token #{booking.tokenNumber}</p></td>
                    <td className="px-5 py-4">{booking.patientId?.name || 'Patient'}</td>
                    <td className="px-5 py-4">{booking.hospitalId?.name || '—'}<p className="text-xs text-slate-500">{booking.doctorId?.fullName || booking.department}</p></td>
                    <td className="px-5 py-4">{booking.appointmentDate ? new Date(booking.appointmentDate).toLocaleDateString() : '—'}<p className="text-xs text-slate-500">{booking.slotStart || '—'}–{booking.slotEnd || '—'}</p></td>
                    <td className="px-5 py-4"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold capitalize text-blue-700">{booking.status?.replaceAll('_', ' ')}</span></td>
                    <td className="px-5 py-4">{['confirmed', 'scheduled', 'checked-in', 'waiting'].includes(booking.status) && <button type="button" disabled={demoMode || Boolean(cancellingAppointmentId)} onClick={() => cancelAppointment(booking)} className="rounded-lg px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40">{cancellingAppointmentId === booking._id ? 'Cancelling…' : 'Cancel'}</button>}</td>
                  </tr>)}</tbody>
                </table></div> : <div className="p-5"><EmptyState>{loading ? 'Loading appointments…' : demoMode ? 'Appointment records require MongoDB.' : 'No appointments match these filters.'}</EmptyState></div>}
                {appointments.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
                  <span>{appointmentPagination.total} appointments · Page {appointmentPagination.page} of {appointmentPagination.pages}</span>
                  <div className="flex gap-2">
                    <button type="button" disabled={loading || appointmentPage <= 1} onClick={() => { const page = appointmentPage - 1; setLoading(true); loadSection('appointments', { ...appointmentFilters, page }); }} className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-600 disabled:opacity-40">Previous</button>
                    <button type="button" disabled={loading || appointmentPage >= appointmentPagination.pages} onClick={() => { const page = appointmentPage + 1; setLoading(true); loadSection('appointments', { ...appointmentFilters, page }); }} className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-600 disabled:opacity-40">Next</button>
                  </div>
                </div>}
              </div>
            </section>
          )}

          {section === 'reports' && (
            <section className="space-y-5">
              <form onSubmit={(event) => { event.preventDefault(); setLoading(true); loadSection('reports', appointmentFilters, reportDate); }} className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <Field label="Report date"><input type="date" className={classInput} value={reportDate} onChange={(event) => setReportDate(event.target.value)} /></Field>
                <button className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Generate reports</button>
              </form>
              {reports && <div className="grid gap-5 xl:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
                  <h2 className="font-semibold text-slate-900">Daily appointment summary <span className="font-normal text-slate-500">· {reports.date}</span></h2>
                  <div className="mt-4 flex flex-wrap gap-2">{Object.entries(reports.daily || {}).length ? Object.entries(reports.daily).map(([status, count]) => <span key={status} className="rounded-xl bg-slate-50 px-3 py-2 text-sm capitalize text-slate-700">{status.replaceAll('_', ' ')} <strong className="ml-1">{count}</strong></span>) : <span className="text-sm text-slate-500">No appointments recorded for this date.</span>}</div>
                </div>
                {[['Hospital-wise summary', reports.hospitals], ['Doctor-wise summary', reports.doctors]].map(([title, rows]) => <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="font-semibold text-slate-900">{title}</h2>
                  {rows?.length ? <div className="mt-4 divide-y divide-slate-100">{rows.map((row) => <div key={row.id || row.name} className="flex items-center justify-between gap-4 py-3 text-sm"><div><p className="font-medium text-slate-800">{row.name || 'Unassigned'}</p><p className="text-xs text-slate-500">{row.completed} completed · {row.pending} pending</p></div><span className="font-semibold text-slate-700">{row.total}</span></div>)}</div> : <p className="mt-4 text-sm text-slate-500">No appointments available for this report date.</p>}
                </div>)}
              </div>}
              {!reports && !demoMode && !loading && <EmptyState>Choose a date and generate a report.</EmptyState>}
            </section>
          )}

          {section === 'announcements' && <AnnouncementComposer disabled={isDemoMode} />}

          {loading && <div className="sr-only" aria-live="polite">Loading {activeSection?.label.toLocaleLowerCase()} data</div>}
        </main>
      </div>
    </div>
  );
}
