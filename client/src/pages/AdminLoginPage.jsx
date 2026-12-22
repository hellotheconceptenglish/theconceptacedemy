import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, RefreshCw, User } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SITE } from '../config/site.js';

export default function AdminLoginPage() {
  const { user, setUser, loading } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [adminId, setAdminId] = useState('');
  const [pendingAdminId, setPendingAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [deliveredVia, setDeliveredVia] = useState('gmail-api');
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!loading && user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: { adminId, password, portal: 'admin' },
      });
      if (!data?.user) {
        throw new Error('Unable to complete sign-in. Please try again.');
      }
      setUser(data.user);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotSendOtp(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    const trimmedId = adminId.trim();
    try {
      const data = await apiRequest('/auth/admin/forgot-password', {
        method: 'POST',
        body: { adminId: trimmedId },
      });
      setPendingAdminId(trimmedId);
      setMaskedEmail(data.maskedEmail || 'your recovery email');
      setDeliveredVia(data.deliveredVia || 'gmail-api');
      setInfo(data.message || 'A 6-digit password reset OTP has been sent to your recovery email.');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setMode('reset');
      setCooldown(30);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResendOtp() {
    if (cooldown > 0) return;
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const data = await apiRequest('/auth/admin/forgot-password', {
        method: 'POST',
        body: { adminId: pendingAdminId },
      });
      setMaskedEmail(data.maskedEmail || maskedEmail);
      setDeliveredVia(data.deliveredVia || 'gmail-api');
      setInfo(data.message || 'A fresh 6-digit reset OTP has been sent to your recovery email.');
      setCooldown(30);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResetSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest('/auth/admin/reset-password', {
        method: 'POST',
        body: {
          adminId: pendingAdminId,
          otp: otp.trim(),
          newPassword,
        },
      });
      if (!data?.user) {
        throw new Error('Could not complete password reset. Please try again.');
      }
      setUser(data.user);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const headerTitle =
    mode === 'forgot'
      ? 'Recover Admin Access'
      : mode === 'reset'
        ? 'Create New Password'
        : 'Admin Portal';

  const headerSub =
    mode === 'forgot'
      ? 'Receive a 6-digit reset OTP on your configured recovery email'
      : mode === 'reset'
        ? `Enter the OTP sent to ${maskedEmail} and set a new password`
        : `${SITE.name} • Teacher Management Access`;

  return (
    <>
      <Seo title="Admin Login" description="Private management login for THE CONCEPT Academy." />
      <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
        <div className="rounded-xl border border-line bg-white shadow-sm overflow-hidden animate-fade-in">
          <div className="bg-navy-mesh px-6 py-6 text-white text-center border-b-4 border-gold">
            <img
              src="/images/the-concept-logo.jpg"
              alt="THE CONCEPT Academy logo"
              className="mx-auto mb-3 h-16 w-16 rounded-full object-cover ring-2 ring-gold-light/70 shadow-lg"
            />
            <h1 className="font-display text-2xl font-bold">{headerTitle}</h1>
            <p className="mt-1 text-xs text-slate-300">{headerSub}</p>
          </div>

          <div className="p-6 sm:p-8 space-y-4">
            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                {error}
              </div>
            )}

            {info && (
              <div
                className={`rounded-md border px-4 py-3 text-xs ${
                  deliveredVia === 'console'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                }`}
              >
                {info}
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleSubmit} className="space-y-4">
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
                      value={adminId}
                      onChange={(e) => setAdminId(e.target.value)}
                      placeholder="Enter admin ID"
                      className="w-full rounded-md border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError('');
                        setInfo('');
                      }}
                      className="text-[11px] font-semibold text-navy hover:text-gold transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full rounded-md border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-md bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
                >
                  {busy ? 'Signing In...' : 'Sign In'}
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgotSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admin ID <span className="font-normal text-slate-400">(optional if forgotten)</span>
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      autoComplete="username"
                      value={adminId}
                      onChange={(e) => setAdminId(e.target.value)}
                      placeholder="Leave blank to send to recovery email"
                      className="w-full rounded-md border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    The reset OTP and your current Admin ID will be emailed to the recovery email
                    saved in Admin Settings.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4 text-gold-light" />
                  <span>{busy ? 'Sending Reset OTP...' : 'Send Reset OTP'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfo('');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Admin Sign In</span>
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 text-center">
                    Enter 6-Digit Recovery OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    pattern="\d{6}"
                    required
                    autoFocus
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full rounded-md border-2 border-navy/30 bg-paper px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.5em] text-navy focus:border-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    New Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-md border border-line bg-paper px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Confirm New Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-md border border-line bg-paper px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || otp.length !== 6}
                  className="w-full rounded-md bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
                >
                  {busy ? 'Saving Password...' : 'Save New Password & Sign In'}
                </button>
                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setInfo('');
                    }}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-navy"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Sign In</span>
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || busy}
                    onClick={handleResendOtp}
                    className="inline-flex items-center gap-1 font-semibold text-navy hover:text-gold disabled:text-slate-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}</span>
                  </button>
                </div>
              </form>
            )}

            <p className="pt-4 border-t border-line text-center text-xs text-slate-500">
              <Link to="/login" className="hover:text-navy">
                &larr; Student Login Portal
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
