'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export default function FreelancerMilestonesPage() {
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

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-medium text-gray-900 tracking-tight">Contract Milestones</h1>
          <p className="text-sm text-gray-500 mt-1">
            Submit deliverables and track approval status independently from external payment confirmation
          </p>
        </div>
        <Link
          href="/freelancer/contracts"
          className="px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-medium text-gray-700"
        >
          Back to Contracts
        </Link>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-12 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="text-sm font-medium text-gray-900">No active contract milestones yet</p>
          <p className="text-xs text-gray-500">
            Milestones appear once you and a client both accept the same contract version.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-2xl border border-gray-200/80 p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-gray-900">{m.title}</span>
                  <StatusBadge status={m.status} />
                  <StatusBadge status={m.paymentStatus} label={`Payment: ${m.paymentStatus.replace(/_/g, ' ')}`} />
                </div>
                <p className="text-xs text-gray-500">
                  {m.projectTitle} · Client: {m.clientName} · Due {formatDate(m.deadline)} · {m.currency}{' '}
                  {Number(m.amount).toLocaleString()}
                </p>
              </div>
              <Link
                href={`/freelancer/contracts/${m.contractId}/milestones/${m.id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shrink-0"
              >
                Open Milestone <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
