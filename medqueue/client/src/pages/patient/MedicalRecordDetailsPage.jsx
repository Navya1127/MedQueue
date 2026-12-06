import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

import MedicalDocumentCard from '../../components/patient/MedicalDocumentCard';
import { getMedicalRecord } from '../../services/medicalRecordService';

export default function MedicalRecordDetailsPage() {
  const { id } = useParams();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMedicalRecord(id)
      .then((response) => { if (active) setRecord(response.data.data.record); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Record could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  return (
    <div className="space-y-5">
      <Link to="/dashboard/records" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-800"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Medical records</Link>
      <h2 className="text-2xl font-bold text-slate-900">Record details</h2>
      {loading ? <div className="h-28 animate-pulse rounded-xl bg-slate-100" /> : error ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div> : record && <div className="space-y-4"><MedicalDocumentCard record={record} />{record.diagnosis && <section className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="font-semibold text-slate-900">Diagnosis</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{record.diagnosis}</p></section>}{record.prescription && <section className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="font-semibold text-slate-900">Prescription notes</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{record.prescription}</p></section>}{record.notes && <section className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="font-semibold text-slate-900">Visit notes</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{record.notes}</p></section>}</div>}
    </div>
  );
}
