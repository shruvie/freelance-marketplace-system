'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  FileSignature,
  MessageSquare,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { api } from '@/lib/api';
import UnderlineTabs from '@/components/UnderlineTabs';
import FloatingListTable, { formatListDate } from '@/components/FloatingListTable';
import toast from 'react-hot-toast';

const CONTRACT_STATUS_LABELS = {
  active: 'Active',
  completed: 'Complete',
  pending_acceptance: 'Pending Review',
  revision_requested: 'Revision Req.',
  draft_review: 'Draft Review',
  cancelled: 'Cancelled',
};

export default function FreelancerContracts() {
  const router = useRouter();
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.contracts.listMine();
      setContracts(Array.isArray(list) ? list : []);
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load contracts');
      }
      setContracts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const tableRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return contracts
      .filter(
        (c) =>
          !q ||
          c.projectTitle?.toLowerCase().includes(q) ||
          c.client?.name?.toLowerCase().includes(q)
      )
      .map((c) => {
        const totalMs = c.milestoneCount || 0;
        const doneMs = c.completedMilestoneCount || 0;
        const needsAction =
          (c.status === 'pending_acceptance' || c.status === 'revision_requested') &&
          !c.freelancerAccepted;

        return {
          id: c.id,
          projectTitle: c.projectTitle,
          projectSub: `Contract #${c.id} · v${c.latestVersionNumber} · ${doneMs}/${totalMs} milestones`,
          counterpartyName: c.client?.name || 'Client',
          counterpartyAvatar: c.client?.avatar || null,
          sortDate: c.startDate || c.createdAt,
          dateLabel: formatListDate(c.startDate || c.createdAt),
          amount: Number(c.agreedPrice || 0),
          amountLabel: `${c.currency || 'USD'} ${Number(c.agreedPrice || 0).toLocaleString()}`,
          statusKey: c.status,
          statusLabel: CONTRACT_STATUS_LABELS[c.status] || String(c.status || '').replace(/_/g, ' '),
          href: needsAction ? `/freelancer/contracts/${c.id}/review` : `/freelancer/contracts/${c.id}`,
          actions: [
            {
              label: 'Open Workspace',
              icon: ArrowUpRight,
              tone: 'emerald',
              href: `/freelancer/contracts/${c.id}`,
            },
            {
              label: needsAction ? 'Review & Accept' : 'View Agreement',
              icon: ShieldCheck,
              tone: 'blue',
              href: `/freelancer/contracts/${c.id}/review`,
            },
            {
              label: 'Project Discussion',
              icon: MessageSquare,
              tone: 'neutral',
              href: `/freelancer/messages?project_id=${c.projectId}${c.client?.id ? `&partner_id=${c.client.id}` : ''}`,
            },
          ],
        };
      });
  }, [contracts, searchTerm]);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200/80 pb-1">
        <UnderlineTabs
          layoutId="freelancer-contracts-nav"
          value="contracts"
          onChange={(val) => {
            if (val === 'milestones') router.push('/freelancer/milestones');
          }}
          tabs={[
            { value: 'contracts', label: `All Contracts (${contracts.length})` },
            { value: 'milestones', label: 'Milestones & Deliverables' },
          ]}
        />
        <div className="relative w-full sm:w-72 mb-1.5">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search contracts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#F5F7F8] focus:bg-white border border-gray-200/80 rounded-full text-[13px] font-medium focus:outline-none focus:border-emerald-500 transition-all"
          />
        </div>
      </div>

      <FloatingListTable
        counterpartyHeader="Client"
        rows={tableRows}
        statusOptions={['Active', 'Pending Review', 'Complete']}
        loading={loading}
        emptyState={
          <div className="bg-white rounded-2xl p-12 border border-gray-200/80 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
              <FileSignature className="w-5 h-5 text-gray-500" />
            </div>
            <h3 className="text-[15px] font-medium text-gray-900">No contracts yet</h3>
            <p className="text-[13px] text-gray-500 max-w-md mx-auto">
              Once you and a client agree on structured terms and generate a contract draft, it will appear here for review, mutual acceptance, and milestone execution.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <Link
                href="/freelancer/applications"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700"
              >
                Check Proposals &amp; Offers
              </Link>
            </div>
          </div>
        }
      />
    </div>
  );
}
