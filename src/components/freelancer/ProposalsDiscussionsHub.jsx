'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Briefcase,
  ArrowUpRight,
  MessageSquare,
  FileText,
  ShieldCheck,
  FolderKanban,
} from 'lucide-react';
import { api } from '@/lib/api';
import UnderlineTabs from '@/components/UnderlineTabs';
import FloatingListTable, { formatListDate } from '@/components/FloatingListTable';

export default function ProposalsDiscussionsHub({ initialTab = 'applications' }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [applications, setApplications] = useState([]);
  const [discussions, setDiscussions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let mounted = true;
    async function loadAll() {
      setLoading(true);
      try {
        const me = await api.auth.me().catch(() => null);
        const [propList, discList] = await Promise.all([
          api.proposals.getAll(me?.id || null).catch(() => []),
          api.discussions.listMine().catch(() => []),
        ]);
        if (!mounted) return;
        setApplications(Array.isArray(propList) ? propList : []);
        setDiscussions(Array.isArray(discList) ? discList : []);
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
        const primaryHref = app.contractId
          ? app.contractStatus === 'pending_acceptance' || app.contractStatus === 'revision_requested'
            ? `/freelancer/contracts/${app.contractId}/review`
            : `/freelancer/contracts/${app.contractId}`
          : canDiscuss
            ? discussionHref
            : `/projects/${app.projectId}`;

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
          amountLabel: `$${Number(app.bidAmount || 0).toLocaleString()}`,
          statusKey: String(app.status || 'In Review').toLowerCase(),
          statusLabel: app.status || 'In Review',
          href: primaryHref,
          actions,
        };
      });
  }, [applications, searchTerm]);

  const discussionRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return discussions
      .filter(
        (d) =>
          !q ||
          d.projectTitle?.toLowerCase().includes(q) ||
          d.partner?.name?.toLowerCase().includes(q) ||
          d.lastMessage?.toLowerCase().includes(q)
      )
      .map((d) => {
        const discussionQs = new URLSearchParams({
          project_id: String(d.projectId),
          ...(d.partner?.id ? { partner_id: String(d.partner.id) } : {}),
          ...(d.proposalId ? { proposal_id: String(d.proposalId) } : {}),
        }).toString();
        const discussionHref = `/freelancer/messages?${discussionQs}`;
        const actions = [
          {
            label: 'Discussion',
            icon: MessageSquare,
            tone: 'emerald',
            href: discussionHref,
          },
        ];
        if (d.offerId) {
          actions.push({
            label: 'Structured Offer',
            icon: FileText,
            tone: 'blue',
            href: `${discussionHref}&panel=offer`,
          });
        }
        if (d.contractId) {
          actions.push({
            label: 'Contract Workspace',
            icon: ArrowUpRight,
            tone: 'blue',
            href: `/freelancer/contracts/${d.contractId}`,
          });
        }

        const statusLabel = d.contractStatus
          ? d.contractStatus.replace(/_/g, ' ')
          : d.offerStatus
            ? d.offerStatus.replace(/_/g, ' ')
            : d.proposalStatus || 'Shortlisted';

        return {
          id: `disc-${d.projectId}-${d.proposalId}`,
          projectTitle: d.projectTitle,
          projectSub: d.lastMessage ? `Latest: ${d.lastMessage}` : undefined,
          counterpartyName: d.partner?.name || 'Client',
          counterpartyAvatar: d.partner?.avatar || null,
          sortDate: d.lastMessageAt || d.updatedAt || d.createdAt,
          dateLabel: formatListDate(d.lastMessageAt || d.updatedAt || d.createdAt),
          amount: Number(d.proposedPrice || d.agreedPrice || 0),
          amountLabel:
            d.proposedPrice || d.agreedPrice
              ? `$${Number(d.proposedPrice || d.agreedPrice).toLocaleString()}`
              : 'Negotiating',
          statusKey: statusLabel.toLowerCase(),
          statusLabel,
          href: discussionHref,
          actions,
        };
      });
  }, [discussions, searchTerm]);

  const isApps = activeTab === 'applications';

  const handleTabChange = (val) => {
    if (val === 'discussions') {
      const first =
        discussions.find((d) => d.isShortlisted || d.offerId || d.contractId || d.conversationId) ||
        discussions[0];
      const qs = new URLSearchParams();
      if (first?.projectId) qs.set('project_id', String(first.projectId));
      if (first?.partner?.id) qs.set('partner_id', String(first.partner.id));
      if (first?.proposalId) qs.set('proposal_id', String(first.proposalId));
      const qStr = qs.toString();
      router.push(qStr ? `/freelancer/messages?${qStr}` : '/freelancer/messages');
      return;
    }
    setActiveTab(val);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Sub-navigation bar with smooth client-side switching & inline search */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200/80 pb-1">
        <UnderlineTabs
          layoutId="freelancer-proposals-nav"
          value={activeTab}
          onChange={handleTabChange}
          tabs={[
            { value: 'applications', label: `Submitted Proposals (${applications.length})` },
            { value: 'discussions', label: `Project Discussions & Offers (${discussions.length})` },
          ]}
        />
        <div className="relative w-full sm:w-72 mb-1.5">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder={isApps ? 'Search proposals...' : 'Search discussions...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#F5F7F8] focus:bg-white border border-gray-200/80 rounded-full text-[13px] font-medium focus:outline-none focus:border-emerald-500 transition-all"
          />
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
        >
          {isApps ? (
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
          ) : (
            <FloatingListTable
              counterpartyHeader="Client"
              rows={discussionRows}
              statusOptions={['Shortlisted', 'Pending Response', 'Active']}
              loading={loading}
              emptyState={
                <div className="bg-white rounded-2xl border border-gray-200/80 p-12 text-center space-y-3">
                  <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
                    <FolderKanban className="w-5 h-5 text-gray-500" />
                  </div>
                  <p className="text-[15px] font-medium text-gray-900">No project discussions yet</p>
                  <p className="text-[13px] text-gray-500">
                    Apply to open projects and connect with clients once shortlisted.
                  </p>
                </div>
              }
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
