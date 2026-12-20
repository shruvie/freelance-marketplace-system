'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  History,
  Info,
  Loader2,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

const INPUT_CLS =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] focus:bg-white border border-gray-200/80 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 transition';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatDateTime = (iso) =>
  iso
    ? `${formatDate(iso)} ${new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : '—';

export default function MilestoneDetailView({ contractId, milestoneId, rolePrefix = '' }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Freelancer submission form
  const [notes, setNotes] = useState('');
  const [links, setLinks] = useState([{ label: 'Deliverable URL', url: '' }]);
  const [attachments, setAttachments] = useState([]);

  // Client review form
  const [feedback, setFeedback] = useState('');
  const [payNotes, setPayNotes] = useState({});

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.milestones.getById(milestoneId);
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load milestone detail');
    } finally {
      setLoading(false);
    }
  }, [milestoneId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStart = async () => {
    setBusy(true);
    try {
      await api.milestones.start(milestoneId);
      toast.success('Milestone marked In Progress');
      await loadDetail();
    } catch (err) {
      toast.error(err.message || 'Failed to start milestone');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitDeliverables = async (e) => {
    e.preventDefault();
    if (!notes.trim()) {
      toast.error('Please include submission notes summarizing your completed work');
      return;
    }
    const cleanLinks = links
      .filter((l) => l.url && l.url.trim())
      .map((l) => ({ label: (l.label || '').trim() || 'Deliverable Link', url: l.url.trim() }));
    const cleanAttachments = attachments
      .filter((a) => a.url && a.url.trim())
      .map((a) => ({
        name: (a.name || '').trim() || 'Attachment',
        url: a.url.trim(),
        size: a.size || null,
        type: a.type || null,
      }));

    if (cleanLinks.length === 0 && cleanAttachments.length === 0 && !notes.trim()) {
      toast.error('Add submission notes, links, or attachments');
      return;
    }

    setBusy(true);
    try {
      await api.milestones.submit(milestoneId, {
        notes: notes.trim(),
        links: cleanLinks,
        attachments: cleanAttachments,
      });
      toast.success('Milestone deliverables submitted for client review');
      setNotes('');
      setLinks([{ label: 'Deliverable URL', url: '' }]);
      setAttachments([]);
      await loadDetail();
    } catch (err) {
      toast.error(err.message || 'Failed to submit deliverables');
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (decision) => {
    if (decision === 'revision_requested' && !feedback.trim()) {
      toast.error('Written feedback is required when requesting revisions');
      return;
    }
    setBusy(true);
    try {
      await api.milestones.review(milestoneId, {
        decision,
        feedback: feedback.trim() || null,
      });
      toast.success(
        decision === 'approved'
          ? 'Submission approved. Track or record payment separately in Payments.'
          : 'Revision requested with written feedback.'
      );
      setFeedback('');
      await loadDetail();
    } catch (err) {
      toast.error(err.message || 'Failed to submit review');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkCompleted = async () => {
    setBusy(true);
    try {
      await api.milestones.complete(milestoneId);
      toast.success('Milestone marked Completed');
      await loadDetail();
    } catch (err) {
      toast.error(err.message || 'Failed to mark milestone completed');
    } finally {
      setBusy(false);
    }
  };

  const handlePaymentConfirm = async (paymentId, action) => {
    setBusy(true);
    try {
      await api.payments.confirm(paymentId, {
        action,
        note: (payNotes[paymentId] || '').trim() || null,
      });
      toast.success(action === 'confirm' ? 'Payment confirmed' : 'Payment disputed');
      await loadDetail();
    } catch (err) {
      toast.error(err.message || 'Failed to update payment confirmation');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (error || !data?.milestone) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 space-y-3">
          <p className="font-semibold">Unable to load Milestone</p>
          <p>{error || 'Milestone not found or access denied.'}</p>
          <Link
            href={rolePrefix ? `/${rolePrefix}/contracts/${contractId}` : `/contracts/${contractId}`}
            className="inline-block underline font-medium"
          >
            Back to Contract Workspace
          </Link>
        </div>
      </div>
    );
  }

  const { milestone, contract, submissions, revisionHistory, approvalHistory, payments } = data;
  const isClient = contract.viewerRole === 'client';
  const effectivePrefix = rolePrefix || contract.viewerRole;
  const contractBase = `/${effectivePrefix}/contracts/${contract.id}`;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <Link href={contractBase} className="inline-flex items-center gap-1 hover:text-emerald-600 font-medium">
              <ArrowLeft className="w-3.5 h-3.5" /> Contract Workspace
            </Link>
            <span>/</span>
            <span>Milestone #{milestone.sortOrder}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-medium text-gray-900">{milestone.title}</h1>
          <p className="text-xs text-gray-500">
            {milestone.projectTitle} · Agreed Amount:{' '}
            <strong className="text-gray-800">
              {milestone.currency} {Number(milestone.amount).toLocaleString()}
            </strong>
            {' · '}Due: <strong className="text-gray-800">{formatDate(milestone.deadline)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-2">
              <StatusBadge status={milestone.status} />
              <StatusBadge
                status={milestone.paymentStatus}
                label={`Payment: ${milestone.paymentStatus.replace(/_/g, ' ')}`}
              />
            </div>
            <span className="text-[11px] text-gray-400">
              Deliverable status and payment status are tracked separately
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Scope, Actions, Submissions */}
        <div className="lg:col-span-8 space-y-5">
          {/* Scope Card */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-3">
            <h2 className="text-sm font-semibold text-gray-900">Agreed Milestone Scope &amp; Deliverables</h2>
            {milestone.description && (
              <p className="text-xs text-gray-600 whitespace-pre-wrap">{milestone.description}</p>
            )}
            <div className="rounded-xl bg-[#F5F7F8] border border-gray-200/70 p-3.5 text-xs text-gray-800 whitespace-pre-wrap">
              {milestone.deliverables}
            </div>
            <div className="flex flex-wrap gap-4 text-[11px] text-gray-500 pt-1">
              <span>Payment Arrangement: <strong className="text-gray-700">{milestone.paymentArrangement || 'Direct external transfer'}</strong></span>
              <span>Revisions Requested: <strong className="text-gray-700">{milestone.revisionCount}</strong></span>
              {milestone.approvedAt && <span>Approved: <strong className="text-emerald-700">{formatDateTime(milestone.approvedAt)}</strong></span>}
            </div>
          </div>

          {/* Freelancer Execution Panel */}
          {!isClient && contract.status === 'active' && (
            <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-gray-900">Submit Milestone Deliverables</h2>
                {milestone.status === 'not_started' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStart}
                    className="px-3.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-medium hover:bg-emerald-100"
                  >
                    Mark In Progress
                  </button>
                )}
              </div>

              {['not_started', 'in_progress', 'revision_requested'].includes(milestone.status) ? (
                <form onSubmit={handleSubmitDeliverables} className="space-y-4 text-xs">
                  {milestone.status === 'revision_requested' && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900 flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>The client requested revisions. Address the feedback below and submit a new version.</span>
                    </div>
                  )}

                  <div>
                    <label className="block font-medium text-gray-700 mb-1">Submission Notes *</label>
                    <textarea
                      rows={3}
                      required
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className={INPUT_CLS}
                      placeholder="Summarize what you built, test instructions, and any handoff notes..."
                    />
                  </div>

                  {/* Links */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-gray-700">Deliverable Links (GitHub, Figma, Staging, Drive)</span>
                      <button
                        type="button"
                        onClick={() => setLinks((p) => [...p, { label: '', url: '' }])}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F7F8] border border-gray-200 text-gray-700 font-medium"
                      >
                        <Plus className="w-3 h-3" /> Add Link
                      </button>
                    </div>
                    {links.map((lk, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={lk.label}
                          onChange={(e) =>
                            setLinks((p) => p.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                          }
                          placeholder="Label (e.g. GitHub PR)"
                          className="sm:col-span-4 px-3 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs"
                        />
                        <div className="sm:col-span-8 flex gap-1.5">
                          <input
                            type="url"
                            value={lk.url}
                            onChange={(e) =>
                              setLinks((p) => p.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))
                            }
                            placeholder="https://..."
                            className="flex-1 px-3 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs"
                          />
                          {links.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setLinks((p) => p.filter((_, i) => i !== idx))}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Attachment URLs */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-gray-700">File / Artifact Attachments</span>
                      <button
                        type="button"
                        onClick={() => setAttachments((p) => [...p, { name: '', url: '' }])}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F7F8] border border-gray-200 text-gray-700 font-medium"
                      >
                        <Plus className="w-3 h-3" /> Add File Reference
                      </button>
                    </div>
                    {attachments.map((at, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={at.name}
                          onChange={(e) =>
                            setAttachments((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                          }
                          placeholder="File name (e.g. build-v1.zip)"
                          className="sm:col-span-4 px-3 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs"
                        />
                        <div className="sm:col-span-8 flex gap-1.5">
                          <input
                            type="url"
                            value={at.url}
                            onChange={(e) =>
                              setAttachments((p) => p.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))
                            }
                            placeholder="https://..."
                            className="flex-1 px-3 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" /> Submit Deliverables
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl bg-[#F5F7F8] p-3.5 text-xs text-gray-600">
                  {milestone.status === 'submitted'
                    ? 'Your latest deliverable submission is currently awaiting client review.'
                    : 'This milestone has already been approved/completed.'}
                </div>
              )}
            </div>
          )}

          {/* Client Review Panel */}
          {isClient && contract.status === 'active' && (
            <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
              <h2 className="text-sm font-semibold text-gray-900">Client Review &amp; Approval</h2>

              {milestone.status === 'submitted' ? (
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl bg-[#F5F7F8] p-3 text-gray-700 flex items-center gap-2">
                    <Info className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Approving a submission updates deliverable status only. Record external payments separately under Payments.
                    </span>
                  </div>
                  <div>
                    <label className="block font-medium text-gray-700 mb-1">
                      Review Feedback (required when requesting revisions)
                    </label>
                    <textarea
                      rows={3}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      className={INPUT_CLS}
                      placeholder="Provide approval notes or specific revision instructions..."
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReview('approved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve Submission
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReview('revision_requested')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-medium disabled:opacity-50"
                    >
                      <MessageSquarePlus className="w-4 h-4" /> Request Revisions
                    </button>
                  </div>
                </div>
              ) : milestone.status === 'approved' ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 text-xs">
                  <span className="text-emerald-900 font-medium">
                    Milestone deliverables approved. Mark Completed to finalize deliverable execution, and record payment in Payments.
                  </span>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`${contractBase}?tab=payments`}
                      className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-800 font-medium"
                    >
                      Go to Payments Tab
                    </Link>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleMarkCompleted}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                    >
                      Mark Completed
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-500">
                  {milestone.status === 'completed'
                    ? 'Milestone work is completed.'
                    : 'Waiting for freelancer to submit deliverables.'}
                </p>
              )}
            </div>
          )}

          {/* Submission History */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-gray-900">Submission History</h2>
            {submissions.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 text-center">No submissions yet.</p>
            ) : (
              <div className="space-y-3">
                {submissions.map((s) => (
                  <div key={s.id} className="rounded-xl border border-gray-200/80 bg-[#F5F7F8] p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">Version {s.versionNumber}</span>
                        <StatusBadge status={s.status} />
                      </div>
                      <span className="text-gray-500">
                        {s.submittedByName} · {formatDateTime(s.createdAt)}
                      </span>
                    </div>
                    <p className="text-gray-800 whitespace-pre-wrap">{s.notes}</p>
                    {(s.links?.length > 0 || s.attachments?.length > 0) && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {s.links?.map((lk, i) => (
                          <a
                            key={i}
                            href={lk.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-emerald-700 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" /> {lk.label || lk.url}
                          </a>
                        ))}
                        {s.attachments?.map((at, i) => (
                          <a
                            key={`a-${i}`}
                            href={at.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 hover:underline"
                          >
                            <FileText className="w-3 h-3" /> {at.name || at.url}
                          </a>
                        ))}
                      </div>
                    )}
                    {s.reviews?.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-gray-200/70">
                        {s.reviews.map((r) => (
                          <div key={r.id} className="bg-white rounded-lg p-2.5 border border-gray-200/70">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-gray-900">{r.reviewerName}</span>
                              <StatusBadge status={r.decision} />
                            </div>
                            {r.feedback && <p className="text-gray-600 mt-1">{r.feedback}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Revision History, Approval History, Related Payment Records */}
        <div className="lg:col-span-4 space-y-5">
          {/* Related Payment Status */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-gray-900">Related Payment Status</h2>
              </div>
              <StatusBadge status={milestone.paymentStatus} />
            </div>

            {payments.length === 0 ? (
              <p className="text-gray-500">
                No external payment recorded for this milestone yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {payments.map((p) => (
                  <div key={p.id} className="rounded-xl bg-[#F5F7F8] border border-gray-200/70 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-gray-900">
                        {p.currency} {Number(p.amount).toLocaleString()}
                      </span>
                      <StatusBadge status={p.confirmationStatus} />
                    </div>
                    <p className="text-gray-600">
                      {(p.paymentMethod || '').replace('_', ' ').toUpperCase()} · Ref: <span className="font-mono">{p.paymentReference}</span>
                    </p>
                    <p className="text-gray-500">Date: {formatDate(p.paymentDate)}</p>
                    {!isClient && p.confirmationStatus === 'pending_confirmation' && (
                      <div className="pt-2 space-y-1.5">
                        <input
                          type="text"
                          value={payNotes[p.id] || ''}
                          onChange={(e) => setPayNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          placeholder="Optional receipt note..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handlePaymentConfirm(p.id, 'confirm')}
                            className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white font-medium"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handlePaymentConfirm(p.id, 'dispute')}
                            className="flex-1 py-1.5 rounded-lg border border-red-200 text-red-700 bg-white font-medium"
                          >
                            Dispute
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <Link
              href={`${contractBase}?tab=payments`}
              className="block text-center py-2 rounded-xl border border-gray-200 hover:bg-[#F5F7F8] font-medium text-gray-700"
            >
              Manage External Payments
            </Link>
          </div>

          {/* Revision History */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-gray-900">Revision History</h2>
            {revisionHistory.length === 0 ? (
              <p className="text-gray-400">No revisions requested.</p>
            ) : (
              <div className="space-y-2">
                {revisionHistory.map((rev) => (
                  <div key={rev.id} className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-1">
                    <p className="font-medium text-amber-900">
                      {rev.reviewerName} · {formatDateTime(rev.createdAt)}
                    </p>
                    <p className="text-amber-800">{rev.feedback}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Approval History */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-gray-900">Approval History</h2>
            {approvalHistory.length === 0 ? (
              <p className="text-gray-400">Not yet approved.</p>
            ) : (
              <div className="space-y-2">
                {approvalHistory.map((appv) => (
                  <div key={appv.id} className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1">
                    <p className="font-medium text-emerald-900">
                      Approved by {appv.reviewerName} · {formatDateTime(appv.createdAt)}
                    </p>
                    {appv.feedback && <p className="text-emerald-800">{appv.feedback}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
