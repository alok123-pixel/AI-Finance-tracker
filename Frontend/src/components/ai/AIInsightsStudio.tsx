import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Lightbulb,
  Loader2,
  PiggyBank,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  detectSpendingAnomalies,
  fetchMonthlySummaryInsight,
  fetchSpendingHabitInsights,
  suggestBudgetsFromHistory,
  type BudgetSuggestionsResult,
  type MonthlySummaryInsightResult,
  type SpendingAnomaliesResult,
  type SpendingHabitInsightsResult,
} from '../../api/ai.api';
import { createBudget } from '../../api/budgets.api';
import { ApiError } from '../../api/client';
import { getCached, setCached } from '../../utils/apiCache';
import { formatCurrency, formatPercent, formatShortDate } from '../../utils/formatters';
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

type InsightToolId = 'narrative' | 'habits' | 'budgets' | 'anomalies';

interface AIInsightsStudioProps {
  currency: string;
  onUsageChanged: () => void;
}

export function AIInsightsStudio({
  currency,
  onUsageChanged,
}: AIInsightsStudioProps) {
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(currentYear);
  const [activeTool, setActiveTool] = useState<InsightToolId>('narrative');

  // 1. Monthly Summary
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [summaryData, setSummaryData] =
    useState<MonthlySummaryInsightResult | null>(null);

  // 2. Spending Habits
  const [habitsLoading, setHabitsLoading] = useState(false);
  const [habitsError, setHabitsError] = useState('');
  const [habitsData, setHabitsData] =
    useState<SpendingHabitInsightsResult | null>(null);

  // 3. Budget Suggestions
  const [lookbackMonths, setLookbackMonths] = useState<number>(3);
  const [budgetLoading, setBudgetLoading] = useState(false);
  const [budgetError, setBudgetError] = useState('');
  const [budgetData, setBudgetData] =
    useState<BudgetSuggestionsResult | null>(null);
  const [appliedCategoryIds, setAppliedCategoryIds] = useState<Record<string, string>>({});
  const [applyingCatId, setApplyingCatId] = useState<string | null>(null);

  // 4. Anomaly Scanner
  const [anomalyLoading, setAnomalyLoading] = useState(false);
  const [anomalyError, setAnomalyError] = useState('');
  const [anomalyData, setAnomalyData] =
    useState<SpendingAnomaliesResult | null>(null);

  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);
  const periodLabel = `${MONTH_OPTIONS[month - 1]} ${year}`;
  const AI_CACHE_TTL_MS = 10 * 60_000;

  // Restore cached reports when switching periods or returning to Insights Studio
  useEffect(() => {
    setSummaryData(
      getCached<MonthlySummaryInsightResult>(`ai:narrative:${month}-${year}`)
    );
    setSummaryError('');
    setHabitsData(
      getCached<SpendingHabitInsightsResult>(`ai:habits:${month}-${year}`)
    );
    setHabitsError('');
    setAnomalyData(
      getCached<SpendingAnomaliesResult>(`ai:anomalies:${month}-${year}`)
    );
    setAnomalyError('');
  }, [month, year]);

  useEffect(() => {
    setBudgetData(
      getCached<BudgetSuggestionsResult>(
        `ai:budgets:${month}-${year}:${lookbackMonths}`
      )
    );
    setBudgetError('');
    setAppliedCategoryIds({});
  }, [month, year, lookbackMonths]);

  const runMonthlySummary = async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const res = await fetchMonthlySummaryInsight({ month, year });
      setSummaryData(res.data);
      setCached(`ai:narrative:${month}-${year}`, res.data, AI_CACHE_TTL_MS);
      onUsageChanged();
    } catch (err) {
      setSummaryError(
        err instanceof ApiError
          ? err.message
          : 'Unable to generate monthly narrative.'
      );
    } finally {
      setSummaryLoading(false);
    }
  };

  const runSpendingHabits = async () => {
    setHabitsLoading(true);
    setHabitsError('');
    try {
      const res = await fetchSpendingHabitInsights({ month, year });
      setHabitsData(res.data);
      setCached(`ai:habits:${month}-${year}`, res.data, AI_CACHE_TTL_MS);
      onUsageChanged();
    } catch (err) {
      setHabitsError(
        err instanceof ApiError
          ? err.message
          : 'Unable to generate spending insights.'
      );
    } finally {
      setHabitsLoading(false);
    }
  };

  const runBudgetSuggestions = async () => {
    setBudgetLoading(true);
    setBudgetError('');
    setAppliedCategoryIds({});
    try {
      const res = await suggestBudgetsFromHistory({
        month,
        year,
        lookbackMonths,
      });
      setBudgetData(res.data);
      setCached(
        `ai:budgets:${month}-${year}:${lookbackMonths}`,
        res.data,
        AI_CACHE_TTL_MS
      );
      onUsageChanged();
    } catch (err) {
      setBudgetError(
        err instanceof ApiError
          ? err.message
          : 'Unable to generate budget optimization suggestions.'
      );
    } finally {
      setBudgetLoading(false);
    }
  };

  const handleApplySuggestedBudget = async (
    categoryId: string,
    categoryName: string,
    limitAmount: number
  ) => {
    setApplyingCatId(categoryId);
    setBudgetError('');
    try {
      await createBudget({
        categoryId,
        month,
        year,
        limitAmount,
        alertThresholds: [80, 100],
        isActive: true,
      });
      setAppliedCategoryIds((prev) => ({
        ...prev,
        [categoryId]: `Budget created for ${categoryName}`,
      }));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setAppliedCategoryIds((prev) => ({
          ...prev,
          [categoryId]: `Already exists for ${periodLabel}`,
        }));
      } else {
        setBudgetError(
          err instanceof ApiError
            ? err.message
            : 'Unable to apply suggested budget.'
        );
      }
    } finally {
      setApplyingCatId(null);
    }
  };

  const runAnomalyScan = async () => {
    setAnomalyLoading(true);
    setAnomalyError('');
    try {
      const res = await detectSpendingAnomalies({ month, year });
      setAnomalyData(res.data);
      setCached(`ai:anomalies:${month}-${year}`, res.data, AI_CACHE_TTL_MS);
      onUsageChanged();
    } catch (err) {
      setAnomalyError(
        err instanceof ApiError
          ? err.message
          : 'Unable to scan spending anomalies.'
      );
    } finally {
      setAnomalyLoading(false);
    }
  };

  const tools: Array<{
    id: InsightToolId;
    title: string;
    shortDesc: string;
    fullDesc: string;
    icon: typeof FileText;
    ctaLabel: string;
    loading: boolean;
    hasData: boolean;
    error: string;
    onRun: () => void;
  }> = [
    {
      id: 'narrative',
      title: 'Monthly Financial Narrative',
      shortDesc: `Executive recap & watchouts`,
      fullDesc: `Executive recap, highlights, and key watchouts for ${periodLabel}.`,
      icon: FileText,
      ctaLabel: summaryData ? 'Regenerate' : 'Generate',
      loading: summaryLoading,
      hasData: Boolean(summaryData),
      error: summaryError,
      onRun: () => void runMonthlySummary(),
    },
    {
      id: 'habits',
      title: 'Spending Habit Insights',
      shortDesc: 'Behavioral patterns & tips',
      fullDesc: 'Behavioral patterns and practical savings recommendations.',
      icon: Lightbulb,
      ctaLabel: habitsData ? 'Re-analyze' : 'Analyze',
      loading: habitsLoading,
      hasData: Boolean(habitsData),
      error: habitsError,
      onRun: () => void runSpendingHabits(),
    },
    {
      id: 'budgets',
      title: 'Budget Optimization Suggestions',
      shortDesc: 'Smart monthly cap targets',
      fullDesc: 'Recommended monthly caps based on your recent spending history.',
      icon: PiggyBank,
      ctaLabel: budgetData ? 'Refresh' : 'Suggest',
      loading: budgetLoading,
      hasData: Boolean(budgetData),
      error: budgetError,
      onRun: () => void runBudgetSuggestions(),
    },
    {
      id: 'anomalies',
      title: 'Anomaly Explanation Scanner',
      shortDesc: 'Outliers & spending spikes',
      fullDesc: 'Flags unusual single transactions and category spending spikes.',
      icon: Activity,
      ctaLabel: anomalyData ? 'Rescan' : 'Scan',
      loading: anomalyLoading,
      hasData: Boolean(anomalyData),
      error: anomalyError,
      onRun: () => void runAnomalyScan(),
    },
  ];

  const currentTool = tools.find((t) => t.id === activeTool)!;
  const ActiveIcon = currentTool.icon;

  return (
    <div className="space-y-6">
      {/* Shared Period Selector */}
      <div className="fintara-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-xs font-semibold text-zinc-900">
            Analysis Period
          </p>
          <p className="text-[11px] text-zinc-500">
            All structured AI reports run against server-verified metrics for{' '}
            <strong className="text-zinc-800">{periodLabel}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            aria-label="Insights month"
            className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none transition hover:border-zinc-300 focus:border-emerald-500"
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
            aria-label="Insights year"
            className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none transition hover:border-zinc-300 focus:border-emerald-500"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive 4-Card Tool Selector */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tools.map((tool) => {
          const Icon = tool.icon;
          const isSelected = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isSelected
                  ? 'border-emerald-500/60 bg-gradient-to-br from-emerald-50/90 via-white to-mint-surface shadow-[0_14px_30px_-14px_rgba(2,44,34,0.22)] ring-1 ring-emerald-500/30'
                  : 'border-zinc-200/85 bg-white hover:-translate-y-1 hover:border-emerald-300/80 hover:shadow-[0_12px_28px_-12px_rgba(2,44,34,0.16)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-hover:-rotate-3 ${
                      isSelected
                        ? 'bg-forest text-white shadow-sm'
                        : 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  {tool.loading ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Running
                    </span>
                  ) : tool.hasData ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Generated
                    </span>
                  ) : (
                    <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-500">
                      Ready
                    </span>
                  )}
                </div>

                <h2 className="mt-3.5 text-sm font-semibold text-zinc-900">
                  {tool.title}
                </h2>
                <p className="mt-1 text-xs text-zinc-500">{tool.shortDesc}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-zinc-100/90 pt-2.5 text-[11px] font-semibold">
                <span
                  className={
                    isSelected
                      ? 'text-emerald-800'
                      : 'text-zinc-400 transition-colors group-hover:text-emerald-700'
                  }
                >
                  {isSelected ? 'Active view' : 'Open report'}
                </span>
                <ArrowRight
                  className={`h-3.5 w-3.5 transition-transform duration-300 ${
                    isSelected
                      ? 'translate-x-0.5 text-emerald-700'
                      : 'text-zinc-400 group-hover:translate-x-1 group-hover:text-emerald-700'
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Animated Spotlight Report Stage */}
      <section
        key={activeTool}
        className="fintara-card fintara-fade-slide overflow-hidden p-6 sm:p-7"
      >
        {/* Spotlight Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-50 to-mint-surface text-emerald-700 ring-1 ring-emerald-200/60">
              <ActiveIcon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-semibold tracking-tight text-zinc-900">
                {currentTool.title}
              </h3>
              <p className="text-xs text-zinc-500">{currentTool.fullDesc}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTool === 'budgets' && (
              <select
                value={lookbackMonths}
                onChange={(e) => setLookbackMonths(Number(e.target.value))}
                aria-label="Lookback months"
                className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none transition hover:border-zinc-300 focus:border-emerald-500"
              >
                <option value={3}>3m history</option>
                <option value={6}>6m history</option>
              </select>
            )}

            <button
              type="button"
              onClick={currentTool.onRun}
              disabled={currentTool.loading}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-forest-hover hover:shadow-md active:translate-y-0 disabled:pointer-events-none disabled:opacity-60"
            >
              {currentTool.loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : currentTool.hasData ? (
                <RotateCw className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              )}
              {currentTool.ctaLabel}
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {currentTool.error && (
          <div className="mt-5">
            <FormAlert type="error" message={currentTool.error} />
          </div>
        )}

        {/* Loading Shimmer */}
        {currentTool.loading && !currentTool.hasData && (
          <div className="mt-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-2xl bg-zinc-100/80"
                />
              ))}
            </div>
            <div className="h-28 animate-pulse rounded-2xl bg-zinc-100/70" />
          </div>
        )}

        {/* Empty / Prompt State */}
        {!currentTool.loading && !currentTool.hasData && !currentTool.error && (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/40 px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60">
              <ActiveIcon className="h-5 w-5" />
            </span>
            <p className="mt-4 text-sm font-semibold text-zinc-900">
              Ready to run {currentTool.title}
            </p>
            <p className="mt-1 max-w-md text-xs text-zinc-500">
              Click <strong>{currentTool.ctaLabel}</strong> to analyze your server-verified
              transactions and budgets for <strong>{periodLabel}</strong>.
            </p>
          </div>
        )}

        {/* 1. Narrative Content */}
        {activeTool === 'narrative' && summaryData && (
          <div className="fintara-fade-slide mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-mint-surface p-4 text-center transition-transform duration-200 hover:-translate-y-0.5">
                <p className="text-[11px] font-medium text-zinc-500">Income</p>
                <p className="mt-1 text-base font-bold text-emerald-800 tabular-nums">
                  {formatCurrency(summaryData.verifiedMetrics.totalIncome, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-mint-surface p-4 text-center transition-transform duration-200 hover:-translate-y-0.5">
                <p className="text-[11px] font-medium text-zinc-500">Expense</p>
                <p className="mt-1 text-base font-bold text-zinc-900 tabular-nums">
                  {formatCurrency(summaryData.verifiedMetrics.totalExpense, currency)}
                </p>
              </div>
              <div className="rounded-2xl bg-mint-surface p-4 text-center transition-transform duration-200 hover:-translate-y-0.5">
                <p className="text-[11px] font-medium text-zinc-500">Savings Rate</p>
                <p className="mt-1 text-base font-bold text-forest tabular-nums">
                  {formatPercent(summaryData.verifiedMetrics.savingsRate, 1)}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200/70 bg-zinc-50/50 p-4 sm:p-5">
              <h4 className="text-sm font-semibold text-zinc-900">
                {summaryData.narrative.headline}
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                {summaryData.narrative.summary}
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {summaryData.narrative.highlights.length > 0 && (
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/35 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                    Highlights
                  </p>
                  <ul className="mt-2.5 space-y-2 text-xs text-zinc-700">
                    {summaryData.narrative.highlights.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {summaryData.narrative.watchouts.length > 0 && (
                <div className="rounded-2xl border border-amber-100 bg-amber-50/35 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                    Watchouts
                  </p>
                  <ul className="mt-2.5 space-y-2 text-xs text-zinc-700">
                    {summaryData.narrative.watchouts.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <p className="text-[11px] text-zinc-400">
              {summaryData.disclaimer} (Model: {summaryData.model})
            </p>
          </div>
        )}

        {/* 2. Spending Habits Content */}
        {activeTool === 'habits' && habitsData && (
          <div className="fintara-fade-slide mt-6 space-y-5">
            <p className="rounded-2xl bg-mint-surface p-4 text-xs leading-relaxed text-zinc-700">
              {habitsData.insights.habitSummary}
            </p>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Observed Patterns
                </p>
                <ul className="mt-2.5 space-y-2 text-xs text-zinc-700">
                  {habitsData.insights.patterns.map((p, i) => (
                    <li
                      key={i}
                      className="rounded-xl border border-zinc-200/70 bg-zinc-50/80 px-3.5 py-2.5 transition-colors hover:bg-zinc-100/70"
                    >
                      {p}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                  Actionable Tips
                </p>
                <ul className="mt-2.5 space-y-2 text-xs text-zinc-700">
                  {habitsData.insights.actionableTips.map((tip, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/45 px-3.5 py-2.5 transition-colors hover:bg-emerald-50"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-[11px] text-zinc-400">
              {habitsData.disclaimer} (Model: {habitsData.model})
            </p>
          </div>
        )}

        {/* 3. Budget Suggestions Content */}
        {activeTool === 'budgets' && budgetData && (
          <div className="fintara-fade-slide mt-6 space-y-5">
            <p className="rounded-2xl bg-mint-surface p-4 text-xs leading-relaxed text-zinc-700">
              {budgetData.rationale}
            </p>

            {budgetData.suggestions.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
                No category recommendations returned yet. Add a few more expenses first.
              </p>
            ) : (
              <div className="grid gap-3.5 md:grid-cols-2">
                {budgetData.suggestions.map((s) => {
                  const appliedStatus = appliedCategoryIds[s.categoryId];
                  return (
                    <div
                      key={s.categoryId}
                      className="flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-4 text-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-white hover:shadow-sm"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-zinc-900">
                            {s.categoryName}
                          </span>
                          <span className="font-bold text-forest tabular-nums">
                            {formatCurrency(s.suggestedLimit, currency)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-zinc-600">{s.reason}</p>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-zinc-200/60 pt-3">
                        {appliedStatus ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {appliedStatus}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={applyingCatId === s.categoryId}
                            onClick={() =>
                              void handleApplySuggestedBudget(
                                s.categoryId,
                                s.categoryName,
                                s.suggestedLimit
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-semibold text-emerald-900 transition hover:bg-emerald-50 disabled:opacity-50"
                          >
                            {applyingCatId === s.categoryId && (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            )}
                            Confirm &amp; Create Budget
                          </button>
                        )}
                        <Link
                          to="/budgets"
                          className="text-[11px] font-semibold text-zinc-500 underline hover:text-zinc-800"
                        >
                          Open Budgets
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-[11px] text-zinc-400">
              {budgetData.disclaimer} (Model: {budgetData.model})
            </p>
          </div>
        )}

        {/* 4. Anomaly Scanner Content */}
        {activeTool === 'anomalies' && anomalyData && (
          <div className="fintara-fade-slide mt-6 space-y-5">
            <p className="rounded-2xl bg-mint-surface p-4 text-xs leading-relaxed text-zinc-700">
              {anomalyData.analysis.summary}
            </p>

            <div className="grid gap-3.5 md:grid-cols-2">
              {anomalyData.analysis.findings.map((finding, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 text-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-900">
                      {finding.title}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        finding.severity === 'high'
                          ? 'bg-rose-50 text-rose-700'
                          : finding.severity === 'medium'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {finding.severity}
                    </span>
                  </div>
                  <p className="mt-1.5 text-zinc-600">{finding.explanation}</p>
                </div>
              ))}
            </div>

            {anomalyData.detectedMetrics.transactionOutliers.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Flagged Outlier Transactions
                </p>
                <div className="grid gap-2 md:grid-cols-2">
                  {anomalyData.detectedMetrics.transactionOutliers.map((tx) => (
                    <div
                      key={tx.transactionId}
                      className="flex items-center justify-between rounded-xl border border-zinc-200/70 bg-zinc-50 px-3.5 py-2.5 text-xs"
                    >
                      <span>
                        <strong>{tx.description || tx.categoryName}</strong>{' '}
                        <span className="text-zinc-500">
                          ({formatShortDate(tx.date)}, {tx.multiplier}x avg)
                        </span>
                      </span>
                      <span className="font-bold text-zinc-900 tabular-nums">
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-zinc-400">
              {anomalyData.disclaimer}
              {anomalyData.model ? ` (Model: ${anomalyData.model})` : ''}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
