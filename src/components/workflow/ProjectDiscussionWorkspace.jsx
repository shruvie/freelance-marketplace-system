'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  History,
  Info,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

export default function ProjectDiscussionWorkspace({
  projectId,
  initialProposalId = null,
  initialFreelancerId = null,
  rolePrefix = '',
}) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedFreelancerId, setSelectedFreelancerId] = useState(initialFreelancerId || '');
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [generatingContract, setGeneratingContract] = useState(false);
  const [inspectVersion, setInspectVersion] = useState(null);
  const messagesEndRef = useRef(null);

  const loadDiscussion = useCallback(
    async (quiet = false) => {
      if (!projectId) return;
      if (!quiet) setLoading(true);
      setError(null);
      try {
        const me = await api.auth.me();
        setUser(me);
        const res = await api.discussions.getProjectDiscussion(projectId, {
          proposalId: !selectedFreelancerId ? initialProposalId : null,
          freelancerId: selectedFreelancerId || initialFreelancerId || null,
        });
        setData(res);
        if (res?.freelancer?.id && !selectedFreelancerId) {
          setSelectedFreelancerId(String(res.freelancer.id));
        }
      } catch (err) {
        if (!quiet) setError(err.message || 'Unable to load project discussion');
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [projectId, initialProposalId, initialFreelancerId, selectedFreelancerId]
  );

  useEffect(() => {
    loadDiscussion(false);
  }, [loadDiscussion]);

  // Live polling for messages and system activity events every 4 seconds
  useEffect(() => {
    if (!data?.conversationId) return;
    const timer = setInterval(() => {
      loadDiscussion(true);
    }, 4000);
    return () => clearInterval(timer);
  }, [data?.conversationId, loadDiscussion]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [data?.messages?.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = messageText.trim();
    if (!text || sending || !data?.freelancer?.id) return;
    setSending(true);
    setMessageText('');
    try {
      const saved = await api.discussions.sendMessage(projectId, {
        message: text,
        proposal_id: data?.proposal?.id || null,
        freelancer_id: data.freelancer.id,
      });
      setData((prev) =>
        prev ? { ...prev, messages: [...(prev.messages || []), saved] } : prev
      );
    } catch (err) {
      setMessageText(text);
      toast.error(err.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleGenerateContract = async () => {
    if (!data?.offer?.id || generatingContract) return;
    setGeneratingContract(true);
    try {
      const ws = await api.contracts.generateFromOffer(data.offer.id, data?.contract?.id || null);
      toast.success('Contract draft generated for formal review');
      const base = rolePrefix ? `/${rolePrefix}` : '';
      router.push(`${base}/contracts/${ws.contract.id}/review`);
    } catch (err) {
      toast.error(err.message || 'Could not generate contract draft');
    } finally {
      setGeneratingContract(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-sm font-medium text-gray-500">Loading project discussion...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-xl font-medium text-gray-900">Discussion Unavailable</h1>
        <p className="text-sm text-gray-500">{error || 'You do not have access to this project conversation.'}</p>
        <Link
          href={user?.role?.toLowerCase() === 'client' ? '/client/dashboard' : '/freelancer/dashboard'}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>
    );
  }

  const isClient = (user?.role || '').toLowerCase() === 'client';
  const project = data.project;
  const client = data.client;
  const freelancer = data.freelancer;
  const counterparty = isClient ? freelancer : client;
  const offer = data.offer;
  const currentOfferVer = offer?.currentVersion || null;
  const contract = data.contract;
  const offerBasePath = rolePrefix
    ? `/${rolePrefix}/projects/${project.id}/offers`
    : `/projects/${project.id}/offers`;
  const offersUrl = `${offerBasePath}?${new URLSearchParams({
    ...(freelancer?.id ? { freelancer_id: String(freelancer.id) } : {}),
    ...(data?.proposal?.id ? { proposal_id: String(data.proposal.id) } : {}),
    ...(offer?.id ? { offer_id: String(offer.id) } : {}),
  }).toString()}`;
  const contractBase = rolePrefix ? `/${rolePrefix}/contracts` : '/contracts';
  const backHref = isClient ? `/client/projects/${project.id}` : '/freelancer/applications';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-medium text-gray-900 truncate">
              Project Discussion — {project.title}
            </h1>
            <p className="text-xs text-gray-500 truncate">
              {project.category} · Posted Budget ${Number(project.budget || 0).toLocaleString()}
              {project.estimatedDuration ? ` · ${project.estimatedDuration}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isClient && data.candidates?.length > 1 && (
            <select
              value={selectedFreelancerId}
              onChange={(e) => setSelectedFreelancerId(e.target.value)}
              aria-label="Select candidate thread"
              className="px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs font-medium text-gray-800 focus:outline-none focus:border-emerald-600"
            >
              {data.candidates.map((c) => (
                <option key={c.freelancerId} value={String(c.freelancerId)}>
                  {c.freelancerName} {c.isShortlisted ? '★ Shortlisted' : ''} (${c.proposedPrice})
                </option>
              ))}
            </select>
          )}

          {freelancer && (
            <Link
              href={offersUrl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Propose Terms
            </Link>
          )}
        </div>
      </div>

      {/* Shortlisted Notice Banner */}
      {data.proposal?.status === 'shortlisted' && !data.proposal?.isHired && (
        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl px-4 py-3 flex items-start gap-3">
          <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-900 leading-relaxed">
            <span className="font-medium">Shortlisted for Pre-Contract Discussion:</span> Shortlisting indicates mutual interest to discuss scope and propose structured terms. <span className="font-medium">It does not mean the freelancer has been hired yet.</span> A contract becomes active only after formal terms are agreed and both parties accept the contract draft.
          </div>
        </div>
      )}

      {!freelancer ? (
        <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-sm font-medium text-gray-900">No applicant selected yet</p>
          <p className="text-xs text-gray-500">
            Once freelancers submit proposals or you shortlist a candidate, their project discussion and structured offer history will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 cols: Discussion Timeline + Composer */}
          <div className="lg:col-span-8 bg-white border border-gray-200/80 rounded-2xl overflow-hidden flex flex-col h-[660px]">
            {/* Thread Header with Counterparty */}
            <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center overflow-hidden shrink-0">
                  {counterparty?.avatar ? (
                    <img src={counterparty.avatar} alt={counterparty.name} className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-4 h-4 text-gray-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-medium text-gray-900 truncate">
                      {counterparty?.name}
                    </h2>
                    {counterparty?.is_verified && (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                    {data.proposal?.status && <StatusBadge status={data.proposal.status} />}
                  </div>
                  <p className="text-xs text-gray-500 truncate">
                    {isClient
                      ? counterparty?.title || 'Freelancer'
                      : counterparty?.company_name || 'Project Client'}
                    {counterparty?.location ? ` · ${counterparty.location}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {counterparty?.id && (
                  <Link
                    href={
                      isClient
                        ? `/freelancers/${counterparty.id}?project_id=${project.id}`
                        : `/clients/${counterparty.id}`
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200/80 text-xs font-medium text-gray-700 hover:bg-[#F5F7F8] transition-colors"
                  >
                    View Profile <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>

            {/* Messages + System Events */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3.5 bg-[#FAFAFB]">
              {(!data.messages || data.messages.length === 0) ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2">
                  <MessageSquare className="w-8 h-8 text-gray-300" />
                  <p className="text-sm font-medium text-gray-700">Start the project conversation</p>
                  <p className="text-xs text-gray-500 max-w-md">
                    Discuss scope, deliverables, and timeline here. When you are ready to formalize terms, click &ldquo;Propose Terms&rdquo;.
                  </p>
                </div>
              ) : (
                data.messages.map((msg) => {
                  if (msg.messageType === 'system_event') {
                    return (
                      <div
                        key={msg.id}
                        className="mx-auto max-w-xl bg-white border border-gray-200/80 rounded-xl px-4 py-2.5 flex items-start justify-between gap-3 shadow-2xs"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-gray-900">{msg.message}</p>
                            <p className="text-[11px] text-gray-400 mt-0.5">
                              System activity · {formatDate(msg.createdAt)} {formatTime(msg.createdAt)}
                            </p>
                          </div>
                        </div>
                        {msg.eventType?.startsWith('offer_') && offer && (
                          <Link
                            href={offersUrl}
                            className="text-[11.5px] font-medium text-emerald-700 hover:underline shrink-0"
                          >
                            View Offer
                          </Link>
                        )}
                      </div>
                    );
                  }

                  const isMe = msg.senderId === user?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] font-medium text-gray-500 mb-1 px-1">
                        {isMe ? 'You' : msg.senderName} ({msg.senderRole})
                      </span>
                      <div
                        className={`max-w-[78%] px-4 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-line ${
                          isMe
                            ? 'bg-emerald-600 text-white rounded-2xl rounded-br-sm'
                            : 'bg-white border border-gray-200/80 text-gray-800 rounded-2xl rounded-bl-sm'
                        }`}
                      >
                        {msg.message}
                      </div>
                      <span className="text-[10.5px] text-gray-400 mt-1 px-1">
                        {formatDate(msg.createdAt)} · {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <div className="p-3.5 bg-white border-t border-gray-100 space-y-1.5">
              <form onSubmit={handleSend} className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder={`Message ${counterparty?.name || 'participant'} about scope or timeline...`}
                  className="flex-1 bg-[#F5F7F8] focus:bg-white rounded-full px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 outline-none border border-transparent focus:border-emerald-500 transition-all"
                />
                <button
                  type="submit"
                  disabled={!messageText.trim() || sending}
                  className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
              <p className="text-[11px] text-gray-400 px-2">
                Chat messages are for discussion only and never modify formal offer prices, milestones, or contract deadlines.
              </p>
            </div>
          </div>

          {/* Right 4 cols: Structured Offers, Versions & Contract Action */}
          <div className="lg:col-span-4 space-y-4">
            {/* Related Proposal Context */}
            {data.proposal && (
              <div className="bg-white border border-gray-200/80 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-medium text-gray-900">Initial Proposal</h3>
                  <StatusBadge status={data.proposal.status} />
                </div>
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#F5F7F8] text-xs">
                  <div>
                    <span className="text-gray-500 block">Proposed Bid</span>
                    <span className="font-medium text-gray-900 text-sm">
                      ${Number(data.proposal.proposedPrice || 0).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Est. Delivery</span>
                    <span className="font-medium text-gray-900 text-sm">
                      {data.proposal.estimatedDelivery}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-gray-600 line-clamp-3 leading-relaxed">
                  {data.proposal.coverLetter}
                </p>
              </div>
            )}

            {/* Current Structured Offer Card */}
            <div className="bg-white border border-gray-200/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-gray-900">Structured Offer Terms</h3>
                {offer && <StatusBadge status={offer.status} />}
              </div>

              {!currentOfferVer ? (
                <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center space-y-3">
                  <p className="text-xs text-gray-600">
                    No structured offer proposed yet. Create an offer with deliverables, milestones, revision terms, and payment arrangement.
                  </p>
                  <Link
                    href={offersUrl}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Propose Terms
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Current Version</span>
                      <span className="font-medium text-gray-900">v{currentOfferVer.versionNumber}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Agreed Price</span>
                      <span className="font-medium text-gray-900">
                        {currentOfferVer.currency} {Number(currentOfferVer.totalPrice).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Milestones</span>
                      <span className="font-medium text-gray-900">{currentOfferVer.milestones?.length || 0}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Deadline</span>
                      <span className="font-medium text-gray-900">{formatDate(currentOfferVer.completionDeadline)}</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Link
                      href={offersUrl}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium text-center transition-colors"
                    >
                      Open Current Offer (v{currentOfferVer.versionNumber})
                    </Link>

                    {offer.status === 'Accepted' && !contract && (
                      <button
                        type="button"
                        onClick={handleGenerateContract}
                        disabled={generatingContract}
                        className="w-full py-2.5 px-4 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        {generatingContract ? 'Generating Draft...' : 'Generate Contract Draft'}
                      </button>
                    )}

                    {contract && (
                      <Link
                        href={
                          ['active', 'completed'].includes(contract.status)
                            ? `${contractBase}/${contract.id}`
                            : `${contractBase}/${contract.id}/review`
                        }
                        className="w-full py-2.5 px-4 rounded-xl border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-medium text-center inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {['active', 'completed'].includes(contract.status)
                          ? `Open Contract Workspace (#${contract.id})`
                          : `Review & Accept Contract v${contract.latestVersionNumber}`}
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Previous Offer Versions */}
            {offer?.versions?.length > 0 && (
              <div className="bg-white border border-gray-200/80 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-medium text-gray-900">
                    Offer Version History ({offer.versions.length})
                  </h3>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {offer.versions.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setInspectVersion(inspectVersion?.id === v.id ? null : v)}
                      className="w-full text-left p-3 rounded-xl bg-[#F5F7F8] hover:bg-gray-100 border border-gray-200/80 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-gray-900">
                          v{v.versionNumber} · {v.currency} {Number(v.totalPrice).toLocaleString()}
                        </span>
                        <StatusBadge status={v.status} />
                      </div>
                      <p className="text-[11px] text-gray-500">
                        By {v.authorName} · {formatDate(v.createdAt)}
                      </p>
                      {v.changeSummary && (
                        <p className="text-[11px] text-gray-600 line-clamp-2">{v.changeSummary}</p>
                      )}
                    </button>
                  ))}
                </div>

                {inspectVersion && (
                  <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-emerald-800">
                        Snapshot v{inspectVersion.versionNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectVersion(null)}
                        className="text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    <p className="text-gray-700"><span className="font-medium">Scope:</span> {inspectVersion.scopeSummary}</p>
                    <p className="text-gray-700"><span className="font-medium">Payment:</span> {inspectVersion.paymentArrangement}</p>
                    <p className="text-gray-700"><span className="font-medium">Revisions:</span> {inspectVersion.revisionPolicy}</p>
                    <div className="space-y-1 pt-1 border-t border-gray-100">
                      <span className="font-medium text-gray-600 block">Milestones:</span>
                      {inspectVersion.milestones?.map((m, idx) => (
                        <div key={m.id || idx} className="flex justify-between text-gray-600">
                          <span>{idx + 1}. {m.title}</span>
                          <span className="font-medium">{inspectVersion.currency} {Number(m.amount).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
