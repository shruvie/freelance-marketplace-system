'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import {
  ArrowUpRight,
  FileSignature,
  CheckCircle2,
  MessageSquare,
  Calendar,
  ShieldCheck,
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

  const handleReleaseMilestone = async (milestoneId) => {
    if (!user?.id) return;
    setBusyId(`ms-${milestoneId}`);
    try {
      await api.clients.approveMilestone(milestoneId, user.id);
      toast.success('Milestone approved!');
      await loadContracts();
    } catch (err) {
      toast.error(err.message || 'Failed to approve milestone');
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
      ) : (
        <div className="space-y-4">
          {contracts.map((c, idx) => {
            const cMilestones = milestones.filter((m) => m.contractId === c.id);
            const msTotal = c.milestoneCount ?? cMilestones.length;
            const msDone = c.completedMilestoneCount ?? cMilestones.filter((m) => ['approved', 'completed', 'paid'].includes(m.status)).length;
            const pct = msTotal > 0 ? Math.min(100, Math.round((msDone / msTotal) * 100)) : 0;
            const needsReview = c.status === 'pending_acceptance' || c.status === 'revision_requested';

            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-[17px] font-medium text-gray-900">{c.projectTitle}</h2>
                      <StatusBadge status={c.status} />
                      {c.latestVersionNumber && (
                        <span className="px-2 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[11px] font-medium text-gray-600">
                          v{c.latestVersionNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-[13.5px] text-gray-500">
                      Freelancer: <span className="text-gray-800 font-medium">{c.freelancerName}</span>
                      {c.freelancerTitle ? ` (${c.freelancerTitle})` : ''}
                    </p>
                    <p className="text-[12px] text-gray-400 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {c.startDate ? `Start ${new Date(c.startDate).toLocaleDateString()}` : 'Pending activation'}
                      {c.expectedCompletionDate ? ` · Due ${new Date(c.expectedCompletionDate).toLocaleDateString()}` : ''}
                    </p>
                    {needsReview && (
                      <p className="text-[12px] text-amber-700 font-medium pt-0.5">
                        Client accepted: {c.clientAccepted ? 'Yes' : 'Pending'} · Freelancer accepted:{' '}
                        {c.freelancerAccepted ? 'Yes' : 'Pending'}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {c.freelancerId && (
                      <button
                        type="button"
                        onClick={() => openChatWith(c.freelancerId, c.freelancerName, c.freelancerTitle, c.freelancerAvatar)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-[#F5F7F8] transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Direct Message
                      </button>
                    )}
                    <Link
                      href={`/client/projects/${c.projectId}/discussion`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-[#F5F7F8] transition-colors"
                    >
                      Project Discussion
                    </Link>
                    <Link
                      href={`/client/contracts/${c.id}/review`}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12.5px] font-medium transition-colors ${
                        needsReview
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'border border-gray-200/80 text-gray-700 hover:bg-[#F5F7F8]'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {needsReview ? 'Review & Accept Contract' : 'Contract Draft & Versions'}
                    </Link>
                    <Link
                      href={`/client/contracts/${c.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-[12.5px] font-medium transition-colors"
                    >
                      Open Workspace <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <span className="text-gray-600">
                      Confirmed Paid: <span className="font-medium text-gray-900">{c.currency || 'USD'} {c.paidValue.toLocaleString()}</span> of{' '}
                      <span className="font-medium text-gray-900">{c.agreedAmount.toLocaleString()}</span>
                    </span>
                    <span className="font-medium text-emerald-700">
                      {msDone}/{msTotal} milestones completed/approved ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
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
                          <div className="min-w-0">
                            <Link
                              href={`/client/contracts/${c.id}/milestones/${m.id}`}
                              className="text-[13.5px] font-medium text-gray-900 hover:text-emerald-600 hover:underline truncate block"
                            >
                              {m.title}
                            </Link>
                            <p className="text-[12px] text-gray-500">
                              ${Number(m.amount || 0).toLocaleString()} · Work: {m.status} · Payment: {m.paymentStatus || 'unpaid'}
                            </p>
                          </div>
                          <Link
                            href={`/client/contracts/${c.id}/milestones/${m.id}`}
                            className="px-3.5 py-1.5 rounded-full border border-gray-200 hover:bg-[#F5F7F8] text-gray-700 text-[12px] font-medium shrink-0"
                          >
                            Open
                          </Link>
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
