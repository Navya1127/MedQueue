import MedicalRecordList from '../../components/patient/MedicalRecordList';
import { getReceipts } from '../../services/medicalRecordService';

export default function ReceiptsPage() {
  return <MedicalRecordList title="Medical receipts" description="Receipts associated with your visits, when uploaded." loadRecords={getReceipts} emptyTitle="No receipts available" emptyDescription="Receipts will appear here when receipt documents are added to your patient account." />;
}
