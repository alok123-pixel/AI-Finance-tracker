import {
  CalendarClock,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { fetchCategories } from '../api/categories.api';
import { ApiError } from '../api/client';
import {
  createRecurringRule,
  deleteRecurringRule,
  fetchRecurringRules,
  runDueRecurringRules,
  updateRecurringRule,
} from '../api/recurring.api';
import { FormAlert } from '../components/common/FormAlert';
import { useAuth } from '../context/AuthContext';
import type {
  Category,
  PaymentMethod,
  RecurringFrequency,
  RecurringRule,
  TransactionType,
} from '../types/api.types';
import { formatCurrency, formatShortDate } from '../utils/formatters';

const FREQUENCIES: RecurringFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];
const PAYMENT_METHODS: PaymentMethod[] = [
  'bank_transfer',
  'card',
  'upi',
  'cash',
  'wallet',
  'other',
];

export function RecurringPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [rules, setRules] = useState<RecurringRule[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningDue, setRunningDue] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringRule | null>(null);
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalErr, setModalErr] = useState('');

  const loadData = useCallback(async () => {
    try {
      setErrorMsg('');
      const [rulesRes, catRes] = await Promise.all([
        fetchRecurringRules(),
        fetchCategories(),
      ]);
      setRules(rulesRes.data.rules);
      setCategories(catRes.data.categories);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to load recurring rules.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type && c.isActive),
    [categories, type]
  );

  useEffect(() => {
    if (!modalOpen) return;
    if (!filteredCategories.some((c) => c._id === categoryId)) {
      setCategoryId(filteredCategories[0]?._id || '');
    }
  }, [filteredCategories, categoryId, modalOpen]);

  const openCreateModal = () => {
    setEditing(null);
    setType('expense');
    setAmount('');
    setFrequency('monthly');
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate('');
    setPaymentMethod('bank_transfer');
    setDescription('');
    setModalErr('');
    const firstCat = categories.find((c) => c.type === 'expense' && c.isActive);
    setCategoryId(firstCat?._id || '');
    setModalOpen(true);
  };

  const openEditModal = (rule: RecurringRule) => {
    setEditing(rule);
    setType(rule.type);
    setAmount(String(rule.amount));
    const cid =
      typeof rule.categoryId === 'object' ? rule.categoryId._id : rule.categoryId;
    setCategoryId(cid);
    setFrequency(rule.frequency);
    setStartDate(new Date(rule.startDate).toISOString().slice(0, 10));
    setEndDate(rule.endDate ? new Date(rule.endDate).toISOString().slice(0, 10) : '');
    setPaymentMethod(rule.paymentMethod || 'other');
    setDescription(rule.description || '');
    setModalErr('');
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setModalErr('');
    setSaving(true);
    try {
      const numAmount = Number(amount);
      if (editing) {
        await updateRecurringRule(editing._id, {
          type,
          amount: numAmount,
          categoryId,
          frequency,
          endDate: endDate ? endDate : null,
          paymentMethod,
          description: description.trim(),
        });
      } else {
        await createRecurringRule({
          type,
          amount: numAmount,
          categoryId,
          frequency,
          startDate,
          ...(endDate ? { endDate } : {}),
          paymentMethod,
          description: description.trim(),
        });
      }
      setModalOpen(false);
      void loadData();
    } catch (err) {
      setModalErr(
        err instanceof ApiError ? err.message : 'Failed to save recurring rule.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (rule: RecurringRule) => {
    setErrorMsg('');
    try {
      await updateRecurringRule(rule._id, { isActive: !rule.isActive });
      void loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to update rule status.'
      );
    }
  };

  const handleDelete = async (rule: RecurringRule) => {
    if (!window.confirm('Delete this recurring rule?')) return;
    setErrorMsg('');
    try {
      await deleteRecurringRule(rule._id);
      void loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to delete recurring rule.'
      );
    }
  };

  const handleRunDue = async () => {
    setRunningDue(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await runDueRecurringRules();
      const { processedRules, createdTransactions, deduplicatedSkips } = res.data;
      setStatusMsg(
        `Processed ${processedRules} due rules: ${createdTransactions} transaction(s) created, ${deduplicatedSkips} already recorded.`
      );
      void loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to execute due rules.'
      );
    } finally {
      setRunningDue(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Recurring{' '}
            <span className="font-serif-italic text-emerald-950">Cashflow</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Automate salaries, rent, and subscriptions with idempotent execution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={runningDue}
            onClick={handleRunDue}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-60"
          >
            {runningDue ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5 text-emerald-600" />
            )}
            Run Due Now
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white transition hover:bg-forest-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            New Rule
          </button>
        </div>
      </div>

      {errorMsg && <FormAlert type="error" message={errorMsg} />}
      {statusMsg && <FormAlert type="success" message={statusMsg} />}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-sm text-zinc-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Loading recurring schedules...
        </div>
      ) : rules.length === 0 ? (
        <div className="fintara-card p-10 text-center text-sm text-zinc-500">
          <CalendarClock className="mx-auto h-8 w-8 text-emerald-600" />
          <p className="mt-3 font-medium text-zinc-800">No recurring rules yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Schedule your monthly rent, paycheck, or subscriptions so they track
            automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rules.map((rule) => {
            const cat =
              typeof rule.categoryId === 'object' ? rule.categoryId : null;
            const isIncome = rule.type === 'income';
            return (
              <div
                key={rule._id}
                className="group fintara-card fintara-card-interactive fintara-fade-slide p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          rule.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-zinc-100 text-zinc-500'
                        }`}
                      >
                        {rule.isActive ? 'Active' : 'Paused'}
                      </span>
                      <span className="rounded-full border border-zinc-200 px-2.5 py-0.5 text-[10px] font-semibold capitalize text-zinc-600">
                        {rule.frequency}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-zinc-900">
                      {rule.description || cat?.name || rule.type}
                    </h3>
                    <p className="text-xs text-zinc-500">
                      {cat?.name || 'Uncategorized'} &bull; Next run:{' '}
                      <span className="font-medium text-zinc-700">
                        {formatShortDate(rule.nextRunDate)}
                      </span>
                    </p>
                  </div>

                  <p
                    className={`text-lg font-bold tabular-nums ${
                      isIncome ? 'text-emerald-600' : 'text-zinc-900'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatCurrency(rule.amount, currency)}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs">
                  <span className="text-zinc-400">
                    {rule.lastRunDate
                      ? `Last ran ${formatShortDate(rule.lastRunDate)}`
                      : 'Not run yet'}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(rule)}
                      className="inline-flex items-center gap-1 rounded-full border border-zinc-200 px-2.5 py-1 font-semibold text-zinc-700 hover:bg-zinc-50"
                    >
                      {rule.isActive ? (
                        <>
                          <Pause className="h-3 w-3" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" /> Resume
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(rule)}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
                      aria-label="Edit rule"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rule)}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-xs">
          <div className="fintara-card w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h2 className="text-lg font-semibold text-zinc-900">
                {editing ? 'Edit Recurring Rule' : 'New Recurring Rule'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {modalErr && <FormAlert type="error" message={modalErr} />}

              <div className="grid grid-cols-2 gap-1 rounded-full border border-zinc-200 bg-zinc-50 p-1">
                {(['expense', 'income'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`rounded-full py-1.5 text-xs font-semibold capitalize transition ${
                      type === t
                        ? 'bg-forest text-white'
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
                    className="mt-1 w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">
                    Frequency
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) =>
                      setFrequency(e.target.value as RecurringFrequency)
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm capitalize outline-none focus:border-emerald-500"
                  >
                    {FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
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
                    className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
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
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm capitalize outline-none focus:border-emerald-500"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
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
                  placeholder="e.g., Monthly Apartment Rent"
                  className="mt-1 w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {!editing && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700">
                      Start Date
                    </label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-zinc-700">
                    End Date (optional)
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? 'Save Changes' : 'Create Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
