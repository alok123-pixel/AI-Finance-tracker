import { Loader2, Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { createBudget, updateBudget } from '../../api/budgets.api';
import { ApiError } from '../../api/client';
import type { Budget, Category, TriggeredBudgetAlert } from '../../types/api.types';
import { FormAlert } from '../common/FormAlert';

const MONTH_OPTIONS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const PRESET_THRESHOLDS = [50, 75, 80, 90, 100, 110];

export interface BudgetDraftPrefill {
  categoryId: string | null;
  limitAmount: number;
  month: number;
  year: number;
}

interface BudgetModalProps {
  open: boolean;
  editingBudget: Budget | null;
  prefill?: BudgetDraftPrefill | null;
  defaultMonth: number;
  defaultYear: number;
  expenseCategories: Category[];
  currency: string;
  onClose: () => void;
  onSaved: (triggeredAlerts: TriggeredBudgetAlert[]) => void;
}

export function BudgetModal({
  open,
  editingBudget,
  prefill,
  defaultMonth,
  defaultYear,
  expenseCategories,
  currency,
  onClose,
  onSaved,
}: BudgetModalProps) {
  const [categoryId, setCategoryId] = useState<string>('');
  const [month, setMonth] = useState<number>(defaultMonth);
  const [year, setYear] = useState<number>(defaultYear);
  const [limitAmount, setLimitAmount] = useState<string>('');
  const [alertThresholds, setAlertThresholds] = useState<number[]>([80, 100]);
  const [customThreshold, setCustomThreshold] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setCustomThreshold('');

    if (editingBudget) {
      setCategoryId(editingBudget.categoryId?._id ?? '');
      setMonth(editingBudget.month);
      setYear(editingBudget.year);
      setLimitAmount(String(editingBudget.limitAmount));
      setAlertThresholds(
        editingBudget.alertThresholds.length > 0
          ? [...editingBudget.alertThresholds].sort((a, b) => a - b)
          : [80, 100]
      );
      setIsActive(editingBudget.isActive);
    } else if (prefill) {
      setCategoryId(prefill.categoryId ?? '');
      setMonth(prefill.month);
      setYear(prefill.year);
      setLimitAmount(String(prefill.limitAmount));
      setAlertThresholds([80, 100]);
      setIsActive(true);
    } else {
      setCategoryId('');
      setMonth(defaultMonth);
      setYear(defaultYear);
      setLimitAmount('');
      setAlertThresholds([80, 100]);
      setIsActive(true);
    }
  }, [open, editingBudget, prefill, defaultMonth, defaultYear]);

  if (!open) return null;

  const toggleThreshold = (value: number) => {
    setAlertThresholds((prev) => {
      if (prev.includes(value)) {
        return prev.length > 1 ? prev.filter((t) => t !== value) : prev;
      }
      if (prev.length >= 5) return prev;
      return [...prev, value].sort((a, b) => a - b);
    });
  };

  const handleAddCustomThreshold = () => {
    const parsed = Math.round(Number(customThreshold));
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 200) {
      setErrorMsg('Custom alert threshold must be a whole number between 1 and 200.');
      return;
    }
    setErrorMsg('');
    setAlertThresholds((prev) => {
      if (prev.includes(parsed)) return prev;
      if (prev.length >= 5) {
        setErrorMsg('Maximum 5 alert thresholds allowed per budget.');
        return prev;
      }
      return [...prev, parsed].sort((a, b) => a - b);
    });
    setCustomThreshold('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedLimit = Number(limitAmount);
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      setErrorMsg('Please enter a budget limit greater than 0.');
      return;
    }
    if (alertThresholds.length === 0) {
      setErrorMsg('Select at least one alert threshold.');
      return;
    }

    setSaving(true);
    try {
      if (editingBudget) {
        const res = await updateBudget(editingBudget._id, {
          limitAmount: parsedLimit,
          alertThresholds,
          isActive,
        });
        onSaved(res.data.triggeredAlerts);
      } else {
        const res = await createBudget({
          categoryId: categoryId || null,
          month,
          year,
          limitAmount: parsedLimit,
          alertThresholds,
          isActive,
        });
        onSaved(res.data.triggeredAlerts);
      }
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to save budget.'
      );
    } finally {
      setSaving(false);
    }
  };

  const yearOptions = Array.from({ length: 5 }, (_, i) => defaultYear - 2 + i);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">
              {editingBudget ? 'Edit Monthly Budget' : 'Create Monthly Budget'}
            </h2>
            <p className="text-xs text-zinc-500">
              Set spending caps and automatic threshold alerts ({currency}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {errorMsg && <FormAlert type="error" message={errorMsg} />}

          {/* Scope */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
              Budget Scope
            </label>
            <select
              value={categoryId}
              disabled={Boolean(editingBudget)}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-emerald-500 disabled:bg-zinc-50 disabled:text-zinc-500"
            >
              <option value="">Overall Monthly Spending Limit (All Expenses)</option>
              {expenseCategories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {editingBudget && (
              <p className="mt-1 text-[11px] text-zinc-400">
                Scope and period are locked on existing budgets. Create a new budget for another category or month.
              </p>
            )}
          </div>

          {/* Month & Year */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Month
              </label>
              <select
                value={month}
                disabled={Boolean(editingBudget)}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-emerald-500 disabled:bg-zinc-50 disabled:text-zinc-500"
              >
                {MONTH_OPTIONS.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                Year
              </label>
              <select
                value={year}
                disabled={Boolean(editingBudget)}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-emerald-500 disabled:bg-zinc-50 disabled:text-zinc-500"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Limit Amount */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
              Monthly Limit ({currency})
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={limitAmount}
              onChange={(e) => setLimitAmount(e.target.value)}
              placeholder="e.g. 500.00"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 tabular-nums outline-none focus:border-emerald-500"
            />
          </div>

          {/* Alert Thresholds */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-700">
                Alert Thresholds (% of limit)
              </label>
              <span className="text-[11px] text-zinc-400">
                {alertThresholds.length}/5 selected
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...PRESET_THRESHOLDS, ...alertThresholds])]
                .sort((a, b) => a - b)
                .map((threshold) => {
                  const selected = alertThresholds.includes(threshold);
                  return (
                    <button
                      key={threshold}
                      type="button"
                      onClick={() => toggleThreshold(threshold)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        selected
                          ? 'bg-forest text-white shadow-xs'
                          : 'border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
                      }`}
                    >
                      {threshold}%
                    </button>
                  );
                })}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={200}
                value={customThreshold}
                onChange={(e) => setCustomThreshold(e.target.value)}
                placeholder="Custom % (1-200)"
                className="w-40 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleAddCustomThreshold}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>

          {/* Active toggle */}
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-100 bg-mint-surface/60 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-zinc-800">
                Active Budget Monitoring
              </p>
              <p className="text-[11px] text-zinc-500">
                Pause to keep the cap saved without triggering threshold alerts.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
          </label>

          <div className="flex items-center justify-end gap-2.5 border-t border-zinc-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingBudget ? 'Save Changes' : 'Create Budget'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
