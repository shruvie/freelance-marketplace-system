'use client';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import AuthGuard from '@/components/AuthGuard';
import ProjectDiscussionWorkspace from '@/components/workflow/ProjectDiscussionWorkspace';

function DiscussionContent({ projectId }) {
  const searchParams = useSearchParams();
  const proposalId = searchParams?.get('proposal_id') || null;
  const freelancerId = searchParams?.get('freelancer_id') || null;

  return (
    <ProjectDiscussionWorkspace
      projectId={projectId}
      initialProposalId={proposalId}
      initialFreelancerId={freelancerId}
    />
  );
}

export default function SharedProjectDiscussionPage({ params }) {
  const resolved = use(params);
  return (
    <AuthGuard requireOnboarding={true}>
      <div className="min-h-screen bg-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 pt-2 pb-10">
          <Suspense fallback={<div className="p-10 text-center text-sm text-gray-500">Loading discussion...</div>}>
            <DiscussionContent projectId={resolved?.id} />
          </Suspense>
        </div>
      </div>
    </AuthGuard>
  );
}
