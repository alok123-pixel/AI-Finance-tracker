import { ArrowDownRight, ArrowUpRight, Loader2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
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

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type && c.isActive),
    [categories, type]
  );

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');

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

          {/* Smooth Sliding Type Segmented Toggle */}
          <div className="relative grid grid-cols-2 rounded-full border border-zinc-200/90 bg-zinc-100/80 p-1">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full bg-white shadow-sm ring-1 ring-zinc-200/70 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                type === 'income' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            {(['expense', 'income'] as const).map((t) => {
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold capitalize transition-colors duration-200 ${
                    active
                      ? t === 'income'
                        ? 'text-forest'
                        : 'text-zinc-900'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {t === 'expense' ? (
                    <ArrowDownRight
                      className={`h-3.5 w-3.5 transition-colors duration-200 ${
                        active ? 'text-rose-500' : 'text-zinc-400'
                      }`}
                    />
                  ) : (
                    <ArrowUpRight
                      className={`h-3.5 w-3.5 transition-colors duration-200 ${
                        active ? 'text-emerald-700' : 'text-zinc-400'
                      }`}
                    />
                  )}
                  {t}
                </button>
              );
            })}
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
            <label className="block text-xs font-semibold text-zinc-700">
              Description
            </label>
            <input
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Starbucks iced latte, Monthly salary..."
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>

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

