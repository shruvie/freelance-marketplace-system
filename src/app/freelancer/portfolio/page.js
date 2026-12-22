'use client';
import { SkeletonRegion, CardGridSkeleton } from '@/components/Skeleton';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ExternalLink, FolderGit2, Globe, Settings } from 'lucide-react';
import { api } from '@/lib/api';

export default function FreelancerPortfolioPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.auth
      .me()
      .then((me) => setUser(me))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <SkeletonRegion label="Loading portfolio"><CardGridSkeleton count={3} /></SkeletonRegion>;
  }

  const p = user?.profile || {};
  const skills = Array.isArray(p.skills) ? p.skills : [];

  return (
    <div className="space-y-6 pb-8">
      <div className="bg-white border border-gray-200/80 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-[18px] font-medium text-gray-900">
            {user?.full_name || user?.name || 'Freelancer'} — External Showcases
          </h2>
          <p className="text-[13px] text-gray-500">
            Links displayed here are surfaced on your talent profile and project proposals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/freelancer/profile"
            className="px-4 py-2 rounded-full border border-gray-200/80 hover:bg-[#F5F7F8] text-[12.5px] font-medium text-gray-700"
          >
            Back to Profile
          </Link>
          <Link
            href="/freelancer/settings"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium"
          >
            <Settings className="w-3.5 h-3.5" /> Update Links
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Live Portfolio', url: p.portfolio_url, icon: Globe },
          { label: 'GitHub Repositories', url: p.github_url, icon: FolderGit2 },
          { label: 'LinkedIn Profile', url: p.linkedin_url, icon: ExternalLink },
        ].map(({ label, url, icon: Icon }) => (
          <div key={label} className="bg-white border border-gray-200/80 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-medium text-gray-900">{label}</span>
              <Icon className="w-4 h-4 text-emerald-600" />
            </div>
            {url ? (
              <>
                <p className="text-xs text-gray-500 truncate">{url}</p>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium hover:bg-emerald-100"
                >
                  Open Link <ExternalLink className="w-3 h-3" />
                </a>
              </>
            ) : (
              <p className="text-xs text-gray-400">Not configured yet. Add in Settings.</p>
            )}
          </div>
        ))}
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3">
        <h3 className="text-[15px] font-medium text-gray-900">Tagged Portfolio Skills</h3>
        <div className="flex flex-wrap gap-2">
          {skills.length > 0 ? (
            skills.map((s) => (
              <span key={s} className="px-3 py-1 rounded-full bg-[#F5F7F8] text-xs font-medium text-gray-700">
                {s}
              </span>
            ))
          ) : (
            <p className="text-xs text-gray-400">Add skills in Settings to showcase your tech stack.</p>
          )}
        </div>
      </div>
    </div>
  );
}
