import { Activity, AreaChart as AreaIcon, BarChart2, MailCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  LivePlatformActivityData,
  PlatformAnalyticsData,
} from '../../api/admin.api';

interface ChartMetricRow {
  label: string;
  count: number;
  color: string;
  hint: string;
}

function AdminChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: ChartMetricRow;
  }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const hint = item?.payload?.hint;
  return (
    <div className="rounded-xl bg-forest px-3.5 py-2.5 text-xs text-white shadow-lg">
      <p className="font-semibold text-emerald-200">{label || item?.name}</p>
      <p className="mt-0.5 text-sm font-bold tabular-nums">
        {(item?.value ?? 0).toLocaleString()}
      </p>
      {hint && <p className="mt-0.5 text-[11px] text-emerald-100/80">{hint}</p>}
    </div>
  );
}

interface AdminAnalyticsChartsProps {
  analytics: PlatformAnalyticsData;
  liveActivity: LivePlatformActivityData | null;
}

export function AdminAnalyticsCharts({
  analytics,
  liveActivity,
}: AdminAnalyticsChartsProps) {
  const [donutMode, setDonutMode] = useState<'users' | 'emails'>('users');
  const [barMode, setBarMode] = useState<'footprint' | 'audit'>('footprint');
  const [visualStyle, setVisualStyle] = useState<'hybrid' | 'area'>('hybrid');
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const userSlices = useMemo(() => {
    const active = analytics.users.byStatus.active ?? 0;
    const restricted = analytics.users.byStatus.restricted ?? 0;
    const deactivated = analytics.users.byStatus.deactivated ?? 0;
    return [
      { name: 'Active', value: active, color: '#10b981' },
      { name: 'Restricted', value: restricted, color: '#f59e0b' },
      { name: 'Deactivated', value: deactivated, color: '#f43f5e' },
    ].filter((s) => s.value > 0);
  }, [analytics.users.byStatus]);

  const emailSlices = useMemo(() => {
    const sent = analytics.emails.sent ?? 0;
    const failed = analytics.emails.failed ?? 0;
    const pending = analytics.emails.pending ?? 0;
    return [
      { name: 'Delivered', value: sent, color: '#10b981' },
      { name: 'Failed', value: failed, color: '#f43f5e' },
      { name: 'Pending', value: pending, color: '#f59e0b' },
    ].filter((s) => s.value > 0);
  }, [analytics.emails]);

  const activeSlices = donutMode === 'users' ? userSlices : emailSlices;
  const donutTotal = activeSlices.reduce((sum, s) => sum + s.value, 0);

  const footprintData: ChartMetricRow[] = useMemo(
    () => [
      {
        label: 'Transactions',
        count: analytics.activity.totalTransactionsCount,
        color: '#022c22',
        hint: 'All-time ledger entries',
      },
      {
        label: 'Txns (24h)',
        count: analytics.activity.transactionsLast24h,
        color: '#10b981',
        hint: 'Added in the last 24 hours',
      },
      {
        label: 'Budgets',
        count: analytics.activity.activeBudgetsCount,
        color: '#0d9488',
        hint: 'Currently active monthly caps',
      },
      {
        label: 'Recurring',
        count: analytics.activity.activeRecurringRulesCount,
        color: '#0284c7',
        hint: 'Active automated schedules',
      },
      {
        label: 'AI Calls',
        count: analytics.aiUsageToday.requests,
        color: '#059669',
        hint: 'AI requests executed today',
      },
    ],
    [analytics]
  );

  const auditData: ChartMetricRow[] = useMemo(() => {
    if (!liveActivity?.lastHourActionCounts?.length) return [];
    const palette = ['#022c22', '#10b981', '#0d9488', '#0284c7', '#059669', '#64748b'];
    return liveActivity.lastHourActionCounts.slice(0, 6).map((item, idx) => ({
      label: item.action.replace(/^USER_|^ADMIN_/, '').replace(/_/g, ' '),
      count: item.count,
      color: palette[idx % palette.length]!,
      hint: `Audit event "${item.action}" in the past hour`,
    }));
  }, [liveActivity]);

  const activeChartData = barMode === 'footprint' ? footprintData : auditData;
  const activeTotal = activeChartData.reduce((sum, item) => sum + item.count, 0);
  const focusedItem =
    focusedIndex !== null && activeChartData[focusedIndex]
      ? activeChartData[focusedIndex]!
      : activeChartData[0] || null;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Chart: Interactive Multi-Layer Usage & Activity Visualization */}
      <div className="fintara-card p-6 transition-all duration-300 hover:border-emerald-200/80 hover:shadow-md lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-zinc-900">
                Platform Usage &amp; Activity
              </h2>
              <p className="text-xs text-zinc-500">
                {barMode === 'footprint'
                  ? 'Click or hover any series to inspect live platform volume'
                  : 'Last 60 minutes audit action velocity'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Visual Style Toggle: Gradient Hybrid vs Smooth Area */}
            <div className="inline-flex items-center gap-0.5 rounded-full border border-zinc-200 bg-zinc-50 p-0.5">
              <button
                type="button"
                onClick={() => setVisualStyle('hybrid')}
                title="Gradient bars + trend curve"
                className={`rounded-full p-1.5 transition ${
                  visualStyle === 'hybrid'
                    ? 'bg-white text-forest shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <BarChart2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setVisualStyle('area')}
                title="Smooth area curve"
                className={`rounded-full p-1.5 transition ${
                  visualStyle === 'area'
                    ? 'bg-white text-forest shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <AreaIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Dataset Switcher */}
            <div className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 p-1">
              <button
                type="button"
                onClick={() => {
                  setBarMode('footprint');
                  setFocusedIndex(null);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  barMode === 'footprint'
                    ? 'bg-forest text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Platform Footprint
              </button>
              <button
                type="button"
                onClick={() => {
                  setBarMode('audit');
                  setFocusedIndex(null);
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  barMode === 'audit'
                    ? 'bg-forest text-white shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Last Hour Actions
              </button>
            </div>
          </div>
        </div>

        {/* Chart Stage */}
        <div className="mt-5 h-60 w-full">
          {activeChartData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-zinc-200 text-xs text-zinc-500">
              No audit events recorded in the past hour.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={activeChartData}
                margin={{ top: 20, right: 12, left: -12, bottom: 0 }}
                onMouseLeave={() => setFocusedIndex(null)}
              >
                <defs>
                  <linearGradient id="adminEmeraldArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e4e4e7"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#52525b', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#71717a' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(16, 185, 129, 0.06)' }}
                  content={<AdminChartTooltip />}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#10b981"
                  strokeWidth={visualStyle === 'area' ? 2.5 : 1.75}
                  fill="url(#adminEmeraldArea)"
                  dot={{ r: visualStyle === 'area' ? 4 : 0, fill: '#022c22', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6, fill: '#022c22', stroke: '#10b981', strokeWidth: 2 }}
                  animationDuration={550}
                />
                {visualStyle === 'hybrid' && (
                  <Bar
                    dataKey="count"
                    barSize={38}
                    radius={[10, 10, 4, 4]}
                    animationDuration={550}
                    onMouseEnter={(_, idx) => setFocusedIndex(idx)}
                    onClick={(_, idx) => setFocusedIndex(idx)}
                    className="cursor-pointer"
                  >
                    <LabelList
                      dataKey="count"
                      position="top"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        fill: '#022c22',
                      }}
                    />
                    {activeChartData.map((entry, idx) => (
                      <Cell
                        key={entry.label}
                        fill={entry.color}
                        fillOpacity={
                          focusedIndex === null || focusedIndex === idx ? 0.92 : 0.35
                        }
                      />
                    ))}
                  </Bar>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Interactive Metric Pills Strip */}
        {activeChartData.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3.5">
            <div className="flex flex-wrap gap-1.5">
              {activeChartData.map((item, idx) => {
                const selected =
                  focusedIndex === idx || (focusedIndex === null && idx === 0);
                return (
                  <button
                    key={item.label}
                    type="button"
                    onMouseEnter={() => setFocusedIndex(idx)}
                    onClick={() => setFocusedIndex(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      selected
                        ? 'bg-emerald-50 text-forest ring-1 ring-emerald-200'
                        : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {focusedItem && (
              <p className="text-[11px] text-zinc-500 tabular-nums">
                <strong className="text-forest">{focusedItem.label}:</strong>{' '}
                {focusedItem.count.toLocaleString()} (
                {activeTotal > 0
                  ? ((focusedItem.count / activeTotal) * 100).toFixed(1)
                  : '0.0'}
                %)
              </p>
            )}
          </div>
        )}
      </div>

      {/* Right Chart: Account Health & Email Delivery Donut */}
      <div className="fintara-card p-6 transition-all duration-300 hover:border-emerald-200/80 hover:shadow-md lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              {donutMode === 'users' ? (
                <Users className="h-4 w-4" />
              ) : (
                <MailCheck className="h-4 w-4" />
              )}
            </span>
            <div>
              <h2 className="text-base font-semibold text-zinc-900">
                {donutMode === 'users' ? 'Account Distribution' : 'Email Health'}
              </h2>
              <p className="text-xs text-zinc-500">
                {donutMode === 'users'
                  ? 'Active vs restricted/deactivated'
                  : 'SMTP delivery breakdown'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 p-1">
            <button
              type="button"
              onClick={() => setDonutMode('users')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                donutMode === 'users'
                  ? 'bg-forest text-white shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Users
            </button>
            <button
              type="button"
              onClick={() => setDonutMode('emails')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                donutMode === 'emails'
                  ? 'bg-forest text-white shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Emails
            </button>
          </div>
        </div>

        {activeSlices.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-xs text-zinc-500">
            No {donutMode} records available yet.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="relative h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={activeSlices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={74}
                    paddingAngle={3}
                    animationDuration={550}
                  >
                    {activeSlices.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<AdminChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold text-zinc-900 tabular-nums">
                  {donutTotal}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {donutMode === 'users' ? 'Accounts' : 'Emails'}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {activeSlices.map((slice) => {
                const pct = donutTotal > 0 ? (slice.value / donutTotal) * 100 : 0;
                return (
                  <div key={slice.name} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-medium text-zinc-700">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: slice.color }}
                        />
                        {slice.name}
                      </span>
                      <span className="font-semibold text-zinc-900 tabular-nums">
                        {slice.value}{' '}
                        <span className="text-[11px] font-normal text-zinc-400">
                          ({pct.toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: slice.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
