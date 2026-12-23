'use client';

import { useState } from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import EmailOtpVerify from '@/components/EmailOtpVerify';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { Check, Eye, EyeOff } from 'lucide-react';
import { normalizeEmail, passwordChecks, validateEmail, validateFullName, validatePassword } from '@/lib/auth-validation';
import toast from 'react-hot-toast';

import { useGoogleLogin } from '@react-oauth/google';

export default function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('freelancer');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ name: false, email: false, password: false });
  const [verify, setVerify] = useState(null); // { email, sent } once the account exists

  const nameError = validateFullName(fullName);
  const emailError = validateEmail(email);
  const pwContext = { email, fullName };
  const passwordError = validatePassword(password, pwContext);
  const checks = passwordChecks(password, pwContext);
  const touch = (k) => setTouched((t) => ({ ...t, [k]: true }));
  const fieldBorder = (err, isTouched) =>
    err && isTouched ? 'border-red-400 focus:border-red-500' : 'border-gray-300 focus:border-[#34C759]';

  const roles = [
    { id: 'freelancer', label: 'Freelancer' },
    { id: 'client', label: 'Client' }
  ];

  const loginWithGoogle = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setLoading(true);
      try {
        const token = tokenResponse.access_token || tokenResponse.credential;
        const data = await api.auth.googleLogin(token, role);
        localStorage.setItem('token', data.access_token);
        toast.success('Signed in successfully!');
        try {
          const userData = await api.auth.me();
          if (userData.onboarding_status === 'COMPLETED') {
            window.location.href = userData.role.toLowerCase() === 'client' ? '/client/dashboard' : '/freelancer/find-projects';
            return;
          }
        } catch (_) {}
        setTimeout(() => {
          window.location.href = '/onboarding';
        }, 800);
      } catch (err) {
        console.error('Google Sign-In API Error:', err);
        const msg = err.message === 'Failed to fetch'
          ? 'Unable to connect to server. Please check your connection or backend.'
          : (err.message || 'Google login failed');
        toast.error(msg);
      }
      setLoading(false);
    },
    onError: (errorResponse) => {
      console.error('Google OAuth Popup Error:', errorResponse);
      const detail = errorResponse?.error_description || errorResponse?.error || 'Popup closed or blocked';
      toast.error(`Google Sign-In: ${detail}`);
    },
  });

  const handleVerified = async (result) => {
    try {
      // Verification returns a session directly; fall back to a password login only if it didn't.
      if (!result?.access_token) {
        const data = await api.auth.login(verify.email, password);
        localStorage.setItem('token', data.access_token);
      }
      toast.success('Email verified. Welcome to Freloz!');
      setTimeout(() => {
        window.location.href = '/onboarding';
      }, 600);
    } catch (err) {
      toast.error(err.message || 'Verified, but sign-in failed. Please log in.');
      window.location.href = '/login';
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    const firstError = nameError || emailError || passwordError;
    if (firstError) {
      toast.error(firstError);
      return;
    }
    const cleanEmail = normalizeEmail(email);
    setLoading(true);
    try {
      // 1. Create the account (unverified); the server emails a 6-digit code.
      const created = await api.auth.register(cleanEmail, password, fullName.trim().replace(/\s+/g, ' '), role);
      // 2. Show the code screen; login happens once the email is verified.
      setVerify({ email: cleanEmail, sent: created?.otpSent !== false });
      if (created?.otpSent === false) toast.error('We couldn’t send the code. Tap “Send code” to try again.');
    } catch (err) {
      const msg = err.message === 'Failed to fetch'
        ? 'Unable to connect to server. Please check your connection or backend.'
        : (err.message || 'Registration failed');
      toast.error(msg);
    }
    setLoading(false);
  };

  return (
    <AuthShell imageSrc="/login/signup_img.jpg">
      {verify ? (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="max-w-md w-full mx-auto">
          <EmailOtpVerify
            email={verify.email}
            codeSent={verify.sent}
            onVerified={handleVerified}
            onBack={() => setVerify(null)}
          />
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="max-w-md w-full mx-auto"
        >
          <h2 className="text-3xl font-medium text-gray-900 mb-2 text-center">Create an Account</h2>
          <p className="text-gray-500 text-[14px] mb-8 text-center">
            Join our platform to start hiring or finding work.
          </p>

          {/* Role Tabs */}
          <div className="flex space-x-6 mb-8 border-b border-gray-100">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRole(r.id)}
                className={`pb-2 text-sm font-medium transition-colors relative ${role === r.id ? 'text-gray-900' : 'text-gray-500 hover:text-gray-700'
                  }`}
              >
                {r.label}
                {role === r.id && (
                  <motion.div
                    layoutId="activeRoleRegister"
                    className="absolute bottom-[-1px] left-0 right-0 h-0.5 bg-[#34C759]"
                  />
                )}
              </button>
            ))}
          </div>

          <form className="space-y-6" onSubmit={handleRegister}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  maxLength={60}
                  autoComplete="name"
                  onChange={(e) => setFullName(e.target.value)}
                  onBlur={() => touch('name')}
                  aria-invalid={Boolean(nameError && touched.name)}
                  className={`block w-full py-2 border-b ${fieldBorder(nameError, touched.name)} bg-transparent transition-all sm:text-sm outline-none text-gray-900 placeholder-gray-400`}
                  placeholder="John Doe"
                />
                {nameError && touched.name && <p className="mt-1.5 text-xs text-red-500">{nameError}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  maxLength={254}
                  autoComplete="email"
                  inputMode="email"
                  spellCheck={false}
                  onChange={(e) => setEmail(e.target.value.replace(/\s/g, ''))}
                  onBlur={() => touch('email')}
                  aria-invalid={Boolean(emailError && touched.email)}
                  className={`block w-full py-2 border-b ${fieldBorder(emailError, touched.email)} bg-transparent transition-all sm:text-sm outline-none text-gray-900 placeholder-gray-400`}
                  placeholder="you@example.com"
                />
                {emailError && touched.email && <p className="mt-1.5 text-xs text-red-500">{emailError}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  maxLength={64}
                  autoComplete="new-password"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (e.target.value) touch('password');
                  }}
                  aria-invalid={Boolean(passwordError && touched.password)}
                  className={`block w-full py-2 border-b ${fieldBorder(passwordError, touched.password)} bg-transparent transition-all sm:text-sm outline-none pr-10 text-gray-900 placeholder-gray-400`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-0 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
              {touched.password && (
                <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                  {checks.map((c) => (
                    <li
                      key={c.id}
                      className={`flex items-center gap-1.5 text-xs transition-colors ${
                        c.ok ? 'text-[#2EB350]' : 'text-gray-400'
                      }`}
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

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-[#34C759] hover:bg-[#2EB350] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#34C759] transition-all disabled:opacity-50 mt-4"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <div className="mt-8 relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">or sign up with</span>
            </div>
          </div>

          <div className="mt-8">
            <button
              type="button"
              onClick={() => loginWithGoogle()}
              disabled={loading}
              className="w-full flex justify-center items-center py-3 px-4 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 focus:outline-none transition-all disabled:opacity-50"
            >
              <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              Sign up with google
            </button>
          </div>

          <p className="mt-8 text-center text-sm text-gray-600">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-[#34C759] hover:text-[#2EB350]">
              Sign in
            </Link>
          </p>
        </motion.div>
      )}
    </AuthShell>
  );
}
