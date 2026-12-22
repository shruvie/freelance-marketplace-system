'use client';
import { SkeletonRegion, CardListSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, CheckCircle2, Flag } from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import UnderlineTabs from '@/components/UnderlineTabs';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export default function FreelancerMilestonesPage() {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const contracts = await api.contracts.listMine();
      const workspaces = await Promise.all(
        (contracts || []).map((c) => api.contracts.getWorkspace(c.id).catch(() => null))
      );
      const rows = [];
      for (const ws of workspaces) {
        if (!ws?.contract) continue;
        for (const ms of ws.milestones || []) {
          rows.push({
            ...ms,
            projectTitle: ws.contract.projectTitle,
            currency: ws.contract.currency || 'USD',
            clientName: ws.contract.client?.name || 'Client',
            contractStatus: ws.contract.status,
          });
        }
      }
      setItems(rows);
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load milestones');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const approvedCount = items.filter((m) => ['approved', 'completed'].includes(m.status)).length;
  const submittedCount = items.filter((m) => m.status === 'submitted').length;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200/80 pb-1">
        <UnderlineTabs
          layoutId="freelancer-contracts-nav"
          value="milestones"
          onChange={(val) => {
            if (val === 'contracts') router.push('/freelancer/contracts');
          }}
          tabs={[
            { value: 'contracts', label: 'All Contracts' },
            { value: 'milestones', label: `Milestones & Deliverables (${items.length})` },
          ]}
        />
        <Link
          href="/freelancer/contracts"
          className="mb-1.5 px-4 py-1.5 rounded-full border border-gray-200/80 hover:bg-[#F5F7F8] text-[12.5px] font-medium text-gray-700"
        >
          Back to Contracts
        </Link>
      </div>

      {/* Real Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Total Milestones</span>
            <Flag className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">{items.length}</p>
        </div>
        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Awaiting Client Review</span>
            <CheckCircle2 className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">{submittedCount}</p>
        </div>
        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Approved Deliverables</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">{approvedCount}</p>
        </div>
      </div>

      {loading ? (
        <SkeletonRegion label="Loading milestones"><CardListSkeleton count={3} lines={1} /></SkeletonRegion>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-12 text-center space-y-2">
          <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
            <Flag className="w-5 h-5 text-gray-500" />
          </div>
          <p className="text-[15px] font-medium text-gray-900">No active contract milestones yet</p>
          <p className="text-[13px] text-gray-500">
            Milestones appear once you and a client both accept the same contract version.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-2xl border border-gray-200/80 p-5 flex flex-wrap items-center justify-between gap-4 hover:border-gray-300 transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[15px] font-medium text-gray-900">{m.title}</span>
                  <StatusBadge status={m.status} />
                  <StatusBadge status={m.paymentStatus} label={`Payment: ${m.paymentStatus.replace(/_/g, ' ')}`} />
                </div>
                <p className="text-[12.5px] text-gray-500">
                  {m.projectTitle} · Client: {m.clientName} · Due {formatDate(m.deadline)} · {m.currency}{' '}
                  {Number(m.amount).toLocaleString()}
                </p>
              </div>
              <Link
                href={`/freelancer/contracts/${m.contractId}/milestones/${m.id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium shrink-0"
              >
                Deliverable Details <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
