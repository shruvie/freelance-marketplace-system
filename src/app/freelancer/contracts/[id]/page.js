'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import ContractWorkspaceView from '@/components/workflow/ContractWorkspaceView';

function FreelancerContractWorkspaceInner({ contractId }) {
  const searchParams = useSearchParams();
  return (
    <ContractWorkspaceView
      contractId={contractId}
      rolePrefix="freelancer"
      initialTab={searchParams?.get('tab') || 'overview'}
    />
  );
}

export default function FreelancerContractWorkspacePage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={<SkeletonRegion label="Loading contract workspace"><DetailSkeleton /></SkeletonRegion>}>
      <FreelancerContractWorkspaceInner contractId={resolved?.id} />
    </Suspense>
  );
}
