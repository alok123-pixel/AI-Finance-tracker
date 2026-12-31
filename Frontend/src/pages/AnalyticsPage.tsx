import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Loader2,
  Mail,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  detectSpendingAnomalies,
  type SpendingAnomaliesResult,
} from '../api/ai.api';
import {
  fetchAnalyticsOverview,
  fetchCategoryDistribution,
  fetchMonthlyTrends,
  sendMonthlySummaryEmailNow,
} from '../api/analytics.api';
import { ApiError } from '../api/client';
import { FormAlert } from '../components/common/FormAlert';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import type {
  AnalyticsOverview,
  CategoryDistributionItem,
  MonthlyTrendItem,
  TransactionType,
} from '../types/api.types';
import { getCached, setCached } from '../utils/apiCache';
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

function AnalyticsTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number }>;
  label?: string;
  currency: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-forest px-3.5 py-2.5 text-xs text-white shadow-lg">
      {label && <p className="font-semibold text-emerald-200">{label}</p>}
      <div className="mt-1 space-y-0.5">
        {payload.map((entry, idx) => (
          <p
            key={idx}
            className="flex items-center justify-between gap-4 tabular-nums"
          >
            <span className="text-zinc-200">{entry.name}:</span>
            <span className="font-bold">
              {formatCurrency(Number(entry.value || 0), currency)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

function DeltaPill({ value }: { value: number | null }) {
  if (value === null) {
    return <span className="text-[11px] text-zinc-400">—</span>;
  }
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        positive
          ? 'bg-emerald-50 text-emerald-700'
          : 'bg-rose-50 text-rose-700'
      }`}
    >
      {positive ? (
        <ArrowUpRight className="h-3 w-3" />
      ) : (
        <ArrowDownRight className="h-3 w-3" />
      )}
      {positive ? '+' : ''}
      {value.toFixed(1)}%
    </span>
  );
}

function SeverityBadge({ severity }: { severity: 'low' | 'medium' | 'high' }) {
  const styles =
    severity === 'high'
      ? 'bg-rose-50 text-rose-700'
      : severity === 'medium'
        ? 'bg-amber-50 text-amber-700'
        : 'bg-emerald-50 text-emerald-700';
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${styles}`}
    >
      {severity}
    </span>
  );
}

export function AnalyticsPage() {
  const { user } = useAuth();
  const { dashboardRefresh } = useSocket();
  const currency = user?.currency || 'USD';

  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(currentYear);
  const [trendRange, setTrendRange] = useState<'6' | '12' | 'year'>('6');
  const [distType, setDistType] = useState<TransactionType>('expense');
  const [useCustomRange, setUseCustomRange] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [distribution, setDistribution] = useState<CategoryDistributionItem[]>([]);
  const [distGrandTotal, setDistGrandTotal] = useState(0);
  const [trends, setTrends] = useState<MonthlyTrendItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [emailSending, setEmailSending] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Anomaly scan state
  const [anomalyLoading, setAnomalyLoading] = useState(false);
  const [anomalyError, setAnomalyError] = useState('');
  const [anomalyResult, setAnomalyResult] =
    useState<SpendingAnomaliesResult | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (useCustomRange && startDate && endDate && startDate > endDate) {
      setErrorMsg('Start date cannot be after end date.');
      setLoading(false);
      return;
    }

    const cacheKey = `analytics:${month}-${year}:${trendRange}:${distType}:${useCustomRange ? `${startDate}-${endDate}` : 'period'}`;
    const cached = getCached<{
      overview: AnalyticsOverview;
      distribution: CategoryDistributionItem[];
      distGrandTotal: number;
      trends: MonthlyTrendItem[];
    }>(cacheKey);

    if (cached) {
      setOverview(cached.overview);
      setDistribution(cached.distribution);
      setDistGrandTotal(cached.distGrandTotal);
      setTrends(cached.trends);
      setLoading(false);
    }

    try {
      setErrorMsg('');
      const [ovRes, distRes, trendRes] = await Promise.all([
        fetchAnalyticsOverview({ month, year }),
        fetchCategoryDistribution(
          useCustomRange && (startDate || endDate)
            ? {
                type: distType,
                ...(startDate ? { startDate } : {}),
                ...(endDate ? { endDate } : {}),
              }
            : { type: distType, month, year }
        ),
        fetchMonthlyTrends(
          trendRange === 'year'
            ? { year }
            : { months: Number(trendRange) }
        ),
      ]);

      const payload = {
        overview: ovRes.data,
        distribution: distRes.data.items,
        distGrandTotal: distRes.data.grandTotal,
        trends: trendRes.data.trends,
      };
      setOverview(payload.overview);
      setDistribution(payload.distribution);
      setDistGrandTotal(payload.distGrandTotal);
      setTrends(payload.trends);
      setCached(cacheKey, payload, 60_000);
    } catch (err) {
      if (!cached) {
        setErrorMsg(
          err instanceof ApiError ? err.message : 'Unable to load analytics data.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [month, year, trendRange, distType, useCustomRange, startDate, endDate]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics, dashboardRefresh.count]);

  const handleSendSummaryEmail = async () => {
    setEmailSending(true);
    setEmailFeedback(null);
    try {
      const res = await sendMonthlySummaryEmailNow({ month, year });
      setEmailFeedback({
        type: res.data.emailSent ? 'success' : 'error',
        message:
          res.message ||
          (res.data.emailSent
            ? `Monthly summary sent for ${res.data.period.label}.`
            : 'Summary generated, but email delivery failed.'),
      });
    } catch (err) {
      setEmailFeedback({
        type: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Failed to send monthly summary email.',
      });
    } finally {
      setEmailSending(false);
    }
  };

  const handleScanAnomalies = async () => {
    setAnomalyLoading(true);
    setAnomalyError('');
    try {
      const res = await detectSpendingAnomalies({ month, year });
      setAnomalyResult(res.data);
    } catch (err) {
      setAnomalyError(
        err instanceof ApiError
          ? err.message
          : 'Unable to run anomaly detection.'
      );
    } finally {
      setAnomalyLoading(false);
    }
  };

  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);
  const periodLabel = `${MONTH_OPTIONS[month - 1]} ${year}`;
  const monthly = overview?.monthlySummary;
  const yearly = overview?.yearlySummary;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Financial{' '}
            <span className="font-serif-italic text-emerald-950">Analytics</span>{' '}
            & Reports
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Monthly &amp; year-to-date cashflow breakdown, category shares, MoM trends, and anomaly scans.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSendSummaryEmail()}
          disabled={emailSending}
          className="inline-flex items-center gap-2 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-hover disabled:opacity-60"
        >
          {emailSending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Mail className="h-3.5 w-3.5" />
          )}
          Email {MONTH_OPTIONS[month - 1]} Summary
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="fintara-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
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

            <select
              value={trendRange}
              onChange={(e) =>
                setTrendRange(e.target.value as '6' | '12' | 'year')
              }
              aria-label="Select trend window"
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none focus:border-emerald-500"
            >
              <option value="6">Trailing 6 Months</option>
              <option value="12">Trailing 12 Months</option>
              <option value="year">Full Year ({year})</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative grid grid-cols-2 rounded-full border border-zinc-200/90 bg-zinc-100/80 p-1">
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full bg-white shadow-sm ring-1 ring-zinc-200/70 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  distType === 'income' ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              {(['expense', 'income'] as const).map((t) => {
                const active = distType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDistType(t)}
                    className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors duration-200 ${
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

            <button
              type="button"
              onClick={() => setUseCustomRange((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                useCustomRange
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Custom Range
            </button>
          </div>
        </div>

        {useCustomRange && (
          <div className="flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-3 text-xs">
            <span className="font-semibold text-zinc-600">
              Distribution Date Range:
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs text-zinc-800 outline-none focus:border-emerald-500"
            />
            <span className="text-zinc-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs text-zinc-800 outline-none focus:border-emerald-500"
            />
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="text-xs font-semibold text-zinc-500 underline hover:text-zinc-800"
              >
                Reset dates
              </button>
            )}
          </div>
        )}
      </div>

      {errorMsg && <FormAlert type="error" message={errorMsg} />}
      {emailFeedback && (
        <FormAlert type={emailFeedback.type} message={emailFeedback.message} />
      )}

      {loading ? (
        <div className="fintara-card flex items-center justify-center py-16 text-sm text-zinc-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
          Computing financial analytics...
        </div>
      ) : (
        <>
          {/* Monthly KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="fintara-card fintara-card-interactive fintara-fade-slide p-5">
              <span className="text-xs font-medium text-zinc-500">
                {periodLabel} Income
              </span>
              <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
                {formatCurrency(monthly?.totalIncome ?? 0, currency)}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                YTD: {formatCurrency(yearly?.totalIncome ?? 0, currency)}
              </p>
            </div>

            <div className="fintara-card fintara-card-interactive fintara-fade-slide p-5">
              <span className="text-xs font-medium text-zinc-500">
                {periodLabel} Expense
              </span>
              <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
                {formatCurrency(monthly?.totalExpense ?? 0, currency)}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                YTD: {formatCurrency(yearly?.totalExpense ?? 0, currency)}
              </p>
            </div>

            <div className="fintara-card fintara-card-interactive fintara-fade-slide p-5">
              <span className="text-xs font-medium text-zinc-500">
                Net Cashflow ({MONTH_OPTIONS[month - 1]})
              </span>
              <p
                className={`mt-2 text-2xl font-bold tabular-nums ${
                  (monthly?.netSavings ?? 0) >= 0
                    ? 'text-emerald-800'
                    : 'text-rose-600'
                }`}
              >
                {formatCurrency(monthly?.netSavings ?? 0, currency)}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                YTD Net: {formatCurrency(yearly?.netSavings ?? 0, currency)}
              </p>
            </div>

            <div className="fintara-card fintara-card-interactive fintara-fade-slide border-emerald-200 bg-mint-surface/70 p-5">
              <span className="text-xs font-medium text-emerald-900">
                Savings Rate ({MONTH_OPTIONS[month - 1]})
              </span>
              <p className="mt-2 text-2xl font-bold text-forest tabular-nums">
                {formatPercent(monthly?.savingsRate ?? 0)}
              </p>
              <p className="mt-1 text-xs text-emerald-800/80">
                {monthly?.transactionCount ?? 0} txns this month &bull;{' '}
                {formatPercent(yearly?.savingsRate ?? 0)} YTD
              </p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Monthly Cashflow & Net Trend */}
            <div className="fintara-card fintara-card-interactive fintara-fade-slide p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    Income vs Expense &amp; Net Savings
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {trendRange === 'year'
                      ? `Monthly trajectory across ${year}`
                      : `Trailing ${trendRange}-month financial performance`}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-medium text-zinc-600">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-brand" />
                    Income
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                    Expense
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-forest" />
                    Net
                  </span>
                </div>
              </div>

              <div className="mt-5 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={trends}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#e4e4e7"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#71717a' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#71717a' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={<AnalyticsTooltip currency={currency} />}
                    />
                    <Bar
                      dataKey="totalIncome"
                      name="Income"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="totalExpense"
                      name="Expense"
                      fill="#fb7185"
                      radius={[6, 6, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="netSavings"
                      name="Net Savings"
                      stroke="#022c22"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#022c22' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category Distribution */}
            <div className="fintara-card fintara-card-interactive fintara-fade-slide p-6 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold capitalize text-zinc-900">
                    {distType} by Category
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Total:{' '}
                    <span className="font-semibold text-zinc-800 tabular-nums">
                      {formatCurrency(distGrandTotal, currency)}
                    </span>
                  </p>
                </div>
              </div>

              {distribution.length === 0 ? (
                <div className="flex h-72 items-center justify-center text-xs text-zinc-500">
                  No {distType} transactions recorded in this window.
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={distribution}
                          dataKey="total"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={2}
                        >
                          {distribution.map((item) => (
                            <Cell
                              key={item.categoryId}
                              fill={item.color || '#10b981'}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          content={<AnalyticsTooltip currency={currency} />}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="max-h-40 space-y-2.5 overflow-y-auto pr-1">
                    {distribution.map((item) => (
                      <div key={item.categoryId} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 font-medium text-zinc-800">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: item.color || '#10b981' }}
                            />
                            {item.name}
                            <span className="text-[11px] text-zinc-400">
                              ({item.count})
                            </span>
                          </span>
                          <span className="font-semibold text-zinc-900 tabular-nums">
                            {formatCurrency(item.total, currency)}{' '}
                            <span className="text-[11px] font-normal text-zinc-500">
                              ({formatPercent(item.percentage)})
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, item.percentage)}%`,
                              backgroundColor: item.color || '#10b981',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Month-over-Month Comparison Table */}
          <div className="fintara-card p-6">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <TrendingUp className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  Month-over-Month Performance
                </h2>
                <p className="text-xs text-zinc-500">
                  Percentage growth and net savings shifts compared to each preceding month.
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <th className="pb-2.5">Period</th>
                    <th className="pb-2.5">Income</th>
                    <th className="pb-2.5">MoM Income</th>
                    <th className="pb-2.5">Expense</th>
                    <th className="pb-2.5">MoM Expense</th>
                    <th className="pb-2.5">Net Savings</th>
                    <th className="pb-2.5 text-right">Txns</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {trends.map((row) => (
                    <tr key={`${row.year}-${row.month}`} className="hover:bg-zinc-50/70">
                      <td className="py-3 font-semibold text-zinc-900">
                        {row.label}
                      </td>
                      <td className="py-3 font-medium text-emerald-800 tabular-nums">
                        {formatCurrency(row.totalIncome, currency)}
                      </td>
                      <td className="py-3">
                        <DeltaPill value={row.momIncomeChangePct} />
                      </td>
                      <td className="py-3 font-medium text-zinc-800 tabular-nums">
                        {formatCurrency(row.totalExpense, currency)}
                      </td>
                      <td className="py-3">
                        <DeltaPill value={row.momExpenseChangePct} />
                      </td>
                      <td
                        className={`py-3 font-bold tabular-nums ${
                          row.netSavings >= 0 ? 'text-forest' : 'text-rose-600'
                        }`}
                      >
                        {formatCurrency(row.netSavings, currency)}
                      </td>
                      <td className="py-3 text-right text-zinc-500 tabular-nums">
                        {row.transactionCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Statistical Anomaly & Spike Scanner */}
          <div className="fintara-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <Activity className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-zinc-900">
                    Spending Anomaly Detector
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Compares {periodLabel} expenses and category totals against your trailing 3-month baseline.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleScanAnomalies()}
                disabled={anomalyLoading}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-60"
              >
                {anomalyLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                )}
                Scan {MONTH_OPTIONS[month - 1]} Anomalies
              </button>
            </div>

            {anomalyError && (
              <div className="mt-4">
                <FormAlert type="error" message={anomalyError} />
              </div>
            )}

            {anomalyResult && (
              <div className="mt-5 space-y-4 border-t border-zinc-100 pt-4">
                <div className="rounded-xl border border-emerald-100 bg-mint-surface/70 p-4">
                  <p className="text-xs font-semibold text-emerald-900">
                    Summary ({anomalyResult.detectedMetrics.totalExpensesEvaluated} expenses evaluated for {anomalyResult.period})
                  </p>
                  <p className="mt-1 text-sm text-zinc-700">
                    {anomalyResult.analysis.summary}
                  </p>
                </div>

                {anomalyResult.analysis.findings.length > 0 && (
                  <div className="grid gap-3 md:grid-cols-2">
                    {anomalyResult.analysis.findings.map((finding, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-zinc-200 bg-white p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold text-zinc-900">
                            {finding.title}
                          </h3>
                          <SeverityBadge severity={finding.severity} />
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                          {finding.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {anomalyResult.detectedMetrics.categorySpikes.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Flagged Category Spikes
                    </h3>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {anomalyResult.detectedMetrics.categorySpikes.map((spike) => (
                        <div
                          key={spike.categoryName}
                          className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-semibold text-zinc-900">
                            <span className="flex items-center gap-1.5">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                              {spike.categoryName}
                            </span>
                            <span className="text-amber-800">{spike.multiplier}x avg</span>
                          </div>
                          <p className="mt-1 text-zinc-600 tabular-nums">
                            Now {formatCurrency(spike.currentMonthTotal, currency)} vs{' '}
                            {formatCurrency(spike.trailingMonthlyAverage, currency)} avg
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {anomalyResult.detectedMetrics.transactionOutliers.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Outlier Transactions
                    </h3>
                    <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                      {anomalyResult.detectedMetrics.transactionOutliers.map((tx) => (
                        <div
                          key={tx.transactionId}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-zinc-900">
                              {tx.description || tx.categoryName}{' '}
                              <span className="ml-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                                {tx.multiplier}x category avg
                              </span>
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {tx.categoryName} &bull; {formatShortDate(tx.date)}
                            </p>
                          </div>
                          <span className="font-bold text-zinc-900 tabular-nums">
                            {formatCurrency(tx.amount, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-zinc-400">
                  {anomalyResult.disclaimer}
                  {anomalyResult.model ? ` (Model: ${anomalyResult.model})` : ''}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
