'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  Briefcase,
  ArrowUpRight,
  MessageSquare,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { api } from '@/lib/api';
import UnderlineTabs from '@/components/UnderlineTabs';
import FloatingListTable, { formatListDate } from '@/components/FloatingListTable';

export default function ProposalsDiscussionsHub() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let mounted = true;
    async function loadAll() {
      setLoading(true);
      try {
        const me = await api.auth.me().catch(() => null);
        const propList = await api.proposals.getAll(me?.id || null).catch(() => []);
        if (!mounted) return;
        setApplications(Array.isArray(propList) ? propList : []);
      } catch (err) {
        console.error('Failed to load proposals/discussions:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadAll();
    return () => {
      mounted = false;
    };
  }, []);

  const proposalRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return applications
      .filter(
        (app) =>
          !q ||
          app.projectTitle?.toLowerCase().includes(q) ||
          app.clientName?.toLowerCase().includes(q)
      )
      .map((app) => {
        const canDiscuss = Boolean(
          app.isShortlisted || app.status === 'Shortlisted' || app.offerId || app.contractId
        );
        const discussionQs = new URLSearchParams({
          project_id: String(app.projectId),
          ...(app.clientId ? { partner_id: String(app.clientId) } : {}),
          proposal_id: String(app.id),
        }).toString();
        const discussionHref = `/freelancer/messages?${discussionQs}`;
        // Clicking a proposal opens the freelancer's project view (same stages as the client's).
        const primaryHref = `/freelancer/projects/${app.projectId}?proposal_id=${app.id}`;

        const actions = [];
        if (canDiscuss) {
          actions.push({
            label: 'Open Discussion',
            icon: MessageSquare,
            tone: 'emerald',
            href: discussionHref,
          });
        }
        if (app.offerId) {
          actions.push({
            label: 'View Offer',
            icon: FileText,
            tone: 'blue',
            href: `${discussionHref}&panel=offer`,
          });
        }
        if (app.contractId) {
          actions.push({
            label: app.contractStatus === 'pending_acceptance' ? 'Review Contract' : 'Open Contract',
            icon: ShieldCheck,
            tone: 'blue',
            href:
              app.contractStatus === 'pending_acceptance' || app.contractStatus === 'revision_requested'
                ? `/freelancer/contracts/${app.contractId}/review`
                : `/freelancer/contracts/${app.contractId}`,
          });
        }
        actions.push({
          label: 'View Project',
          icon: ArrowUpRight,
          tone: 'neutral',
          href: `/projects/${app.projectId}`,
        });

        return {
          id: `app-${app.id}`,
          projectTitle: app.projectTitle,
          projectSub: app.delivery ? `${app.delivery} · ${app.type || 'Fixed'} Price` : undefined,
          counterpartyName: app.clientName || 'Client',
          counterpartyAvatar: app.clientAvatar || null,
          sortDate: app.appliedDate,
          dateLabel: formatListDate(app.appliedDate),
          amount: Number(app.bidAmount || 0),
          amountLabel: `₹${Number(app.bidAmount || 0).toLocaleString()}`,
          statusKey: String(app.status || 'In Review').toLowerCase(),
          statusLabel: app.status || 'In Review',
          href: primaryHref,
          actions,
        };
      });
  }, [applications, searchTerm]);

  return (
    <div className="space-y-6 pb-8">
      {/* Sub-navigation bar with smooth client-side switching & inline search */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200/80 pb-1">
        <UnderlineTabs
          layoutId="freelancer-proposals-nav"
          value="applications"
          onChange={() => {}}
          tabs={[{ value: 'applications', label: `Submitted Proposals (${applications.length})` }]}
        />
        <div className="relative w-full sm:w-72 mb-1.5">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search proposals..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#F5F7F8] focus:bg-white border border-gray-200/80 rounded-full text-[13px] font-medium focus:outline-none focus:border-emerald-500 transition-all"
          />
        </div>
      </div>

      <FloatingListTable
        counterpartyHeader="Client"
        rows={proposalRows}
        statusOptions={['Shortlisted', 'In Review', 'Accepted', 'Rejected']}
        loading={loading}
        emptyState={
          <div className="bg-white rounded-2xl border border-gray-200/80 p-12 text-center space-y-3">
            <Briefcase className="w-11 h-11 text-gray-300 mx-auto" />
            <h3 className="text-base font-medium text-gray-900">No applications yet</h3>
            <p className="text-sm text-gray-500">
              Browse open projects and submit your first proposal.
            </p>
            <Link
              href="/freelancer/find-projects"
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-[13px] font-medium transition-colors inline-block"
            >
              Browse Open Projects
            </Link>
          </div>
        }
      />
    </div>
  );
}
