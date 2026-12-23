'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, MailCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';

const LENGTH = 6;

/**
 * 6-box email code entry. Calls onVerified() once the server accepts the code.
 * `initialCooldown` seconds must pass before "Resend" is enabled (a code was just sent).
 */
export default function EmailOtpVerify({ email, initialCooldown = 60, codeSent = true, onVerified, onBack }) {
  const [digits, setDigits] = useState(() => Array(LENGTH).fill(''));
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(codeSent ? initialCooldown : 0);
  const [error, setError] = useState('');
  const inputs = useRef([]);

  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async (code) => {
    if (verifying || code.length !== LENGTH) return;
    setVerifying(true);
    setError('');
    try {
      const result = await api.auth.verifyOtp(email, code);
      await onVerified?.(result);
    } catch (err) {
      setError(err.message || 'Verification failed');
      setDigits(Array(LENGTH).fill(''));
      inputs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  };

  const setAt = (idx, value) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[idx] = '';
      setDigits(next);
      return;
    }
    const next = [...digits];
    clean
      .slice(0, LENGTH - idx)
      .split('')
      .forEach((d, i) => {
        next[idx + i] = d;
      });
    setDigits(next);
    setError('');
    const focusIdx = Math.min(idx + clean.length, LENGTH - 1);
    inputs.current[focusIdx]?.focus();
    const code = next.join('');
    if (code.length === LENGTH && !next.includes('')) submit(code);
  };

  const onKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < LENGTH - 1) {
      inputs.current[idx + 1]?.focus();
    } else if (e.key === 'Enter') {
      submit(digits.join(''));
    }
  };

  const resend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setError('');
    try {
      const res = await api.auth.sendOtp(email);
      setCooldown(res.cooldown || 60);
      toast.success('A new code is on its way');
    } catch (err) {
      if (err.retryAfter) setCooldown(err.retryAfter);
      setError(err.message || 'Could not send code');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-7">
      <div className="space-y-3">
        <span className="w-12 h-12 rounded-2xl bg-[#34C759]/10 text-[#2EB350] flex items-center justify-center">
          <MailCheck className="w-6 h-6" />
        </span>
        <h2 className="text-2xl font-semibold text-gray-900 tracking-tight">Check your email</h2>
        <p className="text-sm text-gray-500 leading-relaxed">
          {codeSent ? 'We sent a 6-digit code to ' : 'Request a code to verify '}
          <span className="font-medium text-gray-900 break-all">{email}</span>
          {codeSent ? '. It expires in 10 minutes.' : '.'}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {digits.map((d, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputs.current[idx] = el;
            }}
            value={d}
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${idx + 1}`}
            maxLength={LENGTH}
            disabled={verifying}
            onChange={(e) => setAt(idx, e.target.value)}
            onKeyDown={(e) => onKeyDown(idx, e)}
            onFocus={(e) => e.target.select()}
            className={`w-full max-w-[52px] aspect-square rounded-xl border-2 text-center text-xl font-semibold text-gray-900 outline-none transition-colors disabled:opacity-60 ${
              error ? 'border-red-300 bg-red-50/40' : d ? 'border-[#34C759] bg-white' : 'border-gray-200 bg-gray-50 focus:border-[#34C759] focus:bg-white'
            }`}
          />
        ))}
      </div>

      {error && <p className="text-sm text-red-500 -mt-3">{error}</p>}

      <button
        type="button"
        onClick={() => submit(digits.join(''))}
        disabled={verifying || digits.includes('')}
        className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-[#34C759] hover:bg-[#2EB350] transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2"
      >
        {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
        {verifying ? 'Verifying…' : 'Verify email'}
      </button>

      <div className="flex items-center justify-between text-sm">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-gray-500 hover:text-gray-800"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0 || resending}
          className="font-medium text-[#2EB350] hover:text-[#279a45] disabled:text-gray-400 disabled:cursor-not-allowed"
        >
          {resending ? 'Sending…' : cooldown > 0 ? `Resend code in ${cooldown}s` : codeSent ? 'Resend code' : 'Send code'}
        </button>
      </div>
    </div>
  );
}
