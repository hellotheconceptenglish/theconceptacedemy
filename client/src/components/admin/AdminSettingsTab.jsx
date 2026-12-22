import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Mail, ShieldCheck, User } from 'lucide-react';
import { apiRequest } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AdminSettingsTab({ showToast }) {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [newAdminId, setNewAdminId] = useState(user?.email || '');
  const [recoveryEmail, setRecoveryEmail] = useState(user?.recoveryEmail || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user?.recoveryEmail !== undefined) {
      setRecoveryEmail(user.recoveryEmail || '');
    }
  }, [user?.recoveryEmail]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      showToast('New password and confirmation do not match.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/auth/admin/credentials', {
        method: 'PUT',
        body: {
          currentPassword,
          name: name.trim(),
          newAdminId: newAdminId.trim(),
          recoveryEmail: recoveryEmail.trim(),
          newPassword: newPassword || undefined,
        },
      });
      if (res.user) setUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast(res.message || 'Admin credentials updated successfully.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 rounded-2xl border border-line bg-white p-6 sm:p-8 shadow-xs space-y-5"
      >
        <div className="flex items-start gap-3 border-b border-line pb-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-gold-light">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold text-navy">
              Admin Login ID &amp; Password
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Update your display name, Admin ID (no email required), or password. Enter your
              current password to confirm.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name</label>
          <div className="relative">
            <User className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Admin ID
          </label>
          <div className="relative">
            <User className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              required
              autoComplete="username"
              value={newAdminId}
              onChange={(e) => setNewAdminId(e.target.value)}
              placeholder="e.g., concept_admin"
              className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Letters, numbers, dots, underscores, hyphens, or @ (3–80 chars, no spaces).
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Recovery Email (for Forgot Password OTP)
          </label>
          <div className="relative">
            <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="email"
              required
              autoComplete="email"
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              placeholder="e.g., teacher@gmail.com"
              className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            If you forget the admin password (or ID), the 6-digit reset OTP is sent to this email.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-line">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password (optional)
            </label>
            <input
              type="password"
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current"
              className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-xl border border-gold/35 bg-parchment/60 p-4">
          <label className="block text-xs font-semibold text-navy mb-1">
            Current Password * (required to save)
          </label>
          <div className="relative">
            <KeyRound className="h-4 w-4 text-gold absolute left-3 top-3" />
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current admin password"
              className="w-full rounded-xl border border-line bg-white pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
        >
          {busy ? 'Updating Credentials...' : 'Save Admin Credentials'}
        </button>
      </form>

      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-navy-mesh text-white p-6 border border-gold/35 shadow-sm space-y-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-light">
            Portal Architecture
          </p>
          <h3 className="font-display text-lg font-bold">Security &amp; Storage</h3>
          <ul className="space-y-2.5 text-xs text-slate-200 pt-1">
            {[
              'Admin sign-in uses direct Admin ID + Password (no OTP required for normal login).',
              'If you forget the admin password, Forgot Password sends a 6-digit OTP (plus your current Admin ID) to your Recovery Email above.',
              'Changing Admin ID, recovery email, or password refreshes your secure session cookie immediately.',
              'Students confirm their email once with OTP during sign-up, then sign in with Email + Password. Forgot Password uses Email OTP.',
              'Course books and study materials are stored privately in Google Drive and trimmed server-side for previews.',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5 space-y-2 text-xs">
          <h4 className="font-display text-sm font-bold text-navy">Keyboard Shortcuts</h4>
          <div className="flex items-center justify-between py-1.5 border-b border-line/70">
            <span className="text-slate-600">Open Quick Search &amp; Actions</span>
            <kbd className="rounded-md border border-line bg-parchment px-2 py-0.5 font-mono text-[11px] font-bold text-navy">
              Ctrl + K
            </kbd>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-slate-600">Close any Drawer or Dialog</span>
            <kbd className="rounded-md border border-line bg-parchment px-2 py-0.5 font-mono text-[11px] font-bold text-navy">
              ESC
            </kbd>
          </div>
        </div>
      </div>
    </div>
  );
}
