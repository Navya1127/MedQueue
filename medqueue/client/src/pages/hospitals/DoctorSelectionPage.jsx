import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Stethoscope } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import { useCareSelection } from '../../contexts/useCareSelection';
import { getHospital, getHospitalDoctors } from '../../services/hospitalService';

export default function DoctorSelectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selection, ensureHospital, selectDoctor } = useCareSelection();
  const [hospital, setHospital] = useState(selection.hospital?._id === id ? selection.hospital : null);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const department = selection.hospital?._id === id ? selection.department : '';

  useEffect(() => {
    if (!department) {
      navigate(`/hospitals/${id}/departments`, { replace: true });
      return undefined;
    }

    let active = true;
    Promise.all([getHospital(id), getHospitalDoctors(id, department)])
      .then(([hospitalResponse, doctorsResponse]) => {
        if (!active) return;
        const loadedHospital = hospitalResponse.data.data.hospital;
        setError('');
        setHospital(loadedHospital);
        ensureHospital(loadedHospital);
        setDoctors(doctorsResponse.data.data.doctors || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Doctor data could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, department, navigate, ensureHospital]);

  const chooseDoctor = (doctor) => {
    selectDoctor(doctor);
    setNotice(`${doctor.fullName} selected.`);
  };
  const continueToBooking = (selectedDoctor = null) => {
    selectDoctor(selectedDoctor);
    navigate('/booking');
  };
  const isLoading = loading || (!error && (!hospital || hospital._id !== id));

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-800">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <Link to={`/hospitals/${id}/departments`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-800"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Change department</Link>
        <div className="mt-6 border-b border-slate-200 pb-7">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-800">Doctor directory</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Choose a doctor</h1>
          <p className="mt-2 text-slate-600">{hospital?.name || 'Selected hospital'}{department ? ` · ${department}` : ''}</p>
          <button type="button" onClick={() => continueToBooking()} className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white">Continue without a specific doctor</button>
        </div>

        {notice && <div role="status" className="mt-6 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">{notice}</div>}
        {error && <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

        {isLoading ? <div className="mt-8 grid gap-4 sm:grid-cols-2">{[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white" />)}</div> : doctors.length ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {doctors.map((doctor) => {
              const selected = selection.doctor?._id === doctor._id;
              return (
                <article key={doctor._id} className={`flex flex-col justify-between gap-5 rounded-xl border bg-white p-5 shadow-sm transition sm:flex-row sm:items-center ${selected ? 'border-teal-700 ring-2 ring-teal-100' : 'border-slate-200'}`}>
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-800"><Stethoscope aria-hidden="true" className="h-5 w-5" /></div>
                    <div>
                      <h2 className="font-semibold text-slate-900">{doctor.fullName}</h2>
                      <p className="mt-1 text-sm text-slate-600">{doctor.department || doctor.specialisation}</p>
                      {doctor.qualification && <p className="mt-1 text-sm text-slate-500">{doctor.qualification}</p>}
                      {typeof doctor.isAvailable === 'boolean' && <p className={`mt-2 text-xs font-medium ${doctor.isAvailable ? 'text-emerald-700' : 'text-slate-500'}`}>{doctor.isAvailable ? 'Available' : 'Not currently available'}</p>}
                    </div>
                  </div>
                  <button type="button" onClick={() => chooseDoctor(doctor)} className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold ${selected ? 'border border-teal-700 bg-teal-50 text-teal-900' : 'bg-teal-800 text-white hover:bg-teal-900'}`}>
                    {selected && <Check aria-hidden="true" className="h-4 w-4" />}{selected ? 'Selected' : 'Select Doctor'}
                  </button>
                </article>
              );
            })}
          </div>
        ) : !error && (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-800"><Stethoscope aria-hidden="true" className="h-7 w-7" /></div>
            <h2 className="mt-4 text-xl font-semibold text-slate-900">Doctor data has not yet been configured</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">There are no doctor records for this hospital and department. You can change your department or hospital selection.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link to={`/hospitals/${id}/departments`} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Change department</Link>
              <Link to="/hospitals" className="rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900">Change hospital</Link>
            </div>
          </div>
        )}
        {!loading && doctors.length > 0 && selection.doctor && (
          <div className="mt-6 flex justify-end">
            <button type="button" onClick={() => continueToBooking(selection.doctor)} className="inline-flex h-11 items-center justify-center rounded-lg bg-teal-800 px-5 text-sm font-semibold text-white hover:bg-teal-900">Choose appointment time</button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
