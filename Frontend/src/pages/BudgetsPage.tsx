import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Loader2,
  Mail,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  suggestBudgetsFromHistory,
  type BudgetSuggestionsResult,
} from '../api/ai.api';
import {
  deleteBudget,
  fetchBudgetAlerts,
  fetchBudgets,
  updateBudget,
} from '../api/budgets.api';
import { fetchCategories } from '../api/categories.api';
import { ApiError } from '../api/client';
import {
  BudgetModal,
  type BudgetDraftPrefill,
} from '../components/budgets/BudgetModal';
import { FormAlert } from '../components/common/FormAlert';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import type {
  Budget,
  BudgetAlertLogItem,
  Category,
  TriggeredBudgetAlert,
} from '../types/api.types';
import {
  formatCurrency,
  formatPercent,
  formatShortDate,
} from '../utils/formatters';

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

function StatusBadge({ budget }: { budget: Budget }) {
  if (!budget.isActive) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
        Paused
      </span>
    );
  }
  if (budget.status === 'exceeded') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
        <AlertTriangle className="h-3 w-3" />
        Exceeded
      </span>
    );
  }
  if (budget.status === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
      <CheckCircle2 className="h-3 w-3" />
      On Track
    </span>
  );
}

function getProgressBarColor(budget: Budget): string {
  if (!budget.isActive) return 'bg-zinc-300';
  if (budget.status === 'exceeded') return 'bg-rose-500';
  if (budget.status === 'warning') return 'bg-amber-500';
  return 'bg-emerald-brand';
}

export function BudgetsPage() {
  const { user } = useAuth();
  const { dashboardRefresh, realtimeAlerts } = useSocket();
  const currency = user?.currency || 'USD';

  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(currentYear);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');

  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [alerts, setAlerts] = useState<BudgetAlertLogItem[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoBanner, setInfoBanner] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [modalPrefill, setModalPrefill] = useState<BudgetDraftPrefill | null>(null);

  // AI suggestions state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState<BudgetSuggestionsResult | null>(null);

  const loadData = useCallback(async () => {
    try {
      setErrorMsg('');
      const [budgetRes, alertRes, catRes] = await Promise.all([
        fetchBudgets({ month, year }),
        fetchBudgetAlerts({ month, year, limit: 30 }),
        fetchCategories({ type: 'expense' }),
      ]);
      setBudgets(budgetRes.data.budgets);
      setAlerts(alertRes.data.alerts);
      setExpenseCategories(catRes.data.categories);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to load budgets.'
      );
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    void loadData();
  }, [loadData, dashboardRefresh.count, realtimeAlerts.length]);

  const filteredBudgets = useMemo(() => {
    if (statusFilter === 'active') return budgets.filter((b) => b.isActive);
    if (statusFilter === 'paused') return budgets.filter((b) => !b.isActive);
    return budgets;
  }, [budgets, statusFilter]);

  const overallBudget = useMemo(
    () => filteredBudgets.find((b) => b.categoryId === null) || null,
    [filteredBudgets]
  );

  const categoryBudgets = useMemo(
    () => filteredBudgets.filter((b) => b.categoryId !== null),
    [filteredBudgets]
  );

  const summary = useMemo(() => {
    const activeCatBudgets = budgets.filter((b) => b.isActive && b.categoryId !== null);
    const categoryAllocated = activeCatBudgets.reduce((s, b) => s + b.limitAmount, 0);
    const categorySpent = activeCatBudgets.reduce((s, b) => s + b.spentAmount, 0);
    const warningCount = budgets.filter(
      (b) => b.isActive && b.status === 'warning'
    ).length;
    const exceededCount = budgets.filter(
      (b) => b.isActive && b.status === 'exceeded'
    ).length;

    return {
      activeCount: budgets.filter((b) => b.isActive).length,
      totalCount: budgets.length,
      categoryAllocated,
      categorySpent,
      warningCount,
      exceededCount,
    };
  }, [budgets]);

  const existingCategoryIds = useMemo(
    () => new Set(budgets.map((b) => b.categoryId?._id).filter(Boolean)),
    [budgets]
  );

  const openCreateModal = (prefill?: BudgetDraftPrefill) => {
    setEditingBudget(null);
    setModalPrefill(prefill ?? null);
    setModalOpen(true);
  };

  const openEditModal = (budget: Budget) => {
    setEditingBudget(budget);
    setModalPrefill(null);
    setModalOpen(true);
  };

  const handleSaved = (triggeredAlerts: TriggeredBudgetAlert[]) => {
    if (triggeredAlerts.length > 0) {
      const latest = triggeredAlerts[triggeredAlerts.length - 1]!;
      setInfoBanner(
        `Budget saved — threshold alert triggered (${latest.threshold}% for ${latest.budgetLabel}, currently at ${latest.percentageUsed.toFixed(1)}%).`
      );
    } else {
      setInfoBanner('Budget saved and progress recalculated.');
    }
    void loadData();
  };

  const handleToggleActive = async (budget: Budget) => {
    setBusyId(budget._id);
    setErrorMsg('');
    try {
      const res = await updateBudget(budget._id, { isActive: !budget.isActive });
      if (res.data.triggeredAlerts.length > 0) {
        const latest = res.data.triggeredAlerts[res.data.triggeredAlerts.length - 1]!;
        setInfoBanner(
          `Budget resumed — threshold alert triggered (${latest.threshold}% for ${latest.budgetLabel}).`
        );
      }
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to toggle budget status.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (budget: Budget) => {
    const label = budget.categoryId?.name || 'Overall Monthly Limit';
    if (!window.confirm(`Delete budget "${label}" for ${MONTH_OPTIONS[budget.month - 1]} ${budget.year}?`)) {
      return;
    }
    setBusyId(budget._id);
    setErrorMsg('');
    try {
      await deleteBudget(budget._id);
      setInfoBanner(`Deleted budget "${label}".`);
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to delete budget.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleFetchAISuggestions = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await suggestBudgetsFromHistory({
        month,
        year,
        lookbackMonths: 3,
      });
      setAiSuggestions(res.data);
    } catch (err) {
      setAiError(
        err instanceof ApiError
          ? err.message
          : 'Unable to fetch AI budget recommendations.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);
  const periodLabel = `${MONTH_OPTIONS[month - 1]} ${year}`;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Budgets &{' '}
            <span className="font-serif-italic text-emerald-950">Thresholds</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Track monthly spending limits with server-verified progress and live alerts for {periodLabel}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleFetchAISuggestions()}
            disabled={aiLoading}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-60"
          >
            {aiLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
            )}
            AI Budget Ideas
          </button>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-hover"
          >
            <Plus className="h-4 w-4" />
            Create Budget
          </button>
        </div>
      </div>

      {/* Period & Status Filters */}
      <div className="fintara-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            aria-label="Select month"
            className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none focus:border-emerald-500"
          >
            {MONTH_OPTIONS.map((label, idx) => (
              <option key={label} value={idx + 1}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Select year"
            className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none focus:border-emerald-500"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="relative grid grid-cols-3 rounded-full border border-zinc-200/90 bg-zinc-100/80 p-1">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-full bg-white shadow-sm ring-1 ring-zinc-200/70 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              statusFilter === 'all'
                ? 'translate-x-0'
                : statusFilter === 'active'
                  ? 'translate-x-full'
                  : 'translate-x-[200%]'
            }`}
          />
          {(['all', 'active', 'paused'] as const).map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors duration-200 ${
                  active
                    ? tab === 'active'
                      ? 'text-forest'
                      : 'text-zinc-900'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {tab !== 'all' && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-colors duration-200 ${
                      tab === 'active'
                        ? active
                          ? 'bg-emerald-600'
                          : 'bg-zinc-400'
                        : active
                          ? 'bg-amber-500'
                          : 'bg-zinc-400'
                    }`}
                  />
                )}
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && <FormAlert type="error" message={errorMsg} />}
      {infoBanner && <FormAlert type="success" message={infoBanner} />}
      {aiError && <FormAlert type="error" message={aiError} />}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="fintara-card fintara-card-interactive fintara-fade-slide p-5">
          <span className="text-xs font-medium text-zinc-500">Active Budgets</span>
          <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
            {summary.activeCount}{' '}
            <span className="text-sm font-normal text-zinc-400">
              / {summary.totalCount}
            </span>
          </p>
          <p className="mt-1 text-xs text-zinc-500">Monitored for {periodLabel}</p>
        </div>

        <div className="fintara-card fintara-card-interactive fintara-fade-slide p-5">
          <span className="text-xs font-medium text-zinc-500">
            Category Cap Allocated
          </span>
          <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
            {formatCurrency(summary.categoryAllocated, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Across active category budgets
          </p>
        </div>

        <div className="fintara-card fintara-card-interactive fintara-fade-slide p-5">
          <span className="text-xs font-medium text-zinc-500">
            Category Budget Spent
          </span>
          <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
            {formatCurrency(summary.categorySpent, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {summary.categoryAllocated > 0
              ? `${formatPercent(
                  (summary.categorySpent / summary.categoryAllocated) * 100
                )} of category caps`
              : 'No active category caps'}
          </p>
        </div>

        <div className="fintara-card fintara-card-interactive fintara-fade-slide p-5">
          <span className="text-xs font-medium text-zinc-500">
            Attention Needed
          </span>
          <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
            {summary.warningCount + summary.exceededCount}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {summary.exceededCount} exceeded &bull; {summary.warningCount} warning &bull;{' '}
            {alerts.length} alert logs
          </p>
        </div>
      </div>

      {/* Optional AI Suggestions Panel */}
      {aiSuggestions && (
        <div className="fintara-card border-emerald-200 bg-mint-surface/70 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                <Sparkles className="h-3 w-3" />
                AI Budget Suggestions ({aiSuggestions.targetPeriod})
              </div>
              <p className="mt-2 text-sm text-zinc-700">{aiSuggestions.rationale}</p>
            </div>
            <button
              type="button"
              onClick={() => setAiSuggestions(null)}
              className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
            >
              Dismiss
            </button>
          </div>

          {aiSuggestions.suggestions.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-500">
              Add a few months of expense transactions first so AI can calculate baseline recommendations.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {aiSuggestions.suggestions.map((s) => {
                const alreadyExists = existingCategoryIds.has(s.categoryId);
                return (
                  <div
                    key={s.categoryId}
                    className="flex flex-col justify-between rounded-xl border border-emerald-200/80 bg-white p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-zinc-900">
                          {s.categoryName}
                        </h3>
                        <span className="text-sm font-bold text-forest tabular-nums">
                          {formatCurrency(s.suggestedLimit, currency)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
                        {s.reason}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={alreadyExists}
                      onClick={() =>
                        openCreateModal({
                          categoryId: s.categoryId,
                          limitAmount: s.suggestedLimit,
                          month,
                          year,
                        })
                      }
                      className="mt-3 w-full rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-50 disabled:text-zinc-400"
                    >
                      {alreadyExists ? 'Budget already set' : 'Review & Apply Budget'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-3 text-[11px] text-zinc-400">
            {aiSuggestions.disclaimer} (Model: {aiSuggestions.model})
          </p>
        </div>
      )}

      {/* Budgets List */}
      {loading ? (
        <div className="fintara-card flex items-center justify-center py-16 text-sm text-zinc-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
          Loading monthly budgets...
        </div>
      ) : filteredBudgets.length === 0 ? (
        budgets.length > 0 && statusFilter !== 'all' ? (
          <div className="fintara-card p-12 text-center">
            <span
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                statusFilter === 'paused'
                  ? 'bg-zinc-100 text-zinc-600'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {statusFilter === 'paused' ? (
                <PauseCircle className="h-5 w-5" />
              ) : (
                <PlayCircle className="h-5 w-5" />
              )}
            </span>
            <h2 className="mt-4 text-base font-semibold text-zinc-900">
              {statusFilter === 'paused'
                ? `No paused budgets for ${periodLabel}`
                : `No active budgets for ${periodLabel}`}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-500">
              {statusFilter === 'paused'
                ? 'All your budgets for this period are currently active. You can pause any budget from its card actions.'
                : 'All your budgets for this period are currently paused. Resume a budget or view all budgets to manage them.'}
            </p>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-forest-hover"
            >
              View All Budgets
            </button>
          </div>
        ) : (
          <div className="fintara-card p-12 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Wallet className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-zinc-900">
              No budgets found for {periodLabel}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-500">
              Create an overall monthly spending cap or per-category budget to get real-time 80% and 100% alerts.
            </p>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-forest-hover"
            >
              <Plus className="h-4 w-4" />
              Create Your First Budget
            </button>
          </div>
        )
      ) : (
        <div className="space-y-4">
          {/* Featured Overall Monthly Cap Card */}
          {overallBudget && (
            <BudgetCard
              budget={overallBudget}
              currency={currency}
              featured
              busy={busyId === overallBudget._id}
              onEdit={() => openEditModal(overallBudget)}
              onToggleActive={() => void handleToggleActive(overallBudget)}
              onDelete={() => void handleDelete(overallBudget)}
            />
          )}

          {/* Category Budgets Grid */}
          {categoryBudgets.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {categoryBudgets.map((budget) => (
                <BudgetCard
                  key={budget._id}
                  budget={budget}
                  currency={currency}
                  busy={busyId === budget._id}
                  onEdit={() => openEditModal(budget)}
                  onToggleActive={() => void handleToggleActive(budget)}
                  onDelete={() => void handleDelete(budget)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Threshold Alert History */}
      <div className="fintara-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <BellRing className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-zinc-900">
                Threshold Alert History
              </h2>
              <p className="text-xs text-zinc-500">
                Deduplicated alert events logged when spending crossed budget thresholds in {periodLabel}.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700 tabular-nums">
            {alerts.length} {alerts.length === 1 ? 'alert' : 'alerts'}
          </span>
        </div>

        {alerts.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-6 text-center text-xs text-zinc-500">
            No budget thresholds have been crossed in {periodLabel}.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-zinc-100">
            {alerts.map((alert) => {
              const label = alert.categoryId?.name || 'Overall Monthly Limit';
              return (
                <div
                  key={alert._id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: alert.categoryId?.color || '#022c22',
                      }}
                    />
                    <div>
                      <p className="font-semibold text-zinc-900">
                        {label}{' '}
                        <span
                          className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            alert.threshold >= 100
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {alert.threshold}% threshold
                        </span>
                      </p>
                      <p className="mt-0.5 text-zinc-500 tabular-nums">
                        Spent {formatCurrency(alert.spentAmount, currency)} of{' '}
                        {formatCurrency(alert.limitAmount, currency)} (
                        {formatPercent(alert.percentageUsed)})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                    {alert.notifiedViaSocket && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                        <Radio className="h-3 w-3" />
                        Live
                      </span>
                    )}
                    {alert.notifiedViaEmail && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700">
                        <Mail className="h-3 w-3" />
                        Email
                      </span>
                    )}
                    <span>{formatShortDate(alert.createdAt)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <BudgetModal
        open={modalOpen}
        editingBudget={editingBudget}
        prefill={modalPrefill}
        defaultMonth={month}
        defaultYear={year}
        expenseCategories={expenseCategories}
        currency={currency}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  );
}

function BudgetCard({
  budget,
  currency,
  featured = false,
  busy,
  onEdit,
  onToggleActive,
  onDelete,
}: {
  budget: Budget;
  currency: string;
  featured?: boolean;
  busy: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}) {
  const label = budget.categoryId?.name || 'Overall Monthly Spending Limit';
  const clampedWidth = Math.min(100, Math.max(0, budget.percentageUsed));
  const overAmount = budget.spentAmount - budget.limitAmount;

  return (
    <div
      className={`group fintara-card fintara-card-interactive fintara-fade-slide p-5 ${
        featured ? 'border-emerald-200 bg-mint-surface/70' : ''
      } ${!budget.isActive ? 'opacity-75' : ''}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: budget.categoryId?.color || '#022c22' }}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-zinc-900">{label}</h3>
              <StatusBadge budget={budget} />
            </div>
            <p className="text-xs text-zinc-500">
              {budget.categoryId === null
                ? 'Tracks total expenses across all categories'
                : 'Category expense limit'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={busy}
            onClick={onToggleActive}
            title={budget.isActive ? 'Pause budget' : 'Resume budget'}
            className="rounded-full p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50"
          >
            {budget.isActive ? (
              <PauseCircle className="h-4 w-4" />
            ) : (
              <PlayCircle className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onEdit}
            title="Edit budget"
            className="rounded-full p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            title="Delete budget"
            className="rounded-full p-1.5 text-zinc-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Amounts + Progress Bar */}
      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-bold text-zinc-900 tabular-nums">
            {formatCurrency(budget.spentAmount, currency)}{' '}
            <span className="font-normal text-zinc-500">
              / {formatCurrency(budget.limitAmount, currency)}
            </span>
          </span>
          <span className="text-xs font-semibold text-zinc-700 tabular-nums">
            {formatPercent(budget.percentageUsed)}
          </span>
        </div>

        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${getProgressBarColor(
              budget
            )}`}
            style={{ width: `${clampedWidth}%` }}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span
            className={`font-medium tabular-nums ${
              overAmount > 0 ? 'text-rose-600' : 'text-emerald-800'
            }`}
          >
            {overAmount > 0
              ? `Over limit by ${formatCurrency(overAmount, currency)}`
              : `${formatCurrency(budget.remainingAmount, currency)} remaining`}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {budget.alertThresholds.map((t) => {
              const triggered = budget.triggeredThresholds.includes(t);
              return (
                <span
                  key={t}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    triggered
                      ? t >= 100
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                      : 'bg-zinc-100 text-zinc-500'
                  }`}
                  title={triggered ? `${t}% threshold reached` : `Alerts at ${t}%`}
                >
                  {t}%{triggered ? ' ✓' : ''}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
