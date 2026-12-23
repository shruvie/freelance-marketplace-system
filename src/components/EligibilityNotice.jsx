'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';

// Fetches the rule-based suitability result for the signed-in freelancer.
// Returns { status: 'idle' | 'loading' | 'done' | 'error', result }.
// The server enforces the same rules on submit, so this is only a preview.
export function useEligibility(projectId, enabled = true) {
  const [state, setState] = useState({ key: null, status: 'idle', result: null });
  const key = enabled && projectId ? String(projectId) : null;

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    api.projects
      .checkEligibility(key)
      .then((result) => {
        if (!cancelled) setState({ key, status: 'done', result });
      })
      .catch(() => {
        if (!cancelled) setState({ key, status: 'error', result: null });
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!key) return { status: 'idle', result: null, eligible: null };
  // A key that has not resolved yet is still loading.
  if (state.key !== key) return { status: 'loading', result: null, eligible: null };
  return {
    status: state.status,
    result: state.result,
    // null = unknown (still loading or check failed): the server decides on submit.
    eligible: state.status === 'done' ? Boolean(state.result?.eligible) : null,
  };
}

export default function EligibilityNotice({ eligibility, profileHref = '/freelancer/profile' }) {
  if (!eligibility || eligibility.status !== 'done' || !eligibility.result) return null;
  const { eligible, missing = [] } = eligibility.result;

  if (eligible) {
    return (
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 text-emerald-800 text-[13px]">
        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
        <span>You meet this project&apos;s requirements and can submit a proposal.</span>
      </div>
    );
  }

  return (
    <div className="p-3.5 rounded-xl bg-amber-50 text-amber-900 text-[13px]">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
        <div className="space-y-1.5">
          <p className="font-medium">You can&apos;t apply yet. Missing requirements:</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <p>
            If you have these, add them to your{' '}
            <Link href={profileHref} className="underline font-medium">
              profile
            </Link>{' '}
            and try again.
          </p>
        </div>
      </div>
    </div>
  );
}
