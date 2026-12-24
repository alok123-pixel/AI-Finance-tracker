import {
  Bell,
  Camera,
  KeyRound,
  Loader2,
  Megaphone,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  changeMyPassword,
  removeMyAvatar,
  updateMyProfile,
  uploadMyAvatar,
} from '../api/auth.api';
import { ApiError } from '../api/client';
import { FormAlert } from '../components/common/FormAlert';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatShortDate, resolveMediaUrl } from '../utils/formatters';

const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'];

export function ProfilePage() {
  const { user, updateLocalUser, logout } = useAuth();
  const { allAnnouncements } = useSocket();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [currency, setCurrency] = useState(user?.currency || 'USD');
  const [phone, setPhone] = useState(user?.phone || '');
  const [emailBudgetAlerts, setEmailBudgetAlerts] = useState(
    user?.notificationPrefs?.emailBudgetAlerts ?? true
  );
  const [emailMonthlySummary, setEmailMonthlySummary] = useState(
    user?.notificationPrefs?.emailMonthlySummary ?? true
  );
  const [realtimeAlerts, setRealtimeAlerts] = useState(
    user?.notificationPrefs?.realtimeAlerts ?? true
  );

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfileErr('Please choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileErr('Profile image must be 2MB or smaller.');
      return;
    }

    setProfileErr('');
    setProfileMsg('');
    setUploadingAvatar(true);
    try {
      const res = await uploadMyAvatar(file);
      updateLocalUser(res.data.user);
      setProfileMsg('Profile image updated.');
    } catch (err) {
      setProfileErr(
        err instanceof ApiError ? err.message : 'Failed to upload profile image.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setProfileErr('');
    setProfileMsg('');
    setUploadingAvatar(true);
    try {
      const res = await removeMyAvatar();
      updateLocalUser(res.data.user);
      setProfileMsg('Profile image removed.');
    } catch (err) {
      setProfileErr(
        err instanceof ApiError ? err.message : 'Failed to remove profile image.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);

    try {
      const res = await updateMyProfile({
        name: name.trim(),
        currency,
        phone: phone.trim(),
        notificationPrefs: {
          emailBudgetAlerts,
          emailMonthlySummary,
          realtimeAlerts,
        },
      });
      updateLocalUser(res.data.user);
      setProfileMsg(res.message || 'Profile updated successfully.');
    } catch (err) {
      setProfileErr(
        err instanceof ApiError ? err.message : 'Failed to update profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');

    if (newPassword !== confirmPassword) {
      setPwdErr('New passwords do not match.');
      return;
    }

    setSavingPwd(true);
    try {
      const res = await changeMyPassword({ currentPassword, newPassword });
      setPwdMsg(res.message || 'Password updated. Signing out...');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(async () => {
        await logout();
        navigate('/login', {
          replace: true,
          state: { info: 'Password changed. Please sign in with your new password.' },
        });
      }, 1200);
    } catch (err) {
      setPwdErr(
        err instanceof ApiError ? err.message : 'Failed to change password.'
      );
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            <UserCheck className="h-3.5 w-3.5" />
            Account Settings
          </span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
            Profile &amp;{' '}
            <span className="font-serif-italic text-emerald-950">Preferences</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Signed in as <span className="font-medium text-zinc-800">{user?.email}</span>{' '}
            ({user?.role})
          </p>
        </div>

        {/* Profile & Notifications Form */}
        <form onSubmit={handleProfileSubmit} className="fintara-card space-y-5 p-6">
          <div className="border-b border-zinc-100 pb-4">
            <h2 className="text-base font-semibold text-zinc-900">
              Personal Information
            </h2>
            <p className="text-xs text-zinc-500">
              Used across PDF statements, budgets, and AI insights.
            </p>
          </div>

          {profileErr && <FormAlert type="error" message={profileErr} />}
          {profileMsg && <FormAlert type="success" message={profileMsg} />}

          {/* Avatar Upload Row */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-zinc-100 bg-mint-surface/50 p-4">
            <div className="relative">
              {user?.avatarUrl ? (
                <img
                  src={resolveMediaUrl(user.avatarUrl)}
                  alt={user.name}
                  className="h-16 w-16 rounded-full border-2 border-emerald-200 object-cover shadow-xs"
                />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-forest text-lg font-bold text-white shadow-xs">
                  {initials}
                </span>
              )}
              {uploadingAvatar && (
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-zinc-950/40 text-white">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-zinc-900">Profile Photo</p>
              <p className="text-xs text-zinc-500">
                JPG, PNG, or WebP up to 2MB. Shown in your profile and navigation bar.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {user?.avatarUrl ? 'Change Photo' : 'Upload Photo'}
                </button>
                {user?.avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => void handleRemoveAvatar()}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Default Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Phone (optional)
              </label>
              <input
                type="text"
                maxLength={25}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 000 0000"
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="border-t border-zinc-100 pt-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <Bell className="h-4 w-4 text-emerald-600" />
              Notification Preferences
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3 text-xs">
                <input
                  type="checkbox"
                  checked={emailBudgetAlerts}
                  onChange={(e) => setEmailBudgetAlerts(e.target.checked)}
                  className="mt-0.5 accent-emerald-700"
                />
                <span>
                  <strong className="block text-zinc-800">Budget Alert Emails</strong>
                  Email me when thresholds (80% / 100%) are reached.
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3 text-xs">
                <input
                  type="checkbox"
                  checked={emailMonthlySummary}
                  onChange={(e) => setEmailMonthlySummary(e.target.checked)}
                  className="mt-0.5 accent-emerald-700"
                />
                <span>
                  <strong className="block text-zinc-800">Monthly Summary</strong>
                  Send monthly financial digest to my email.
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3 text-xs">
                <input
                  type="checkbox"
                  checked={realtimeAlerts}
                  onChange={(e) => setRealtimeAlerts(e.target.checked)}
                  className="mt-0.5 accent-emerald-700"
                />
                <span>
                  <strong className="block text-zinc-800">Real-Time Alerts</strong>
                  Push instant Socket.IO notifications in browser.
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Changes
            </button>
          </div>
        </form>

        {/* Change Password Form */}
        <form onSubmit={handlePasswordSubmit} className="fintara-card space-y-4 p-6">
          <div className="border-b border-zinc-100 pb-4">
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
              <KeyRound className="h-4 w-4 text-emerald-600" />
              Change Password
            </h2>
            <p className="text-xs text-zinc-500">
              Changing your password revokes all active sessions for security.
            </p>
          </div>

          {pwdErr && <FormAlert type="error" message={pwdErr} />}
          {pwdMsg && <FormAlert type="success" message={pwdMsg} />}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPwd}
              className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-5 py-2 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:opacity-60"
            >
              {savingPwd && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
            </button>
          </div>
        </form>

        {/* Platform Announcements Card */}
        <section className="fintara-card p-6">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-emerald-600" />
              <div>
                <h2 className="text-base font-semibold text-zinc-900">
                  Platform Announcements
                </h2>
                <p className="text-xs text-zinc-500">
                  Broadcast notices sent by platform administrators.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 tabular-nums">
              {allAnnouncements.length}
            </span>
          </div>

          {allAnnouncements.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-zinc-200 py-8 text-center text-xs text-zinc-500">
              No platform announcements have been broadcasted yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {allAnnouncements.map((ann) => (
                <div
                  key={ann.eventId}
                  className="rounded-xl border border-emerald-100 bg-mint-surface/60 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-emerald-950">{ann.title}</h3>
                    <span className="text-[11px] text-zinc-400">
                      {formatShortDate(ann.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-zinc-600">
                    {ann.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
  );
}
