'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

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
    <Suspense fallback={<SkeletonRegion label="Loading offer terms"><DetailSkeleton /></SkeletonRegion>}>
      <ClientOffersContent projectId={resolved?.id} />
    </Suspense>
  );
}
