'use client';
import { SkeletonRegion, FreelancerProfileSkeleton } from '@/components/Skeleton';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import FreelancerProfileView from '@/components/FreelancerProfileView';

const PAGE_KEY = 'freelancer:profile';

export default function FreelancerProfile() {
  // Same data clients see on /freelancers/[id], so the freelancer previews
  // exactly what is public.
  const [profile, setProfile] = useState(() => readPageCache(PAGE_KEY) ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await api.auth.me();
        const data = await api.freelancers.getPublicProfile(me.id);
        if (!active) return;
        setProfile(data);
        writePageCache(PAGE_KEY, data);
      } catch (err) {
        if (active) setFailed(true);
        if (active && err?.message !== 'Not authenticated') {
          toast.error(err.message || 'Failed to load your profile', { id: 'load-profile-err' });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!profile && failed) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="text-[15px] font-medium text-gray-900">We couldn&apos;t load your profile</p>
        <Link href="/freelancer/settings" className="text-[13px] text-emerald-700 underline underline-offset-2">
          Check your profile settings
        </Link>
      </div>
    );
  }

  if (!profile) {
    return (
      <SkeletonRegion label="Loading profile"><FreelancerProfileSkeleton /></SkeletonRegion>
    );
  }

  // Edits happen in place on this page; errors propagate so the view keeps
  // the form open and shows the message.
  const handleSave = async (payload) => {
    await api.users.updateSettings(profile.id, payload);
    const fresh = await api.freelancers.getPublicProfile(profile.id);
    setProfile(fresh);
    writePageCache(PAGE_KEY, fresh);
  };

  return <FreelancerProfileView freelancer={profile} isOwner onSave={handleSave} />;
}
