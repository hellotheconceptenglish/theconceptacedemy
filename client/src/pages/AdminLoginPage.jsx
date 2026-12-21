import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { KeyRound, User } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SITE } from '../config/site.js';

export default function AdminLoginPage() {
  const { user, setUser, loading } = useAuth();
  const navigate = useNavigate();

  const [adminId, setAdminId] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!loading && user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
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
            <h1 className="font-display text-2xl font-bold">Admin Portal</h1>
            <p className="mt-1 text-xs text-slate-300">
              {SITE.name} &bull; Teacher Management Access
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-4">
            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                {error}
              </div>
            )}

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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password
                </label>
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
