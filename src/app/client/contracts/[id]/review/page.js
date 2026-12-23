'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import ContractReviewWorkspace from '@/components/workflow/ContractReviewWorkspace';

// A contract waiting for acceptance opens on its project's page, which lands on the
// Contract & milestones stage; accepting happens there (banner → contract popup).
// Falls back to the standalone review screen if the project can't be resolved.
export default function ClientContractReviewPage({ params }) {
  const resolved = use(params);
  const router = useRouter();
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    let active = true;
    api.contracts
      .getWorkspace(resolved?.id)
      .then((ws) => {
        if (!active) return;
        const pid = ws?.contract?.projectId;
        if (pid) router.replace(`/client/projects/${pid}`);
        else setFallback(true);
      })
      .catch(() => active && setFallback(true));
    return () => {
      active = false;
    };
  }, [resolved?.id, router]);

  if (fallback) return <ContractReviewWorkspace contractId={resolved?.id} rolePrefix="client" />;
  return (
    <SkeletonRegion label="Opening contract">
      <DetailSkeleton />
    </SkeletonRegion>
  );
}
