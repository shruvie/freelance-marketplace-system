'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  Globe,
  Lock,
  Loader2,
  MapPin,
  ShieldCheck,
  Star,
  User,
} from 'lucide-react';
import { api } from '@/lib/api';
import ProjectCard from '@/components/ProjectCard';

export default function PublicClientProfilePage({ params }) {
  const resolvedParams = use(params);
  const clientId = resolvedParams?.id;

  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api.clients.getPublicProfile(clientId);
        setClient(data);
      } catch (err) {
        setError(err.message || 'Client profile unavailable');
      } finally {
        setLoading(false);
      }
    }
    if (clientId) load();
  }, [clientId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <div className="max-w-5xl mx-auto px-6 py-16 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium text-gray-500">Loading client profile...</p>
        </div>
      </div>
    );
  }

  if (error || !client) {
    return (
      <div className="min-h-screen bg-white">
        <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
          <h1 className="text-2xl font-medium text-gray-900">Client Not Found</h1>
          <p className="text-sm text-gray-500">{error || 'This client profile is unavailable.'}</p>
          <Link
            href="/freelancer/find-projects"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Jobs
          </Link>
        </div>
      </div>
    );
  }

  const isPublicCompany = client.companyVisibility === 'public' && client.companyName;
  const isConfidential = client.companyVisibility === 'confidential';

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-5xl mx-auto px-6 py-8 space-y-7">
        <Link
          href="/freelancer/find-projects"
          className="inline-flex items-center gap-2 text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Jobs
        </Link>

        {/* Header Card */}
        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#F5F7F8] flex items-center justify-center text-gray-700 shrink-0">
                {isPublicCompany ? (
                  <Building2 className="w-6 h-6 text-emerald-600" />
                ) : isConfidential ? (
                  <Lock className="w-6 h-6 text-gray-500" />
                ) : (
                  <User className="w-6 h-6 text-emerald-600" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-medium text-gray-900">
                    {isPublicCompany ? client.companyName : client.displayName}
                  </h1>
                  {client.isVerified && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verified
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 font-medium mt-1">
                  {isPublicCompany
                    ? `Contact: ${client.displayName} • ${client.clientType}`
                    : isConfidential
                    ? 'Confidential Company'
                    : 'Individual Client'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-xs font-medium">
              <div>
                <span className="text-gray-400 block">Open Jobs</span>
                <span className="text-base text-gray-900">{client.openProjectsCount}</span>
              </div>
              <div>
                <span className="text-gray-400 block">Total Posted</span>
                <span className="text-base text-gray-900">{client.totalProjectsCount}</span>
              </div>
              {client.hiresCount > 0 && (
                <div>
                  <span className="text-gray-400 block">Hires</span>
                  <span className="text-base text-gray-900">{client.hiresCount}</span>
                </div>
              )}
              {client.rating !== null && client.reviewCount > 0 && (
                <div>
                  <span className="text-gray-400 block">Rating</span>
                  <span className="text-base text-gray-900 inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-yellow-400 fill-current" />
                    {client.rating} ({client.reviewCount})
                  </span>
                </div>
              )}
            </div>
          </div>

          {client.companyDescription && (
            <p className="text-sm text-gray-600 leading-relaxed">{client.companyDescription}</p>
          )}

          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 font-medium pt-2 border-t border-gray-100">
            {client.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-gray-400" /> {client.location}
              </span>
            )}
            {isPublicCompany && client.industry && <span>Industry: {client.industry}</span>}
            {isPublicCompany && client.companySize && <span>Size: {client.companySize}</span>}
            {isPublicCompany && client.website && (
              <a
                href={client.website.startsWith('http') ? client.website : `https://${client.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-600 hover:underline"
              >
                <Globe className="w-3.5 h-3.5" /> {client.website}
              </a>
            )}
            {client.memberSince && <span>Member since {client.memberSince}</span>}
          </div>
        </div>

        {/* Open Projects by this Client */}
        <div className="space-y-4">
          <h2 className="text-lg font-medium text-gray-900">
            Open Projects ({client.openProjects?.length || 0})
          </h2>
          {client.openProjects?.length === 0 ? (
            <div className="bg-white border border-gray-200/80 rounded-2xl p-8 text-center text-sm text-gray-500">
              No open projects from this client at the moment.
            </div>
          ) : (
            <div className="space-y-4">
              {client.openProjects.map((proj, idx) => (
                <ProjectCard key={proj.id} project={proj} index={idx} showApplyButton={false} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
