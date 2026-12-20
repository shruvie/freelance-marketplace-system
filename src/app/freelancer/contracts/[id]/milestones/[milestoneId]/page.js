'use client';

import { use } from 'react';
import MilestoneDetailView from '@/components/workflow/MilestoneDetailView';

export default function FreelancerMilestoneDetailPage({ params }) {
  const resolved = use(params);
  return (
    <MilestoneDetailView
      contractId={resolved?.id}
      milestoneId={resolved?.milestoneId}
      rolePrefix="freelancer"
    />
  );
}
