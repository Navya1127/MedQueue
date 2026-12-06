import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Baby, Bone, Ear, Eye, HeartPulse, LoaderCircle, Stethoscope } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import { useCareSelection } from '../../contexts/useCareSelection';
import { getHospital, getHospitalDepartments, getHospitalDoctors } from '../../services/hospitalService';

const departmentIcon = (name) => {
  const value = name.toLowerCase();
  if (value.includes('cardio')) return HeartPulse;
  if (value.includes('ortho')) return Bone;
  if (value.includes('pediat')) return Baby;
  if (value.includes('ent') || value.includes('otorhino')) return Ear;
  if (value.includes('ophthalm') || value.includes('eye')) return Eye;
  return Stethoscope;
};

export default function DepartmentSelectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selection, ensureHospital, selectDepartment } = useCareSelection();
  const [hospital, setHospital] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [doctorCounts, setDoctorCounts] = useState({});
  const [hasDoctorData, setHasDoctorData] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getHospital(id), getHospitalDepartments(id)])
      .then(async ([hospitalResponse, departmentResponse]) => {
        if (!active) return;
        const loadedHospital = hospitalResponse.data.data.hospital;
        const loadedDepartments = departmentResponse.data.data.departments || [];
        setError('');
        setHospital(loadedHospital);
        setDepartments(loadedDepartments);
        ensureHospital(loadedHospital);

        try {
          const doctorsResponse = await getHospitalDoctors(id);
          if (!active) return;
          const counts = doctorsResponse.data.data.doctors.reduce((result, doctor) => {
            const key = String(doctor.department || '').toLocaleLowerCase();
            if (key) result[key] = (result[key] || 0) + 1;
            return result;
          }, {});
          setDoctorCounts(counts);
          setHasDoctorData(true);
        } catch {
          if (active) setHasDoctorData(false);
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Departments could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, ensureHospital]);

  const selectedDepartment = selection.hospital?._id === id ? selection.department : '';
  const title = useMemo(() => hospital?.name || 'Selected hospital', [hospital]);
  const isLoading = loading || (!error && (!hospital || hospital._id !== id));

  const chooseDepartment = (department) => {
    selectDepartment(department);
    navigate(`/hospitals/${id}/doctors`);
  };

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-800">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <Link to={`/hospitals/${id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-800"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Hospital details</Link>
        <div className="mt-6 border-b border-slate-200 pb-7">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-800">Choose a care team</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Select a department</h1>
          <p className="mt-2 text-slate-600">{title}</p>
        </div>

        {isLoading ? <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />)}</div> : error ? (
          <div role="alert" className="mt-8 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{error}</div>
        ) : departments.length ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((department) => {
              const Icon = departmentIcon(department);
              const count = doctorCounts[String(department).toLocaleLowerCase()];
              const isSelected = selectedDepartment === department;
              return (
                <article key={department} className={`rounded-xl border bg-white p-5 shadow-sm transition ${isSelected ? 'border-teal-700 ring-2 ring-teal-100' : 'border-slate-200 hover:border-teal-200 hover:shadow-md'}`}>
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-teal-50 text-teal-800"><Icon aria-hidden="true" className="h-6 w-6" /></div>
                  <h2 className="mt-5 text-lg font-semibold text-slate-900">{department}</h2>
                  {hasDoctorData && <p className="mt-2 text-sm text-slate-600">{count || 0} {count === 1 ? 'doctor' : 'doctors'} listed</p>}
                  <button type="button" onClick={() => chooseDepartment(department)} className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900">
                    {isSelected ? 'Continue with department' : 'Select Department'} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-800"><Stethoscope aria-hidden="true" className="h-7 w-7" /></div>
            <h2 className="mt-4 text-xl font-semibold text-slate-900">No departments configured</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">This hospital does not have department data configured yet. Return to the hospital list to choose another.</p>
            <Link to="/hospitals" className="mt-5 inline-flex rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Change hospital</Link>
          </div>
        )}
        {isLoading && <p className="sr-only"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading departments</p>}
      </main>
      <Footer />
    </div>
  );
}
