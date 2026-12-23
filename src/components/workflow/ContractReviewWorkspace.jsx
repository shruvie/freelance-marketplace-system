'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit3,
  FileCheck2,
  History,
  Info,
  Lock,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatDateTime = (iso) =>
  iso
    ? `${formatDate(iso)} ${new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : '—';

export default function ContractReviewWorkspace({ contractId, rolePrefix = '' }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [selectedVerId, setSelectedVerId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Acceptance & revision controls
  const [ackChecked, setAckChecked] = useState(false);
  const [acceptNote, setAcceptNote] = useState('');
  const [showChangeForm, setShowChangeForm] = useState(false);
  const [changeReason, setChangeReason] = useState('');

  const loadWorkspace = useCallback(async () => {
    if (!contractId) return;
    setLoading(true);
    setError(null);
    try {
      const [me, ws] = await Promise.all([
        api.auth.me(),
        api.contracts.getWorkspace(contractId),
      ]);
      setUser(me);
      setWorkspace(ws);
      setSelectedVerId(ws?.currentVersion?.id || null);
    } catch (err) {
      setError(err.message || 'Unable to load contract preview');
    } finally {
      setLoading(false);
    }
  }, [contractId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleDownloadPdf = async (versionId = null) => {
    if (!workspace?.contract?.id || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const vid = versionId || selectedVerId || workspace.currentVersion?.id;
      const blob = await api.contracts.downloadPdf(workspace.contract.id, vid);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const vObj = (workspace.versions || []).find((v) => v.id === vid) || workspace.currentVersion;
      a.href = url;
      a.download = `contract-${workspace.contract.id}-v${vObj?.versionNumber || 1}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Contract PDF downloaded');
    } catch (err) {
      toast.error(err.message || 'Failed to download PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleRequestChanges = async (e) => {
    e.preventDefault();
    if (!changeReason.trim() || busy) return;
    setBusy(true);
    try {
      const updated = await api.contracts.requestChanges(contractId, changeReason.trim());
      setWorkspace(updated);
      setSelectedVerId(updated.currentVersion?.id || null);
      setShowChangeForm(false);
      setChangeReason('');
      toast.success('Change request recorded. Previous version preserved.');
    } catch (err) {
      toast.error(err.message || 'Could not request changes');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptContract = async () => {
    if (!workspace?.currentVersion?.id || busy) return;
    if (!ackChecked) {
      toast.error('Please check the acknowledgment box before accepting this contract version');
      return;
    }
    setBusy(true);
    try {
      const updated = await api.contracts.accept(contractId, {
        contract_version_id: workspace.currentVersion.id,
        acknowledgment_accepted: true,
        acceptance_note: acceptNote.trim() || null,
      });
      setWorkspace(updated);
      setSelectedVerId(updated.currentVersion?.id || null);
      if (updated.contract.status === 'active') {
        toast.success(`Contract v${updated.currentVersion?.versionNumber} accepted by both parties and activated!`);
      } else {
        toast.success(`Your acceptance of Contract v${updated.currentVersion?.versionNumber} has been recorded.`);
      }
    } catch (err) {
      toast.error(err.message || 'Could not record acceptance');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateNewVersion = async () => {
    const offerId = workspace?.contract?.offerId;
    if (!offerId || busy) return;
    setBusy(true);
    try {
      const updated = await api.contracts.generateFromOffer(offerId, workspace.contract.id);
      setWorkspace(updated);
      setSelectedVerId(updated.currentVersion?.id || null);
      setAckChecked(false);
      toast.success(`Generated Contract Draft v${updated.currentVersion?.versionNumber}`);
    } catch (err) {
      toast.error(err.message || 'Update and accept the structured offer terms first to generate a new contract version');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <SkeletonRegion label="Loading contract review" className="max-w-6xl mx-auto px-6 py-6"><DetailSkeleton /></SkeletonRegion>
    );
  }

  if (error || !workspace) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-xl font-medium text-gray-900">Contract Preview Unavailable</h1>
        <p className="text-sm text-gray-500">{error || 'This contract could not be loaded.'}</p>
        <Link
          href={user?.role?.toLowerCase() === 'client' ? '/client/contracts' : '/freelancer/contracts'}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Contracts
        </Link>
      </div>
    );
  }

  const contract = workspace.contract;
  const currentVer = workspace.currentVersion;
  const displayVer =
    (workspace.versions || []).find((v) => v.id === selectedVerId) || currentVer;
  const isViewingCurrent = displayVer && currentVer && displayVer.id === currentVer.id;
  const accState = workspace.acceptanceState || {};
  const baseRole = rolePrefix || (contract.viewerRole === 'client' ? 'client' : 'freelancer');
  const workspaceUrl = `/${baseRole}/contracts/${contract.id}`;
  const offersUrl = `/${baseRole}/projects/${contract.projectId}/offers?${new URLSearchParams({
    ...(contract.offerId ? { offer_id: String(contract.offerId) } : {}),
    contract_id: String(contract.id),
    freelancer_id: String(contract.freelancer?.id || ''),
  }).toString()}`;
  const discussionPartnerId = baseRole === 'client' ? contract.freelancer?.id : contract.client?.id;
  const discussionUrl = `/${baseRole}/messages?project_id=${contract.projectId}${discussionPartnerId ? `&partner_id=${discussionPartnerId}` : ''}`;

  const canAcceptCurrent =
    isViewingCurrent &&
    contract.status === 'pending_acceptance' &&
    currentVer?.status === 'pending_acceptance' &&
    !currentVer?.isLocked &&
    !accState.acceptedByCurrentUser;

  const canRequestChanges =
    isViewingCurrent &&
    contract.status === 'pending_acceptance' &&
    !currentVer?.isLocked;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <Link
              href={discussionUrl}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-emerald-600"
            >
              <ArrowLeft className="w-4 h-4" /> Project Discussion
            </Link>
            <span className="text-gray-300">/</span>
            <span className="text-xs font-medium text-gray-700">Contract #{contract.id}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-medium text-gray-900">
              Contract Preview & Acceptance — {contract.projectTitle}
            </h1>
            <StatusBadge status={contract.status} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={() => handleDownloadPdf(displayVer?.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200/80 bg-white hover:bg-[#F5F7F8] text-xs font-medium text-gray-800 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            {downloadingPdf ? 'Generating PDF...' : `Download PDF (v${displayVer?.versionNumber || 1})`}
          </button>

          {['active', 'completed'].includes(contract.status) && (
            <Link
              href={workspaceUrl}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              Open Active Contract Workspace
            </Link>
          )}
        </div>
      </div>

      {/* Status Alert Banners */}
      {contract.status === 'active' && (
        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-900 space-y-0.5">
              <p className="font-medium text-sm">
                Contract v{currentVer?.versionNumber} Activated & Locked
              </p>
              <p>
                Both Client and Freelancer have accepted the exact same version. Silent edits are disabled; future updates require a formal contract amendment.
              </p>
            </div>
          </div>
          <Link
            href={workspaceUrl}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
          >
            Go to Contract Workspace
          </Link>
        </div>
      )}

      {contract.status === 'revision_requested' && (
        <div className="bg-orange-50/80 border border-orange-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-sm font-medium text-orange-950">
              Changes Requested on Contract v{currentVer?.versionNumber}
            </p>
            <p className="text-xs text-orange-900 leading-relaxed">
              {currentVer?.changeRequestNote || 'A participant requested revisions before acceptance.'}
            </p>
            <p className="text-[11.5px] text-orange-800">
              This draft version is preserved in history. Return to the Structured Terms Editor to propose and accept revised terms, then generate a new contract version.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={offersUrl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-orange-300 text-orange-900 hover:bg-orange-100 text-xs font-medium"
            >
              <Edit3 className="w-3.5 h-3.5" /> Return to Structured Terms Editor
            </Link>
            {contract.offerId && (
              <button
                type="button"
                disabled={busy}
                onClick={handleGenerateNewVersion}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Generate New Contract Version
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Full Formal Contract Document Preview */}
        <div className="lg:col-span-8 bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200/80 pb-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-emerald-700">
                  Formal Service Agreement
                </span>
                {displayVer?.isLocked && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                    <Lock className="w-3 h-3" /> Locked
                  </span>
                )}
              </div>
              <h2 className="text-xl font-medium text-gray-900">{displayVer?.projectTitle}</h2>
              <p className="text-xs text-gray-500">
                Contract #{contract.id} · Version <span className="font-medium text-gray-800">v{displayVer?.versionNumber}</span> · Created {formatDateTime(displayVer?.createdAt)}
              </p>
            </div>

            <div className="text-right">
              <p className="text-2xl font-medium text-gray-900">
                {displayVer?.currency} {Number(displayVer?.totalPrice || 0).toLocaleString()}
              </p>
              <StatusBadge status={displayVer?.status} className="mt-1" />
            </div>
          </div>

          {/* 1. Client & Freelancer Details */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-gray-500">Client</span>
              <p className="text-sm font-medium text-gray-900">{displayVer?.clientDetails?.name}</p>
              {displayVer?.clientDetails?.company_name && (
                <p className="text-xs text-gray-700">{displayVer.clientDetails.company_name}</p>
              )}
              <p className="text-xs text-gray-500">{displayVer?.clientDetails?.email}</p>
              {displayVer?.clientDetails?.location && (
                <p className="text-xs text-gray-500">{displayVer.clientDetails.location}</p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-gray-500">Freelancer</span>
              <p className="text-sm font-medium text-gray-900">{displayVer?.freelancerDetails?.name}</p>
              {displayVer?.freelancerDetails?.title && (
                <p className="text-xs text-gray-700">{displayVer.freelancerDetails.title}</p>
              )}
              <p className="text-xs text-gray-500">{displayVer?.freelancerDetails?.email}</p>
              {displayVer?.freelancerDetails?.location && (
                <p className="text-xs text-gray-500">{displayVer.freelancerDetails.location}</p>
              )}
            </div>
          </section>

          {/* 2. Scope & Deliverables */}
          <section className="space-y-3">
            <h3 className="text-sm font-medium text-gray-900">Scope & Deliverables</h3>
            <div className="p-4 rounded-xl border border-gray-200/80 space-y-3 text-xs text-gray-700 leading-relaxed">
              <div>
                <span className="font-medium text-gray-900 block mb-1">Project Scope</span>
                <p className="whitespace-pre-line">{displayVer?.scopeSummary}</p>
              </div>
              <div className="pt-2 border-t border-gray-100">
                <span className="font-medium text-gray-900 block mb-1">Deliverables</span>
                <p className="whitespace-pre-line">{displayVer?.deliverables}</p>
              </div>
            </div>
          </section>

          {/* 3. Milestone Schedule */}
          <section className="space-y-3">
            <h3 className="text-sm font-medium text-gray-900">Agreed Milestone Schedule</h3>
            <div className="border border-gray-200/80 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F5F7F8] border-b border-gray-200/80 text-gray-500">
                    <th className="py-2.5 px-4 font-medium">#</th>
                    <th className="py-2.5 px-4 font-medium">Milestone & Deliverables</th>
                    <th className="py-2.5 px-4 font-medium">Due Date</th>
                    <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(displayVer?.milestones || []).map((m, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-4 text-gray-500">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-gray-900">{m.title}</p>
                        <p className="text-gray-500 mt-0.5">{m.deliverables || m.description}</p>
                      </td>
                      <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                        {formatDate(m.due_date || m.dueDate || m.deadline)}
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-900 text-right whitespace-nowrap">
                        {displayVer?.currency} {Number(m.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Deadlines, Revision & Payment Terms */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-1">
              <span className="font-medium text-gray-900 block">Timeline & Deadlines</span>
              <p className="text-gray-600">
                Start: {formatDate(displayVer?.estimatedStartDate)} · Completion: {formatDate(displayVer?.completionDeadline)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-1">
              <span className="font-medium text-gray-900 block">Payment Arrangement</span>
              <p className="text-gray-600">{displayVer?.paymentArrangement}</p>
            </div>
            {displayVer?.revisionPolicy && (
              <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-1 sm:col-span-2">
                <span className="font-medium text-gray-900 block">Revision Policy</span>
                <p className="text-gray-600">{displayVer.revisionPolicy}</p>
              </div>
            )}
          </section>

          {/* 5. Legal & Governance Clauses */}
          <section className="space-y-3 text-xs text-gray-700 leading-relaxed">
            <div className="p-4 rounded-xl border border-gray-200/80 space-y-1">
              <h4 className="font-medium text-gray-900">Cancellation & Dispute Provisions</h4>
              <p>{displayVer?.cancellationTerms}</p>
              <p className="pt-1 text-gray-600">{displayVer?.disputeTerms}</p>
            </div>
            <div className="p-4 rounded-xl border border-gray-200/80 space-y-1">
              <h4 className="font-medium text-gray-900">Ownership & Transfer of Deliverables</h4>
              <p>{displayVer?.ipOwnershipTerms}</p>
            </div>
            <div className="p-4 rounded-xl border border-gray-200/80 space-y-1">
              <h4 className="font-medium text-gray-900">Confidentiality Terms</h4>
              <p>{displayVer?.confidentialityTerms}</p>
            </div>
            {displayVer?.additionalTerms && (
              <div className="p-4 rounded-xl border border-gray-200/80 space-y-1">
                <h4 className="font-medium text-gray-900">Additional Agreed Terms</h4>
                <p className="whitespace-pre-line">{displayVer.additionalTerms}</p>
              </div>
            )}
          </section>
        </div>

        {/* Right 4 cols: Acceptance Screen + Request Changes + Version History */}
        <div className="lg:col-span-4 space-y-5">
          {/* Contract Acceptance Card */}
          <div className="bg-white border border-gray-200/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-gray-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Contract Acceptance (v{currentVer?.versionNumber})
              </h3>
              <StatusBadge status={currentVer?.status} />
            </div>

            {/* Dual Acceptance Tracker */}
            <div className="space-y-2">
              {[
                {
                  label: 'Client Acceptance',
                  name: contract.client?.name,
                  accepted: accState.clientAccepted,
                  rec: (accState.records || []).find((r) => r.role === 'client'),
                },
                {
                  label: 'Freelancer Acceptance',
                  name: contract.freelancer?.name,
                  accepted: accState.freelancerAccepted,
                  rec: (accState.records || []).find((r) => r.role === 'freelancer'),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`p-3 rounded-xl border text-xs ${
                    item.accepted
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : 'bg-[#F5F7F8] border-gray-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-900">{item.label}</span>
                    <span className={item.accepted ? 'text-emerald-700 font-medium' : 'text-gray-500'}>
                      {item.accepted ? 'Accepted' : 'Pending'}
                    </span>
                  </div>
                  <p className="text-gray-600 mt-0.5">{item.name}</p>
                  {item.rec && (
                    <p className="text-[11px] text-emerald-800 mt-1">
                      User #{item.rec.userId} · {formatDateTime(item.rec.acceptedAt)}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Explicit Acceptance Mechanism Note */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11.5px] text-amber-950 leading-relaxed flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p>
                {currentVer?.acceptanceMechanismNote}
              </p>
            </div>

            {canAcceptCurrent && (
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-gray-700">
                  <input
                    type="checkbox"
                    checked={ackChecked}
                    onChange={(e) => setAckChecked(e.target.checked)}
                    className="mt-0.5 accent-emerald-600 rounded"
                  />
                  <span>
                    I have read the complete Contract v{currentVer.versionNumber}, milestones, and payment terms, and record my acceptance of this exact version.
                  </span>
                </label>

                <input
                  type="text"
                  value={acceptNote}
                  onChange={(e) => setAcceptNote(e.target.value)}
                  placeholder="Optional acceptance note..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs text-gray-800 focus:outline-none focus:border-emerald-600"
                />

                <button
                  type="button"
                  disabled={busy || !ackChecked}
                  onClick={handleAcceptContract}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {busy ? 'Recording Acceptance...' : `Accept Contract v${currentVer.versionNumber}`}
                </button>
              </div>
            )}

            {isViewingCurrent && accState.acceptedByCurrentUser && contract.status === 'pending_acceptance' && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                Your acceptance for Contract v{currentVer?.versionNumber} is recorded. Contract activates automatically once the other party accepts this exact version.
              </div>
            )}

            {canRequestChanges && (
              <div className="pt-2 border-t border-gray-100 space-y-2.5">
                {!showChangeForm ? (
                  <button
                    type="button"
                    onClick={() => setShowChangeForm(true)}
                    className="w-full py-2 px-4 rounded-xl border border-gray-200/80 hover:bg-[#F5F7F8] text-xs font-medium text-gray-700 cursor-pointer"
                  >
                    Request Changes Before Acceptance
                  </button>
                ) : (
                  <form onSubmit={handleRequestChanges} className="space-y-2.5">
                    <textarea
                      rows={3}
                      required
                      value={changeReason}
                      onChange={(e) => setChangeReason(e.target.value)}
                      placeholder="Describe which terms, dates, or milestones need updating..."
                      className="w-full p-3 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-xs text-gray-800 focus:outline-none focus:border-emerald-600"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowChangeForm(false)}
                        className="flex-1 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="flex-1 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Submit Change Request
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Contract Version History */}
          <div className="bg-white border border-gray-200/80 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-medium text-gray-900">
                Contract Versions ({workspace.versions?.length || 0})
              </h3>
            </div>
            <div className="space-y-2">
              {(workspace.versions || []).map((v) => {
                const selected = displayVer?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVerId(v.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-emerald-50/70 border-emerald-500'
                        : 'bg-[#F5F7F8] border-gray-200/80 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-gray-900">
                        Contract v{v.versionNumber}
                      </span>
                      <StatusBadge status={v.status} />
                    </div>
                    <p className="text-[11px] text-gray-500">
                      {v.currency} {Number(v.totalPrice).toLocaleString()} · {formatDate(v.createdAt)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
