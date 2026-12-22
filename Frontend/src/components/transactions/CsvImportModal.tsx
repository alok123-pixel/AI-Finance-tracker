import { Download, FileSpreadsheet, Loader2, Upload, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { importTransactionsCsv } from '../../api/transactions.api';
import { FormAlert } from '../common/FormAlert';

const SAMPLE_CSV = [
  'type,amount,category,date,description,paymentMethod,notes',
  'income,3500.00,Salary,2026-12-01,December Salary,bank_transfer,Monthly payroll',
  'expense,28.50,Food & Dining,2026-12-15,Lunch with colleagues,card,Team lunch',
  'expense,120.00,Utilities,2026-12-18,Electricity bill,upi,Auto-pay',
].join('\n');

export function CsvImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<{
    totalRows: number;
    importedCount: number;
    skippedCount: number;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);

  if (!open) return null;

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample-transactions.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setErrorMsg('Please select a .csv file first.');
      return;
    }

    setErrorMsg('');
    setResult(null);
    setUploading(true);

    try {
      const res = await importTransactionsCsv(file);
      setResult(res.data);
      if (res.data.importedCount > 0) {
        onImported();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'CSV import failed.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-xs">
      <div className="fintara-card w-full max-w-lg p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3.5">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-900">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            Import Transactions CSV
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleUpload} className="mt-4 space-y-4">
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs text-zinc-600">
            <p className="font-semibold text-zinc-800">Required CSV Columns:</p>
            <p className="mt-1 font-mono text-[11px]">
              type, amount, category, date, description, paymentMethod, notes
            </p>
            <button
              type="button"
              onClick={downloadSample}
              className="mt-2.5 inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
            >
              <Download className="h-3.5 w-3.5" />
              Download sample CSV template
            </button>
          </div>

          {errorMsg && <FormAlert type="error" message={errorMsg} />}

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-300 bg-mint-surface/60 p-6 text-center transition hover:bg-mint-soft/40">
            <Upload className="h-6 w-6 text-emerald-700" />
            <span className="mt-2 text-xs font-semibold text-zinc-800">
              {file ? file.name : 'Choose a .csv file (max 2MB)'}
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setResult(null);
              }}
            />
          </label>

          {result && (
            <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between font-semibold">
                <span className="text-emerald-700">
                  Imported: {result.importedCount}
                </span>
                <span className="text-zinc-600">Skipped: {result.skippedCount}</span>
                <span className="text-zinc-500">Total: {result.totalRows}</span>
              </div>
              {result.errors.length > 0 && (
                <ul className="max-h-32 list-disc space-y-1 overflow-y-auto pl-4 text-rose-700">
                  {result.errors.map((errItem, idx) => (
                    <li key={idx}>
                      Row {errItem.row}: {errItem.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={uploading || !file}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
            >
              {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Upload &amp; Import
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
