'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderKanban,
  Info,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import UnderlineTabs from '@/components/UnderlineTabs';
import StatusBadge from '@/components/workflow/StatusBadge';
import DeliverableSubmitForm from '@/components/workflow/DeliverableSubmitForm';
import toast from 'react-hot-toast';

const INPUT_CLS =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] focus:bg-white border border-gray-200/80 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 transition';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatDateTime = (iso) =>
  iso
    ? `${formatDate(iso)} ${new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : '—';

const toDateInput = (iso, fallbackDays = 0) => {
  if (iso) {
    const d = new Date(iso);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + fallbackDays);
  return d.toISOString().slice(0, 10);
};

const WORKSPACE_TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'contract', label: 'Contract' },
  { value: 'milestones', label: 'Milestones' },
  { value: 'submissions', label: 'Submissions' },
  { value: 'chat', label: 'Chat' },
  { value: 'payments', label: 'Payments' },
  { value: 'activity', label: 'Activity History' },
];

export default function ContractWorkspaceView({
  contractId,
  rolePrefix = '',
  initialTab = 'overview',
}) {
  const [workspace, setWorkspace] = useState(null);
  // Milestone whose inline "Upload deliverables" form is open (freelancer only)
  const [uploadMsId, setUploadMsId] = useState(null);
  const [activeTab, setActiveTab] = useState(
    WORKSPACE_TABS.some((t) => t.value === initialTab) ? initialTab : 'overview'
  );
  const [selectedVerId, setSelectedVerId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Chat state
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef(null);

  // External payment recording state (Client)
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [payForm, setPayForm] = useState({
    milestone_id: '',
    amount: '',
    payment_method: 'upi',
    payment_reference: '',
    payment_date: toDateInput(null, 0),
    proof_url: '',
    notes: '',
  });
  const [paymentActionNotes, setPaymentActionNotes] = useState({});

  // Formal amendment modal state
  const [showAmendmentModal, setShowAmendmentModal] = useState(false);
  const [amendmentForm, setAmendmentForm] = useState(null);
  const [amendmentNotes, setAmendmentNotes] = useState({});

  // Closure modal state
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closureNotes, setClosureNotes] = useState('');

  useEffect(() => {
    if (initialTab && WORKSPACE_TABS.some((t) => t.value === initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const loadWorkspace = useCallback(
    async (quiet = false) => {
      if (!quiet) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await api.contracts.getWorkspace(contractId);
        setWorkspace(res);
        setSelectedVerId((prev) => prev || res?.currentVersion?.id || res?.versions?.[0]?.id || null);
      } catch (err) {
        if (!quiet) setError(err.message || 'Unable to load contract workspace');
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [contractId]
  );

  useEffect(() => {
    loadWorkspace(false);
  }, [loadWorkspace]);

  useEffect(() => {
    if (activeTab !== 'chat') return;
    const timer = setInterval(() => loadWorkspace(true), 5000);
    return () => clearInterval(timer);
  }, [activeTab, loadWorkspace]);

  const handleDownloadPdf = async (versionId = null) => {
    try {
      const blob = await api.contracts.downloadPdf(contractId, versionId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const verNum =
        workspace?.versions?.find((v) => v.id === versionId)?.versionNumber ||
        workspace?.contract?.latestVersionNumber ||
        1;
      a.download = `contract-${contractId}-v${verNum}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Contract PDF downloaded');
    } catch (err) {
      toast.error(err.message || 'Failed to download PDF');
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    const text = chatText.trim();
    if (!text || sendingChat || !workspace?.contract) return;
    setSendingChat(true);
    setChatText('');
    try {
      await api.discussions.sendMessage(workspace.contract.projectId, {
        message: text,
        proposal_id: workspace.contract.proposalId,
        freelancer_id: workspace.contract.freelancer?.id,
      });
      await loadWorkspace(true);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      setChatText(text);
      toast.error(err.message || 'Failed to send message');
    } finally {
      setSendingChat(false);
    }
  };

  const handleQuickStartMilestone = async (milestoneId) => {
    setBusy(true);
    try {
      await api.milestones.start(milestoneId);
      toast.success('Milestone marked In Progress');
      await loadWorkspace(true);
    } catch (err) {
      toast.error(err.message || 'Failed to start milestone');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickCompleteMilestone = async (milestoneId) => {
    setBusy(true);
    try {
      await api.milestones.complete(milestoneId);
      toast.success('Milestone marked Completed');
      await loadWorkspace(true);
    } catch (err) {
      toast.error(err.message || 'Failed to complete milestone');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payForm.amount || Number(payForm.amount) <= 0) {
      toast.error('Enter a valid positive payment amount');
      return;
    }
    if (!payForm.payment_reference.trim()) {
      toast.error('Payment reference / UTR number is required');
      return;
    }
    setBusy(true);
    try {
      await api.contracts.recordPayment(contractId, {
        milestone_id: payForm.milestone_id ? Number(payForm.milestone_id) : null,
        amount: Number(payForm.amount),
        currency: workspace?.contract?.currency || 'INR',
        payment_method: payForm.payment_method,
        payment_reference: payForm.payment_reference.trim(),
        payment_date: payForm.payment_date,
        proof_url: payForm.proof_url.trim() || null,
        notes: payForm.notes.trim() || null,
      });
      toast.success('External payment recorded and freelancer notified');
      setShowPaymentForm(false);
      setPayForm({
        milestone_id: '',
        amount: '',
        payment_method: 'upi',
        payment_reference: '',
        payment_date: toDateInput(null, 0),
        proof_url: '',
        notes: '',
      });
      await loadWorkspace(true);
    } catch (err) {
      toast.error(err.message || 'Failed to record payment');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPayment = async (paymentId, action) => {
    setBusy(true);
    try {
      await api.payments.confirm(paymentId, {
        action,
        note: (paymentActionNotes[paymentId] || '').trim() || null,
      });
      toast.success(action === 'confirm' ? 'Payment receipt confirmed' : 'Payment marked as disputed');
      await loadWorkspace(true);
    } catch (err) {
      toast.error(err.message || 'Failed to update payment confirmation');
    } finally {
      setBusy(false);
    }
  };

  const openAmendmentEditor = () => {
    const cv = workspace?.currentVersion;
    if (!cv) return;
    const msSource =
      workspace?.milestones?.length > 0
        ? workspace.milestones.map((m) => ({
            id: m.id,
            title: m.title || '',
            description: m.description || '',
            deliverables: m.deliverables || m.description || '',
            amount: String(m.amount ?? ''),
            due_date: toDateInput(m.deadline, 14),
          }))
        : (cv.milestones || []).map((m) => ({
            id: m.id || null,
            title: m.title || '',
            description: m.description || '',
            deliverables: m.deliverables || m.description || '',
            amount: String(m.amount ?? ''),
            due_date: toDateInput(m.dueDate, 14),
          }));

    setAmendmentForm({
      reason: '',
      scope_summary: cv.scopeSummary || '',
      deliverables: cv.deliverables || '',
      total_price: String(cv.totalPrice || ''),
      currency: cv.currency || 'INR',
      estimated_start_date: toDateInput(cv.estimatedStartDate, 0),
      completion_deadline: toDateInput(cv.completionDeadline, 30),
      revision_policy: cv.revisionPolicy || '',
      payment_arrangement: cv.paymentArrangement || '',
      additional_terms: cv.additionalTerms || '',
      milestones: msSource,
    });
    setShowAmendmentModal(true);
  };

  const handleSubmitAmendment = async (e) => {
    e.preventDefault();
    if (!amendmentForm) return;
    if (!amendmentForm.reason.trim()) {
      toast.error('Please explain why this amendment is requested');
      return;
    }
    const total = Number(amendmentForm.total_price);
    const msSum = amendmentForm.milestones.reduce((acc, m) => acc + Number(m.amount || 0), 0);
    if (!total || total <= 0) {
      toast.error('Total price must be positive');
      return;
    }
    if (Math.abs(msSum - total) > 0.01) {
      toast.error(`Milestone amounts (${msSum.toFixed(2)}) must equal Total Price (${total.toFixed(2)})`);
      return;
    }

    setBusy(true);
    try {
      await api.contracts.proposeAmendment(contractId, {
        ...amendmentForm,
        total_price: total,
        milestones: amendmentForm.milestones.map((m) => ({
          id: m.id || null,
          title: m.title.trim(),
          description: (m.description || '').trim() || null,
          deliverables: m.deliverables.trim(),
          amount: Number(m.amount),
          due_date: m.due_date,
        })),
      });
      toast.success('Formal amendment proposed. Both parties must accept before changes take effect.');
      setShowAmendmentModal(false);
      await loadWorkspace(true);
    } catch (err) {
      toast.error(err.message || 'Failed to propose amendment');
    } finally {
      setBusy(false);
    }
  };

  const handleRespondAmendment = async (amendmentId, action) => {
    setBusy(true);
    try {
      await api.contracts.respondAmendment(contractId, amendmentId, {
        action,
        note: (amendmentNotes[amendmentId] || '').trim() || null,
      });
      toast.success(
        action === 'accept'
          ? 'Amendment acceptance recorded'
          : 'Amendment declined; current locked contract remains unchanged'
      );
      await loadWorkspace(true);
    } catch (err) {
      toast.error(err.message || 'Failed to respond to amendment');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseContract = async () => {
    setBusy(true);
    try {
      await api.contracts.close(contractId, closureNotes.trim() || null);
      toast.success('Contract and project closed cleanly');
      setShowCloseModal(false);
      await loadWorkspace(true);
    } catch (err) {
      toast.error(err.message || 'Failed to close contract');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <SkeletonRegion label="Loading contract"><DetailSkeleton /></SkeletonRegion>
    );
  }

  if (error || !workspace?.contract) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 space-y-3">
          <p className="font-semibold">Unable to access Contract Workspace</p>
          <p>{error || 'Contract not found or you are not an authorized participant.'}</p>
          <Link href={rolePrefix ? `/${rolePrefix}/contracts` : '/'} className="inline-block underline font-medium">
            Return to Contracts
          </Link>
        </div>
      </div>
    );
  }

  const { contract, acceptanceState, currentVersion, versions, amendments, milestones, submissions, payments, messages, activityHistory, notifications, closureSummary } =
    workspace;
  const viewerRole = contract.viewerRole;
  const isClient = viewerRole === 'client';
  const effectivePrefix = rolePrefix || viewerRole;
  const baseContractsHref = `/${effectivePrefix}/contracts`;
  const reviewHref = `${baseContractsHref}/${contract.id}/review`;
  const discussionPartnerId = isClient ? contract.freelancer?.id : contract.client?.id;
  const discussionHref = `/${effectivePrefix}/messages?project_id=${contract.projectId}${discussionPartnerId ? `&partner_id=${discussionPartnerId}` : ''}`;
  const activeVersion = versions.find((v) => v.id === selectedVerId) || currentVersion || versions[0];
  const pendingAmendments = amendments.filter((a) => a.status === 'pending_acceptance');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={baseContractsHref}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-emerald-600"
            >
              <ArrowLeft className="w-4 h-4" /> Contracts
            </Link>
            <span className="text-gray-300">/</span>
            <span className="text-xs text-gray-500">Contract #{contract.id} · v{contract.latestVersionNumber}</span>
            <StatusBadge status={contract.status} />
          </div>
          <h1 className="text-xl sm:text-2xl font-medium text-gray-900 truncate">
            {contract.projectTitle}
          </h1>
          <p className="text-xs text-gray-500">
            Client: <span className="font-medium text-gray-800">{contract.client?.name}</span>
            {' · '}
            Freelancer: <span className="font-medium text-gray-800">{contract.freelancer?.name}</span>
            {' · '}
            Role: <span className="font-medium text-gray-800 capitalize">{viewerRole}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={discussionHref}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200/80 text-xs font-medium text-gray-700 hover:bg-[#F5F7F8]"
          >
            <MessageSquare className="w-3.5 h-3.5" /> Project Discussion
          </Link>
          <Link
            href={reviewHref}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200/80 text-xs font-medium text-gray-700 hover:bg-[#F5F7F8]"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Review &amp; Acceptance
          </Link>
          <button
            type="button"
            onClick={() => handleDownloadPdf(currentVersion?.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF
          </button>
          {isClient && contract.status === 'active' && (
            <button
              type="button"
              onClick={() => setShowCloseModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Close Project
            </button>
          )}
        </div>
      </div>

      {/* Activation status / pending alerts */}
      {(contract.status === 'pending_acceptance' || contract.status === 'revision_requested') && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {contract.status === 'pending_acceptance'
                  ? 'Contract awaits mutual acceptance before milestone execution can begin'
                  : 'Changes were requested on this contract draft'}
              </p>
              <p className="text-amber-800 mt-0.5">
                {contract.status === 'pending_acceptance'
                  ? `Client: ${acceptanceState?.clientAccepted ? 'Accepted' : 'Pending'} · Freelancer: ${acceptanceState?.freelancerAccepted ? 'Accepted' : 'Pending'}. Both parties must accept the exact same version (v${contract.latestVersionNumber}).`
                  : 'Return to the Terms Editor to update the terms and generate a new contract version.'}
              </p>
            </div>
          </div>
          <Link
            href={reviewHref}
            className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-medium shrink-0"
          >
            Go to Review &amp; Acceptance
          </Link>
        </div>
      )}

      {pendingAmendments.length > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-blue-900">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>{pendingAmendments.length} formal contract amendment(s)</strong> require both parties’ explicit acceptance before taking effect.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('contract')}
            className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white font-medium"
          >
            Review Amendment
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <UnderlineTabs
        tabs={WORKSPACE_TABS}
        value={activeTab}
        onChange={setActiveTab}
        layoutId={`contract-ws-tabs-${contract.id}`}
      />

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-gray-200/80 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Contract Status</p>
              <div className="mt-2 flex items-center justify-between">
                <StatusBadge status={contract.status} />
                <span className="text-xs text-gray-500">v{contract.latestVersionNumber}</span>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                {contract.activatedAt ? `Activated ${formatDate(contract.activatedAt)}` : 'Not yet activated'}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200/80 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Agreed Contract Price</p>
              <p className="text-xl font-semibold text-gray-900 mt-1">
                {contract.currency} {Number(contract.agreedPrice || 0).toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Confirmed paid: {contract.currency} {Number(closureSummary?.confirmedAmount || 0).toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200/80 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Completion Deadline</p>
              <p className="text-lg font-semibold text-gray-900 mt-1">
                {formatDate(contract.expectedCompletionDate)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Started: {formatDate(contract.startDate)}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200/80 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Milestone Progress</p>
              <p className="text-xl font-semibold text-emerald-700 mt-1">
                {contract.progressPct ?? 0}% Complete
              </p>
              <div className="w-full h-1.5 rounded-full bg-gray-100 mt-2 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${contract.progressPct ?? 0}%` }}
                />
              </div>
              <p className="text-[11px] text-gray-500 mt-1.5">
                {closureSummary?.completedMilestones || 0} of {closureSummary?.totalMilestones || 0} milestones approved/completed
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Next Milestone + Notifications */}
            <div className="lg:col-span-7 space-y-5">
              <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-900">Next Active Milestone</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('milestones')}
                    className="text-xs font-medium text-emerald-600 hover:underline"
                  >
                    View all milestones
                  </button>
                </div>

                {contract.nextMilestone ? (
                  <div className="rounded-xl bg-[#F5F7F8] border border-gray-200/70 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900">
                          {contract.nextMilestone.title}
                        </span>
                        <StatusBadge status={contract.nextMilestone.status} />
                        <StatusBadge status={contract.nextMilestone.paymentStatus} />
                      </div>
                      <p className="text-xs text-gray-600">
                        Due {formatDate(contract.nextMilestone.deadline)} · {contract.currency}{' '}
                        {Number(contract.nextMilestone.amount).toLocaleString()}
                      </p>
                    </div>
                    <Link
                      href={`${baseContractsHref}/${contract.id}/milestones/${contract.nextMilestone.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                    >
                      Open Milestone <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-4 text-xs text-emerald-800">
                    All contractual milestones have been approved or completed. Review payment confirmations to close the project.
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-gray-500" />
                  <h2 className="text-sm font-semibold text-gray-900">Recent Contract Notifications</h2>
                </div>
                {notifications?.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">No contract notifications yet.</p>
                ) : (
                  <div className="space-y-2">
                    {notifications.slice(0, 6).map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl border text-xs ${
                          n.isRead ? 'bg-white border-gray-200/70' : 'bg-emerald-50/40 border-emerald-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-gray-900">{n.title}</span>
                          <span className="text-[10px] text-gray-400">{formatDateTime(n.createdAt)}</span>
                        </div>
                        <p className="text-gray-600 mt-0.5">{n.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Project Closure Readiness Summary */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-900">Project Closure Checklist</h2>
                  <span className="text-[11px] font-medium text-gray-500">
                    Contract v{closureSummary?.finalContractVersion}
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-600">Completed Milestones</span>
                    <span className="font-semibold text-gray-900">
                      {closureSummary?.completedMilestones} / {closureSummary?.totalMilestones}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-600">Pending Submissions Awaiting Review</span>
                    <span className="font-semibold text-gray-900">{closureSummary?.outstandingSubmissions}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-600">Open Revision Requests</span>
                    <span className="font-semibold text-gray-900">{closureSummary?.outstandingRevisions}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-600">Confirmed External Payments</span>
                    <span className="font-semibold text-emerald-700">
                      {contract.currency} {Number(closureSummary?.confirmedAmount || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                    <span className="text-gray-600">Outstanding Unpaid / Unconfirmed</span>
                    <span
                      className={`font-semibold ${
                        (closureSummary?.outstandingAmount || 0) > 0.01 ? 'text-amber-600' : 'text-emerald-700'
                      }`}
                    >
                      {contract.currency} {Number(closureSummary?.outstandingAmount || 0).toLocaleString()}
                    </span>
                  </div>
                </div>

                {closureSummary?.blockingReasons?.length > 0 ? (
                  <div className="rounded-xl bg-[#F5F7F8] border border-gray-200/80 p-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                      Remaining Before Closure
                    </p>
                    <ul className="space-y-1 text-xs text-gray-700 list-disc pl-4">
                      {closureSummary.blockingReasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                ) : contract.status === 'active' ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                    All contractual milestones and payment confirmations are settled. This project is ready for closure.
                  </div>
                ) : contract.status === 'completed' ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 space-y-1">
                    <p className="font-semibold">Contract &amp; Project Closed</p>
                    <p>Closed on {formatDateTime(contract.closedAt)}. All records are permanently preserved.</p>
                    {contract.closureNotes && <p className="italic">“{contract.closureNotes}”</p>}
                  </div>
                ) : null}

                {isClient && contract.status === 'active' && (
                  <button
                    type="button"
                    disabled={!closureSummary?.canClose}
                    onClick={() => setShowCloseModal(true)}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium disabled:opacity-45"
                  >
                    Review Summary &amp; Close Contract
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTRACT TAB */}
      {activeTab === 'contract' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            {activeVersion && (
              <div className="rounded-2xl border border-gray-200/80 bg-white p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-gray-900">
                        Agreement v{activeVersion.versionNumber}
                      </h2>
                      <StatusBadge status={activeVersion.status} />
                      {activeVersion.isLocked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[11px] font-medium">
                          <Lock className="w-3 h-3" /> Locked
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Created {formatDateTime(activeVersion.createdAt)} · Explicit mutual-acceptance record (not a statutory e-signature)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(activeVersion.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200/80 text-xs font-medium text-gray-700 hover:bg-[#F5F7F8]"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF v{activeVersion.versionNumber}
                    </button>
                    {contract.status === 'active' && (
                      <button
                        type="button"
                        onClick={openAmendmentEditor}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Propose Formal Amendment
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl bg-[#F5F7F8] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Client</p>
                    <p className="font-semibold text-gray-900 mt-1">{activeVersion.clientDetails?.name}</p>
                    <p className="text-gray-600">{activeVersion.clientDetails?.email}</p>
                  </div>
                  <div className="rounded-xl bg-[#F5F7F8] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Freelancer</p>
                    <p className="font-semibold text-gray-900 mt-1">{activeVersion.freelancerDetails?.name}</p>
                    <p className="text-gray-600">{activeVersion.freelancerDetails?.email}</p>
                  </div>
                </div>

                <div className="space-y-3 text-xs text-gray-700">
                  <div>
                    <p className="font-semibold text-gray-900 mb-1">Scope &amp; Deliverables</p>
                    <p className="whitespace-pre-wrap leading-relaxed">{activeVersion.scopeSummary}</p>
                    <p className="whitespace-pre-wrap leading-relaxed mt-1.5 text-gray-600">
                      {activeVersion.deliverables}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div className="p-3 rounded-xl border border-gray-200/70">
                      <span className="text-gray-400">Payment Arrangement</span>
                      <p className="text-gray-800 mt-0.5">{activeVersion.paymentArrangement}</p>
                    </div>
                    <div className="p-3 rounded-xl border border-gray-200/70">
                      <span className="text-gray-400">Revision Policy</span>
                      <p className="text-gray-800 mt-0.5">{activeVersion.revisionPolicy}</p>
                    </div>
                    <div className="p-3 rounded-xl border border-gray-200/70">
                      <span className="text-gray-400">IP &amp; Ownership</span>
                      <p className="text-gray-800 mt-0.5">{activeVersion.ipOwnershipTerms}</p>
                    </div>
                    <div className="p-3 rounded-xl border border-gray-200/70">
                      <span className="text-gray-400">Cancellation &amp; Disputes</span>
                      <p className="text-gray-800 mt-0.5">{activeVersion.cancellationTerms} {activeVersion.disputeTerms}</p>
                    </div>
                  </div>
                </div>

                {activeVersion.acceptances?.length > 0 && (
                  <div className="pt-3 border-t border-gray-100 space-y-2">
                    <p className="text-xs font-semibold text-gray-900">Recorded Acceptances for v{activeVersion.versionNumber}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeVersion.acceptances.map((acc) => (
                        <div key={acc.id} className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-gray-900">
                              {acc.userName} ({acc.role})
                            </span>
                            <StatusBadge status={acc.status} />
                          </div>
                          <p className="text-gray-600 mt-1">User ID #{acc.userId} · {formatDateTime(acc.acceptedAt)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Formal Amendments Section */}
            <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">Formal Contract Amendments</h3>
                  <p className="text-xs text-gray-500">
                    Active contracts are locked against silent edits. Amendments require mutual acceptance.
                  </p>
                </div>
                {contract.status === 'active' && (
                  <button
                    type="button"
                    onClick={openAmendmentEditor}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-medium text-gray-700 hover:bg-[#F5F7F8]"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Amendment
                  </button>
                )}
              </div>

              {amendments.length === 0 ? (
                <p className="text-xs text-gray-400 py-3">No contract amendments have been proposed.</p>
              ) : (
                <div className="space-y-3">
                  {amendments.map((am) => {
                    const myAccept = am.acceptances?.some(
                      (a) => a.role === viewerRole && a.status === 'accepted'
                    );
                    return (
                      <div key={am.id} className="rounded-xl border border-gray-200/80 bg-[#F5F7F8] p-4 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900">Amendment #{am.amendmentNumber}</span>
                            <StatusBadge status={am.status} />
                          </div>
                          <span className="text-gray-500">
                            Proposed by {am.proposedByName} · {formatDateTime(am.createdAt)}
                          </span>
                        </div>
                        <p className="text-gray-800">
                          <strong>Reason:</strong> {am.reason}
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white rounded-lg p-2.5 border border-gray-200/70">
                          <div>
                            <span className="text-[10px] text-gray-400 block">Amended Price</span>
                            <span className="font-semibold text-gray-900">
                              {am.changes?.currency} {Number(am.changes?.total_price || 0).toLocaleString()}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-gray-400 block">Completion Deadline</span>
                            <span className="font-medium text-gray-800">{formatDate(am.changes?.completion_deadline)}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-gray-400 block">Milestones</span>
                            <span className="font-medium text-gray-800">{am.changes?.milestones?.length || 0}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-gray-400 block">Acceptances</span>
                            <span className="font-medium text-gray-800">
                              {am.acceptances?.filter((a) => a.status === 'accepted').length || 0} / 2
                            </span>
                          </div>
                        </div>

                        {am.status === 'pending_acceptance' && !myAccept && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={amendmentNotes[am.id] || ''}
                              onChange={(e) =>
                                setAmendmentNotes((prev) => ({ ...prev, [am.id]: e.target.value }))
                              }
                              placeholder="Optional note..."
                              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRespondAmendment(am.id, 'accept')}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-50"
                            >
                              Accept Amendment
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRespondAmendment(am.id, 'decline')}
                              className="px-3.5 py-1.5 rounded-lg border border-red-200 text-red-700 bg-white hover:bg-red-50 font-medium disabled:opacity-50"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                        {am.status === 'pending_acceptance' && myAccept && (
                          <p className="text-emerald-700 font-medium">
                            You have accepted this amendment. Waiting for the other party’s acceptance.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Contract Version Switcher */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-gray-900">Contract Versions</h3>
              <div className="space-y-2">
                {versions.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVerId(v.id)}
                    className={`w-full text-left p-3 rounded-xl border transition ${
                      activeVersion?.id === v.id
                        ? 'border-emerald-500 bg-emerald-50/40'
                        : 'border-gray-200/80 hover:bg-[#F5F7F8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-900">
                        Version {v.versionNumber}
                      </span>
                      <StatusBadge status={v.status} />
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      {formatDateTime(v.createdAt)} · {v.currency} {Number(v.totalPrice).toLocaleString()}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MILESTONES TAB */}
      {activeTab === 'milestones' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-200/80 bg-[#F5F7F8] p-3.5 text-xs text-gray-700 flex items-center gap-2.5">
            <Info className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Contract milestones below reflect the locked agreement as the source of truth. Milestone approval status and external payment status are intentionally separate.
            </span>
          </div>

          {milestones.length === 0 ? (
            <div className="rounded-2xl border border-gray-200/80 bg-white p-10 text-center text-sm text-gray-500">
              Milestones become executable once both parties accept the contract.
            </div>
          ) : (
            <div className="space-y-3">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-gray-200/80 bg-white p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold flex items-center justify-center">
                        {m.sortOrder}
                      </span>
                      <h3 className="text-sm font-semibold text-gray-900">{m.title}</h3>
                      <StatusBadge status={m.status} />
                      <StatusBadge status={m.paymentStatus} label={`Payment: ${m.paymentStatus.replace(/_/g, ' ')}`} />
                    </div>
                    <p className="text-xs text-gray-600 line-clamp-2">{m.deliverables}</p>
                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-gray-500 pt-0.5">
                      <span>Amount: <strong className="text-gray-800">{contract.currency} {Number(m.amount).toLocaleString()}</strong></span>
                      <span>Due: <strong className="text-gray-800">{formatDate(m.deadline)}</strong></span>
                      <span>Submissions: {m.submissionCount || 0}</span>
                      {m.revisionCount > 0 && <span className="text-amber-700">Revisions: {m.revisionCount}</span>}
                    </div>
                    {m.latestFeedback && (
                      <p className="text-xs text-gray-600 italic bg-[#F5F7F8] px-3 py-1.5 rounded-lg">
                        Latest Client Feedback: “{m.latestFeedback}”
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isClient &&
                      contract.status === 'active' &&
                      ['not_started', 'in_progress', 'revision_requested'].includes(m.status) &&
                      uploadMsId !== m.id && (
                        <button
                          type="button"
                          onClick={() => setUploadMsId(m.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" /> Upload deliverables
                        </button>
                      )}
                    {!isClient && contract.status === 'active' && m.status === 'not_started' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickStartMilestone(m.id)}
                        className="px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-[#F5F7F8] text-xs font-medium text-gray-800"
                      >
                        Start Work
                      </button>
                    )}
                    {isClient && contract.status === 'active' && m.status === 'approved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickCompleteMilestone(m.id)}
                        className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-800"
                      >
                        Mark Completed
                      </button>
                    )}
                    <Link
                      href={`${baseContractsHref}/${contract.id}/milestones/${m.id}`}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium ${
                        isClient && m.status === 'submitted'
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'border border-gray-200 bg-white hover:bg-[#F5F7F8] text-gray-800'
                      }`}
                    >
                      {isClient && m.status === 'submitted' ? 'Review Submission' : 'Milestone Details'}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  {uploadMsId === m.id && (
                    <div className="basis-full">
                      <DeliverableSubmitForm
                        milestone={m}
                        onCancel={() => setUploadMsId(null)}
                        onSubmitted={() => {
                          setUploadMsId(null);
                          loadWorkspace(true);
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBMISSIONS TAB */}
      {activeTab === 'submissions' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Deliverable Submission History</h2>
            <span className="text-xs text-gray-500">{submissions.length} total submission(s)</span>
          </div>

          {submissions.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-400">
              No milestone deliverables have been submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {submissions.map((s) => (
                <div key={s.id} className="rounded-xl border border-gray-200/80 bg-[#F5F7F8] p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`${baseContractsHref}/${contract.id}/milestones/${s.milestoneId}`}
                        className="font-semibold text-gray-900 hover:text-emerald-600 underline"
                      >
                        {s.milestoneTitle}
                      </Link>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-[11px] font-medium">
                        Submission v{s.versionNumber}
                      </span>
                      <StatusBadge status={s.status} />
                    </div>
                    <span className="text-gray-500">
                      {s.submittedByName} · {formatDateTime(s.createdAt)}
                    </span>
                  </div>

                  <p className="text-gray-800 whitespace-pre-wrap">{s.notes}</p>

                  {(s.links?.length > 0 || s.attachments?.length > 0) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {s.links?.map((lk, idx) => (
                        <a
                          key={idx}
                          href={lk.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-emerald-700 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" /> {lk.label || lk.url}
                        </a>
                      ))}
                      {s.attachments?.map((at, idx) => (
                        <a
                          key={`att-${idx}`}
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
                      {s.reviews.map((rev) => (
                        <div key={rev.id} className="bg-white rounded-lg p-2.5 border border-gray-200/70">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-gray-900">
                              Reviewed by {rev.reviewerName}
                            </span>
                            <StatusBadge status={rev.decision} />
                          </div>
                          {rev.feedback && <p className="text-gray-600 mt-1">{rev.feedback}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CHAT TAB */}
      {activeTab === 'chat' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white flex flex-col h-[560px]">
          <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <span>Ordinary contract discussion stays separate from contract terms, pricing, and deadlines.</span>
            </div>
            <Link href={discussionHref} className="text-xs font-medium text-emerald-600 hover:underline">
              Full Project Discussion
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
            {messages.length === 0 ? (
              <p className="text-center text-xs text-gray-400 py-12">No messages yet.</p>
            ) : (
              messages.map((m) => {
                if (m.messageType === 'system_event' || m.messageType === 'system') {
                  return (
                    <div key={m.id} className="flex justify-center">
                      <div className="px-3.5 py-1.5 rounded-full bg-[#F5F7F8] border border-gray-200/70 text-[11px] text-gray-600 flex items-center gap-2">
                        <Activity className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span>{m.message}</span>
                        <span className="text-gray-400">{formatDateTime(m.createdAt)}</span>
                      </div>
                    </div>
                  );
                }
                const isMine =
                  (isClient && m.senderId === contract.client?.id) ||
                  (!isClient && m.senderId === contract.freelancer?.id);
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    <span className="text-[11px] text-gray-400 mb-1 px-1">
                      {m.senderName} · {formatDateTime(m.createdAt)}
                    </span>
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                        isMine ? 'bg-emerald-600 text-white rounded-br-sm' : 'bg-[#F5F7F8] text-gray-900 rounded-bl-sm'
                      }`}
                    >
                      {m.message}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleSendChat} className="p-4 border-t border-gray-100 flex items-center gap-2.5">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Write a message about milestones, files, or schedule..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#F5F7F8] focus:bg-white border border-gray-200/80 text-sm focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={!chatText.trim() || sendingChat}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium disabled:opacity-50"
            >
              {sendingChat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Send
            </button>
          </form>
        </div>
      )}

      {/* PAYMENTS TAB (MVP External Payment Tracking) */}
      {activeTab === 'payments' && (
        <div className="space-y-5">
          {/* Mandatory MVP Disclaimer */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-2.5 text-xs text-amber-900">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">MVP External Payment Tracking (No Platform Escrow)</p>
              <p className="mt-0.5 text-amber-800">
                Payments are settled directly outside the platform via {contract.paymentArrangement || 'UPI or bank transfer'}. This platform records payment references, proofs, and confirmation statuses — it does not hold, custody, or process funds. Approving a milestone does not mark its payment as completed.
              </p>
            </div>
          </div>

          {/* Payment Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-gray-200/80 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Total Agreed Amount</p>
              <p className="text-xl font-semibold text-gray-900 mt-1">
                {contract.currency} {Number(closureSummary?.agreedAmount || 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200/80 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Recorded Payments</p>
              <p className="text-xl font-semibold text-blue-700 mt-1">
                {contract.currency} {Number(closureSummary?.recordedAmount || 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200/80 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Freelancer Confirmed</p>
              <p className="text-xl font-semibold text-emerald-700 mt-1">
                {contract.currency} {Number(closureSummary?.confirmedAmount || 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200/80 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-gray-400">Outstanding Balance</p>
              <p className="text-xl font-semibold text-amber-700 mt-1">
                {contract.currency} {Number(closureSummary?.outstandingAmount || 0).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Client Record External Payment Button & Form */}
          {isClient && ['active', 'completed'].includes(contract.status) && (
            <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">Record External Payment (UPI / Bank Transfer)</h3>
                  <p className="text-xs text-gray-500">
                    Arrangement: {contract.paymentArrangement || 'Direct external settlement per milestone'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPaymentForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  {showPaymentForm ? 'Hide Form' : 'Record External Payment'}
                </button>
              </div>

              {showPaymentForm && (
                <form onSubmit={handleRecordPayment} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-gray-100">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Milestone (Optional)</label>
                    <select
                      value={payForm.milestone_id}
                      onChange={(e) => {
                        const val = e.target.value;
                        const found = milestones.find((m) => String(m.id) === val);
                        setPayForm((prev) => ({
                          ...prev,
                          milestone_id: val,
                          amount: found ? String(found.amount) : prev.amount,
                        }));
                      }}
                      className={INPUT_CLS}
                    >
                      <option value="">General Contract Payment</option>
                      {milestones.map((m) => (
                        <option key={m.id} value={String(m.id)}>
                          {m.sortOrder}. {m.title} ({contract.currency} {m.amount} · {m.paymentStatus})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Amount ({contract.currency}) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={payForm.amount}
                      onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                      className={INPUT_CLS}
                      placeholder="1500.00"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Payment Method *</label>
                    <select
                      value={payForm.payment_method}
                      onChange={(e) => setPayForm((p) => ({ ...p, payment_method: e.target.value }))}
                      className={INPUT_CLS}
                    >
                      <option value="upi">UPI Transfer</option>
                      <option value="bank_transfer">Bank Transfer (NEFT / IMPS / Wire)</option>
                      <option value="other">Other Direct Transfer</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Transaction / UTR Reference *
                    </label>
                    <input
                      type="text"
                      required
                      value={payForm.payment_reference}
                      onChange={(e) => setPayForm((p) => ({ ...p, payment_reference: e.target.value }))}
                      className={INPUT_CLS}
                      placeholder="e.g. UTR-4321987654 or UPI ref"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Payment Date *</label>
                    <input
                      type="date"
                      required
                      value={payForm.payment_date}
                      onChange={(e) => setPayForm((p) => ({ ...p, payment_date: e.target.value }))}
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Receipt / Proof URL</label>
                    <input
                      type="url"
                      value={payForm.proof_url}
                      onChange={(e) => setPayForm((p) => ({ ...p, proof_url: e.target.value }))}
                      className={INPUT_CLS}
                      placeholder="https://..."
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
                    <input
                      type="text"
                      value={payForm.notes}
                      onChange={(e) => setPayForm((p) => ({ ...p, notes: e.target.value }))}
                      className={INPUT_CLS}
                      placeholder="Optional bank details or transfer notes"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPaymentForm(false)}
                      className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium disabled:opacity-50"
                    >
                      Save External Payment Record
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Recorded Payments Ledger */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
            <h3 className="text-sm font-semibold text-gray-900">Recorded Payment Ledger</h3>
            {payments.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">No external payments recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {payments.map((p) => (
                  <div key={p.id} className="rounded-xl border border-gray-200/80 bg-[#F5F7F8] p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900">
                          {p.currency} {Number(p.amount).toLocaleString()}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 uppercase text-[10px] font-semibold">
                          {(p.paymentMethod || '').replace('_', ' ')}
                        </span>
                        <StatusBadge status={p.confirmationStatus} />
                      </div>
                      <span className="text-gray-500">
                        Paid {formatDate(p.paymentDate)} · {p.milestoneTitle}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-gray-700">
                      <span>Reference: <strong className="font-mono">{p.paymentReference}</strong></span>
                      <span>Arrangement: {p.paymentArrangement || '—'}</span>
                      {p.proofUrl && (
                        <a
                          href={p.proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" /> View Receipt Proof
                        </a>
                      )}
                    </div>

                    {p.notes && <p className="text-gray-600">{p.notes}</p>}
                    {p.confirmedAt && (
                      <p className="text-emerald-700 font-medium">
                        {p.confirmationStatus === 'confirmed' ? 'Confirmed' : 'Updated'} on {formatDateTime(p.confirmedAt)}
                        {p.confirmationNote ? ` — “${p.confirmationNote}”` : ''}
                      </p>
                    )}

                    {!isClient && p.confirmationStatus === 'pending_confirmation' && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-200/70">
                        <input
                          type="text"
                          value={paymentActionNotes[p.id] || ''}
                          onChange={(e) =>
                            setPaymentActionNotes((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder="Confirmation or dispute note..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleConfirmPayment(p.id, 'confirm')}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-50"
                        >
                          Confirm Receipt
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleConfirmPayment(p.id, 'dispute')}
                          className="px-3.5 py-1.5 rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50 font-medium disabled:opacity-50"
                        >
                          Dispute
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTIVITY HISTORY TAB */}
      {activeTab === 'activity' && (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-gray-900">Full Contract &amp; Audit History</h2>
          {activityHistory.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">No activity logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {activityHistory.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3.5 rounded-xl border border-gray-200/70 bg-[#F5F7F8] flex flex-wrap items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900">{ev.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-[10px] text-gray-600">
                        {ev.eventType}
                      </span>
                    </div>
                    {ev.description && <p className="text-gray-600 mt-1">{ev.description}</p>}
                  </div>
                  <div className="text-right text-[11px] text-gray-500">
                    <p>{ev.actorName}</p>
                    <p>{formatDateTime(ev.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FORMAL AMENDMENT MODAL */}
      {showAmendmentModal && amendmentForm && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-gray-900">Propose Formal Contract Amendment</h3>
                <p className="text-xs text-gray-500">
                  Existing terms stay locked until both parties formally accept this amendment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAmendmentModal(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitAmendment} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-gray-700 mb-1">Reason for Amendment *</label>
                <input
                  type="text"
                  required
                  value={amendmentForm.reason}
                  onChange={(e) => setAmendmentForm((f) => ({ ...f, reason: e.target.value }))}
                  className={INPUT_CLS}
                  placeholder="e.g. Adding phase 2 mobile screens and extending completion by 10 days"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Total Price ({amendmentForm.currency})</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={amendmentForm.total_price}
                    onChange={(e) => setAmendmentForm((f) => ({ ...f, total_price: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={amendmentForm.estimated_start_date}
                    onChange={(e) => setAmendmentForm((f) => ({ ...f, estimated_start_date: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="block font-medium text-gray-700 mb-1">Completion Deadline</label>
                  <input
                    type="date"
                    required
                    value={amendmentForm.completion_deadline}
                    onChange={(e) => setAmendmentForm((f) => ({ ...f, completion_deadline: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">Updated Scope Summary</label>
                <textarea
                  rows={2}
                  required
                  value={amendmentForm.scope_summary}
                  onChange={(e) => setAmendmentForm((f) => ({ ...f, scope_summary: e.target.value }))}
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">Updated Deliverables</label>
                <textarea
                  rows={2}
                  required
                  value={amendmentForm.deliverables}
                  onChange={(e) => setAmendmentForm((f) => ({ ...f, deliverables: e.target.value }))}
                  className={INPUT_CLS}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-900">Amended Milestones</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAmendmentForm((f) => ({
                        ...f,
                        milestones: [
                          ...f.milestones,
                          {
                            id: null,
                            title: '',
                            description: '',
                            deliverables: '',
                            amount: '',
                            due_date: f.completion_deadline,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F7F8] border border-gray-200 font-medium text-gray-700"
                  >
                    <Plus className="w-3 h-3" /> Add Milestone
                  </button>
                </div>

                {amendmentForm.milestones.map((m, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[#F5F7F8] border border-gray-200/80 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      required
                      placeholder="Milestone title"
                      value={m.title}
                      onChange={(e) =>
                        setAmendmentForm((f) => ({
                          ...f,
                          milestones: f.milestones.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it)),
                        }))
                      }
                      className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Deliverables"
                      value={m.deliverables}
                      onChange={(e) =>
                        setAmendmentForm((f) => ({
                          ...f,
                          milestones: f.milestones.map((it, i) =>
                            i === idx ? { ...it, deliverables: e.target.value } : it
                          ),
                        }))
                      }
                      className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="Amount"
                      value={m.amount}
                      onChange={(e) =>
                        setAmendmentForm((f) => ({
                          ...f,
                          milestones: f.milestones.map((it, i) => (i === idx ? { ...it, amount: e.target.value } : it)),
                        }))
                      }
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs"
                    />
                    <div className="sm:col-span-2 flex items-center gap-1">
                      <input
                        type="date"
                        required
                        value={m.due_date}
                        onChange={(e) =>
                          setAmendmentForm((f) => ({
                            ...f,
                            milestones: f.milestones.map((it, i) =>
                              i === idx ? { ...it, due_date: e.target.value } : it
                            ),
                          }))
                        }
                        className="w-full px-2 py-1.5 rounded-lg bg-white border border-gray-200 text-[11px]"
                      />
                      {amendmentForm.milestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setAmendmentForm((f) => ({
                              ...f,
                              milestones: f.milestones.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAmendmentModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 font-medium text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-50"
                >
                  Submit Formal Amendment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CLOSURE SUMMARY & CONFIRMATION MODAL */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 max-w-lg w-full p-6 space-y-4 shadow-xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-900">Project Completion &amp; Closure Summary</h3>
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F5F7F8] border border-gray-200/80 p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600">Milestones Completed / Approved</span>
                <span className="font-semibold text-gray-900">
                  {closureSummary?.completedMilestones} / {closureSummary?.totalMilestones}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Outstanding Submissions / Revisions</span>
                <span className="font-semibold text-gray-900">
                  {closureSummary?.outstandingSubmissions} / {closureSummary?.outstandingRevisions}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Confirmed Payments / Agreed</span>
                <span className="font-semibold text-emerald-700">
                  {contract.currency} {Number(closureSummary?.confirmedAmount || 0).toLocaleString()} /{' '}
                  {Number(closureSummary?.agreedAmount || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Final Contract Version</span>
                <span className="font-semibold text-gray-900">v{closureSummary?.finalContractVersion}</span>
              </div>
            </div>

            {closureSummary?.blockingReasons?.length > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-900 space-y-1">
                <p className="font-semibold">Cannot close contract yet:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {closureSummary.blockingReasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <label className="block font-medium text-gray-700 mb-1">Closure Notes (Optional)</label>
              <textarea
                rows={3}
                value={closureNotes}
                onChange={(e) => setClosureNotes(e.target.value)}
                className={INPUT_CLS}
                placeholder="Final completion remarks preserved with the contract archive..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 font-medium text-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !closureSummary?.canClose}
                onClick={handleCloseContract}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-45"
              >
                Close Contract &amp; Notify Both Parties
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
