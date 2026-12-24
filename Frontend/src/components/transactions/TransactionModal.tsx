import { Loader2, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { suggestExpenseCategory } from '../../api/ai.api';
import { ApiError } from '../../api/client';
import { createTransaction, updateTransaction } from '../../api/transactions.api';
import type {
  Category,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '../../types/api.types';
import { FormAlert } from '../common/FormAlert';

const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'other', label: 'Other' },
];

export function TransactionModal({
  open,
  categories,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  categories: Category[];
  editing: Transaction | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [notes, setNotes] = useState('');

  const [aiSuggestedCategoryId, setAiSuggestedCategoryId] = useState<string | undefined>();
  const [aiNote, setAiNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type && c.isActive),
    [categories, type]
  );

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setAiNote('');
    setAiSuggestedCategoryId(undefined);

    if (editing) {
      setType(editing.type);
      setAmount(String(editing.amount));
      const catId =
        typeof editing.categoryId === 'object'
          ? editing.categoryId._id
          : editing.categoryId;
      setCategoryId(catId);
      setDescription(editing.description || '');
      setDate(new Date(editing.date).toISOString().slice(0, 10));
      setPaymentMethod(editing.paymentMethod || 'other');
      setNotes(editing.notes || '');
    } else {
      setType('expense');
      setAmount('');
      setDescription('');
      setDate(new Date().toISOString().slice(0, 10));
      setPaymentMethod('card');
      setNotes('');
      const firstExp = categories.find((c) => c.type === 'expense' && c.isActive);
      setCategoryId(firstExp?._id || '');
    }
  }, [open, editing, categories]);

  useEffect(() => {
    if (!open) return;
    const stillValid = filteredCategories.some((c) => c._id === categoryId);
    if (!stillValid) {
      setCategoryId(filteredCategories[0]?._id || '');
    }
  }, [filteredCategories, categoryId, open]);

  if (!open) return null;

  const handleAISuggest = async () => {
    if (description.trim().length < 2) {
      setErrorMsg('Enter a short description (2+ chars) for AI category suggestion.');
      return;
    }
    setErrorMsg('');
    setAiNote('');
    setAiLoading(true);

    try {
      const numAmount = Number(amount);
      const res = await suggestExpenseCategory({
        description: description.trim(),
        ...(Number.isFinite(numAmount) && numAmount > 0 ? { amount: numAmount } : {}),
      });
      const sug = res.data.suggestion;
      setCategoryId(sug.categoryId);
      setAiSuggestedCategoryId(sug.categoryId);
      setAiNote(
        `AI suggested "${sug.categoryName}" (${Math.round(sug.confidence * 100)}% confidence) — ${sug.reason}. You can confirm or change it below.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'AI suggestion is unavailable right now. Please select a category manually.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      const parsedAmount = Number(amount);
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setErrorMsg('Amount must be greater than 0.');
        setSubmitting(false);
        return;
      }

      if (editing) {
        await updateTransaction(editing._id, {
          type,
          amount: parsedAmount,
          categoryId,
          description: description.trim(),
          date,
          paymentMethod,
          notes: notes.trim(),
        });
      } else {
        await createTransaction({
          type,
          amount: parsedAmount,
          categoryId,
          description: description.trim(),
          date,
          paymentMethod,
          notes: notes.trim(),
          ...(aiSuggestedCategoryId ? { aiSuggestedCategoryId } : {}),
        });
      }

      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to save transaction.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-xs">
      <div className="fintara-card w-full max-w-lg p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3.5">
          <h2 className="text-lg font-semibold text-zinc-900">
            {editing ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {errorMsg && <FormAlert type="error" message={errorMsg} />}

          {/* Type Segmented Toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-full border border-zinc-200 bg-zinc-50 p-1">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  setAiNote('');
                }}
                className={`rounded-full py-1.5 text-xs font-semibold capitalize transition ${
                  type === t
                    ? t === 'income'
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'bg-forest text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm tabular-nums outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-zinc-700">
                Description
              </label>
              {type === 'expense' && (
                <button
                  type="button"
                  onClick={handleAISuggest}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  AI Suggest Category
                </button>
              )}
            </div>
            <input
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Starbucks iced latte, Monthly salary..."
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          {aiNote && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
              {aiNote}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Category
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
              >
                {filteredCategories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
              >
                {PAYMENT_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional context..."
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editing ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

