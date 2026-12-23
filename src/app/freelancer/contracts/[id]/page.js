'use client';

import { use } from 'react';
import FreelancerProjectStages from '@/components/workflow/FreelancerProjectStages';

export default function FreelancerContractWorkspacePage({ params }) {
  const resolved = use(params);
  return <FreelancerProjectStages contractId={resolved?.id} />;
}
