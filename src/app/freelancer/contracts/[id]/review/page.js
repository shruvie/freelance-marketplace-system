'use client';

import { Suspense, use } from 'react';
import ContractReviewWorkspace from '@/components/workflow/ContractReviewWorkspace';

export default function FreelancerContractReviewPage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-gray-500">Loading contract review...</div>}>
      <ContractReviewWorkspace contractId={resolved?.id} rolePrefix="freelancer" />
    </Suspense>
  );
}
