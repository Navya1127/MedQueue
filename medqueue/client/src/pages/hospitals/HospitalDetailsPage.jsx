import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, MapPin, Stethoscope } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import { useCareSelection } from '../../contexts/useCareSelection';
import { getHospital, getHospitalDoctors } from '../../services/hospitalService';

export default function HospitalDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectHospital } = useCareSelection();
  const [hospital, setHospital] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [doctorMessage, setDoctorMessage] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getHospital(id), getHospitalDoctors(id)])
      .then(([hospitalResponse, doctorResponse]) => {
        if (!active) return;
        setError('');
        setHospital(hospitalResponse.data.data.hospital);
        setDoctors(doctorResponse.data.data.doctors || []);
        setDoctorMessage(doctorResponse.data.message || '');
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Hospital details could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const chooseHospital = () => {
    selectHospital(hospital);
    navigate(`/hospitals/${hospital._id}/departments`);
  };

  const isLoading = loading || (!error && (!hospital || hospital._id !== id));

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-800">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <Link to="/hospitals" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-800"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to hospitals</Link>
        {isLoading ? <div className="mt-7 animate-pulse space-y-4"><div className="h-64 rounded-xl bg-slate-200" /><div className="h-8 w-2/3 rounded bg-slate-200" /><div className="h-24 rounded bg-slate-100" /></div> : error ? (
          <div role="alert" className="mt-7 rounded-xl border border-amber-200 bg-amber-50 p-6"><h1 className="text-xl font-semibold text-slate-900">Hospital details unavailable</h1><p className="mt-2 text-sm text-amber-900">{error}</p></div>
        ) : hospital && (
          <article className="mt-7 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex min-h-64 items-center justify-center bg-[linear-gradient(125deg,#dcefe9,#eaf2f8_58%,#fff0dd)]">
              {hospital.imageUrl ? <img src={hospital.imageUrl} alt={hospital.name} className="h-64 w-full object-cover" /> : <div className="flex h-24 w-24 items-center justify-center rounded-full border border-white/80 bg-white/70 text-teal-800"><Building2 aria-hidden="true" className="h-12 w-12 stroke-[1.4]" /></div>}
            </div>
            <div className="p-6 sm:p-9">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-800">Hospital details</p>
              <h1 className="mt-2 text-3xl font-bold text-slate-900">{hospital.name}</h1>
              <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-600"><MapPin aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-teal-800" />{[hospital.address, hospital.city, hospital.district, hospital.state].filter(Boolean).join(', ')}</p>
              {hospital.description && <p className="mt-5 max-w-3xl leading-7 text-slate-700">{hospital.description}</p>}

              <section className="mt-8 border-t border-slate-200 pt-6">
                <h2 className="text-lg font-semibold text-slate-900">Available departments</h2>
                {hospital.departments?.length ? <div className="mt-3 flex flex-wrap gap-2">{hospital.departments.map((item) => <span key={item} className="rounded-md bg-teal-50 px-3 py-1.5 text-sm font-medium text-teal-900">{item}</span>)}</div> : <p className="mt-2 text-sm text-slate-600">No departments are configured for this hospital yet.</p>}
              </section>

              <section className="mt-8 border-t border-slate-200 pt-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900"><Stethoscope aria-hidden="true" className="h-5 w-5 text-teal-800" /> Doctors</h2>
                {doctors.length ? <ul className="mt-3 divide-y divide-slate-100">{doctors.map((doctor) => <li key={doctor._id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="font-medium text-slate-800">{doctor.fullName}</span><span className="text-sm text-slate-600">{doctor.department || doctor.specialisation}{doctor.qualification ? ` · ${doctor.qualification}` : ''}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-600">{doctorMessage || 'Doctor data has not yet been configured for this hospital.'}</p>}
              </section>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
                <Link to="/hospitals" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Change hospital</Link>
                <button type="button" onClick={chooseHospital} disabled={!hospital.departments?.length} className="inline-flex items-center gap-2 rounded-lg bg-teal-800 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:bg-slate-300">Choose This Hospital <ArrowRight aria-hidden="true" className="h-4 w-4" /></button>
              </div>
            </div>
          </article>
        )}
      </main>
      <Footer />
    </div>
  );
}
