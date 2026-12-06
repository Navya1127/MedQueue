import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Building2, MapPin, Search, SlidersHorizontal, Stethoscope } from 'lucide-react';
import { Link } from 'react-router-dom';

import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import { getHospitals } from '../../services/hospitalService';

const pageMotion = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.25 } };

function HospitalArtwork({ hospital }) {
  if (hospital.imageUrl) {
    return <img src={hospital.imageUrl} alt={hospital.name} className="h-full w-full object-cover" />;
  }

  return (
    <div className="flex h-full min-h-44 items-center justify-center bg-[linear-gradient(135deg,#e7f4f1_0%,#edf5fb_52%,#fff5e8_100%)] text-teal-800">
      <div className="flex h-24 w-24 items-center justify-center rounded-full border border-white/80 bg-white/70 shadow-sm">
        <Building2 aria-hidden="true" className="h-12 w-12 stroke-[1.4]" />
      </div>
    </div>
  );
}

function HospitalSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="h-44 bg-slate-100" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-2/3 rounded bg-slate-100" />
        <div className="h-4 w-1/2 rounded bg-slate-100" />
        <div className="h-4 w-full rounded bg-slate-100" />
        <div className="h-10 rounded-lg bg-slate-100" />
      </div>
    </div>
  );
}

export default function HospitalDiscoveryPage() {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [department, setDepartment] = useState('');
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await getHospitals({ search: query.trim(), location, department, limit: 50 });
        if (active) setHospitals(response.data.data.hospitals);
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.message || 'Hospital data could not be loaded. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, location, department]);

  const locations = [...new Set(hospitals.map((hospital) => hospital.city).filter(Boolean))].sort();
  const departments = [...new Set(hospitals.flatMap((hospital) => hospital.departments || []))].sort();

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-800">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6 lg:px-8">
        <motion.div {...pageMotion}>
          <Link to="/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-teal-800">← Patient dashboard</Link>
          <div className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-8 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-teal-800">Care, closer to home</p>
              <h1 className="max-w-3xl text-3xl font-bold text-slate-900 sm:text-4xl">Find the Right Hospital for Your Care</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">Search the configured hospital directory and compare departments before choosing where to continue.</p>
            </div>
            <span className="shrink-0 text-sm text-slate-500">{loading ? 'Loading hospitals…' : `${hospitals.length} ${hospitals.length === 1 ? 'hospital' : 'hospitals'}`}</span>
          </div>

          <section aria-label="Search and filter hospitals" className="mt-7 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_190px_220px]">
            <label className="relative block">
              <span className="sr-only">Search by hospital name</span>
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search hospitals by name or area" className="h-11 w-full rounded-lg border border-slate-200 pl-10 pr-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
            </label>
            <label className="relative">
              <span className="sr-only">Filter by location</span>
              <MapPin aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select value={location} onChange={(event) => setLocation(event.target.value)} className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100">
                <option value="">All locations</option>
                {locations.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="relative">
              <span className="sr-only">Filter by department</span>
              <SlidersHorizontal aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select value={department} onChange={(event) => setDepartment(event.target.value)} className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100">
                <option value="">All departments</option>
                {departments.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          </section>

          {error && <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

          <div aria-live="polite" className="mt-7">
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <HospitalSkeleton key={item} />)}</div>
            ) : hospitals.length ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {hospitals.map((hospital) => (
                    <motion.article key={hospital._id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-teal-200 hover:shadow-md">
                      <div className="h-44"><HospitalArtwork hospital={hospital} /></div>
                      <div className="p-5">
                        <h2 className="text-lg font-semibold leading-6 text-slate-900">{hospital.name}</h2>
                        <p className="mt-2 flex items-start gap-2 text-sm text-slate-600"><MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-teal-800" />{[hospital.address, hospital.city, hospital.district, hospital.state].filter(Boolean).join(', ')}</p>
                        <div className="mt-4 flex min-h-10 flex-wrap gap-2">
                          {(hospital.departments || []).slice(0, 3).map((item) => <span key={item} className="rounded-md bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-900">{item}</span>)}
                          {(hospital.departments || []).length > 3 && <span className="px-1 py-1 text-xs text-slate-500">+{hospital.departments.length - 3} more</span>}
                          {!hospital.departments?.length && <span className="text-xs text-slate-500">Departments not configured</span>}
                        </div>
                        <div className="mt-5 grid grid-cols-2 gap-2">
                          <Link to={`/hospitals/${hospital._id}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Details <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
                          <Link to={`/hospitals/${hospital._id}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-teal-800 px-3 text-sm font-semibold text-white hover:bg-teal-900">Select Hospital</Link>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-800"><Stethoscope aria-hidden="true" className="h-7 w-7" /></div>
                <h2 className="mt-4 text-xl font-semibold text-slate-900">{query || location || department ? 'No hospitals match these filters' : 'Hospital directory is not configured yet'}</h2>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">{query || location || department ? 'Try another hospital name, location, or department.' : 'Hospital information will appear here after the verified MedQueue requirements data is imported.'}</p>
                {(query || location || department) && <button type="button" onClick={() => { setQuery(''); setLocation(''); setDepartment(''); }} className="mt-5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Clear filters</button>}
              </div>
            )}
          </div>
        </motion.div>
      </main>
      <Footer />
    </div>
  );
}
