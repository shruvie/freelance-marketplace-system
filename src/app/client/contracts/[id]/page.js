'use client';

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
    <Suspense fallback={<div className="p-10 text-center text-sm text-gray-500">Loading contract workspace...</div>}>
      <ClientContractWorkspaceInner contractId={resolved?.id} />
    </Suspense>
  );
}
