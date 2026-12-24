import { ArrowRight, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { BrandLogo } from '../../components/common/BrandLogo';
import { FormAlert } from '../../components/common/FormAlert';
import { useAdminAuth } from '../../context/AdminAuthContext';

export function AdminLoginPage() {
  const { adminLogin, isAdminAuthenticated } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (isAdminAuthenticated) {
    return <Navigate to={state?.from?.pathname || '/admin'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      await adminLogin({ email: email.trim(), password });
      const redirectTo = state?.from?.pathname || '/admin';
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to authenticate administrator.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#022c22] via-[#04362a] to-zinc-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-emerald-800/40 bg-white p-8 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-5">
          <BrandLogo to="/" />
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-900">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
            Admin Portal
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Admin{' '}
            <span className="font-serif-italic text-emerald-950">Governance</span>{' '}
            Sign In
          </h1>
          <Lock className="h-4 w-4 text-zinc-400" />
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
          Restricted console for platform administrators. User sessions and admin sessions are completely isolated.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {errorMsg && <FormAlert type="error" message={errorMsg} />}

          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold text-zinc-700"
            >
              Administrator Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-zinc-700"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-3.5 pr-10 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Sign in to Admin Console
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-zinc-100 pt-4 text-center text-xs text-zinc-500">
          Looking for your personal finance account?{' '}
          <Link to="/login" className="font-semibold text-emerald-800 hover:underline">
            User Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
