import { useEffect, useState } from 'react';

import EmptyState from './EmptyState';
import MedicalDocumentCard from './MedicalDocumentCard';

export default function MedicalRecordList({ title, description, loadRecords, emptyTitle, emptyDescription, controls }) {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  const loading = records === null && !error;

  useEffect(() => {
    let active = true;
    loadRecords()
      .then((response) => { if (active) setRecords(response.data.data.records || []); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Records could not be loaded.'); });
    return () => { active = false; };
  }, [loadRecords]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-800">Patient documents</p><h2 className="mt-1 text-2xl font-bold text-slate-900">{title}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>{controls}</header>
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {loading ? <div className="space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-slate-100" />)}</div> : records?.length ? <div className="space-y-3">{records.map((record) => <MedicalDocumentCard key={record._id} record={record} />)}</div> : !error && <EmptyState title={emptyTitle} description={emptyDescription} />}
    </div>
  );
}
