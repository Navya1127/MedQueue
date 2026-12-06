import { Download, FileText } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { getMedicalRecordDocument } from '../../services/medicalRecordService';

const formatDate = (value) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', dateStyle: 'medium',
}).format(new Date(value));

export default function MedicalDocumentCard({ record }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const title = record.title || record.diagnosis || (record.documentType === 'prescription' ? 'Prescription' : 'Medical record');
  const documentType = String(record.documentType || 'other').replaceAll('-', ' ');

  const download = async () => {
    setDownloading(true);
    setError('');
    try {
      const response = await getMedicalRecordDocument(record._id);
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = record.fileName || `${record._id}.pdf`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'This document is not available for download.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800"><FileText aria-hidden="true" className="h-5 w-5" /></div>
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">{title}</h3>
          <p className="mt-1 text-sm capitalize text-slate-600">{documentType}{record.hospitalId?.name ? ` · ${record.hospitalId.name}` : ''}</p>
          {record.doctorId?.fullName && <p className="mt-1 text-xs text-slate-500">{record.doctorId.fullName}</p>}
          {record.visitDate && <p className="mt-1 text-xs text-slate-500">Visit: {formatDate(record.visitDate)}</p>}
          <p className="mt-1 text-xs text-slate-500">Added: {formatDate(record.createdAt)}{record.receiptNumber ? ` · Receipt ${record.receiptNumber}` : ''}</p>
        </div>
      </div>
      <div className="flex gap-2">
        <Link to={`/dashboard/records/${record._id}`} className="inline-flex h-9 items-center rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">View</Link>
        {record.fileName && <button type="button" onClick={download} disabled={downloading} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download aria-hidden="true" className="h-4 w-4" />{downloading ? 'Loading…' : 'Download'}</button>}
      </div>
      {error && <p role="alert" className="basis-full text-sm text-red-700">{error}</p>}
    </article>
  );
}
