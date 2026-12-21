import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { COURSE_BOARDS, SITE } from '../config/site.js';

export default function LoginPage() {
  const { user, setUser, loading } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState('login'); // 'login' | 'register' | 'forgot'
  const [step, setStep] = useState('credentials'); // 'credentials' | 'otp' | 'reset'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [deliveredVia, setDeliveredVia] = useState('smtp');
  const [cooldown, setCooldown] = useState(0);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    board: 'ICSE',
    studentClass: '',
  });
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!loading && user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/student'} replace />;
  }

  async function handleCredentialsSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const endpoint = tab === 'register' ? '/auth/register' : '/auth/login';
      const payload =
        tab === 'register'
          ? {
              name: form.name,
              email: form.email,
              password: form.password,
              phone: form.phone,
              board: form.board,
              studentClass: form.studentClass,
            }
          : { email: form.email, password: form.password, portal: 'student' };

      const data = await apiRequest(endpoint, { method: 'POST', body: payload });
      if (data.otpRequired === false && data.user) {
        setUser(data.user);
        navigate(data.user.role === 'admin' ? '/admin' : '/student', { replace: true });
        return;
      }
      setPendingEmail(data.email || form.email.trim().toLowerCase());
      setDeliveredVia(data.deliveredVia || 'smtp');
      setInfo(data.message || 'A 6-digit OTP has been sent to your email.');
      setOtp('');
      setStep('otp');
      setCooldown(30);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const data = await apiRequest('/auth/verify-otp', {
        method: 'POST',
        body: { email: pendingEmail, otp: otp.trim(), portal: 'student' },
      });
      setUser(data.user);
      navigate(data.user.role === 'admin' ? '/admin' : '/student', { replace: true });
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
    try {
      const data = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { email: form.email },
      });
      setPendingEmail(data.email || form.email.trim().toLowerCase());
      setDeliveredVia(data.deliveredVia || 'gmail-api');
      setInfo(data.message || 'A 6-digit reset OTP has been sent to your email.');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setStep('reset');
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
      const data = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: {
          email: pendingEmail,
          otp: otp.trim(),
          newPassword,
        },
      });
      setUser(data.user);
      navigate('/student', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0) return;
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const data = await apiRequest('/auth/resend-otp', {
        method: 'POST',
        body: { email: pendingEmail },
      });
      setDeliveredVia(data.deliveredVia || 'gmail-api');
      setInfo(data.message);
      setCooldown(30);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const headerTitle =
    step === 'otp'
      ? 'Verify Email OTP'
      : step === 'reset'
        ? 'Create New Password'
        : tab === 'forgot'
          ? 'Forgot Password'
          : tab === 'login'
            ? 'Student Sign In'
            : 'Create Student Account';

  const headerSub =
    step === 'otp'
      ? `Enter the 6-digit code sent to ${pendingEmail}`
      : step === 'reset'
        ? `Enter the OTP sent to ${pendingEmail} and choose a new password`
        : tab === 'forgot'
          ? 'We will email a 6-digit OTP so you can safely reset your password'
          : tab === 'register'
            ? 'We will send a one-time OTP to confirm your new student account'
            : 'Sign in directly with your Email ID and Password';

  return (
    <>
      <Seo
        title="Student Login"
        description="Sign in with your Email ID and Password, create a verified student account, or reset your password via Email OTP."
      />
      <div className="mx-auto max-w-lg px-4 py-12 sm:py-16">
        <div className="rounded-xl border border-line bg-white shadow-sm overflow-hidden animate-fade-in">
          <div className="bg-navy-mesh px-6 py-6 text-white text-center border-b-4 border-gold">
            <img
              src="/images/the-concept-logo.jpg"
              alt="The Concept Academy logo"
              className="mx-auto mb-3 h-16 w-16 rounded-full object-cover ring-2 ring-gold-light/70 shadow-lg"
            />
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-light">
              {SITE.name} Portal
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold">{headerTitle}</h1>
            <p className="mt-1 text-xs text-slate-300">{headerSub}</p>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {step === 'credentials' && tab !== 'forgot' && (
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-parchment p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setError('');
                    setInfo('');
                  }}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    tab === 'login' ? 'bg-white text-navy shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError('');
                    setInfo('');
                  }}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    tab === 'register' ? 'bg-white text-navy shadow-sm' : 'text-slate-600'
                  }`}
                >
                  New Student Sign Up
                </button>
              </div>
            )}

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

            {step === 'credentials' && tab === 'forgot' && (
              <form onSubmit={handleForgotSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registered Email ID *
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="you@example.com"
                      className="w-full rounded-md border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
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
                    setTab('login');
                    setError('');
                    setInfo('');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </form>
            )}

            {step === 'credentials' && tab !== 'forgot' && (
              <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                {tab === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g., Arjun Mukherjee"
                        className="w-full rounded-md border border-line bg-paper px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Board / Track
                        </label>
                        <select
                          value={form.board}
                          onChange={(e) => setForm({ ...form, board: e.target.value })}
                          className="w-full rounded-md border border-line bg-paper px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                        >
                          {COURSE_BOARDS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Class / Level
                        </label>
                        <input
                          type="text"
                          value={form.studentClass}
                          onChange={(e) => setForm({ ...form, studentClass: e.target.value })}
                          placeholder="e.g., Class XI"
                          className="w-full rounded-md border border-line bg-paper px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Phone Number (optional)
                      </label>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+91 ..."
                        className="w-full rounded-md border border-line bg-paper px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email ID *
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="you@example.com"
                      className="w-full rounded-md border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Password *
                    </label>
                    {tab === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setTab('forgot');
                          setError('');
                          setInfo('');
                        }}
                        className="text-[11px] font-semibold text-navy hover:text-gold transition-colors"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      minLength={tab === 'register' ? 6 : 1}
                      autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder={tab === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                      className="w-full rounded-md border border-line bg-paper pl-9 pr-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
                >
                  {tab === 'register' ? (
                    <UserPlus className="h-4 w-4 text-gold-light" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-gold-light" />
                  )}
                  <span>
                    {busy
                      ? tab === 'register'
                        ? 'Sending OTP...'
                        : 'Signing In...'
                      : tab === 'register'
                        ? 'Create Account & Send OTP'
                        : 'Sign In'}
                  </span>
                </button>
              </form>
            )}

            {step === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 text-center">
                    Enter 6-Digit Email OTP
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

                <button
                  type="submit"
                  disabled={busy || otp.length !== 6}
                  className="w-full rounded-md bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
                >
                  {busy ? 'Verifying...' : 'Verify OTP & Enter Dashboard'}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('credentials');
                      setError('');
                      setInfo('');
                    }}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-navy"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Change Email</span>
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || busy}
                    onClick={handleResend}
                    className="inline-flex items-center gap-1 font-semibold text-navy hover:text-gold disabled:text-slate-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}</span>
                  </button>
                </div>
              </form>
            )}

            {step === 'reset' && (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 text-center">
                    Enter 6-Digit Reset OTP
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
                      setStep('credentials');
                      setTab('login');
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
                    onClick={handleResend}
                    className="inline-flex items-center gap-1 font-semibold text-navy hover:text-gold disabled:text-slate-400"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}</span>
                  </button>
                </div>
              </form>
            )}

            <p className="pt-4 border-t border-line text-center text-xs text-slate-500">
              Are you the academy teacher/admin?{' '}
              <Link to="/admin/login" className="font-semibold text-navy hover:underline">
                Go to Admin Login
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
