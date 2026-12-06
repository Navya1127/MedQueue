import { useCallback, useState } from 'react';

import MedicalRecordList from '../../components/patient/MedicalRecordList';
import { getMedicalRecords } from '../../services/medicalRecordService';

const filters = [
  { label: 'All records', value: '' },
  { label: 'Prescriptions', value: 'prescription' },
  { label: 'Lab reports', value: 'lab-report' },
  { label: 'X-ray reports', value: 'xray-report' },
  { label: 'Receipts', value: 'receipt' },
  { label: 'Other documents', value: 'other' },
];

export default function MedicalRecordsPage() {
  const [type, setType] = useState('');
  const loadRecords = useCallback(() => getMedicalRecords(type ? { type } : {}), [type]);
  return (
    <MedicalRecordList
      key={type}
      title="Medical records"
      description="Records and documents linked to your hospital visits."
      loadRecords={loadRecords}
      emptyTitle="No medical records yet"
      emptyDescription="Records will appear here after they are added to your patient account. No sample records are shown."
      controls={<label className="text-sm font-medium text-slate-700"><span className="sr-only">Filter record type</span><select value={type} onChange={(event) => setType(event.target.value)} className="h-10 min-w-44 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100">{filters.map((filter) => <option key={filter.value} value={filter.value}>{filter.label}</option>)}</select></label>}
    />
  );
}
