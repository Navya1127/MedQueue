import MedicalRecordList from '../../components/patient/MedicalRecordList';
import { getPrescriptions } from '../../services/medicalRecordService';

export default function PrescriptionsPage() {
  return <MedicalRecordList title="Prescriptions" description="Prescription history attached to your patient records." loadRecords={getPrescriptions} emptyTitle="No prescriptions available" emptyDescription="Prescriptions will appear when a clinician adds them to your records. No medicine details are fabricated." />;
}
