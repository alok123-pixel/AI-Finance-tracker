import { CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  resendVerificationEmail,
  verifyEmailWithOtp,
  verifyEmailWithToken,
} from '../../api/auth.api';
import { ApiError } from '../../api/client';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { FormAlert } from '../../components/common/FormAlert';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const tokenParam = searchParams.get('token') || '';
  const initialEmail = searchParams.get('email') || '';
  const navInfo = (location.state as { info?: string } | null)?.info || '';

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [isVerifying, setIsVerifying] = useState(Boolean(tokenParam));
  const [isResending, setIsResending] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [statusMessage, setStatusMessage] = useState(navInfo);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!tokenParam) return;
    let cancelled = false;

    verifyEmailWithToken(tokenParam)
      .then((res) => {
        if (cancelled) return;
        setVerifiedSuccess(true);
        setStatusMessage(res.message || 'Email verified successfully!');
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(
          err instanceof ApiError
            ? err.message
            : 'Verification link is invalid or expired.'
        );
      })
      .finally(() => {
        if (!cancelled) setIsVerifying(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tokenParam]);

  const handleOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setIsVerifying(true);

    try {
      const res = await verifyEmailWithOtp({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });
      setVerifiedSuccess(true);
      setStatusMessage(res.message || 'Email verified successfully!');
      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: { info: 'Email verified! You can now sign in.' },
        });
      }, 1200);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Failed to verify OTP code.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setErrorMessage('Enter your email address first to resend verification.');
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    setIsResending(true);

    try {
      const res = await resendVerificationEmail(email.trim().toLowerCase());
      setStatusMessage(
        res.message || 'If eligible, a new verification email has been sent.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Unable to resend verification email.'
      );
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Email Verification"
      title="Verify your"
      accentWord="Inbox"
      subtitle="Enter the 6-digit OTP sent to your email or click the link in your inbox."
      footer={
        <Link to="/login" className="font-semibold text-emerald-800 hover:underline">
          Back to Sign in
        </Link>
      }
    >
      <div className="space-y-4">
        {errorMessage && <FormAlert type="error" message={errorMessage} />}
        {statusMessage && <FormAlert type="success" message={statusMessage} />}

        {verifiedSuccess ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
            <p className="mt-2 text-sm font-semibold text-zinc-900">
              Your account is verified
            </p>
            <Link
              to="/login"
              className="mt-4 inline-flex items-center justify-center rounded-full bg-forest px-5 py-2 text-sm font-semibold text-white hover:bg-forest-hover"
            >
              Continue to Sign in
            </Link>
          </div>
        ) : tokenParam && isVerifying ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-zinc-600">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
            Verifying your email link...
          </div>
        ) : (
          <form onSubmit={handleOtpSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="verify-email"
                className="block text-xs font-semibold text-zinc-700"
              >
                Email Address
              </label>
              <input
                id="verify-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
            </div>

            <div>
              <label
                htmlFor="verify-otp"
                className="block text-xs font-semibold text-zinc-700"
              >
                6-Digit Verification OTP
              </label>
              <input
                id="verify-otp"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-zinc-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <MailCheck className="h-4 w-4" />
                  Verify Email
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className="flex w-full items-center justify-center rounded-full border border-zinc-200 bg-white px-5 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-60"
            >
              {isResending ? 'Sending new code...' : 'Resend verification email'}
            </button>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
