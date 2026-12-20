'use client';

import { useState, useEffect } from 'react';
import { api, API_URL, getHeaders } from '@/lib/api';
import Link from 'next/link';
import {
  FileText,
  CheckCircle2,
  DollarSign,
  ArrowRight,
  Star,
  Loader2,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react';
import ProjectCard from '@/components/ProjectCard';
import StatusBadge from '@/components/workflow/StatusBadge';

export default function FreelancerDashboard() {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [applications, setApplications] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      setLoading(true);
      try {
        const me = await api.auth.me().catch(() => null);
        setUser(me);
        const [projList, propList, contractList] = await Promise.all([
          api.projects.getAll(me?.id ? { freelancer_id: me.id } : {}).catch(() => []),
          api.proposals.getAll().catch(() => []),
          api.contracts.listMine().catch(() => []),
        ]);
        setProjects(projList ? projList.slice(0, 3) : []);
        setApplications(Array.isArray(propList) ? propList : []);
        setContracts(Array.isArray(contractList) ? contractList : []);
      } catch (err) {
        console.error('Dashboard error:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-sm font-medium text-gray-500">Loading your workspace...</p>
      </div>
    );
  }

  const profile = user?.profile || {};
  const activeContractsCount = contracts.filter((c) => c.status === 'active').length;
  const pendingReviewContracts = contracts.filter(
    (c) => (c.status === 'pending_acceptance' || c.status === 'revision_requested') && !c.freelancerAccepted
  );

  return (
    <div className="max-w-[1200px] mx-auto space-y-8 py-6">
      {/* Welcome Banner */}
      <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-medium text-emerald-600 uppercase tracking-wider">Freelancer Hub</span>
          <h1 className="text-3xl font-medium text-gray-900 mt-1">
            Welcome back, {user?.full_name || user?.name || 'Freelancer'}
          </h1>
          <p className="text-sm text-gray-500 font-medium mt-1">
            {profile.title || 'AI Specialist'} · Explore projects, negotiate terms, and execute active contracts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/freelancer/find-projects"
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors shadow-xs"
          >
            Find Projects
          </Link>
          <Link
            href="/freelancer/contracts"
            className="px-5 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
          >
            Contracts ({contracts.length})
          </Link>
          <Link
            href="/freelancer/milestones"
            className="px-5 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
          >
            Milestones
          </Link>
          <Link
            href="/freelancer/earnings"
            className="px-5 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
          >
            Payments
          </Link>
        </div>
      </div>

      {/* Action alert for pending contract acceptances */}
      {pendingReviewContracts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-900">
            <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              <strong>{pendingReviewContracts.length} contract draft(s)</strong> await your formal review and acceptance before work begins.
            </span>
          </div>
          <Link
            href={`/freelancer/contracts/${pendingReviewContracts[0].id}/review`}
            className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium"
          >
            Review Contract Draft
          </Link>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-medium">Hourly Rate</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-medium text-gray-900">${profile.hourly_rate || '50'}/hr</div>
          <span className="text-xs text-gray-400 font-medium">Profile rate</span>
        </div>

        <Link href="/freelancer/applications" className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs hover:border-gray-200 transition-colors">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-medium">Proposals Submitted</span>
            <FileText className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-medium text-gray-900">{applications.length}</div>
          <span className="text-xs text-emerald-600 font-medium">
            {applications.filter((a) => a.status === 'Shortlisted').length} shortlisted
          </span>
        </Link>

        <Link href="/freelancer/contracts" className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs hover:border-gray-200 transition-colors">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-medium">Active Contracts</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-medium text-gray-900">{activeContractsCount}</div>
          <span className="text-xs text-gray-400 font-medium">{contracts.length} total contracts</span>
        </Link>

        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-medium">Job Success</span>
            <Star className="w-4 h-4 text-yellow-400 fill-current" />
          </div>
          <div className="text-2xl font-medium text-gray-900">5.0 ★</div>
          <span className="text-xs text-gray-400 font-medium">Profile completeness {profile.hourly_rate && profile.title ? '100%' : '75%'}</span>
        </div>
      </div>

      {/* Main Grid: Projects & Proposals/Contracts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Recommended Live Projects */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium text-gray-900">Recommended Live Projects</h2>
            <Link href="/freelancer/find-projects" className="text-xs font-medium text-emerald-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-4">
            {projects.map((proj, idx) => (
              <ProjectCard
                key={proj.id}
                project={proj}
                index={idx}
                showApplyButton={false}
              />
            ))}
          </div>
        </div>

        {/* Right column: Contracts + Recent Applications */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-gray-900">Contracts &amp; Drafts</h2>
              <Link href="/freelancer/contracts" className="text-xs font-medium text-emerald-600 hover:underline flex items-center gap-1">
                Manage all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 space-y-3">
              {contracts.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">No contract drafts or active contracts yet.</p>
              ) : (
                contracts.slice(0, 3).map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-gray-900 truncate">{c.projectTitle}</span>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {c.currency} {Number(c.agreedPrice || 0).toLocaleString()} · v{c.latestVersionNumber}
                      </p>
                    </div>
                    <Link
                      href={
                        c.status === 'pending_acceptance' || c.status === 'revision_requested'
                          ? `/freelancer/contracts/${c.id}/review`
                          : `/freelancer/contracts/${c.id}`
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-medium shrink-0"
                    >
                      {c.status === 'pending_acceptance' ? 'Review' : 'Open'}
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-gray-900">Recent Applications</h2>
              <Link href="/freelancer/applications" className="text-xs font-medium text-emerald-600 hover:underline flex items-center gap-1">
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 divide-y divide-gray-100">
              {applications.length === 0 ? (
                <div className="text-center py-6 text-gray-400">
                  <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                  <p className="text-xs font-medium">No proposals submitted yet.</p>
                </div>
              ) : (
                applications.slice(0, 4).map((app) => (
                  <div key={app.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-medium text-gray-900 truncate">{app.projectTitle}</h4>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                          app.status === 'Shortlisted'
                            ? 'bg-blue-50 text-blue-700'
                            : app.status === 'Accepted'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
                      <span>Client: {app.clientName}</span>
                      <span className="text-gray-900">${app.bidAmount}</span>
                    </div>
                    {(app.isShortlisted || app.offerId || app.contractId) && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <Link
                          href={`/freelancer/projects/${app.projectId}/discussion?proposal_id=${app.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 hover:underline"
                        >
                          <MessageSquare className="w-3 h-3" /> Open Discussion &amp; Offers
                        </Link>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
