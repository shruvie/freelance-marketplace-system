'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
} from 'lucide-react';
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
        <div className="max-w-5xl mx-auto px-6 py-16 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium text-gray-500">Loading freelancer profile...</p>
        </div>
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

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-7">
        <Link
          href={isClient ? '/client/find-freelancers' : '/freelancers'}
          className="inline-flex items-center gap-2 text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Talent
        </Link>

        {/* Profile Header Card */}
        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-full bg-[#F5F7F8] border border-gray-200/80 overflow-hidden flex items-center justify-center shrink-0">
                {freelancer.avatar ? (
                  <img src={freelancer.avatar} alt={freelancer.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xl font-medium text-emerald-700">
                    {(freelancer.name || 'F').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-medium text-gray-900">{freelancer.name}</h1>
                  {freelancer.isVerified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verified
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium text-emerald-700">{freelancer.title}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 pt-1">
                  {freelancer.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" /> {freelancer.location}
                    </span>
                  )}
                  {freelancer.memberSince && <span>Member since {freelancer.memberSince}</span>}
                  {freelancer.availability && <span>Availability: {freelancer.availability}</span>}
                </div>
              </div>
            </div>

            {/* Client Conversation Actions (never sends an automatic message) */}
            <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 shrink-0">
              {isClient && clientProjects.length > 0 && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    aria-label="Select project for conversation"
                    className="px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs font-medium text-gray-800 focus:outline-none focus:border-emerald-600"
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
                      router.push(`/projects/${selectedProjectId}/discussion?freelancer_id=${freelancer.id}`)
                    }
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Open Project Discussion
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={handleOpenDirectChat}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-gray-200/80 hover:bg-[#F5F7F8] text-gray-800 text-xs font-medium transition-colors cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                Initiate Direct Message
              </button>
            </div>
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80">
            <div>
              <p className="text-[11.5px] text-gray-500">Hourly Rate</p>
              <p className="text-[16px] font-medium text-gray-900 mt-0.5">
                {freelancer.hourlyRate ? `$${freelancer.hourlyRate}/hr` : 'Negotiable'}
              </p>
            </div>
            <div>
              <p className="text-[11.5px] text-gray-500">Experience</p>
              <p className="text-[16px] font-medium text-gray-900 mt-0.5">
                {freelancer.experienceYears != null ? `${freelancer.experienceYears} years` : 'Not listed'}
              </p>
            </div>
            <div>
              <p className="text-[11.5px] text-gray-500">Completed Contracts</p>
              <p className="text-[16px] font-medium text-gray-900 mt-0.5">
                {freelancer.completedProjectsCount || 0}
              </p>
            </div>
            <div>
              <p className="text-[11.5px] text-gray-500">Client Rating</p>
              <p className="text-[16px] font-medium text-gray-900 mt-0.5 inline-flex items-center gap-1">
                {freelancer.reviewCount > 0 && freelancer.rating != null ? (
                  <>
                    <Star className="w-4 h-4 text-amber-400 fill-current" />
                    {freelancer.rating} ({freelancer.reviewCount})
                  </>
                ) : (
                  'New'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-5">
              <div>
                <h2 className="text-sm font-medium text-gray-900 mb-2">Overview</h2>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                  {freelancer.bio || 'No bio provided.'}
                </p>
              </div>
              {freelancer.servicesOffered && (
                <div>
                  <h2 className="text-sm font-medium text-gray-900 mb-2">Services Offered</h2>
                  <p className="text-sm text-gray-600">{freelancer.servicesOffered}</p>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-5">
              {freelancer.skills?.length > 0 && (
                <div>
                  <h2 className="text-sm font-medium text-gray-900 mb-2.5">Skills</h2>
                  <div className="flex flex-wrap gap-1.5">
                    {freelancer.skills.map((s) => (
                      <span
                        key={s}
                        className="px-3 py-1 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-xs text-gray-700 font-medium"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(freelancer.portfolioUrl || freelancer.githubUrl || freelancer.linkedinUrl) && (
                <div className="space-y-2">
                  <h2 className="text-sm font-medium text-gray-900">External Links</h2>
                  {freelancer.portfolioUrl && (
                    <a
                      href={freelancer.portfolioUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs font-medium text-gray-700 hover:text-emerald-700"
                    >
                      <span>Portfolio</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {freelancer.githubUrl && (
                    <a
                      href={freelancer.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs font-medium text-gray-700 hover:text-emerald-700"
                    >
                      <span>GitHub</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {freelancer.linkedinUrl && (
                    <a
                      href={freelancer.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs font-medium text-gray-700 hover:text-emerald-700"
                    >
                      <span>LinkedIn</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
