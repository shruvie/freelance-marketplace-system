'use client';

import { use } from 'react';
import AuthGuard from '@/components/AuthGuard';
import MilestoneDetailView from '@/components/workflow/MilestoneDetailView';

export default function SharedMilestoneDetailPage({ params }) {
  const resolved = use(params);
  return (
    <AuthGuard requireOnboarding={true}>
      <div className="min-h-screen bg-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 pt-2 pb-10">
          <MilestoneDetailView
            contractId={resolved?.id}
            milestoneId={resolved?.milestoneId}
          />
        </div>
      </div>
    </AuthGuard>
  );
}
