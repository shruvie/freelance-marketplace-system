'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import FreelancerProjectStages from '@/components/workflow/FreelancerProjectStages';

// Opened from a proposal: /freelancer/projects/:projectId?proposal_id=…
function FreelancerProjectInner({ projectId }) {
  const searchParams = useSearchParams();
  return (
    <FreelancerProjectStages
      projectId={projectId}
      proposalId={searchParams?.get('proposal_id') || null}
    />
  );
}

export default function FreelancerProjectPage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={<SkeletonRegion label="Loading project"><DetailSkeleton /></SkeletonRegion>}>
      <FreelancerProjectInner projectId={resolved?.id} />
    </Suspense>
  );
}
