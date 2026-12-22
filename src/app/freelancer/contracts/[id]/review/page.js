'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { Suspense, use } from 'react';
import ContractReviewWorkspace from '@/components/workflow/ContractReviewWorkspace';

export default function FreelancerContractReviewPage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={<SkeletonRegion label="Loading contract review"><DetailSkeleton /></SkeletonRegion>}>
      <ContractReviewWorkspace contractId={resolved?.id} rolePrefix="freelancer" />
    </Suspense>
  );
}
