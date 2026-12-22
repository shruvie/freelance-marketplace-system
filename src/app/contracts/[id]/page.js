'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import AuthGuard from '@/components/AuthGuard';
import ContractWorkspaceView from '@/components/workflow/ContractWorkspaceView';

function SharedContractWorkspaceInner({ contractId }) {
  const searchParams = useSearchParams();
  return (
    <ContractWorkspaceView
      contractId={contractId}
      initialTab={searchParams?.get('tab') || 'overview'}
    />
  );
}

export default function SharedContractWorkspacePage({ params }) {
  const resolved = use(params);
  return (
    <AuthGuard requireOnboarding={true}>
      <div className="min-h-screen bg-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 pt-2 pb-10">
          <Suspense fallback={<SkeletonRegion label="Loading contract workspace"><DetailSkeleton /></SkeletonRegion>}>
            <SharedContractWorkspaceInner contractId={resolved?.id} />
          </Suspense>
        </div>
      </div>
    </AuthGuard>
  );
}
