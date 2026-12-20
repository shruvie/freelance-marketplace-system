'use client';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import ProjectDiscussionWorkspace from '@/components/workflow/ProjectDiscussionWorkspace';

function ClientDiscussionContent({ projectId }) {
  const searchParams = useSearchParams();
  return (
    <ProjectDiscussionWorkspace
      projectId={projectId}
      initialProposalId={searchParams?.get('proposal_id') || null}
      initialFreelancerId={searchParams?.get('freelancer_id') || null}
      rolePrefix="client"
    />
  );
}

export default function ClientProjectDiscussionPage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-gray-500">Loading discussion...</div>}>
      <ClientDiscussionContent projectId={resolved?.id} />
    </Suspense>
  );
}
