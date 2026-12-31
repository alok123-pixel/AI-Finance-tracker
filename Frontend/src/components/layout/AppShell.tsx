import {
  ArrowLeftRight,
  BarChart3,
  Bot,
  CalendarClock,
  ChevronRight,
  LayoutGrid,
  LogOut,
  Menu,
  Megaphone,
  PieChart,
  Tags,
  TriangleAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { BrandLogo } from '../common/BrandLogo';
import { resolveMediaUrl } from '../../utils/formatters';
import { NotificationBell } from './NotificationBell';
import { TopPillNav } from './TopPillNav';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutGrid },
  { label: 'Transactions', to: '/transactions', icon: ArrowLeftRight },
  { label: 'Categories', to: '/categories', icon: Tags },
  { label: 'Budgets', to: '/budgets', icon: PieChart },
  { label: 'Recurring', to: '/recurring', icon: CalendarClock },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  { label: 'AI Assistant', to: '/ai', icon: Bot },
  { label: 'Profile', to: '/profile', icon: UserCheck },
];

const QUICK_TABS = [
  { label: 'Overview', to: '/dashboard' },
  { label: 'Transactions', to: '/transactions' },
  { label: 'Budgets', to: '/budgets' },
  { label: 'Analytics', to: '/analytics' },
  { label: 'AI Assistant', to: '/ai' },
];

export function AppShell({ children }: { children?: ReactNode }) {
  const { user, logout } = useAuth();
  const {
    isConnected,
    realtimeAlerts,
    announcements,
    dismissAlert,
    dismissAnnouncement,
  } = useSocket();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
      isActive
        ? 'bg-emerald-50 text-emerald-700 font-semibold'
        : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
    }`;

  return (
    <div className="flex min-h-screen bg-mint-surface/40">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-zinc-200/80 bg-white px-4 py-5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-y-auto">
        <div>
          <div className="px-2">
            <BrandLogo to="/" />
          </div>

          <nav className="mt-7 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} className={navLinkClass}>
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-zinc-100 pt-4">
          <div className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2 text-xs">
            <span className="text-zinc-500">Realtime Sync</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                isConnected ? 'text-emerald-700' : 'text-zinc-400'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isConnected ? 'bg-emerald-500' : 'bg-zinc-300'
                }`}
              />
              {isConnected ? 'Live' : 'Offline'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-zinc-600 transition hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-900/30 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col justify-between bg-white px-4 py-5 shadow-xl">
            <div>
              <div className="flex items-center justify-between px-2">
                <BrandLogo to="/" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-6 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar with Fintara Segmented Pill Nav */}
        <header className="sticky top-0 z-20 border-b border-zinc-200/70 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <div className="flex items-center gap-3 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl border border-zinc-200 p-2 text-zinc-700 hover:bg-zinc-50"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <BrandLogo to="/" />
            </div>

            <TopPillNav items={QUICK_TABS} />

            <div className="flex items-center gap-3">
              <NotificationBell />
              <Link
                to="/profile"
                className="group relative flex items-center gap-2.5 overflow-hidden rounded-full border border-zinc-200/85 bg-white py-1 pl-1.5 pr-3 text-xs font-semibold text-zinc-800 shadow-2xs transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-zinc-300 hover:bg-zinc-50/90 hover:shadow-[0_10px_24px_-12px_rgba(24,24,27,0.22)] active:translate-y-0"
              >
                {/* Glass sheen sweep on hover */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-zinc-200/45 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
                />

                <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-900 shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-110">
                  {user?.avatarUrl ? (
                    <img
                      src={resolveMediaUrl(user.avatarUrl)}
                      alt={user.name}
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-zinc-800 to-zinc-950 text-[11px] font-bold tracking-wide text-white">
                      {initials}
                    </span>
                  )}
                </span>

                <span className="relative hidden flex-col text-left leading-tight sm:flex">
                  <span className="max-w-[120px] truncate text-xs font-semibold text-zinc-900">
                    {user?.name}
                  </span>
                  <span className="text-[10px] font-medium text-zinc-500 transition-colors duration-200 group-hover:text-zinc-700">
                    Profile
                  </span>
                </span>

                <ChevronRight className="relative hidden h-3.5 w-3.5 text-zinc-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 group-hover:text-zinc-800 sm:block" />
              </Link>
            </div>
          </div>
        </header>

        {/* Live Socket.IO Toasts */}
        {(realtimeAlerts.length > 0 || announcements.length > 0) && (
          <div className="mx-auto w-full max-w-7xl space-y-2 px-4 pt-4 sm:px-6">
            {announcements.slice(0, 1).map((ann) => (
              <div
                key={ann.eventId}
                className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950"
              >
                <div className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    <strong>{ann.title}:</strong> {ann.message}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAnnouncement(ann.eventId)}
                  className="text-emerald-700 hover:text-emerald-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}

            {realtimeAlerts.slice(0, 2).map((item) => (
              <div
                key={item.eventId}
                className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
              >
                <div className="flex items-center gap-2">
                  <TriangleAlert className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    <strong>Budget Alert:</strong> {item.alert.budgetLabel} reached{' '}
                    {item.alert.percentageUsed.toFixed(1)}% (threshold{' '}
                    {item.alert.threshold}%).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAlert(item.eventId)}
                  className="text-amber-700 hover:text-amber-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
