'use client';
import { SkeletonRegion, TableSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Clock, CreditCard, Info, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const PAGE_KEY = 'freelancer:earnings';

export default function FreelancerEarningsPage() {
  const [cached] = useState(() => readPageCache(PAGE_KEY));
  const [payments, setPayments] = useState(cached?.payments ?? []);
  const [summary, setSummary] = useState(cached?.summary ?? { agreed: 0, confirmed: 0, pending: 0 });
  const [loading, setLoading] = useState(!cached);
  const [busyId, setBusyId] = useState(null);

  const loadAll = useCallback(async () => {
    if (!readPageCache(PAGE_KEY)) setLoading(true);
    try {
      const contracts = await api.contracts.listMine();
      const workspaces = await Promise.all(
        (contracts || []).map((c) => api.contracts.getWorkspace(c.id).catch(() => null))
      );
      const rows = [];
      let agreed = 0;
      let confirmed = 0;
      let pending = 0;
      for (const ws of workspaces) {
        if (!ws?.contract) continue;
        agreed += Number(ws.closureSummary?.agreedAmount || 0);
        confirmed += Number(ws.closureSummary?.confirmedAmount || 0);
        for (const p of ws.payments || []) {
          if (p.confirmationStatus === 'pending_confirmation') pending += Number(p.amount || 0);
          rows.push({
            ...p,
            projectTitle: ws.contract.projectTitle,
            clientName: ws.contract.client?.name || 'Client',
          });
        }
      }
      setPayments(rows);
      setSummary({ agreed, confirmed, pending });
      writePageCache(PAGE_KEY, { payments: rows, summary: { agreed, confirmed, pending } });
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load payment records');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleConfirm = async (paymentId, action) => {
    setBusyId(paymentId);
    try {
      await api.payments.confirm(paymentId, { action });
      toast.success(action === 'confirm' ? 'Receipt confirmed' : 'Payment disputed');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Real Summary Strip matching Client Payments */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Total Contracted Value</span>
            <CreditCard className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">${summary.agreed.toLocaleString()}</p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Confirmed Received</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-emerald-700">${summary.confirmed.toLocaleString()}</p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Pending Your Confirmation</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-[24px] font-medium text-amber-700">${summary.pending.toLocaleString()}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-2.5 text-xs text-amber-900">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          MVP Payment Tracking: This ledger tracks direct external payments (UPI, bank transfers). The platform does not process or hold funds. Always confirm receipt only after funds clear your account.
        </span>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
        {loading ? (
          <SkeletonRegion label="Loading payments"><TableSkeleton bare rows={4} cols={4} /></SkeletonRegion>
        ) : payments.length === 0 ? (
          <div className="p-10 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center space-y-2">
            <p className="text-[15px] font-medium text-gray-900">No external payments recorded yet</p>
            <p className="text-[13px] text-gray-500">
              When a client records a direct UPI or bank transfer on an active contract, the transaction receipt appears here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-gray-200/80 text-[12px] font-medium text-gray-500">
                  <th className="py-3 pr-4">Reference</th>
                  <th className="py-3 pr-4">Project</th>
                  <th className="py-3 pr-4">Milestone</th>
                  <th className="py-3 pr-4">Client</th>
                  <th className="py-3 pr-4">Method</th>
                  <th className="py-3 pr-4">Amount</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/70 text-[13px]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 pr-4 font-mono font-medium text-gray-900">{p.paymentReference}</td>
                    <td className="py-3.5 pr-4 text-gray-700">{p.projectTitle}</td>
                    <td className="py-3.5 pr-4 text-gray-500">{p.milestoneTitle}</td>
                    <td className="py-3.5 pr-4 text-gray-700">{p.clientName}</td>
                    <td className="py-3.5 pr-4 uppercase text-[11px] text-gray-500">
                      {(p.paymentMethod || '').replace('_', ' ')}
                    </td>
                    <td className="py-3.5 pr-4 font-medium text-gray-900 tabular-nums">
                      {p.currency} {Number(p.amount).toLocaleString()}
                    </td>
                    <td className="py-3.5 pr-4">
                      <StatusBadge status={p.confirmationStatus} />
                    </td>
                    <td className="py-3.5 pr-4 text-gray-500">{formatDate(p.paymentDate)}</td>
                    <td className="py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {p.confirmationStatus === 'pending_confirmation' && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => handleConfirm(p.id, 'confirm')}
                              className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-medium disabled:opacity-50"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => handleConfirm(p.id, 'dispute')}
                              className="px-3 py-1 rounded-full border border-red-200 text-red-700 hover:bg-red-50 text-[11.5px] font-medium disabled:opacity-50"
                            >
                              Dispute
                            </button>
                          </>
                        )}
                        <Link
                          href={`/freelancer/contracts/${p.contractId}?tab=payments`}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F7F8] hover:bg-gray-200/70 text-[11.5px] font-medium text-gray-700"
                        >
                          Contract <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
