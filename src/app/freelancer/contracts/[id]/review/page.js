'use client';

import { use } from 'react';
import FreelancerProjectStages from '@/components/workflow/FreelancerProjectStages';

// A contract waiting for acceptance opens on the project's Contract & milestones stage;
// accepting happens there (banner → contract popup).
export default function FreelancerContractReviewPage({ params }) {
  const resolved = use(params);
  return <FreelancerProjectStages contractId={resolved?.id} />;
}
