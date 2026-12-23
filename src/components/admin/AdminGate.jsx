'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';

const INPUT =
  'w-full h-11 px-3.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10';

// Only signed-in admins see the admin pages. Everyone else gets an admin
// sign-in form; a signed-in non-admin is told their account has no access.
// The admin data API checks the role again on the server.
export default function AdminGate({ children }) {
  const [status, setStatus] = useState('checking'); // checking | admin | denied | signed-out
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const token = localStorage.getItem('token');
    const check = token ? api.auth.me() : Promise.reject(new Error('signed out'));
    check
      .then((me) => {
        if (cancelled) return;
        setStatus(String(me?.role || '').toLowerCase() === 'admin' ? 'admin' : 'denied');
      })
      .catch(() => {
        if (!cancelled) setStatus('signed-out');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    const previousToken = localStorage.getItem('token');
    const previousRefresh = localStorage.getItem('refresh_token');
    try {
      const data = await api.auth.login(email.trim(), password);
      localStorage.setItem('token', data.access_token);
      api.auth.clearCache();
      const me = await api.auth.me();
      if (String(me?.role || '').toLowerCase() !== 'admin') {
        // Not an admin: put back whatever session was there before.
        if (previousToken) localStorage.setItem('token', previousToken);
        else localStorage.removeItem('token');
        if (previousRefresh) localStorage.setItem('refresh_token', previousRefresh);
        else localStorage.removeItem('refresh_token');
        api.auth.clearCache();
        setError('This account does not have admin access.');
        return;
      }
      window.location.reload();
    } catch (err) {
      setError(err.message === 'Failed to fetch' ? 'Unable to connect to server.' : err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'admin') return children;

  if (status === 'checking') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white border border-gray-200/80 rounded-2xl p-7 space-y-4"
      >
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-gray-900 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </span>
          <div>
            <h1 className="text-lg font-medium text-gray-900">Admin sign in</h1>
            <p className="text-xs text-gray-500">Restricted to marketplace administrators</p>
          </div>
        </div>

        {status === 'denied' && !error && (
          <p className="text-[13px] text-amber-800 bg-amber-50 rounded-xl p-3">
            You are signed in with an account that does not have admin access. Sign in with an admin account to continue.
          </p>
        )}
        {error && <p className="text-[13px] text-red-700 bg-red-50 rounded-xl p-3">{error}</p>}

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-gray-600">Email</span>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-gray-600">Password</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT}
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Sign in to admin
        </button>
      </form>
    </div>
  );
}
