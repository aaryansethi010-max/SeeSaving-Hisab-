import { useEffect, useState } from 'react';
import { FileImage, X } from 'lucide-react';
import { getReceipt } from '../utils/receipts';

interface ReceiptViewerModalProps {
  transactionId: string | null;
  receiptName?: string;
  onClose: () => void;
}

export function ReceiptViewerModal({ transactionId, receiptName, onClose }: ReceiptViewerModalProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!transactionId) return;
    let cancelled = false;
    setLoading(true);
    getReceipt(transactionId)
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [transactionId]);

  if (!transactionId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Receipt Preview"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <FileImage className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {receiptName || 'Attached Receipt'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt preview"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 flex items-center justify-center min-h-[240px] bg-slate-50 dark:bg-slate-950">
          {loading ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Loading receipt...</p>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt={receiptName || 'Expense receipt'}
              className="max-h-[65vh] w-auto rounded-lg object-contain border border-slate-200 dark:border-slate-800"
            />
          ) : (
            <div className="text-center">
              <FileImage className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700 mb-2" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Receipt image unavailable on this device</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Receipt images are stored securely in this browser&apos;s local storage to keep your cloud ledger fast.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
