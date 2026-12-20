'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowUpRight, FolderKanban, Loader2, MessageSquare, FileText } from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

export default function FreelancerProjectsPage() {
  const [discussions, setDiscussions] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.discussions.listMine();
      setDiscussions(Array.isArray(list) ? list : []);
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load engagements');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-medium text-gray-900 tracking-tight">My Project Discussions &amp; Offers</h1>
          <p className="text-sm text-gray-500 mt-1">
            Shortlisted discussions, structured offers, and active contractual engagements
          </p>
        </div>
        <Link
          href="/freelancer/find-projects"
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
        >
          Browse Projects
        </Link>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        </div>
      ) : discussions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-12 text-center space-y-3">
          <FolderKanban className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="text-sm font-medium text-gray-900">No project discussions yet</p>
          <p className="text-xs text-gray-500">Apply to open projects and connect with clients once shortlisted.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {discussions.map((d) => (
            <div
              key={`${d.projectId}-${d.proposalId}`}
              className="bg-white rounded-2xl border border-gray-200/80 p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-medium text-gray-900">{d.projectTitle}</h2>
                  <StatusBadge status={d.proposalStatus} />
                  {d.offerStatus && <StatusBadge status={d.offerStatus} label={`Offer: ${d.offerStatus.replace(/_/g, ' ')}`} />}
                  {d.contractStatus && <StatusBadge status={d.contractStatus} label={`Contract: ${d.contractStatus.replace(/_/g, ' ')}`} />}
                </div>
                <p className="text-xs text-gray-500">Client: {d.partner?.name || 'Client'}</p>
                {d.lastMessage && <p className="text-xs text-gray-600 line-clamp-1">Latest: {d.lastMessage}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  href={`/freelancer/projects/${d.projectId}/discussion?proposal_id=${d.proposalId}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-[#F5F7F8] text-xs font-medium text-gray-800"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Discussion
                </Link>
                {d.offerId && (
                  <Link
                    href={`/freelancer/projects/${d.projectId}/offers?offer_id=${d.offerId}&proposal_id=${d.proposalId}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-[#F5F7F8] text-xs font-medium text-gray-800"
                  >
                    <FileText className="w-3.5 h-3.5" /> Structured Offer
                  </Link>
                )}
                {d.contractId && (
                  <Link
                    href={`/freelancer/contracts/${d.contractId}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                  >
                    Contract Workspace <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
