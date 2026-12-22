'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { Suspense, use } from 'react';
import { useSearchParams } from 'next/navigation';
import AuthGuard from '@/components/AuthGuard';
import OfferNegotiationWorkspace from '@/components/workflow/OfferNegotiationWorkspace';

function OffersContent({ projectId }) {
  const searchParams = useSearchParams();
  return (
    <OfferNegotiationWorkspace
      projectId={projectId}
      initialOfferId={searchParams?.get('offer_id') || null}
      initialProposalId={searchParams?.get('proposal_id') || null}
      initialFreelancerId={searchParams?.get('freelancer_id') || null}
      initialContractId={searchParams?.get('contract_id') || null}
    />
  );
}

export default function SharedProjectOffersPage({ params }) {
  const resolved = use(params);
  return (
    <AuthGuard requireOnboarding={true}>
      <div className="min-h-screen bg-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 pt-2 pb-10">
          <Suspense fallback={<SkeletonRegion label="Loading offer terms"><DetailSkeleton /></SkeletonRegion>}>
            <OffersContent projectId={resolved?.id} />
          </Suspense>
        </div>
      </div>
    </AuthGuard>
  );
}
