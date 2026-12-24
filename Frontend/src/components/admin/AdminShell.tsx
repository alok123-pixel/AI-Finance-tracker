import { Home, LogOut, ShieldCheck } from 'lucide-react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';

export function AdminShell() {
  const { adminUser, isAdminSocketConnected, adminLogout } = useAdminAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await adminLogout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50/80 text-zinc-900">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/admin"
              className="inline-flex items-center gap-2.5"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest text-white shadow-sm">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
              </span>
              <span className="text-base font-bold tracking-tight text-zinc-900">
                FinTrack <span className="text-emerald-700">Admin</span>
              </span>
            </Link>
            <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900 sm:inline-flex">
              Isolated Governance Portal
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
                isAdminSocketConnected
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-zinc-100 text-zinc-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isAdminSocketConnected ? 'bg-emerald-500' : 'bg-zinc-400'
                }`}
              />
              {isAdminSocketConnected ? 'Live Stream' : 'Connecting'}
            </span>

            <div className="hidden rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 md:block">
              {adminUser?.email}
            </div>

            <Link
              to="/"
              title="Back to Landing Page"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-emerald-200 hover:bg-emerald-50/70 hover:text-forest"
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Home</span>
            </Link>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
