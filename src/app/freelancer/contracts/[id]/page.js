'use client';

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
    <Suspense fallback={<div className="p-10 text-center text-sm text-gray-500">Loading contract workspace...</div>}>
      <FreelancerContractWorkspaceInner contractId={resolved?.id} />
    </Suspense>
  );
}
