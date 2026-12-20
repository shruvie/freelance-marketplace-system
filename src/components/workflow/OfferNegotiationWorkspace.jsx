'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  FileCheck2,
  FileText,
  History,
  Info,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

const INPUT_CLS =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] focus:bg-white border border-gray-200/80 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 transition';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const toDateInput = (iso, fallbackOffsetDays = 0) => {
  if (iso) {
    const d = new Date(iso);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + fallbackOffsetDays);
  return d.toISOString().slice(0, 10);
};

export default function OfferNegotiationWorkspace({
  projectId,
  initialOfferId = null,
  initialProposalId = null,
  initialFreelancerId = null,
  initialContractId = null,
  rolePrefix = '',
}) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [discussion, setDiscussion] = useState(null);
  const [offer, setOffer] = useState(null);
  const [selectedVersion, setSelectedVersion] = useState(null);
  const [mode, setMode] = useState('view'); // 'view' | 'create' | 'edit_draft' | 'counteroffer'
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [responseNote, setResponseNote] = useState('');

  const [form, setForm] = useState({
    scope_summary: '',
    deliverables: '',
    total_price: '',
    currency: 'USD',
    estimated_start_date: toDateInput(null, 1),
    completion_deadline: toDateInput(null, 21),
    revision_policy: 'Up to 2 rounds of revisions per milestone included within 5 business days of submission.',
    payment_arrangement: 'Milestone-based external UPI / Bank Transfer upon client milestone approval',
    additional_terms: '',
    change_summary: '',
    milestones: [
      {
        title: 'Milestone 1 — Core Deliverable',
        description: '',
        deliverables: '',
        amount: '',
        due_date: toDateInput(null, 21),
      },
    ],
  });

  const populateFormFromVersion = useCallback((ver, fallbackProject = null, fallbackProposal = null) => {
    if (ver) {
      setForm({
        scope_summary: ver.scopeSummary || '',
        deliverables: ver.deliverables || '',
        total_price: ver.totalPrice != null ? String(ver.totalPrice) : '',
        currency: ver.currency || 'USD',
        estimated_start_date: toDateInput(ver.estimatedStartDate, 1),
        completion_deadline: toDateInput(ver.completionDeadline, 21),
        revision_policy:
          ver.revisionPolicy || 'Up to 2 rounds of revisions per milestone included.',
        payment_arrangement:
          ver.paymentArrangement || 'Milestone-based external UPI / Bank Transfer upon milestone approval',
        additional_terms: ver.additionalTerms || '',
        change_summary: '',
        milestones:
          ver.milestones?.length > 0
            ? ver.milestones.map((m) => ({
                title: m.title || '',
                description: m.description || '',
                deliverables: m.deliverables || m.description || '',
                amount: m.amount != null ? String(m.amount) : '',
                due_date: toDateInput(m.dueDate, 14),
              }))
            : [
                {
                  title: 'Milestone 1',
                  description: '',
                  deliverables: '',
                  amount: ver.totalPrice != null ? String(ver.totalPrice) : '',
                  due_date: toDateInput(ver.completionDeadline, 21),
                },
              ],
      });
    } else if (fallbackProject) {
      const price = fallbackProposal?.proposedPrice || fallbackProject.budget || 500;
      const start = toDateInput(null, 1);
      const end = toDateInput(fallbackProject.deadline, 21);
      setForm({
        scope_summary: fallbackProject.description || '',
        deliverables: `Complete delivery for ${fallbackProject.title}`,
        total_price: String(price),
        currency: 'USD',
        estimated_start_date: start,
        completion_deadline: end,
        revision_policy: 'Up to 2 rounds of revisions per milestone included within 5 business days of submission.',
        payment_arrangement: 'Milestone-based external UPI / Bank Transfer upon client milestone approval',
        additional_terms: '',
        change_summary: 'Initial structured offer terms',
        milestones: [
          {
            title: `Phase 1 — ${fallbackProject.title}`,
            description: 'Core project deliverables and walkthrough',
            deliverables: 'Production-ready deliverables and documentation',
            amount: String(price),
            due_date: end,
          },
        ],
      });
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.auth.me();
      setUser(me);
      const disc = await api.discussions.getProjectDiscussion(projectId, {
        proposalId: initialProposalId,
        freelancerId: initialFreelancerId,
      });
      setDiscussion(disc);

      let loadedOffer = null;
      if (initialOfferId) {
        loadedOffer = await api.offers.getById(initialOfferId).catch(() => null);
      }
      if (!loadedOffer && disc?.offer?.id) {
        loadedOffer = await api.offers.getById(disc.offer.id).catch(() => null);
      }

      setOffer(loadedOffer);
      if (loadedOffer?.currentVersion) {
        setSelectedVersion(loadedOffer.currentVersion);
        if (
          loadedOffer.currentVersion.status === 'Draft' &&
          loadedOffer.currentVersion.authorId === me.id
        ) {
          populateFormFromVersion(loadedOffer.currentVersion);
          setMode('edit_draft');
        } else {
          setMode('view');
        }
      } else {
        populateFormFromVersion(null, disc?.project, disc?.proposal);
        setMode('create');
      }
    } catch (err) {
      toast.error(err.message || 'Unable to load offer workspace');
    } finally {
      setLoading(false);
    }
  }, [projectId, initialOfferId, initialProposalId, initialFreelancerId, populateFormFromVersion]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const milestoneSum = form.milestones.reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const totalNumeric = Number(form.total_price) || 0;
  const sumDiff = Math.abs(Math.round(milestoneSum * 100) - Math.round(totalNumeric * 100));

  const addMilestone = () => {
    setForm((prev) => ({
      ...prev,
      milestones: [
        ...prev.milestones,
        {
          title: `Milestone ${prev.milestones.length + 1}`,
          description: '',
          deliverables: '',
          amount: '',
          due_date: prev.completion_deadline || toDateInput(null, 21),
        },
      ],
    }));
  };

  const updateMilestone = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, i) => (i === idx ? { ...m, ...patch } : m)),
    }));
  };

  const removeMilestone = (idx) => {
    if (form.milestones.length <= 1) {
      toast.error('At least one milestone is required');
      return;
    }
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((_, i) => i !== idx),
    }));
  };

  const buildOfferRequestBody = (saveAsDraft) => ({
    project_id: Number(projectId),
    proposal_id: discussion?.proposal?.id || (initialProposalId ? Number(initialProposalId) : null),
    freelancer_id: discussion?.freelancer?.id || (initialFreelancerId ? Number(initialFreelancerId) : null),
    scope_summary: form.scope_summary,
    deliverables: form.deliverables,
    total_price: Number(form.total_price),
    currency: form.currency,
    estimated_start_date: form.estimated_start_date,
    completion_deadline: form.completion_deadline,
    revision_policy: form.revision_policy,
    payment_arrangement: form.payment_arrangement,
    additional_terms: form.additional_terms || null,
    change_summary: form.change_summary || null,
    save_as_draft: saveAsDraft,
    milestones: form.milestones.map((m) => ({
      title: m.title,
      description: m.description || m.deliverables,
      deliverables: m.deliverables || m.description,
      amount: Number(m.amount),
      due_date: m.due_date,
    })),
  });

  const handleSubmitForm = async (saveAsDraft = false) => {
    if (busy) return;
    setBusy(true);
    try {
      const body = buildOfferRequestBody(saveAsDraft);
      let updated;
      if (mode === 'edit_draft' && offer?.id) {
        updated = await api.offers.updateDraft(offer.id, body);
        if (!saveAsDraft) {
          updated = await api.offers.sendDraft(offer.id);
          toast.success('Offer finalized and sent!');
        } else {
          toast.success('Offer draft saved');
        }
      } else if (mode === 'counteroffer' && offer?.id) {
        updated = await api.offers.counteroffer(offer.id, body);
        toast.success(saveAsDraft ? 'Counteroffer draft saved' : `Counteroffer v${updated.latestVersionNumber} sent!`);
      } else {
        updated = await api.offers.create(body);
        toast.success(saveAsDraft ? 'Offer saved as draft' : `Offer v${updated.latestVersionNumber} proposed!`);
      }
      setOffer(updated);
      setSelectedVersion(updated.currentVersion);
      if (!saveAsDraft) setMode('view');
    } catch (err) {
      toast.error(err.message || 'Validation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptOffer = async () => {
    if (!offer?.id || busy) return;
    setBusy(true);
    try {
      const updated = await api.offers.accept(offer.id, responseNote || null);
      setOffer(updated);
      setSelectedVersion(updated.currentVersion);
      setResponseNote('');
      toast.success(`Offer v${updated.currentVersion?.versionNumber} accepted! Ready to generate contract draft.`);
    } catch (err) {
      toast.error(err.message || 'Could not accept offer');
    } finally {
      setBusy(false);
    }
  };

  const handleDeclineOffer = async () => {
    if (!offer?.id || busy) return;
    setBusy(true);
    try {
      const updated = await api.offers.decline(offer.id, responseNote || null);
      setOffer(updated);
      setSelectedVersion(updated.currentVersion);
      setResponseNote('');
      toast.success('Offer declined');
    } catch (err) {
      toast.error(err.message || 'Could not decline offer');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawOffer = async () => {
    if (!offer?.id || busy) return;
    setBusy(true);
    try {
      const updated = await api.offers.withdraw(offer.id, responseNote || null);
      setOffer(updated);
      setSelectedVersion(updated.currentVersion);
      setResponseNote('');
      toast.success('Offer withdrawn');
    } catch (err) {
      toast.error(err.message || 'Could not withdraw offer');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateContract = async () => {
    if (!offer?.id || busy) return;
    setBusy(true);
    try {
      const targetContractId = initialContractId ? Number(initialContractId) : offer.contractId || null;
      const ws = await api.contracts.generateFromOffer(offer.id, targetContractId);
      toast.success(`Contract Draft v${ws.contract.latestVersionNumber} generated for review`);
      const base = rolePrefix ? `/${rolePrefix}` : '';
      router.push(`${base}/contracts/${ws.contract.id}/review`);
    } catch (err) {
      toast.error(err.message || 'Could not generate contract draft');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-16 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-sm font-medium text-gray-500">Loading offer & negotiation workspace...</p>
      </div>
    );
  }

  const project = discussion?.project;
  const curVer = offer?.currentVersion || null;
  const displayVer = selectedVersion || curVer;
  const isCurrentVersion = displayVer && curVer && displayVer.id === curVer.id;
  const isRecipient = curVer && user?.id === curVer.recipientId;
  const isAuthor = curVer && user?.id === curVer.authorId;
  const canCounteroffer =
    curVer &&
    ((curVer.status === 'Pending Response' && isRecipient) ||
      ['Declined', 'Withdrawn'].includes(curVer.status) ||
      (offer?.status === 'Accepted' && discussion?.contract?.status === 'revision_requested'));

  const discussionPath = `${rolePrefix ? `/${rolePrefix}` : ''}/projects/${projectId}/discussion?${new URLSearchParams({
    ...(discussion?.freelancer?.id ? { freelancer_id: String(discussion.freelancer.id) } : {}),
    ...(discussion?.proposal?.id ? { proposal_id: String(discussion.proposal.id) } : {}),
  }).toString()}`;
  const contractBase = rolePrefix ? `/${rolePrefix}/contracts` : '/contracts';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href={discussionPath}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-emerald-600"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Project Discussion
          </Link>
          <h1 className="text-xl sm:text-2xl font-medium text-gray-900">
            Structured Offer & Terms — {project?.title || `Project #${projectId}`}
          </h1>
          <p className="text-xs text-gray-500">
            Negotiate exact scope, milestones, deadlines, revision policy, and payment terms. Previous versions remain immutable.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={discussionPath}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200/80 text-xs font-medium text-gray-700 hover:bg-[#F5F7F8]"
          >
            <MessageSquare className="w-3.5 h-3.5" /> Project Chat
          </Link>
          {mode === 'view' && canCounteroffer && (
            <button
              type="button"
              onClick={() => {
                populateFormFromVersion(curVer);
                setMode('counteroffer');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {offer?.status === 'Accepted' ? 'Revise Terms (New Version)' : 'Counteroffer'}
            </button>
          )}
        </div>
      </div>

      {/* Explicit Contract-Formation Rule Banner when Offer is Accepted */}
      {offer?.status === 'Accepted' && (
        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-2xl">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-gray-900">
                Offer v{curVer?.versionNumber} Accepted — Contract Draft Ready
              </p>
              <p className="text-xs text-gray-700 leading-relaxed">
                Accepting structured offer terms settles the commercial agreement, but <span className="font-medium">does not automatically activate a contract</span>. Generate the formal contract draft so both parties can review and accept the exact same version.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {offer.contractId && offer.contractStatus !== 'revision_requested' ? (
              <Link
                href={
                  ['active', 'completed'].includes(offer.contractStatus)
                    ? `${contractBase}/${offer.contractId}`
                    : `${contractBase}/${offer.contractId}/review`
                }
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
              >
                <FileCheck2 className="w-4 h-4" />
                {['active', 'completed'].includes(offer.contractStatus)
                  ? 'Open Active Contract Workspace'
                  : 'Open Contract Review & Acceptance'}
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleGenerateContract}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <FileCheck2 className="w-4 h-4" />
                {busy
                  ? 'Generating...'
                  : offer.contractId
                  ? 'Generate New Contract Version'
                  : 'Generate Contract Draft'}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main 8 cols: Either Editor Form OR Read-Only Offer Version View */}
        <div className="lg:col-span-8">
          {mode !== 'view' ? (
            <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                <div>
                  <h2 className="text-base font-medium text-gray-900">
                    {mode === 'counteroffer'
                      ? `Create Counteroffer (v${(offer?.latestVersionNumber || 1) + 1})`
                      : mode === 'edit_draft'
                      ? `Edit Offer Draft (v${curVer?.versionNumber || 1})`
                      : 'Propose Structured Offer Terms'}
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Milestones must sum exactly to the total agreed price and fall within the start and completion dates.
                  </p>
                </div>
                {offer && (
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="text-xs font-medium text-gray-500 hover:text-gray-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Project Scope Summary
                  </label>
                  <textarea
                    rows={3}
                    value={form.scope_summary}
                    onChange={(e) => setForm((p) => ({ ...p, scope_summary: e.target.value }))}
                    placeholder="Define exact scope, architecture, and boundaries..."
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Agreed Deliverables
                  </label>
                  <textarea
                    rows={3}
                    value={form.deliverables}
                    onChange={(e) => setForm((p) => ({ ...p, deliverables: e.target.value }))}
                    placeholder="List concrete outputs (source repository, documentation, deployed endpoints, tests)..."
                    className={INPUT_CLS}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Currency</label>
                    <select
                      value={form.currency}
                      onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                      className={INPUT_CLS}
                    >
                      <option value="USD">USD ($)</option>
                      <option value="INR">INR</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Total Agreed Price
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={form.total_price}
                      onChange={(e) => setForm((p) => ({ ...p, total_price: e.target.value }))}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Estimated Start Date
                    </label>
                    <input
                      type="date"
                      value={form.estimated_start_date}
                      onChange={(e) => setForm((p) => ({ ...p, estimated_start_date: e.target.value }))}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Completion Deadline
                    </label>
                    <input
                      type="date"
                      value={form.completion_deadline}
                      onChange={(e) => setForm((p) => ({ ...p, completion_deadline: e.target.value }))}
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                {/* Dynamic Milestones Builder */}
                <div className="space-y-3 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-medium text-gray-900">Milestones & Schedule</h3>
                      <p className="text-[11.5px] text-gray-500">
                        Sum:{' '}
                        <span className={sumDiff <= 1 && totalNumeric > 0 ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                          {form.currency} {milestoneSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>{' '}
                        / Target: {form.currency} {totalNumeric.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addMilestone}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium hover:bg-emerald-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Milestone
                    </button>
                  </div>

                  <div className="space-y-3">
                    {form.milestones.map((ms, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-xl bg-[#FAFAFB] border border-gray-200/80 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-gray-700">Milestone #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => removeMilestone(idx)}
                            className="text-xs text-gray-400 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div className="sm:col-span-6">
                            <label className="block text-[11px] text-gray-500 mb-1">Title</label>
                            <input
                              type="text"
                              value={ms.title}
                              onChange={(e) => updateMilestone(idx, { title: e.target.value })}
                              placeholder="e.g., Backend API & Database Setup"
                              className={INPUT_CLS}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] text-gray-500 mb-1">Amount ({form.currency})</label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={ms.amount}
                              onChange={(e) => updateMilestone(idx, { amount: e.target.value })}
                              className={INPUT_CLS}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] text-gray-500 mb-1">Due Date</label>
                            <input
                              type="date"
                              value={ms.due_date}
                              onChange={(e) => updateMilestone(idx, { due_date: e.target.value })}
                              className={INPUT_CLS}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] text-gray-500 mb-1">Milestone Deliverables</label>
                          <input
                            type="text"
                            value={ms.deliverables}
                            onChange={(e) => updateMilestone(idx, { deliverables: e.target.value, description: e.target.value })}
                            placeholder="Exact deliverables required for approval of this milestone..."
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Payment Arrangement
                    </label>
                    <input
                      type="text"
                      value={form.payment_arrangement}
                      onChange={(e) => setForm((p) => ({ ...p, payment_arrangement: e.target.value }))}
                      placeholder="e.g., External UPI / Bank transfer upon milestone approval"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1.5">
                      Revision Policy
                    </label>
                    <input
                      type="text"
                      value={form.revision_policy}
                      onChange={(e) => setForm((p) => ({ ...p, revision_policy: e.target.value }))}
                      placeholder="e.g., 2 revision rounds included per milestone"
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Additional Terms (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={form.additional_terms}
                    onChange={(e) => setForm((p) => ({ ...p, additional_terms: e.target.value }))}
                    placeholder="Dependencies, access requirements, communication cadence..."
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    Summary of Changes / Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.change_summary}
                    onChange={(e) => setForm((p) => ({ ...p, change_summary: e.target.value }))}
                    placeholder="Briefly describe what changed or why these terms work..."
                    className={INPUT_CLS}
                  />
                </div>

                <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSubmitForm(true)}
                    className="px-5 py-2.5 rounded-xl border border-gray-200/80 text-xs font-medium text-gray-700 hover:bg-[#F5F7F8] cursor-pointer disabled:opacity-50"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSubmitForm(false)}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {busy ? 'Submitting...' : mode === 'counteroffer' ? 'Send Counteroffer' : 'Send Formal Offer'}
                  </button>
                </div>
              </div>
            </div>
          ) : displayVer ? (
            <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg font-medium text-gray-900">
                      Offer Version v{displayVer.versionNumber}
                    </h2>
                    <StatusBadge status={displayVer.status} />
                    {!isCurrentVersion && (
                      <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium">
                        Historical Snapshot
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">
                    Proposed by <span className="font-medium text-gray-800">{displayVer.authorName}</span> ({displayVer.authorRole}) on{' '}
                    {formatDate(displayVer.sentAt || displayVer.createdAt)}
                  </p>
                  {displayVer.changeSummary && (
                    <p className="text-xs text-emerald-700 bg-emerald-50/70 inline-block px-2.5 py-1 rounded-lg">
                      Summary: {displayVer.changeSummary}
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <p className="text-2xl font-medium text-gray-900">
                    {displayVer.currency} {Number(displayVer.totalPrice).toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatDate(displayVer.estimatedStartDate)} → {formatDate(displayVer.completionDeadline)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-1">
                  <span className="text-[11.5px] font-medium text-gray-500">Scope Summary</span>
                  <p className="text-xs text-gray-800 leading-relaxed whitespace-pre-line">
                    {displayVer.scopeSummary}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-1">
                  <span className="text-[11.5px] font-medium text-gray-500">Deliverables</span>
                  <p className="text-xs text-gray-800 leading-relaxed whitespace-pre-line">
                    {displayVer.deliverables}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-sm font-medium text-gray-900">
                  Milestone Schedule ({displayVer.milestones?.length || 0})
                </h3>
                <div className="divide-y divide-gray-200/70 border border-gray-200/80 rounded-xl overflow-hidden">
                  {displayVer.milestones?.map((m, idx) => (
                    <div key={m.id || idx} className="p-4 bg-white flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 max-w-xl">
                        <p className="text-sm font-medium text-gray-900">
                          {idx + 1}. {m.title}
                        </p>
                        <p className="text-xs text-gray-600">{m.deliverables || m.description}</p>
                        <p className="text-[11px] text-gray-400 inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> Due {formatDate(m.dueDate)}
                        </p>
                      </div>
                      <span className="text-sm font-medium text-gray-900 tabular-nums">
                        {displayVer.currency} {Number(m.amount).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-gray-200/80 space-y-1">
                  <span className="text-gray-500 font-medium block">Payment Arrangement</span>
                  <span className="text-gray-800">{displayVer.paymentArrangement}</span>
                </div>
                <div className="p-4 rounded-xl border border-gray-200/80 space-y-1">
                  <span className="text-gray-500 font-medium block">Revision Policy</span>
                  <span className="text-gray-800">{displayVer.revisionPolicy}</span>
                </div>
              </div>

              {displayVer.additionalTerms && (
                <div className="p-4 rounded-xl border border-gray-200/80 text-xs space-y-1">
                  <span className="text-gray-500 font-medium block">Additional Terms</span>
                  <p className="text-gray-800 whitespace-pre-line">{displayVer.additionalTerms}</p>
                </div>
              )}

              {displayVer.responseNote && (
                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900">
                  <span className="font-medium">Response Note ({displayVer.respondedByName}): </span>
                  {displayVer.responseNote}
                </div>
              )}

              {/* Actions on the Current Version */}
              {isCurrentVersion && curVer.status === 'Pending Response' && (
                <div className="pt-4 border-t border-gray-100 space-y-3">
                  {isRecipient ? (
                    <>
                      <input
                        type="text"
                        value={responseNote}
                        onChange={(e) => setResponseNote(e.target.value)}
                        placeholder="Optional response note (e.g., confirmation or reason for declining)..."
                        className={INPUT_CLS}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleDeclineOffer}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Decline
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              populateFormFromVersion(curVer);
                              setMode('counteroffer');
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-200/80 text-gray-800 hover:bg-[#F5F7F8] text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Counteroffer
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleAcceptOffer}
                          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {busy ? 'Recording...' : `Accept Offer v${curVer.versionNumber}`}
                        </button>
                      </div>
                    </>
                  ) : isAuthor ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F5F7F8] p-4 rounded-xl">
                      <div className="flex items-center gap-2 text-xs text-gray-600">
                        <Info className="w-4 h-4 text-amber-600 shrink-0" />
                        Awaiting response from {curVer.recipientName}. You may withdraw this offer if terms need changes.
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleWithdrawOffer}
                        className="px-4 py-2 rounded-xl border border-gray-300 bg-white text-xs font-medium text-gray-700 hover:bg-red-50 hover:text-red-700 cursor-pointer disabled:opacity-50"
                      >
                        Withdraw Offer
                      </button>
                    </div>
                  ) : null}
                </div>
              )}

              {isCurrentVersion && ['Declined', 'Withdrawn'].includes(curVer.status) && (
                <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-gray-500">
                    This offer version was {curVer.status.toLowerCase()}. You can propose a revised version at any time.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      populateFormFromVersion(curVer);
                      setMode('counteroffer');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                  >
                    Propose New Version
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Right 4 cols: Immutable Version History */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-gray-200/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-medium text-gray-900">
                Offer Version History ({offer?.versions?.length || 0})
              </h3>
            </div>

            {!offer?.versions?.length ? (
              <p className="text-xs text-gray-500">
                Once you save a draft or send an offer, every version is preserved here chronologically.
              </p>
            ) : (
              <div className="space-y-2.5">
                {offer.versions.map((v) => {
                  const active = displayVer?.id === v.id && mode === 'view';
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVersion(v);
                        if (v.status === 'Draft' && v.authorId === user?.id && v.id === curVer?.id) {
                          populateFormFromVersion(v);
                          setMode('edit_draft');
                        } else {
                          setMode('view');
                        }
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                        active
                          ? 'bg-emerald-50/70 border-emerald-500'
                          : 'bg-[#F5F7F8] border-gray-200/80 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-gray-900">
                          Version v{v.versionNumber}
                        </span>
                        <StatusBadge status={v.status} />
                      </div>
                      <p className="text-xs font-medium text-gray-800">
                        {v.currency} {Number(v.totalPrice).toLocaleString()} · {v.milestones?.length || 0} milestone(s)
                      </p>
                      <p className="text-[11px] text-gray-500">
                        By {v.authorName} · {formatDate(v.createdAt)}
                      </p>
                      {v.changeSummary && (
                        <p className="text-[11px] text-gray-600 line-clamp-2">{v.changeSummary}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
