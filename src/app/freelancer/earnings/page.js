'use client';
import { SkeletonRegion, TableSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowUpRightIcon, HandCoinsIcon, ReceiptIcon, SealCheckIcon } from '@phosphor-icons/react';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import StatusBadge from '@/components/workflow/StatusBadge';
import PayoutAccountCard from '@/components/PayoutAccountCard';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const PAGE_KEY = 'freelancer:earnings';

export default function FreelancerEarningsPage() {
  const [cached] = useState(() => readPageCache(PAGE_KEY));
  const [payments, setPayments] = useState(cached?.payments ?? []);
  const [summary, setSummary] = useState(cached?.summary ?? { agreed: 0, confirmed: 0 });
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
      for (const ws of workspaces) {
        if (!ws?.contract) continue;
        agreed += Number(ws.closureSummary?.agreedAmount || 0);
        confirmed += Number(ws.closureSummary?.confirmedAmount || 0);
        for (const p of ws.payments || []) {
          rows.push({
            ...p,
            projectTitle: ws.contract.projectTitle,
            clientName: ws.contract.client?.name || 'Client',
          });
        }
      }
      setPayments(rows);
      // Newest payment first
      rows.sort((a, b) => new Date(b.paymentDate || 0).getTime() - new Date(a.paymentDate || 0).getTime());
      setSummary({ agreed, confirmed });
      writePageCache(PAGE_KEY, { payments: rows, summary: { agreed, confirmed } });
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
      {/* Two money cards + payout details, same card style as the freelancer dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Total Contracted Value', value: summary.agreed, Icon: HandCoinsIcon, color: 'text-blue-500', valueCls: 'text-gray-900' },
          { label: 'Confirmed Received', value: summary.confirmed, Icon: SealCheckIcon, color: 'text-emerald-600', valueCls: 'text-emerald-700' },
        ].map(({ label, value, Icon, color, valueCls }) => (
          <div key={label} className="bg-white border border-gray-200/80 rounded-2xl p-5">
            <div className="flex items-center gap-2.5 mb-5">
              <Icon weight="fill" className={`w-6 h-6 shrink-0 ${color}`} aria-hidden="true" />
              <span className="text-[14px] font-medium text-gray-900">{label}</span>
            </div>
            <p className={`text-[26px] font-semibold leading-none tabular-nums ${valueCls}`}>
              ₹{Number(value || 0).toLocaleString()}
            </p>
          </div>
        ))}
        <PayoutAccountCard />
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
        <div className="flex items-center gap-2.5 mb-2">
          <ReceiptIcon weight="fill" className="w-5 h-5 text-gray-700" aria-hidden="true" />
          <h2 className="text-[15px] font-medium text-gray-900">Payments</h2>
          {payments.length > 0 && <span className="text-[12.5px] text-gray-400">({payments.length})</span>}
        </div>
        {loading ? (
          <SkeletonRegion label="Loading payments"><TableSkeleton bare rows={4} cols={4} /></SkeletonRegion>
        ) : payments.length === 0 ? (
          <div className="p-10 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center space-y-2">
            <p className="text-[15px] font-medium text-gray-900">No payments yet</p>
            <p className="text-[13px] text-gray-500">
              Payments from your clients appear here once they pay a milestone.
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
                      {p.freelancerAmount != null && (
                        <span className="block text-[11.5px] font-normal text-gray-500">
                          You get {p.currency} {Number(p.freelancerAmount).toLocaleString()} · fee {Number(p.platformFee || 0).toLocaleString()}
                          {p.splitStatus === 'pending_vendor' ? ' · held until payout account is set up' : ''}
                        </span>
                      )}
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
                          href={`/freelancer/contracts/${p.contractId}`}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F7F8] hover:bg-gray-200/70 text-[11.5px] font-medium text-gray-700"
                        >
                          Contract <ArrowUpRightIcon weight="bold" className="w-3 h-3" />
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
