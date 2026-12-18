'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { CreditCard, ShieldCheck, Clock, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function ClientPaymentsPage() {
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const me = await api.auth.me();
        const ws = await api.clients.getWorkspace(me.id);
        setWorkspace(ws);
      } catch (err) {
        toast.error(err.message || 'Failed to load payment history');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const stats = workspace?.stats || {};
  const payments = workspace?.payments || [];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200/80 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-medium text-gray-900">Payments & Billing</h1>
          <p className="text-[13.5px] text-gray-500 mt-0.5">
            Transparent ledger of escrow releases and completed milestone payouts.
          </p>
        </div>
        <Link
          href="/client/milestones"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-800 hover:bg-gray-100 shrink-0"
        >
          Go to Milestones <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Real Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Total Released</span>
            <CreditCard className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">
            ${Number(stats.totalSpent || 0).toLocaleString()}
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Queued in Milestones</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">
            ${Number(stats.pendingEscrow || 0).toLocaleString()}
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Completed Transactions</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">{payments.length}</p>
        </div>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
        {loading ? (
          <div className="h-48 rounded-xl bg-[#F5F7F8] animate-pulse" />
        ) : payments.length === 0 ? (
          <div className="p-10 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center space-y-2">
            <p className="text-[15px] font-medium text-gray-900">No payments recorded yet</p>
            <p className="text-[13px] text-gray-500">
              When you approve a milestone on an active contract, the transaction receipt appears here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200/80 text-[12px] font-medium text-gray-500">
                  <th className="py-3 pr-4">Transaction ID</th>
                  <th className="py-3 pr-4">Project</th>
                  <th className="py-3 pr-4">Milestone</th>
                  <th className="py-3 pr-4">Freelancer</th>
                  <th className="py-3 pr-4">Provider</th>
                  <th className="py-3 pr-4">Amount</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/70 text-[13px]">
                {payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-3.5 pr-4 font-medium text-gray-900">{pay.transactionId}</td>
                    <td className="py-3.5 pr-4 text-gray-700">{pay.projectTitle}</td>
                    <td className="py-3.5 pr-4 text-gray-500">{pay.milestoneTitle}</td>
                    <td className="py-3.5 pr-4 text-gray-700">{pay.freelancerName}</td>
                    <td className="py-3.5 pr-4 capitalize text-gray-500">{pay.provider}</td>
                    <td className="py-3.5 pr-4 font-medium text-gray-900">
                      ${pay.amount.toLocaleString()} {pay.currency}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[11.5px] font-medium capitalize">
                        {pay.status}
                      </span>
                    </td>
                    <td className="py-3.5 text-gray-500">
                      {new Date(pay.createdAt).toLocaleDateString()}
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
