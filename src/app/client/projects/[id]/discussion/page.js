'use client';

import { Suspense, use, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function RedirectClientDiscussion({ projectId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const qs = new URLSearchParams();
    if (projectId) qs.set('project_id', String(projectId));
    const proposalId = searchParams?.get('proposal_id');
    const freelancerId = searchParams?.get('freelancer_id') || searchParams?.get('partner_id');
    const panel = searchParams?.get('panel');
    if (proposalId) qs.set('proposal_id', proposalId);
    if (freelancerId) qs.set('partner_id', freelancerId);
    if (panel) qs.set('panel', panel);
    router.replace(`/client/messages?${qs.toString()}`);
  }, [projectId, router, searchParams]);

  return null;
}

export default function ClientProjectDiscussionPage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={null}>
      <RedirectClientDiscussion projectId={resolved?.id} />
    </Suspense>
  );
}
