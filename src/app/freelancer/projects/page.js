'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function FreelancerProjectsPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/freelancer/messages');
  }, [router]);
  return null;
}
