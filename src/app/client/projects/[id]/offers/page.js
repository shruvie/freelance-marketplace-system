'use client';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import OfferNegotiationWorkspace from '@/components/workflow/OfferNegotiationWorkspace';

function ClientOffersContent({ projectId }) {
  const searchParams = useSearchParams();
  return (
    <OfferNegotiationWorkspace
      projectId={projectId}
      initialOfferId={searchParams?.get('offer_id') || null}
      initialProposalId={searchParams?.get('proposal_id') || null}
      initialFreelancerId={searchParams?.get('freelancer_id') || null}
      initialContractId={searchParams?.get('contract_id') || null}
      rolePrefix="client"
    />
  );
}

export default function ClientProjectOffersPage({ params }) {
  const resolved = use(params);
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-gray-500">Loading offer terms...</div>}>
      <ClientOffersContent projectId={resolved?.id} />
    </Suspense>
  );
}
