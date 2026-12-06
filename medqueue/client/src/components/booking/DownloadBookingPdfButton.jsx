import { Download } from 'lucide-react';
import { useState } from 'react';

import { getBookingPdf } from '../../services/bookingService';

export default function DownloadBookingPdfButton({ bookingId }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const download = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getBookingPdf(bookingId);
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${bookingId}.pdf`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The confirmation PDF could not be downloaded.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button type="button" onClick={download} disabled={loading} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 sm:w-auto">
        <Download aria-hidden="true" className="h-4 w-4" />{loading ? 'Preparing PDF…' : 'Download appointment PDF'}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
