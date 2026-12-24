import {
  Activity,
  ArrowRight,
  Bot,
  FileClock,
  Loader2,
  MailCheck,
  Megaphone,
  Radio,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchLivePlatformActivity,
  fetchPlatformAnalytics,
  sendPlatformAnnouncement,
  type LivePlatformActivityData,
  type PlatformAnalyticsData,
} from '../api/admin.api';
import { ApiError } from '../api/client';
import { AdminAnalyticsCharts } from '../components/admin/AdminAnalyticsCharts';
import { AdminLogsTab } from '../components/admin/AdminLogsTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import { FormAlert } from '../components/common/FormAlert';
import { useAdminAuth } from '../context/AdminAuthContext';
import { formatPercent } from '../utils/formatters';

type AdminTab = 'overview' | 'users' | 'settings' | 'logs';

const ANNOUNCEMENT_PRESETS = [
  {
    label: 'Maintenance Notice',
    title: 'Scheduled Maintenance Window',
    message:
      'FinTrack AI will undergo brief maintenance tonight between 11:30 PM and 12:00 AM UTC. Your ledgers remain safe.',
  },
  {
    label: 'Budget Reminder',
    title: 'Month-End Budget Review Reminder',
    message:
      'Review your active monthly category caps and check your Financial Analytics before the new billing cycle begins.',
  },
];

export function AdminPage() {
  const { adminActivity } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [analytics, setAnalytics] = useState<PlatformAnalyticsData | null>(null);
  const [liveActivity, setLiveActivity] =
    useState<LivePlatformActivityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Announcement form state (US-31)
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [targetRole, setTargetRole] = useState<'all' | 'user' | 'admin'>('all');
  const [sendRealtime, setSendRealtime] = useState(true);
  const [sendEmail, setSendEmail] = useState(false);
  const [sendingAnn, setSendingAnn] = useState(false);
  const [annFeedback, setAnnFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadOverview = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      setErrorMsg('');
      const [anRes, liveRes] = await Promise.all([
        fetchPlatformAnalytics(),
        fetchLivePlatformActivity(),
      ]);
      setAnalytics(anRes.data);
      setLiveActivity(liveRes.data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load admin platform metrics.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'overview') {
      void loadOverview();
    }
  }, [activeTab, loadOverview]);

  // Smooth 15s background polling when Overview & Auto-Sync are active
  useEffect(() => {
    if (activeTab !== 'overview' || !autoRefresh) return;
    const id = window.setInterval(() => {
      void loadOverview();
    }, 15_000);
    return () => window.clearInterval(id);
  }, [activeTab, autoRefresh, loadOverview]);

  const handleSendAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setAnnFeedback(null);
    if (!sendRealtime && !sendEmail) {
      setAnnFeedback({
        type: 'error',
        message: 'Select at least one delivery channel (Socket Broadcast or Email).',
      });
      return;
    }

    setSendingAnn(true);
    try {
      const res = await sendPlatformAnnouncement({
        title: annTitle.trim(),
        message: annMessage.trim(),
        targetRole,
        sendRealtime,
        sendEmail,
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnFeedback({
        type: 'success',
        message: `Announcement sent (${
          res.data.realtimeBroadcasted ? 'real-time broadcasted' : 'socket skipped'
        }${
          sendEmail
            ? `, ${res.data.emails.sentCount}/${res.data.emails.recipientCount} emails sent`
            : ''
        }).`,
      });
      await loadOverview();
    } catch (err) {
      setAnnFeedback({
        type: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Unable to send platform announcement.',
      });
    } finally {
      setSendingAnn(false);
    }
  };

  const liveUsersCount =
    adminActivity?.activeUsersCount ??
    liveActivity?.liveSessions.activeUsersCount ??
    analytics?.liveSessions.activeUsersCount ??
    0;
  const liveSocketsCount =
    adminActivity?.activeSocketsCount ??
    liveActivity?.liveSessions.activeSocketsCount ??
    analytics?.liveSessions.activeSocketsCount ??
    0;

  const verifiedRate =
    analytics && analytics.users.totalUsers > 0
      ? (analytics.users.verifiedUsers / analytics.users.totalUsers) * 100
      : 0;
  const totalEmails =
    (analytics?.emails.sent ?? 0) +
    (analytics?.emails.failed ?? 0) +
    (analytics?.emails.pending ?? 0);
  const emailSuccessRate =
    totalEmails > 0 ? ((analytics?.emails.sent ?? 0) / totalEmails) * 100 : 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-900">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            Privacy-Safe Governance Console
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Admin{' '}
            <span className="font-serif-italic text-emerald-950">
              Governance
            </span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Monitor aggregate platform metrics, visualize trends, govern accounts, and broadcast live notices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 shadow-2xs">
            <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-600" />
            <span className="tabular-nums">
              {liveUsersCount} live users ({liveSocketsCount} sockets)
            </span>
          </div>

          {activeTab === 'overview' && (
            <>
              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  autoRefresh
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                Auto-Sync: {autoRefresh ? 'On' : 'Paused'}
              </button>
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadOverview(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:-translate-y-0.5 hover:bg-zinc-50 active:translate-y-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                />
                Refresh
              </button>
            </>
          )}
        </div>
      </div>

      {/* Smooth Pill Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-zinc-200 bg-white p-1 shadow-xs">
        {(
          [
            { id: 'overview', label: 'Overview & Charts', icon: Activity },
            { id: 'users', label: 'Users Governance', icon: Users },
            { id: 'settings', label: 'Categories & Config', icon: Settings2 },
            { id: 'logs', label: 'Audit & Email Logs', icon: FileClock },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                active
                  ? 'scale-[1.02] bg-forest text-white shadow-sm'
                  : 'text-zinc-600 hover:scale-[1.02] hover:bg-zinc-50 hover:text-zinc-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Views with Smooth Entrance Transition */}
      {activeTab === 'users' && (
        <div key="tab-users" className="fintara-fade-slide">
          <AdminUsersTab />
        </div>
      )}
      {activeTab === 'settings' && (
        <div key="tab-settings" className="fintara-fade-slide">
          <AdminSettingsTab />
        </div>
      )}
      {activeTab === 'logs' && (
        <div key="tab-logs" className="fintara-fade-slide">
          <AdminLogsTab />
        </div>
      )}

      {activeTab === 'overview' && (
        <div key="tab-overview" className="fintara-fade-slide space-y-6">
          {errorMsg && <FormAlert type="error" message={errorMsg} />}

          {loading && !analytics ? (
            <div className="fintara-card flex items-center justify-center py-16 text-xs text-zinc-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
              Loading aggregate platform metrics...
            </div>
          ) : (
            analytics && (
              <>
                {/* Interactive Aggregate KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="fintara-card group p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-950/5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-500">
                        Registered Users
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition group-hover:bg-forest group-hover:text-white">
                        <Users className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
                      {analytics.users.totalUsers}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-emerald-brand transition-all duration-500"
                        style={{ width: `${verifiedRate}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500">
                      <span>
                        {formatPercent(verifiedRate, 0)} verified &bull; +
                        {analytics.users.newUsersLast7Days} (7d)
                      </span>
                      <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </div>
                  </button>

                  <div className="fintara-card group p-5 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-950/5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-500">
                        Ledger Activity
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition group-hover:bg-forest group-hover:text-white">
                        <Wallet className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
                      {analytics.activity.totalTransactionsCount}
                    </p>
                    <p className="mt-3 text-xs text-zinc-500">
                      {analytics.activity.transactionsLast24h} added in 24h &bull;{' '}
                      {analytics.activity.activeBudgetsCount} active budgets
                    </p>
                  </div>

                  <div className="fintara-card group p-5 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-950/5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-500">
                        AI Requests Today
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition group-hover:bg-forest group-hover:text-white">
                        <Bot className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
                      {analytics.aiUsageToday.requests}
                    </p>
                    <p className="mt-3 text-xs text-zinc-500 tabular-nums">
                      {analytics.aiUsageToday.totalTokens.toLocaleString()} tokens used today
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('logs')}
                    className="fintara-card group border-emerald-200 bg-mint-surface/70 p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-950/5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-emerald-900">
                        Mail Delivery Rate
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-forest shadow-2xs transition group-hover:bg-forest group-hover:text-white">
                        <MailCheck className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-forest tabular-nums">
                      {formatPercent(emailSuccessRate, 0)}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
                      <div
                        className="h-full rounded-full bg-forest transition-all duration-500"
                        style={{ width: `${emailSuccessRate}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-600">
                      <span>
                        {analytics.emails.sent ?? 0} sent /{' '}
                        {analytics.emails.failed ?? 0} failed
                      </span>
                      <ArrowRight className="h-3 w-3 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </div>
                  </button>
                </div>

                {/* Recharts Platform Visualizations */}
                <AdminAnalyticsCharts
                  analytics={analytics}
                  liveActivity={liveActivity}
                />

                {/* Live Activity Stream & Interactive Announcement Studio */}
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Live Activity Feed */}
                  <div className="fintara-card p-6 transition-all duration-300 hover:border-emerald-200/80 lg:col-span-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-semibold text-zinc-900">
                          Last-Hour Activity Feed
                        </h2>
                        <p className="text-xs text-zinc-500">
                          Aggregate audit breakdown &amp; live socket events.
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                        {liveActivity?.lastHourFailedEmails ?? 0} failed mail (1h)
                      </span>
                    </div>

                    {adminActivity && (
                      <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-mint-surface/90 p-3 text-xs text-emerald-950">
                        <span className="h-2 w-2 shrink-0 animate-ping rounded-full bg-emerald-500" />
                        <span>
                          Live:{' '}
                          <strong className="capitalize">
                            {adminActivity.activityType.replace('_', ' ')}
                          </strong>{' '}
                          &bull; {adminActivity.activeUsersCount} users online
                        </span>
                      </div>
                    )}

                    <div className="mt-4 space-y-2">
                      {!liveActivity ||
                      liveActivity.lastHourActionCounts.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-zinc-200 py-8 text-center text-xs text-zinc-500">
                          No audit actions recorded in the past hour.
                        </p>
                      ) : (
                        liveActivity.lastHourActionCounts.map((item) => (
                          <div
                            key={item.action}
                            className="flex items-center justify-between rounded-xl bg-zinc-50 px-3.5 py-2.5 text-xs transition hover:bg-emerald-50/50"
                          >
                            <span className="font-mono font-medium text-zinc-800">
                              {item.action}
                            </span>
                            <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-forest tabular-nums shadow-2xs">
                              {item.count}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Platform Announcement Broadcaster + Live Preview */}
                  <form
                    onSubmit={handleSendAnnouncement}
                    className="fintara-card space-y-4 p-6 lg:col-span-7"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                          <Megaphone className="h-4 w-4" />
                        </span>
                        <div>
                          <h2 className="text-base font-semibold text-zinc-900">
                            Platform Announcement
                          </h2>
                          <p className="text-xs text-zinc-500">
                            Broadcast real-time banners and/or emails to verified accounts.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {ANNOUNCEMENT_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setAnnTitle(preset.title);
                              setAnnMessage(preset.message);
                            }}
                            className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
                          >
                            + {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {annFeedback && (
                      <FormAlert
                        type={annFeedback.type}
                        message={annFeedback.message}
                      />
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-zinc-700">
                        Title
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={140}
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                        placeholder="e.g., Scheduled Maintenance Window Tonight"
                        className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-zinc-700">
                        Message
                      </label>
                      <textarea
                        rows={3}
                        required
                        minLength={5}
                        maxLength={2000}
                        value={annMessage}
                        onChange={(e) => setAnnMessage(e.target.value)}
                        placeholder="Write a clear notice for users..."
                        className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500"
                      />
                    </div>

                    {/* Live Banner Preview */}
                    {(annTitle.trim() || annMessage.trim()) && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs text-emerald-950">
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          Live User Banner Preview
                        </p>
                        <div className="flex items-center gap-2">
                          <Megaphone className="h-4 w-4 shrink-0 text-emerald-700" />
                          <span>
                            <strong>{annTitle || 'Announcement Title'}:</strong>{' '}
                            {annMessage || 'Message preview...'}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs">
                      <div className="flex flex-wrap items-center gap-4">
                        <select
                          value={targetRole}
                          onChange={(e) =>
                            setTargetRole(
                              e.target.value as 'all' | 'user' | 'admin'
                            )
                          }
                          aria-label="Target role"
                          className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-zinc-700 outline-none"
                        >
                          <option value="all">All Users</option>
                          <option value="user">Standard Users Only</option>
                          <option value="admin">Admins Only</option>
                        </select>

                        <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-zinc-700">
                          <input
                            type="checkbox"
                            checked={sendRealtime}
                            onChange={(e) => setSendRealtime(e.target.checked)}
                            className="accent-emerald-700"
                          />
                          Socket Broadcast
                        </label>

                        <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-zinc-700">
                          <input
                            type="checkbox"
                            checked={sendEmail}
                            onChange={(e) => setSendEmail(e.target.checked)}
                            className="accent-emerald-700"
                          />
                          Send Email
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={sendingAnn}
                        className="fintara-cta-btn inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-60"
                      >
                        {sendingAnn ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Broadcast
                      </button>
                    </div>
                  </form>
                </div>
              </>
            )
          )}
        </div>
      )}
    </div>
  );
}
