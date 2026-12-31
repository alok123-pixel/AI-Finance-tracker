import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  fetchAnalyticsOverview,
  fetchCategoryDistribution,
  fetchMonthlyTrends,
} from '../api/analytics.api';
import { fetchTransactions } from '../api/transactions.api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import type {
  AnalyticsOverview,
  CategoryDistributionItem,
  MonthlyTrendItem,
  Transaction,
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

function FintaraChartTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  currency: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-forest px-3.5 py-2.5 text-xs text-white shadow-lg">
      <p className="font-semibold text-emerald-200">{label}</p>
      <div className="mt-1 space-y-0.5">
        {payload.map((entry, idx) => (
          <p key={idx} className="flex items-center justify-between gap-4 tabular-nums">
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

export function DashboardPage() {
  const { user } = useAuth();
  const { dashboardRefresh } = useSocket();
  const currency = user?.currency || 'USD';

  const now = new Date();
  const [month, setMonth] = useState(now.getUTCMonth() + 1);
  const [year, setYear] = useState(now.getUTCFullYear());

  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [distribution, setDistribution] = useState<CategoryDistributionItem[]>([]);
  const [trends, setTrends] = useState<MonthlyTrendItem[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    const cacheKey = `dashboard:overview:${month}-${year}`;
    const cached = getCached<{
      overview: AnalyticsOverview;
      distribution: CategoryDistributionItem[];
      trends: MonthlyTrendItem[];
      recentTransactions: Transaction[];
    }>(cacheKey);

    if (cached) {
      setOverview(cached.overview);
      setDistribution(cached.distribution);
      setTrends(cached.trends);
      setRecentTransactions(cached.recentTransactions);
      setLoading(false);
    }

    try {
      setError('');
      const [ovRes, distRes, trendRes, txRes] = await Promise.all([
        fetchAnalyticsOverview({ month, year }),
        fetchCategoryDistribution({ month, year, type: 'expense' }),
        fetchMonthlyTrends({ months: 6 }),
        fetchTransactions({ limit: 5, sortBy: 'date', sortOrder: 'desc' }),
      ]);
      const payload = {
        overview: ovRes.data,
        distribution: distRes.data.items,
        trends: trendRes.data.trends,
        recentTransactions: txRes.data.transactions,
      };
      setOverview(payload.overview);
      setDistribution(payload.distribution);
      setTrends(payload.trends);
      setRecentTransactions(payload.recentTransactions);
      setCached(cacheKey, payload, 60_000);
    } catch (err) {
      if (!cached) {
        setError(
          err instanceof Error ? err.message : 'Unable to load dashboard data.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, dashboardRefresh.count]);

  const latestTrend = useMemo(
    () => trends.find((t) => t.month === month && t.year === year) || null,
    [trends, month, year]
  );

  const chartTrendData = useMemo(
    () =>
      trends.map((t) => ({
        name: t.label.split(' ')[0].slice(0, 3),
        Income: t.totalIncome,
        Expense: t.totalExpense,
      })),
    [trends]
  );

  const yearOptions = useMemo(() => {
    const cur = new Date().getUTCFullYear();
    return [cur - 2, cur - 1, cur, cur + 1];
  }, []);

  return (
    <div className="space-y-6">
        {/* Top Greeting & Period Filter */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
              Financial{' '}
              <span className="font-serif-italic text-emerald-950">Overview</span>
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Authoritative backend cashflow, budgets, and live updates for{' '}
              <span className="font-medium text-zinc-700">
                {overview?.period.label || `${MONTH_OPTIONS[month - 1]} ${year}`}
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 outline-none focus:border-emerald-500"
            >
              {MONTH_OPTIONS.map((label, idx) => (
                <option key={label} value={idx + 1}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Select year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 outline-none focus:border-emerald-500"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading && !overview ? (
          <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
            {/* KPI Skeleton Strip */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="fintara-card p-5">
                  <div className="flex items-center justify-between">
                    <div className="h-3.5 w-24 animate-pulse rounded-full bg-zinc-200/80" />
                    <div className="h-8 w-8 animate-pulse rounded-full bg-zinc-100" />
                  </div>
                  <div className="mt-3.5 h-7 w-32 animate-pulse rounded-lg bg-zinc-200/90" />
                  <div className="mt-3 flex items-center justify-between">
                    <div className="h-3 w-16 animate-pulse rounded-full bg-zinc-100" />
                    <div className="h-5 w-16 animate-pulse rounded-full bg-emerald-50" />
                  </div>
                </div>
              ))}
              <div className="rounded-2xl bg-forest/90 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="h-3.5 w-24 animate-pulse rounded-full bg-white/20" />
                  <div className="h-8 w-8 animate-pulse rounded-full bg-white/15" />
                </div>
                <div className="mt-3.5 h-7 w-32 animate-pulse rounded-lg bg-white/25" />
                <div className="mt-3 flex items-center justify-between">
                  <div className="h-3 w-14 animate-pulse rounded-full bg-white/15" />
                  <div className="h-5 w-16 animate-pulse rounded-full bg-white/20" />
                </div>
              </div>
            </section>

            {/* Charts Row Skeleton */}
            <section className="grid gap-5 lg:grid-cols-3">
              <div className="fintara-card p-6 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-2">
                    <div className="h-4 w-40 animate-pulse rounded-full bg-zinc-200/85" />
                    <div className="h-3 w-52 animate-pulse rounded-full bg-zinc-100" />
                  </div>
                  <div className="h-3.5 w-24 animate-pulse rounded-full bg-emerald-50" />
                </div>
                <div className="mt-6 flex h-64 items-end justify-between gap-4 px-2 pb-2">
                  {[55, 78, 48, 86, 64, 92].map((h, idx) => (
                    <div key={idx} className="flex flex-1 items-end justify-center gap-1.5">
                      <div
                        className="w-4 animate-pulse rounded-t-md bg-emerald-100/90"
                        style={{ height: `${h}%` }}
                      />
                      <div
                        className="w-4 animate-pulse rounded-t-md bg-zinc-200/80"
                        style={{ height: `${Math.max(25, h - 18)}%` }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="fintara-card p-6">
                <div className="space-y-2">
                  <div className="h-4 w-36 animate-pulse rounded-full bg-zinc-200/85" />
                  <div className="h-3 w-44 animate-pulse rounded-full bg-zinc-100" />
                </div>
                <div className="mt-6 flex justify-center">
                  <div className="h-40 w-40 animate-pulse rounded-full border-[18px] border-zinc-100 bg-white" />
                </div>
                <div className="mt-5 space-y-2.5">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="h-3 w-24 animate-pulse rounded-full bg-zinc-100" />
                      <div className="h-3 w-14 animate-pulse rounded-full bg-zinc-200/80" />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Bottom Row Skeleton */}
            <section className="grid gap-5 lg:grid-cols-2">
              <div className="fintara-card p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-2">
                    <div className="h-4 w-32 animate-pulse rounded-full bg-zinc-200/85" />
                    <div className="h-3 w-48 animate-pulse rounded-full bg-zinc-100" />
                  </div>
                  <div className="h-3.5 w-16 animate-pulse rounded-full bg-emerald-50" />
                </div>
                <div className="mt-5 space-y-4">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="space-y-2">
                      <div className="flex justify-between">
                        <div className="h-3 w-28 animate-pulse rounded-full bg-zinc-200/80" />
                        <div className="h-3 w-24 animate-pulse rounded-full bg-zinc-100" />
                      </div>
                      <div className="h-2 w-full animate-pulse rounded-full bg-zinc-100" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="fintara-card p-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-2">
                    <div className="h-4 w-36 animate-pulse rounded-full bg-zinc-200/85" />
                    <div className="h-3 w-44 animate-pulse rounded-full bg-zinc-100" />
                  </div>
                  <div className="h-3.5 w-16 animate-pulse rounded-full bg-emerald-50" />
                </div>
                <div className="mt-5 space-y-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-xl border border-zinc-100 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 animate-pulse rounded-full bg-zinc-100" />
                        <div className="space-y-1.5">
                          <div className="h-3 w-28 animate-pulse rounded-full bg-zinc-200/85" />
                          <div className="h-2.5 w-20 animate-pulse rounded-full bg-zinc-100" />
                        </div>
                      </div>
                      <div className="h-3.5 w-16 animate-pulse rounded-full bg-zinc-200/80" />
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        ) : (
          <>
            {/* 4 Fintara KPI Cards */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="group fintara-card fintara-card-glow fintara-fade-slide p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500">
                    Monthly Income
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 transition-transform duration-300 group-hover:scale-110">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold tracking-tight text-zinc-900 tabular-nums">
                  {formatCurrency(overview?.monthlySummary.totalIncome ?? 0, currency)}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">vs last month</span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                    {latestTrend?.momIncomeChangePct !== null &&
                    latestTrend?.momIncomeChangePct !== undefined
                      ? `${latestTrend.momIncomeChangePct >= 0 ? '+' : ''}${latestTrend.momIncomeChangePct}%`
                      : 'Base month'}
                  </span>
                </div>
              </div>

              <div className="group fintara-card fintara-card-glow fintara-fade-slide p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500">
                    Monthly Expense
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-600 transition-transform duration-300 group-hover:scale-110">
                    <ArrowDownRight className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold tracking-tight text-zinc-900 tabular-nums">
                  {formatCurrency(overview?.monthlySummary.totalExpense ?? 0, currency)}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">vs last month</span>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-semibold text-zinc-700">
                    {latestTrend?.momExpenseChangePct !== null &&
                    latestTrend?.momExpenseChangePct !== undefined
                      ? `${latestTrend.momExpenseChangePct >= 0 ? '+' : ''}${latestTrend.momExpenseChangePct}%`
                      : 'Base month'}
                  </span>
                </div>
              </div>

              <div className="group fintara-card fintara-card-glow fintara-fade-slide p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500">
                    Net Savings
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 transition-transform duration-300 group-hover:scale-110">
                    <Wallet className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold tracking-tight text-zinc-900 tabular-nums">
                  {formatCurrency(overview?.monthlySummary.netSavings ?? 0, currency)}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-500">Savings rate</span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                    {formatPercent(overview?.monthlySummary.savingsRate ?? 0)}
                  </span>
                </div>
              </div>

              <div className="group fintara-card-glow fintara-fade-slide rounded-2xl bg-forest p-5 text-white shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-emerald-200">
                    {year} Yearly Net
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-emerald-300 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12">
                    <Sparkles className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums">
                  {formatCurrency(overview?.yearlySummary.netSavings ?? 0, currency)}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-emerald-100/80">
                  <span>{overview?.yearlySummary.transactionCount ?? 0} txns</span>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 font-semibold text-white">
                    {formatPercent(overview?.yearlySummary.savingsRate ?? 0)} saved
                  </span>
                </div>
              </div>
            </section>

            {/* Charts Row */}
            <section className="grid gap-5 lg:grid-cols-3">
              <div className="fintara-card fintara-card-glow fintara-fade-slide p-6 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">
                      6-Month Cashflow Trend
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Monthly income vs expense comparison
                    </p>
                  </div>
                  <Link
                    to="/analytics"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Full Analytics <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="mt-5 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartTrendData} barGap={6}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#f1f5f9"
                      />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#64748b' }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                      />
                      <Tooltip
                        content={<FintaraChartTooltip currency={currency} />}
                        cursor={{ fill: '#f0fdf4' }}
                      />
                      <Bar
                        dataKey="Income"
                        fill="#10b981"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="Expense"
                        fill="#022c22"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="fintara-card fintara-card-glow fintara-fade-slide p-6">
                <h2 className="text-base font-semibold text-zinc-900">
                  Expense Distribution
                </h2>
                <p className="text-xs text-zinc-500">
                  Top categories for {overview?.period.label}
                </p>

                {distribution.length === 0 ? (
                  <div className="flex h-64 items-center justify-center text-xs text-zinc-400">
                    No expense transactions recorded for this month.
                  </div>
                ) : (
                  <div className="mt-4">
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={distribution.slice(0, 6)}
                            dataKey="total"
                            nameKey="name"
                            innerRadius={48}
                            outerRadius={72}
                            paddingAngle={3}
                          >
                            {distribution.slice(0, 6).map((item) => (
                              <Cell key={item.categoryId} fill={item.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val: number) =>
                              formatCurrency(Number(val), currency)
                            }
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="mt-2 space-y-2">
                      {distribution.slice(0, 4).map((item) => (
                        <div
                          key={item.categoryId}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="flex items-center gap-2 text-zinc-700">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.name}
                          </span>
                          <span className="font-semibold text-zinc-900 tabular-nums">
                            {formatPercent(item.percentage)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Bottom Row: Budgets + Recent Transactions */}
            <section className="grid gap-5 lg:grid-cols-2">
              <div className="fintara-card fintara-card-glow fintara-fade-slide p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">
                      Monthly Budgets
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Spending progress &amp; threshold status
                    </p>
                  </div>
                  <Link
                    to="/budgets"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Manage <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {!overview?.budgets || overview.budgets.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 p-6 text-center text-xs text-zinc-500">
                    No active budgets for {overview?.period.label}.{' '}
                    <Link to="/budgets" className="font-semibold text-emerald-700 underline">
                      Create your first budget
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {overview.budgets.slice(0, 4).map((b) => {
                      const pct = Math.min(b.percentageUsed, 100);
                      const barColor =
                        b.status === 'exceeded'
                          ? 'bg-rose-500'
                          : b.status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500';
                      const pillStyle =
                        b.status === 'exceeded'
                          ? 'bg-rose-50 text-rose-700'
                          : b.status === 'warning'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700';

                      return (
                        <div key={b._id}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-zinc-800">
                              {b.categoryId?.name || 'Overall Monthly Budget'}
                            </span>
                            <span className="flex items-center gap-2 tabular-nums">
                              <span className="text-zinc-500">
                                {formatCurrency(b.spentAmount, currency)} /{' '}
                                {formatCurrency(b.limitAmount, currency)}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${pillStyle}`}
                              >
                                {b.percentageUsed.toFixed(0)}%
                              </span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                            <div
                              className={`h-full rounded-full transition-all ${barColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="fintara-card fintara-card-glow fintara-fade-slide p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">
                      Recent Transactions
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Latest recorded income &amp; expenses
                    </p>
                  </div>
                  <Link
                    to="/transactions"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    View all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {recentTransactions.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/60 p-6 text-center text-xs text-zinc-500">
                    No transactions recorded yet.{' '}
                    <Link
                      to="/transactions"
                      className="font-semibold text-emerald-700 underline"
                    >
                      Add a transaction
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-zinc-100">
                    {recentTransactions.map((tx) => {
                      const cat =
                        typeof tx.categoryId === 'object' ? tx.categoryId : null;
                      const isIncome = tx.type === 'income';
                      return (
                        <div
                          key={tx._id}
                          className="flex items-center justify-between py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor: cat?.color || '#10b981',
                              }}
                            />
                            <div>
                              <p className="font-semibold text-zinc-800">
                                {tx.description || cat?.name || tx.type}
                              </p>
                              <p className="text-[11px] text-zinc-500">
                                {cat?.name || 'Uncategorized'} &bull;{' '}
                                {formatShortDate(tx.date)}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`font-bold tabular-nums ${
                              isIncome ? 'text-emerald-600' : 'text-zinc-900'
                            }`}
                          >
                            {isIncome ? '+' : '-'}
                            {formatCurrency(tx.amount, currency)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
  );
}
