'use client';

import { Suspense, use, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AuthGuard from '@/components/AuthGuard';
import { api } from '@/lib/api';

function RedirectSharedDiscussion({ projectId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    let active = true;
    async function go() {
      const me = await api.auth.me().catch(() => null);
      if (!active) return;
      const role = (me?.role || '').toLowerCase() === 'client' ? 'client' : 'freelancer';
      const qs = new URLSearchParams();
      if (projectId) qs.set('project_id', String(projectId));
      const proposalId = searchParams?.get('proposal_id');
      const freelancerId = searchParams?.get('freelancer_id') || searchParams?.get('partner_id');
      const panel = searchParams?.get('panel');
      if (proposalId) qs.set('proposal_id', proposalId);
      if (freelancerId) qs.set('partner_id', freelancerId);
      if (panel) qs.set('panel', panel);
      router.replace(`/${role}/messages?${qs.toString()}`);
    }
    go();
    return () => {
      active = false;
    };
  }, [projectId, router, searchParams]);

  return null;
}

export default function SharedProjectDiscussionPage({ params }) {
  const resolved = use(params);
  return (
    <AuthGuard requireOnboarding={true}>
      <Suspense fallback={null}>
        <RedirectSharedDiscussion projectId={resolved?.id} />
      </Suspense>
    </AuthGuard>
  );
}
