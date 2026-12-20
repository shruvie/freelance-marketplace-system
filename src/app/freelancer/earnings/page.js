'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CreditCard, Info, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export default function FreelancerEarningsPage() {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ agreed: 0, confirmed: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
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
    <div className="max-w-5xl mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-medium text-gray-900 tracking-tight">External Payment Tracking</h1>
        <p className="text-sm text-gray-500 mt-1">
          Verify external UPI and bank transfer payments recorded by clients across your contracts
        </p>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-2.5 text-xs text-amber-900">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          MVP Payment Tracking: This ledger tracks direct external payments (UPI, bank transfers). The platform does not process or hold funds. Always confirm receipt only after funds clear your account.
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5">
          <p className="text-xs text-gray-400">Total Contracted Value</p>
          <p className="text-2xl font-semibold text-gray-900 mt-1">${summary.agreed.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5">
          <p className="text-xs text-gray-400">Confirmed Received</p>
          <p className="text-2xl font-semibold text-emerald-700 mt-1">${summary.confirmed.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5">
          <p className="text-xs text-gray-400">Pending Your Confirmation</p>
          <p className="text-2xl font-semibold text-amber-700 mt-1">${summary.pending.toLocaleString()}</p>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        </div>
      ) : payments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200/80 p-12 text-center space-y-2">
          <CreditCard className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="text-sm font-medium text-gray-900">No external payments recorded yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {payments.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-gray-200/80 p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-gray-900">
                    {p.currency} {Number(p.amount).toLocaleString()}
                  </span>
                  <StatusBadge status={p.confirmationStatus} />
                  <span className="px-2 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200 uppercase text-[10px]">
                    {(p.paymentMethod || '').replace('_', ' ')}
                  </span>
                </div>
                <p className="text-gray-600">
                  {p.projectTitle} · {p.milestoneTitle} · Ref: <span className="font-mono font-semibold">{p.paymentReference}</span> · {formatDate(p.paymentDate)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {p.confirmationStatus === 'pending_confirmation' && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleConfirm(p.id, 'confirm')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-50"
                    >
                      Confirm Receipt
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleConfirm(p.id, 'dispute')}
                      className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 font-medium disabled:opacity-50"
                    >
                      Dispute
                    </button>
                  </>
                )}
                <Link
                  href={`/freelancer/contracts/${p.contractId}?tab=payments`}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 font-medium text-gray-700"
                >
                  Contract Payments <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
