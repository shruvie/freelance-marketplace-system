'use client';
import { SkeletonRegion, FreelancerProfileSkeleton } from '@/components/Skeleton';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import FreelancerProfileView from '@/components/FreelancerProfileView';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

export default function PublicFreelancerProfilePage({ params }) {
  const resolved = use(params);
  const freelancerId = resolved?.id;
  const searchParams = useSearchParams();
  const initialProjectId = searchParams?.get('project_id') || '';
  const router = useRouter();

  const [freelancer, setFreelancer] = useState(null);
  const [viewer, setViewer] = useState(null);
  const [clientProjects, setClientProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [fl, me] = await Promise.all([
          api.freelancers.getPublicProfile(freelancerId),
          api.auth.me().catch(() => null),
        ]);
        if (!active) return;
        setFreelancer(fl);
        setViewer(me);

        if (me?.id && (me.role || '').toLowerCase() === 'client') {
          const ws = await api.clients.getWorkspace(me.id).catch(() => null);
          if (!active) return;
          const matchingProjects = (ws?.projects || []).filter((p) =>
            (ws?.proposals || []).some(
              (pr) => Number(pr.projectId) === Number(p.id) && Number(pr.freelancerId) === Number(freelancerId)
            )
          );
          const fallbackProjects = matchingProjects.length > 0 ? matchingProjects : ws?.projects || [];
          setClientProjects(fallbackProjects);
          if (!initialProjectId && fallbackProjects.length > 0) {
            setSelectedProjectId(String(fallbackProjects[0].id));
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'Freelancer profile unavailable');
      } finally {
        if (active) setLoading(false);
      }
    }
    if (freelancerId) load();
    return () => {
      active = false;
    };
  }, [freelancerId, initialProjectId]);

  const handleOpenDirectChat = () => {
    if (!freelancer) return;
    if (!viewer?.id) {
      toast.error('Please sign in to initiate a conversation');
      router.push('/login');
      return;
    }
    window.dispatchEvent(
      new CustomEvent('open-messages-sidebar', {
        detail: {
          partner: {
            partnerId: freelancer.id,
            partnerName: freelancer.name,
            partnerRole: 'freelancer',
            partnerTitle: freelancer.title,
            partnerAvatar: freelancer.avatar || null,
          },
        },
      })
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <SkeletonRegion label="Loading profile" className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6"><FreelancerProfileSkeleton /></SkeletonRegion>
      </div>
    );
  }

  if (error || !freelancer) {
    return (
      <div className="min-h-screen bg-white">
        <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
          <h1 className="text-2xl font-medium text-gray-900">Freelancer Not Found</h1>
          <p className="text-sm text-gray-500">{error || 'This freelancer profile is unavailable.'}</p>
          <Link
            href="/freelancers"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700"
          >
            <ArrowLeft className="w-4 h-4" /> Browse Freelancers
          </Link>
        </div>
      </div>
    );
  }

  const isClient = (viewer?.role || '').toLowerCase() === 'client';
  const isSelf = viewer?.id != null && String(viewer.id) === String(freelancer.id);

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <Link
          href={isClient ? '/client/find-freelancers' : '/freelancers'}
          className="inline-flex items-center gap-2 text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Talent
        </Link>

        <FreelancerProfileView
          freelancer={freelancer}
          isOwner={isSelf}
          actions={
            isSelf ? (
              <Link
                href="/freelancer/profile"
                className="px-6 py-2.5 rounded-md border border-gray-300 bg-white hover:bg-[#F5F7F8] text-[14px] font-medium text-gray-900 transition-colors"
              >
                Edit profile
              </Link>
            ) : (
              <>
                {/* Client conversation actions (never sends an automatic message) */}
                {isClient && clientProjects.length > 0 && (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      aria-label="Select project for conversation"
                      className="max-w-[180px] h-[44px] px-3 rounded-md bg-white border border-gray-300 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-600"
                    >
                      {clientProjects.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedProjectId}
                      onClick={() =>
                        router.push(`/client/messages?project_id=${selectedProjectId}&partner_id=${freelancer.id}`)
                      }
                      className="h-[44px] px-5 rounded-md border border-gray-300 bg-white hover:bg-[#F5F7F8] text-[14px] font-medium text-gray-900 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Project discussion
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleOpenDirectChat}
                  className="h-[44px] px-7 rounded-md bg-emerald-600 hover:bg-emerald-700 text-[14px] font-medium text-white transition-colors cursor-pointer"
                >
                  Message
                </button>
              </>
            )
          }
        />
      </div>
    </div>
  );
}
