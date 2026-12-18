'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import {
  FileSignature,
  CheckCircle2,
  MessageSquare,
  Calendar,
  ArrowUpRight,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function ClientContractsPage() {
  const [user, setUser] = useState(null);
  const [contracts, setContracts] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.auth.me();
      setUser(me);
      const ws = await api.clients.getWorkspace(me.id);
      setContracts(ws?.contracts || []);
      setMilestones(ws?.milestones || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load contracts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const handleReleaseMilestone = async (milestoneId) => {
    if (!user?.id) return;
    setBusyId(`ms-${milestoneId}`);
    try {
      await api.clients.approveMilestone(milestoneId, user.id);
      toast.success('Milestone approved and payment recorded!');
      await loadContracts();
    } catch (err) {
      toast.error(err.message || 'Failed to release payment');
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteContract = async (contractId) => {
    if (!user?.id) return;
    setBusyId(`ct-${contractId}`);
    try {
      await api.clients.completeContract(contractId, user.id);
      toast.success('Contract marked as completed!');
      await loadContracts();
    } catch (err) {
      toast.error(err.message || 'Failed to complete contract');
    } finally {
      setBusyId(null);
    }
  };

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

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200/80 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-medium text-gray-900">Contracts Management</h1>
          <p className="text-[13.5px] text-gray-500 mt-0.5">
            Active and completed engagements backed by your live database records.
          </p>
        </div>
        <Link
          href="/client/milestones"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-800 hover:bg-gray-100 transition-colors shrink-0"
        >
          Manage Milestones <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-48 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
          ))}
        </div>
      ) : contracts.length === 0 ? (
        <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
            <FileSignature className="w-5 h-5 text-gray-500" />
          </div>
          <p className="text-[15px] font-medium text-gray-900">No contracts yet</p>
          <p className="text-[13px] text-gray-500 max-w-md mx-auto">
            When you accept a freelancer proposal, an active contract with its deliverables and milestones appears here.
          </p>
          <Link
            href="/client/proposals"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700"
          >
            Review Proposals
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {contracts.map((c, idx) => {
            const cMilestones = milestones.filter(m => m.contractId === c.id);
            const paidPct =
              c.agreedAmount > 0
                ? Math.min(100, Math.round((c.paidValue / c.agreedAmount) * 100))
                : 0;

            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-5"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-[17px] font-medium text-gray-900">{c.projectTitle}</h2>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[11.5px] font-medium capitalize ${
                        c.status === 'active'
                          ? 'bg-emerald-50 border-emerald-200/70 text-emerald-700'
                          : 'bg-[#F5F7F8] border-gray-200/80 text-gray-700'
                      }`}>
                        {c.status}
                      </span>
                    </div>
                    <p className="text-[13.5px] text-gray-500">
                      Freelancer: <span className="text-gray-800 font-medium">{c.freelancerName}</span> ({c.freelancerTitle})
                    </p>
                    <p className="text-[12px] text-gray-400 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Started {new Date(c.startDate).toLocaleDateString()}
                      {c.estimatedDelivery ? ` · Est. ${c.estimatedDelivery}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openChatWith(c.freelancerId, c.freelancerName, c.freelancerTitle, c.freelancerAvatar)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-[#F5F7F8] transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Message
                    </button>
                    {c.status === 'active' && (
                      <button
                        type="button"
                        disabled={busyId === `ct-${c.id}`}
                        onClick={() => handleCompleteContract(c.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Complete Contract
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-2">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-gray-600">
                      Released: <span className="font-medium text-gray-900">${c.paidValue.toLocaleString()}</span> of ${c.agreedAmount.toLocaleString()}
                    </span>
                    <span className="font-medium text-emerald-700">
                      {c.paidMilestoneCount}/{c.milestoneCount} milestones paid ({paidPct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                </div>

                {/* Milestones Breakdown */}
                {cMilestones.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[12.5px] font-medium text-gray-500">Milestones</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {cMilestones.map((m) => (
                        <div key={m.id} className="p-3.5 rounded-xl border border-gray-200/80 flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[13.5px] font-medium text-gray-900">{m.title}</p>
                            <p className="text-[12px] text-gray-500">${m.amount.toLocaleString()} · {m.status}</p>
                          </div>
                          {m.status !== 'paid' ? (
                            <button
                              type="button"
                              disabled={busyId === `ms-${m.id}`}
                              onClick={() => handleReleaseMilestone(m.id)}
                              className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-[12px] font-medium hover:bg-emerald-700"
                            >
                              Release
                            </button>
                          ) : (
                            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[11.5px] font-medium">
                              Paid
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
