'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import {
  CheckCircle2,
  XCircle,
  MessageSquare,
  ShieldCheck,
  Clock,
  Inbox,
} from 'lucide-react';
import toast from 'react-hot-toast';

function ClientProposalsContent() {
  const searchParams = useSearchParams();
  const initialProjectId = searchParams?.get('project_id') || 'all';

  const [user, setUser] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState(initialProjectId);
  const [busyId, setBusyId] = useState(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.auth.me();
      setUser(me);
      const ws = await api.clients.getWorkspace(me.id);
      setProposals(ws?.proposals || []);
      setProjects(ws?.projects || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load proposals');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleRespond = async (proposalId, action) => {
    if (!user?.id) return;
    setBusyId(proposalId);
    try {
      await api.clients.respondToProposal(proposalId, user.id, action);
      toast.success(
        action === 'accepted'
          ? 'Proposal accepted! Contract and milestone created.'
          : 'Proposal declined.'
      );
      await loadWorkspace();
    } catch (err) {
      toast.error(err.message || 'Unable to process proposal');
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

  const filtered = proposals.filter((prop) => {
    if (statusFilter !== 'all' && prop.status !== statusFilter) return false;
    if (projectFilter !== 'all' && String(prop.projectId) !== String(projectFilter)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200/80 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-medium text-gray-900">Proposals Received</h1>
          <p className="text-[13.5px] text-gray-500 mt-0.5">
            Compare cover letters, delivery timelines, and rates. Accepting a proposal immediately provisions an active contract.
          </p>
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-4 py-2 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-800 focus:outline-none focus:border-emerald-600"
        >
          <option value="all">All Projects ({proposals.length})</option>
          {projects.map((p) => (
            <option key={p.id} value={String(p.id)}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      {/* Status Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {['all', 'pending', 'accepted', 'rejected'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-4 py-1.5 rounded-full text-[12.5px] font-medium capitalize border transition-colors ${
              statusFilter === st
                ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                : 'bg-white border-gray-200/80 text-gray-600 hover:bg-[#F5F7F8]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-2">
          <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto mb-2">
            <Inbox className="w-5 h-5 text-gray-500" />
          </div>
          <p className="text-[15px] font-medium text-gray-900">No proposals found</p>
          <p className="text-[13px] text-gray-500">
            Proposals submitted by freelancers to your posted projects will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((prop, idx) => (
            <motion.div
              key={prop.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16.5px] font-medium text-gray-900">{prop.freelancerName}</h2>
                    {prop.freelancerVerified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[11px] font-medium">
                        <ShieldCheck className="w-3 h-3" /> Verified
                      </span>
                    )}
                    <span className={`px-2.5 py-0.5 rounded-full border text-[11.5px] font-medium capitalize ${
                      prop.status === 'accepted'
                        ? 'bg-emerald-50 border-emerald-200/70 text-emerald-700'
                        : prop.status === 'rejected'
                        ? 'bg-red-50 border-red-200/70 text-red-700'
                        : 'bg-amber-50 border-amber-200/70 text-amber-700'
                    }`}>
                      {prop.status}
                    </span>
                  </div>
                  <p className="text-[13px] text-gray-500">
                    {prop.freelancerTitle}
                    {prop.freelancerLocation ? ` · ${prop.freelancerLocation}` : ''}
                    {prop.freelancerHourlyRate ? ` · Profile rate $${prop.freelancerHourlyRate}/hr` : ''}
                  </p>
                  <p className="text-[13px] font-medium text-emerald-700">
                    Project: {prop.projectTitle}
                  </p>
                </div>

                <div className="md:text-right shrink-0">
                  <p className="text-[20px] font-medium text-gray-900">
                    ${prop.proposedPrice.toLocaleString()}
                  </p>
                  <p className="text-[12px] text-gray-500 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {prop.estimatedDelivery || 'Standard delivery'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80">
                <p className="text-[13.5px] text-gray-700 whitespace-pre-line leading-relaxed">
                  {prop.coverLetter}
                </p>
              </div>

              {prop.freelancerSkills?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {prop.freelancerSkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2.5 py-0.5 rounded-full bg-white border border-gray-200/80 text-[11.5px] text-gray-600"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-gray-200/80 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[12px] text-gray-400">
                  Submitted {new Date(prop.createdAt).toLocaleDateString()}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openChatWith(prop.freelancerId, prop.freelancerName, prop.freelancerTitle, prop.freelancerAvatar)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-[#F5F7F8] transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Message Freelancer
                  </button>

                  {prop.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === prop.id}
                        onClick={() => handleRespond(prop.id, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-gray-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={busyId === prop.id}
                        onClick={() => handleRespond(prop.id, 'accepted')}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium transition-colors disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Accept & Create Contract
                      </button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ClientProposalsPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />}>
      <ClientProposalsContent />
    </Suspense>
  );
}
