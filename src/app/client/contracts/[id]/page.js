'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import ContractWorkspaceView from '@/components/workflow/ContractWorkspaceView';

function ClientContractWorkspaceInner({ contractId }) {
  const searchParams = useSearchParams();
  return (
    <ContractWorkspaceView
      contractId={contractId}
      rolePrefix="client"
      initialTab={searchParams?.get('tab') || 'overview'}
    />
  );
}

export default function ClientContractWorkspacePage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={<SkeletonRegion label="Loading contract workspace"><DetailSkeleton /></SkeletonRegion>}>
      <ClientContractWorkspaceInner contractId={resolved?.id} />
    </Suspense>
  );
}
