import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lightbulb,
  Loader2,
  PiggyBank,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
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

  const runMonthlySummary = async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const res = await fetchMonthlySummaryInsight({ month, year });
      setSummaryData(res.data);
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
            aria-label="Insights year"
            className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none focus:border-emerald-500"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2x2 AI Insights Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Monthly Financial Summary Narrative */}
        <section className="fintara-card flex flex-col justify-between p-6">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <FileText className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    Monthly Financial Narrative
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Executive recap, highlights, and key watchouts for {periodLabel}.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void runMonthlySummary()}
                disabled={summaryLoading}
                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
              >
                {summaryLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                )}
                Generate
              </button>
            </div>

            {summaryError && (
              <div className="mt-4">
                <FormAlert type="error" message={summaryError} />
              </div>
            )}

            {summaryData && (
              <div className="mt-5 space-y-4 border-t border-zinc-100 pt-4">
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-mint-surface p-3 text-center">
                  <div>
                    <p className="text-[10px] font-medium text-zinc-500">Income</p>
                    <p className="text-xs font-bold text-emerald-800 tabular-nums">
                      {formatCurrency(summaryData.verifiedMetrics.totalIncome, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-zinc-500">Expense</p>
                    <p className="text-xs font-bold text-zinc-900 tabular-nums">
                      {formatCurrency(summaryData.verifiedMetrics.totalExpense, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-zinc-500">Savings</p>
                    <p className="text-xs font-bold text-forest tabular-nums">
                      {formatPercent(summaryData.verifiedMetrics.savingsRate)}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-forest">
                    {summaryData.narrative.headline}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                    {summaryData.narrative.summary}
                  </p>
                </div>

                {summaryData.narrative.highlights.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                      Highlights
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-zinc-700">
                      {summaryData.narrative.highlights.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {summaryData.narrative.watchouts.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                      Watchouts
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-zinc-700">
                      {summaryData.narrative.watchouts.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-[11px] text-zinc-400">
                  {summaryData.disclaimer} (Model: {summaryData.model})
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 2. Spending Habit Insights */}
        <section className="fintara-card flex flex-col justify-between p-6">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <Lightbulb className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    Spending Habit Insights
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Behavioral patterns and practical savings recommendations.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void runSpendingHabits()}
                disabled={habitsLoading}
                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
              >
                {habitsLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                )}
                Analyze
              </button>
            </div>

            {habitsError && (
              <div className="mt-4">
                <FormAlert type="error" message={habitsError} />
              </div>
            )}

            {habitsData && (
              <div className="mt-5 space-y-4 border-t border-zinc-100 pt-4">
                <p className="rounded-xl bg-mint-surface p-3.5 text-xs leading-relaxed text-zinc-700">
                  {habitsData.insights.habitSummary}
                </p>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Observed Patterns
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-zinc-700">
                    {habitsData.insights.patterns.map((p, i) => (
                      <li key={i} className="rounded-lg bg-zinc-50 px-3 py-2">
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                    Actionable Tips
                  </p>
                  <ul className="mt-1.5 space-y-1.5 text-xs text-zinc-700">
                    {habitsData.insights.actionableTips.map((tip, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 rounded-lg border border-emerald-100 bg-emerald-50/40 px-3 py-2"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="text-[11px] text-zinc-400">
                  {habitsData.disclaimer} (Model: {habitsData.model})
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 3. Budget Optimization Tips */}
        <section className="fintara-card flex flex-col justify-between p-6">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <PiggyBank className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    Budget Optimization Suggestions
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Recommended monthly caps based on your recent spending history.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={lookbackMonths}
                  onChange={(e) => setLookbackMonths(Number(e.target.value))}
                  aria-label="Lookback months"
                  className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 outline-none"
                >
                  <option value={3}>3m history</option>
                  <option value={6}>6m history</option>
                </select>
                <button
                  type="button"
                  onClick={() => void runBudgetSuggestions()}
                  disabled={budgetLoading}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
                >
                  {budgetLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                  )}
                  Suggest
                </button>
              </div>
            </div>

            {budgetError && (
              <div className="mt-4">
                <FormAlert type="error" message={budgetError} />
              </div>
            )}

            {budgetData && (
              <div className="mt-5 space-y-3 border-t border-zinc-100 pt-4">
                <p className="text-xs leading-relaxed text-zinc-700">
                  {budgetData.rationale}
                </p>

                {budgetData.suggestions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-zinc-200 p-4 text-center text-xs text-zinc-500">
                    No category recommendations returned yet. Add a few more expenses first.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {budgetData.suggestions.map((s) => {
                      const appliedStatus = appliedCategoryIds[s.categoryId];
                      return (
                        <div
                          key={s.categoryId}
                          className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-zinc-900">
                              {s.categoryName}
                            </span>
                            <span className="font-bold text-forest tabular-nums">
                              {formatCurrency(s.suggestedLimit, currency)}
                            </span>
                          </div>
                          <p className="mt-1 text-zinc-600">{s.reason}</p>
                          <div className="mt-2.5 flex items-center justify-between gap-2">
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
          </div>
        </section>

        {/* 4. Anomaly Explanation Scanner */}
        <section className="fintara-card flex flex-col justify-between p-6">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <Activity className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    Anomaly Explanation Scanner
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Flags unusual single transactions and category spending spikes.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void runAnomalyScan()}
                disabled={anomalyLoading}
                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
              >
                {anomalyLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                )}
                Scan
              </button>
            </div>

            {anomalyError && (
              <div className="mt-4">
                <FormAlert type="error" message={anomalyError} />
              </div>
            )}

            {anomalyData && (
              <div className="mt-5 space-y-3 border-t border-zinc-100 pt-4">
                <p className="rounded-xl bg-mint-surface p-3.5 text-xs leading-relaxed text-zinc-700">
                  {anomalyData.analysis.summary}
                </p>

                {anomalyData.analysis.findings.map((finding, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-zinc-200 bg-white p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-900">
                        {finding.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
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
                    <p className="mt-1 text-zinc-600">{finding.explanation}</p>
                  </div>
                ))}

                {anomalyData.detectedMetrics.transactionOutliers.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Flagged Outlier Transactions
                    </p>
                    {anomalyData.detectedMetrics.transactionOutliers.map((tx) => (
                      <div
                        key={tx.transactionId}
                        className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2 text-xs"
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
                )}

                <p className="text-[11px] text-zinc-400">
                  {anomalyData.disclaimer}
                  {anomalyData.model ? ` (Model: ${anomalyData.model})` : ''}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
