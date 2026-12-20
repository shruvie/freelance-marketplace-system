'use client';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import ProjectDiscussionWorkspace from '@/components/workflow/ProjectDiscussionWorkspace';

function FreelancerDiscussionContent({ projectId }) {
  const searchParams = useSearchParams();
  return (
    <ProjectDiscussionWorkspace
      projectId={projectId}
      initialProposalId={searchParams?.get('proposal_id') || null}
      initialFreelancerId={searchParams?.get('freelancer_id') || null}
      rolePrefix="freelancer"
    />
  );
}

export default function FreelancerProjectDiscussionPage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-gray-500">Loading discussion...</div>}>
      <FreelancerDiscussionContent projectId={resolved?.id} />
    </Suspense>
  );
}
