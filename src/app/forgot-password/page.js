'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthShell from '@/components/AuthShell';
import { api } from '@/lib/api';
import { normalizeEmail, passwordChecks, validateEmail, validatePassword } from '@/lib/auth-validation';

// Full reload so the new session is picked up everywhere.
const go = (url) => window.location.assign(url);

const underline =
  'block w-full py-2 border-b bg-transparent transition-all sm:text-sm outline-none text-gray-900 placeholder-gray-400';

function ForgotPasswordInner() {
  const searchParams = useSearchParams();
  const [step, setStep] = useState('email'); // 'email' | 'reset'
  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const cleanEmail = normalizeEmail(email);
  const checks = passwordChecks(password, { email: cleanEmail });
  const passwordError = validatePassword(password, { email: cleanEmail });

  const sendCode = async (e) => {
    e?.preventDefault?.();
    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.auth.forgotPassword(cleanEmail);
      setCooldown(res.cooldown || 60);
      setStep('reset');
      toast.success('If an account exists for this email, a code is on its way');
    } catch (err) {
      if (err.retryAfter) {
        // A code was sent moments ago and is still valid.
        setCooldown(err.retryAfter);
        setStep('reset');
      } else {
        setError(err.message || 'Could not send code');
      }
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    if (code.length !== 6) return setError('Enter the 6-digit code from your email');
    if (passwordError) return setError(passwordError);
    if (password !== confirm) return setError('Passwords don’t match');
    setBusy(true);
    setError('');
    try {
      const res = await api.auth.resetPassword(cleanEmail, code, password);
      toast.success('Password updated. You’re signed in.');
      if (!res.access_token) {
        go('/login');
        return;
      }
      try {
        const me = await api.auth.me();
        const role = me?.role?.toLowerCase();
        if (role === 'admin') go('/admin');
        else if (me?.onboarding_status !== 'COMPLETED') go('/onboarding');
        else go(role === 'client' ? '/client/dashboard' : '/freelancer/dashboard');
      } catch {
        go('/onboarding');
      }
    } catch (err) {
      setError(err.message || 'Could not reset password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell imageSrc="/login/signin_img.webp">
      <motion.div
        key={step}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="max-w-md w-full mx-auto"
      >
        <span className="w-12 h-12 rounded-2xl bg-[#34C759]/10 text-[#2EB350] flex items-center justify-center mb-4">
          <KeyRound className="w-6 h-6" />
        </span>

        {step === 'email' ? (
          <form onSubmit={sendCode} className="space-y-7">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold text-gray-900 tracking-tight">Forgot your password?</h2>
              <p className="text-sm text-gray-500 leading-relaxed">
                Enter the email you signed up with and we&apos;ll send you a 6-digit code to reset it.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                Email Address
              </label>
              <input
                type="email"
                required
                autoFocus
                value={email}
                maxLength={254}
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                onChange={(e) => {
                  setEmail(e.target.value.replace(/\s/g, ''));
                  setError('');
                }}
                className={`${underline} ${error ? 'border-red-400' : 'border-gray-300 focus:border-[#34C759]'}`}
                placeholder="you@example.com"
              />
              {error && <p className="mt-1.5 text-xs text-red-500">{error}</p>}
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-[#34C759] hover:bg-[#2EB350] transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {busy ? 'Sending code…' : 'Send reset code'}
            </button>
          </form>
        ) : (
          <form onSubmit={resetPassword} className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold text-gray-900 tracking-tight">Reset your password</h2>
              <p className="text-sm text-gray-500 leading-relaxed">
                If <span className="font-medium text-gray-900 break-all">{cleanEmail}</span> has an account, we sent it a
                6-digit code. It expires in 10 minutes.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">Code</label>
              <input
                value={code}
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                className={`${underline} border-gray-300 focus:border-[#34C759] text-xl tracking-[0.5em] font-semibold`}
                placeholder="••••••"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  maxLength={64}
                  autoComplete="new-password"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  className={`${underline} border-gray-300 focus:border-[#34C759] pr-10`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {password && (
                <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                  {checks.map((c) => (
                    <li
                      key={c.id}
                      className={`flex items-center gap-1.5 text-xs ${c.ok ? 'text-[#2EB350]' : 'text-gray-400'}`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                          c.ok ? 'bg-[#34C759] text-white' : 'border border-gray-300'
                        }`}
                      >
                        {c.ok && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                      </span>
                      {c.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                Confirm New Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirm}
                maxLength={64}
                autoComplete="new-password"
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setError('');
                }}
                className={`${underline} ${
                  confirm && confirm !== password ? 'border-red-400' : 'border-gray-300 focus:border-[#34C759]'
                }`}
                placeholder="••••••••"
              />
              {confirm && confirm !== password && (
                <p className="mt-1.5 text-xs text-red-500">Passwords don&apos;t match</p>
              )}
            </div>

            {error && <p className="text-sm text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-[#34C759] hover:bg-[#2EB350] transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {busy ? 'Updating…' : 'Reset password & sign in'}
            </button>

            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setCode('');
                  setError('');
                }}
                className="inline-flex items-center gap-1.5 text-gray-500 hover:text-gray-800"
              >
                <ArrowLeft className="w-4 h-4" /> Change email
              </button>
              <button
                type="button"
                onClick={() => sendCode()}
                disabled={cooldown > 0 || busy}
                className="font-medium text-[#2EB350] hover:text-[#279a45] disabled:text-gray-400 disabled:cursor-not-allowed"
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        <p className="mt-8 text-center text-sm text-gray-600">
          Remembered it?{' '}
          <Link href="/login" className="font-semibold text-[#34C759] hover:text-[#2EB350]">
            Back to sign in
          </Link>
        </p>
      </motion.div>
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordInner />
    </Suspense>
  );
}
