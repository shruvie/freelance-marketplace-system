'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import FloatingListTable, { formatListDate } from '@/components/FloatingListTable';
import {
  ArrowUpRight,
  FileSignature,
  MessageSquare,
  ShieldCheck,
  Search,
} from 'lucide-react';
import toast from 'react-hot-toast';

const CONTRACT_STATUS_LABELS = {
  active: 'Active',
  completed: 'Complete',
  pending_acceptance: 'Pending Review',
  revision_requested: 'Revision Req.',
  draft_review: 'Draft Review',
  cancelled: 'Cancelled',
};

export default function ClientContractsPage() {
  const [contracts, setContracts] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.auth.me();
      const [mine, ws] = await Promise.all([
        api.contracts.listMine().catch(() => []),
        api.clients.getWorkspace(me.id).catch(() => null),
      ]);
      const structured = Array.isArray(mine) ? mine : [];
      const legacy = Array.isArray(ws?.contracts) ? ws.contracts : [];
      const legacyById = new Map(legacy.map((item) => [item.id, item]));

      const merged = structured.map((c) => {
        const leg = legacyById.get(c.id);
        return {
          ...leg,
          ...c,
          freelancerId: c.freelancer?.id || leg?.freelancerId,
          freelancerName: c.freelancer?.name || leg?.freelancerName || 'Freelancer',
          freelancerTitle: c.freelancer?.title || leg?.freelancerTitle || '',
          freelancerAvatar: c.freelancer?.avatar || leg?.freelancerAvatar || null,
          agreedAmount: Number(c.agreedPrice ?? leg?.agreedAmount ?? 0),
          paidValue: Number(c.confirmedValue ?? leg?.paidValue ?? 0),
        };
      });
      for (const leg of legacy) {
        if (!merged.some((c) => c.id === leg.id)) {
          merged.push(leg);
        }
      }

      setContracts(merged);
      setMilestones(ws?.milestones || []);
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load contracts', { id: 'load-contracts-err' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const openChatWith = (partnerId, partnerName, partnerTitle = '', partnerAvatar = null) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('open-messages-sidebar', {
          detail: {
            partner: {
              partnerId,
              partnerName,
              partnerTitle,
              partnerAvatar,
            },
          },
        })
      );
    }
  };

  const tableRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return contracts
      .filter(
        (c) =>
          !q ||
          c.projectTitle?.toLowerCase().includes(q) ||
          c.freelancerName?.toLowerCase().includes(q)
      )
      .map((c) => {
        const cMilestones = milestones.filter((m) => m.contractId === c.id);
        const msTotal = c.milestoneCount ?? cMilestones.length;
        const msDone =
          c.completedMilestoneCount ??
          cMilestones.filter((m) => ['approved', 'completed', 'paid'].includes(m.status)).length;
        const needsReview = c.status === 'pending_acceptance' || c.status === 'revision_requested';

        const actions = [
          {
            label: 'Open Workspace',
            icon: ArrowUpRight,
            tone: 'emerald',
            href: `/client/contracts/${c.id}`,
          },
          {
            label: needsReview ? 'Review & Accept' : 'Contract Versions',
            icon: ShieldCheck,
            tone: 'blue',
            href: `/client/contracts/${c.id}/review`,
          },
          {
            label: 'Project Discussion',
            icon: MessageSquare,
            tone: 'neutral',
            href: `/client/messages?project_id=${c.projectId}${c.freelancerId ? `&partner_id=${c.freelancerId}` : ''}`,
          },
        ];

        if (c.freelancerId) {
          actions.push({
            label: 'Direct Message',
            icon: MessageSquare,
            tone: 'neutral',
            onClick: () =>
              openChatWith(c.freelancerId, c.freelancerName, c.freelancerTitle, c.freelancerAvatar),
          });
        }

        return {
          id: c.id,
          projectTitle: c.projectTitle,
          projectSub: `v${c.latestVersionNumber || 1} · ${msDone}/${msTotal} milestones`,
          counterpartyName: c.freelancerName || 'Freelancer',
          counterpartyAvatar: c.freelancerAvatar || null,
          sortDate: c.startDate || c.createdAt,
          dateLabel: formatListDate(c.startDate || c.createdAt),
          amount: Number(c.agreedAmount || 0),
          amountLabel: `${c.currency || 'USD'} ${Number(c.agreedAmount || 0).toLocaleString()}`,
          statusKey: c.status,
          statusLabel: CONTRACT_STATUS_LABELS[c.status] || String(c.status || '').replace(/_/g, ' '),
          href: needsReview ? `/client/contracts/${c.id}/review` : `/client/contracts/${c.id}`,
          actions,
        };
      });
  }, [contracts, milestones, searchTerm]);

  return (
    <div className="space-y-6 pb-8">
      {/* Search Bar */}
      <div className="flex items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search contracts or freelancers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#F5F7F8] focus:bg-white border border-gray-200/80 rounded-full text-[13px] font-medium focus:outline-none focus:border-emerald-500 transition-all"
          />
        </div>
      </div>

      <FloatingListTable
        counterpartyHeader="Freelancers"
        rows={tableRows}
        statusOptions={['Active', 'Pending Review', 'Complete']}
        loading={loading}
        emptyState={
          <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
              <FileSignature className="w-5 h-5 text-gray-500" />
            </div>
            <p className="text-[15px] font-medium text-gray-900">No contracts yet</p>
            <p className="text-[13px] text-gray-500 max-w-md mx-auto">
              Shortlist candidates in Review Proposals, settle structured terms, and generate a formal contract draft to review and activate here.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <Link
                href="/client/proposals"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700"
              >
                Review Proposals
              </Link>
              <Link
                href="/client/projects"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full border border-gray-200 text-gray-700 text-[13px] font-medium hover:bg-[#F5F7F8]"
              >
                Your Projects
              </Link>
            </div>
          </div>
        }
      />
    </div>
  );
}
