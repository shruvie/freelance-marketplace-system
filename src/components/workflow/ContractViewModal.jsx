'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeftRight,
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileSignature,
  Flag,
  Link2,
  Paperclip,
  PenLine,
  RefreshCw,
  Wallet,
  X,
} from 'lucide-react';
import { formatLabel } from '@/components/workflow/DeliverableSubmitForm';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatDateTime = (iso) =>
  iso
    ? `${formatDate(iso)} ${new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : '—';

function Section({ no, title, children }) {
  return (
    <section className="py-7 border-t border-gray-100 first:border-t-0">
      <div className="flex items-center gap-3 mb-4">
        <span className="w-6 h-6 rounded-md bg-gray-900 text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
          {String(no).padStart(2, '0')}
        </span>
        <h3 className="text-[15px] font-semibold text-gray-900 tracking-tight">{title}</h3>
      </div>
      <div className="pl-9">{children}</div>
    </section>
  );
}

export default function ContractViewModal({
  isOpen,
  onClose,
  contractId,
  initialWorkspace = null,
  contractHref = null,
  onUpdated,
}) {
  const [workspace, setWorkspace] = useState(() =>
    initialWorkspace?.contract?.id && Number(initialWorkspace.contract.id) === Number(contractId)
      ? initialWorkspace
      : null
  );
  const [selectedVerId, setSelectedVerId] = useState(
    initialWorkspace?.currentVersion?.id || null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [ackChecked, setAckChecked] = useState(false);
  const [acceptNote, setAcceptNote] = useState('');
  const [showChangeForm, setShowChangeForm] = useState(false);
  const [changeReason, setChangeReason] = useState('');

  const loadWorkspace = useCallback(async () => {
    if (!contractId) return;
    setLoading(true);
    setError(null);
    try {
      const ws = await api.contracts.getWorkspace(contractId);
      setWorkspace(ws);
      setSelectedVerId((prev) => prev || ws?.currentVersion?.id || null);
    } catch (err) {
      setError(err.message || 'Unable to load contract preview');
    } finally {
      setLoading(false);
    }
  }, [contractId]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialWorkspace?.contract?.id && Number(initialWorkspace.contract.id) === Number(contractId)) {
      setWorkspace(initialWorkspace);
      setSelectedVerId(initialWorkspace?.currentVersion?.id || null);
    }
    setAckChecked(false);
    setAcceptNote('');
    setShowChangeForm(false);
    setChangeReason('');
    loadWorkspace();
  }, [isOpen, contractId, initialWorkspace, loadWorkspace]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleDownloadPdf = async () => {
    if (!workspace?.contract?.id || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const vid = selectedVerId || workspace.currentVersion?.id || null;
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
        toast.success(`Contract v${updated.currentVersion?.versionNumber} accepted and activated!`);
      } else {
        toast.success(`Your acceptance of Contract v${updated.currentVersion?.versionNumber} was recorded.`);
      }
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || 'Could not record acceptance');
    } finally {
      setBusy(false);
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
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || 'Could not request changes');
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
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || 'Update and accept the structured offer terms first to generate a new version');
    } finally {
      setBusy(false);
    }
  };

  const contract = workspace?.contract;
  const currentVer = workspace?.currentVersion;
  const displayVer =
    (workspace?.versions || []).find((v) => v.id === selectedVerId) || currentVer;
  const isViewingCurrent = displayVer && currentVer && displayVer.id === currentVer.id;
  const accState = workspace?.acceptanceState || {};

  const canAcceptCurrent =
    Boolean(isViewingCurrent) &&
    contract?.status === 'pending_acceptance' &&
    currentVer?.status === 'pending_acceptance' &&
    !currentVer?.isLocked &&
    !accState.acceptedByCurrentUser;

  const canRequestChanges =
    Boolean(isViewingCurrent) &&
    contract?.status === 'pending_acceptance' &&
    !currentVer?.isLocked;

  const projectTitle = displayVer?.projectTitle || contract?.projectTitle || 'Contract';
  const totalPrice = displayVer?.totalPrice ?? contract?.agreedAmount ?? contract?.agreedPrice ?? 0;
  const currency = displayVer?.currency || contract?.currency || 'INR';
  const clientInfo = displayVer?.clientDetails || contract?.client || {};
  const freelancerInfo = displayVer?.freelancerDetails || contract?.freelancer || {};
  const milestonesList =
    displayVer?.milestones?.length > 0 ? displayVer.milestones : workspace?.milestones || [];
  const startDate = displayVer?.estimatedStartDate || contract?.startDate;
  const completionDeadline =
    displayVer?.completionDeadline || contract?.completionDeadline || contract?.expectedCompletionDate;
  const paymentArrangement =
    displayVer?.paymentArrangement ||
    contract?.paymentArrangement ||
    'Milestone payment upon deliverable submission';
  const revisionPolicy =
    displayVer?.revisionPolicy ||
    contract?.revisionPolicy ||
    '';
  const versionNumber = displayVer?.versionNumber || contract?.versionNumber || 1;

  const deliverableRows = String(displayVer?.deliverables || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, ...rest] = line.split('|');
      return { name: name.replace(/^[-•*\d.)\s]+/, '').trim(), format: rest.join('|').trim() };
    })
    .filter((r) => r.name);

  const paymentMethods = String(paymentArrangement || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const records = accState.records || [];
  const isExecuted =
    contract?.status === 'active' || contract?.status === 'completed' || Boolean(accState.bothAccepted);
  const money = (v) => `${currency === 'INR' ? '₹' : `${currency} `}${Number(v || 0).toLocaleString('en-IN')}`;
  const initials = (name) =>
    String(name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('');

  const parties = [
    {
      role: 'Client',
      info: clientInfo,
      fallback: 'Client',
      accepted: Boolean(accState.clientAccepted) || (isExecuted && !currentVer),
      rec: records.find((r) => r.role === 'client'),
    },
    {
      role: 'Freelancer',
      info: freelancerInfo,
      fallback: 'Freelancer',
      accepted: Boolean(accState.freelancerAccepted) || (isExecuted && !currentVer),
      rec: records.find((r) => r.role === 'freelancer'),
    },
  ];
  const signedCount = parties.filter((p) => p.accepted).length;

  const terms = [
    { label: 'Revisions', text: revisionPolicy },
    { label: 'Intellectual property', text: displayVer?.ipOwnershipTerms },
    { label: 'Confidentiality', text: displayVer?.confidentialityTerms },
    { label: 'Cancellation', text: displayVer?.cancellationTerms },
    { label: 'Dispute resolution', text: displayVer?.disputeTerms },
    { label: 'Additional terms', text: displayVer?.additionalTerms },
  ].filter((t) => String(t.text || '').trim());

  const showSignBar =
    canAcceptCurrent ||
    canRequestChanges ||
    (isViewingCurrent && accState.acceptedByCurrentUser && contract?.status === 'pending_acceptance');

  const hasDeliverables = deliverableRows.length > 0;
  const hasTerms = terms.length > 0;
  const noMilestones = hasDeliverables ? 3 : 2;
  const noTerms = noMilestones + 1;
  const noSignatures = noMilestones + (hasTerms ? 2 : 1);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Service agreement"
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Toolbar */}
            <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FileSignature className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-[12.5px] text-gray-500 truncate">
                  Agreement #{contract?.id ? String(contract.id).padStart(5, '0') : '—'}
                </span>
                {(workspace?.versions || []).length > 1 && (
                  <div className="flex items-center gap-1 ml-2 p-0.5 rounded-full bg-gray-100">
                    {workspace.versions.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVerId(v.id)}
                        title={`${v.status} · ${formatDate(v.createdAt)}`}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                          displayVer?.id === v.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                        }`}
                      >
                        v{v.versionNumber}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {contract?.id && (
                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={handleDownloadPdf}
                    title="Download PDF"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-gray-100 text-gray-600 text-[12px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingPdf ? 'Downloading…' : 'PDF'}
                  </button>
                )}
                {contractHref && contractHref !== '#' && (
                  <Link
                    href={contractHref}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full hover:bg-gray-100 text-[12px] font-medium text-gray-600"
                  >
                    Workspace
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close contract"
                  className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 hover:text-gray-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="overflow-y-auto flex-1">
              {loading && !workspace ? (
                <div className="p-8 space-y-4 animate-pulse">
                  <div className="h-4 w-32 bg-gray-100 rounded" />
                  <div className="h-8 w-2/3 bg-gray-100 rounded" />
                  <div className="h-24 bg-gray-50 rounded-xl" />
                  <div className="h-40 bg-gray-50 rounded-xl" />
                </div>
              ) : error && !workspace ? (
                <div className="p-12 text-center space-y-2">
                  <p className="text-[15px] font-medium text-gray-900">Contract unavailable</p>
                  <p className="text-[13px] text-gray-500">{error}</p>
                </div>
              ) : !contract ? (
                <div className="p-12 text-center text-[13px] text-gray-500">No contract found for this project yet.</div>
              ) : (
                <div className="px-6 sm:px-10 pt-8 pb-10">
                  {contract.status === 'revision_requested' && (
                    <div className="mb-6 bg-orange-50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 max-w-md">
                        <p className="text-[13px] font-medium text-orange-950">
                          Changes requested on v{currentVer?.versionNumber || 1}
                        </p>
                        <p className="text-[12px] text-orange-900">
                          {currentVer?.changeRequestNote || 'Revisions were requested before acceptance.'}
                        </p>
                      </div>
                      {contract.offerId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleGenerateNewVersion}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Generate new version
                        </button>
                      )}
                    </div>
                  )}

                  {!isViewingCurrent && (
                    <div className="mb-6 bg-amber-50 rounded-xl px-4 py-2.5 text-[12px] text-amber-900 flex items-center justify-between gap-3">
                      <span>You&apos;re viewing an earlier version (v{versionNumber}).</span>
                      <button
                        type="button"
                        onClick={() => setSelectedVerId(currentVer?.id)}
                        className="font-medium underline cursor-pointer"
                      >
                        View current
                      </button>
                    </div>
                  )}

                  {/* Hero */}
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                          Service agreement
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            isExecuted ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isExecuted ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                          {isExecuted ? 'Signed by both parties' : `${signedCount} of 2 signed`}
                        </span>
                      </div>
                      <h2 className="mt-2 text-[24px] sm:text-[26px] font-semibold text-gray-900 tracking-tight leading-tight">
                        {projectTitle}
                      </h2>
                      <p className="mt-1.5 text-[12.5px] text-gray-500">
                        Version {versionNumber} · Created {formatDate(displayVer?.createdAt || contract.createdAt)}
                      </p>
                    </div>
                  </div>

                  {/* Parties */}
                  <div className="mt-7 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    {parties.map((p, i) => (
                      <div key={p.role} className={`flex items-center gap-3 min-w-0 ${i === 1 ? 'col-start-3' : ''}`}>
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center text-[13px] font-semibold shrink-0 ${
                            i === 0 ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {initials(p.info?.name || p.fallback)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] uppercase tracking-wider text-gray-400 font-medium">{p.role}</p>
                          <p className="text-[14px] font-medium text-gray-900 truncate">{p.info?.name || p.fallback}</p>
                          {(p.info?.company_name || p.info?.title) && (
                            <p className="text-[12px] text-gray-500 truncate">{p.info.company_name || p.info.title}</p>
                          )}
                        </div>
                      </div>
                    ))}
                    <div className="col-start-2 row-start-1 w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400">
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Key terms */}
                  <div className="mt-7 grid grid-cols-2 sm:grid-cols-4 rounded-2xl bg-[#F6F7F9] divide-x divide-gray-200/70">
                    {[
                      { icon: Wallet, label: 'Contract value', value: money(totalPrice) },
                      { icon: Flag, label: 'Milestones', value: milestonesList.length || '—' },
                      { icon: CalendarDays, label: 'Start date', value: formatDate(startDate) },
                      { icon: CalendarCheck, label: 'Deadline', value: formatDate(completionDeadline) },
                    ].map(({ icon: Icon, label, value }) => (
                      <div key={label} className="px-4 py-3.5">
                        <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </p>
                        <p className="mt-1 text-[15px] font-semibold text-gray-900 tabular-nums">{value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Sections */}
                  <div className="mt-4">
                    <Section no={1} title="Scope of work">
                      <p className="text-[13.5px] text-gray-700 leading-relaxed whitespace-pre-line">
                        {displayVer?.scopeSummary || contract.projectDescription || 'As described in the accepted proposal.'}
                      </p>
                    </Section>

                    {hasDeliverables && (
                      <Section no={2} title="Deliverables">
                        <ul className="space-y-2">
                          {deliverableRows.map((d, i) => {
                            const isLink = /^link$/i.test(d.format);
                            return (
                              <li key={i} className="flex items-center justify-between gap-3 py-2.5 px-3.5 rounded-xl bg-[#F6F7F9]">
                                <span className="flex items-center gap-2.5 min-w-0 text-[13.5px] text-gray-800">
                                  {isLink ? (
                                    <Link2 className="w-4 h-4 text-gray-400 shrink-0" />
                                  ) : (
                                    <Paperclip className="w-4 h-4 text-gray-400 shrink-0" />
                                  )}
                                  <span className="truncate">{d.name}</span>
                                </span>
                                {d.format && (
                                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-white text-[11.5px] font-medium text-gray-600">
                                    {formatLabel(d.format)}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </Section>
                    )}

                    <Section no={noMilestones} title="Milestones & payments">
                      {milestonesList.length === 0 ? (
                        <p className="text-[13px] text-gray-500">No milestones on this version.</p>
                      ) : (
                        <ol className="relative">
                          {milestonesList.map((m, idx) => (
                            <li key={m.id || idx} className="relative pl-7 pb-5 last:pb-0">
                              {idx < milestonesList.length - 1 && (
                                <span className="absolute left-[7px] top-5 bottom-0 w-px bg-gray-200" />
                              )}
                              <span className="absolute left-0 top-1 w-[15px] h-[15px] rounded-full border-2 border-emerald-500 bg-white" />
                              <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                  <p className="text-[13.5px] font-medium text-gray-900">{m.title}</p>
                                  <p className="text-[12px] text-gray-500 mt-0.5">
                                    Due {formatDate(m.due_date || m.dueDate || m.deadline)}
                                  </p>
                                </div>
                                <p className="text-[13.5px] font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                                  {money(m.amount)}
                                </p>
                              </div>
                            </li>
                          ))}
                          <li className="mt-4 pt-3 border-t border-dashed border-gray-200 flex justify-between text-[13.5px]">
                            <span className="text-gray-500">Total</span>
                            <span className="font-semibold text-gray-900 tabular-nums">{money(totalPrice)}</span>
                          </li>
                        </ol>
                      )}
                      {paymentMethods.length > 0 && (
                        <div className="mt-5 flex flex-wrap items-center gap-2">
                          <span className="text-[12px] text-gray-500 mr-1">Paid via</span>
                          {paymentMethods.map((pm) => (
                            <span key={pm} className="px-2.5 py-1 rounded-full bg-[#F6F7F9] text-[12px] font-medium text-gray-700">
                              {pm}
                            </span>
                          ))}
                        </div>
                      )}
                    </Section>

                    {hasTerms && (
                      <Section no={noTerms} title="Terms">
                        <dl className="space-y-4">
                          {terms.map((t) => (
                            <div key={t.label}>
                              <dt className="text-[12px] font-medium text-gray-500">{t.label}</dt>
                              <dd className="mt-0.5 text-[13.5px] text-gray-700 leading-relaxed whitespace-pre-line">{t.text}</dd>
                            </div>
                          ))}
                        </dl>
                      </Section>
                    )}

                    <Section no={noSignatures} title="Signatures">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {parties.map((p) => (
                          <div
                            key={p.role}
                            className={`rounded-xl p-4 ${
                              p.accepted ? 'bg-emerald-50/70' : 'border border-dashed border-gray-300'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] uppercase tracking-wider text-gray-500 font-medium">{p.role}</span>
                              {p.accepted ? (
                                <BadgeCheck className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Clock className="w-4 h-4 text-gray-400" />
                              )}
                            </div>
                            <p className="mt-2 text-[14px] font-medium text-gray-900">{p.info?.name || p.fallback}</p>
                            <p className={`mt-0.5 text-[12px] ${p.accepted ? 'text-emerald-700' : 'text-gray-500'}`}>
                              {p.accepted
                                ? `Signed electronically${p.rec?.acceptedAt ? ` · ${formatDateTime(p.rec.acceptedAt)}` : ''}`
                                : 'Awaiting signature'}
                            </p>
                          </div>
                        ))}
                      </div>
                    </Section>
                  </div>
                </div>
              )}
            </div>

            {/* Sign bar */}
            {contract && showSignBar && (
              <div className="shrink-0 border-t border-gray-100 bg-white px-5 sm:px-6 py-4">
                {isViewingCurrent && accState.acceptedByCurrentUser && contract.status === 'pending_acceptance' && !showChangeForm ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[13px] text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      You&apos;ve signed. Waiting for the other party.
                    </p>
                    {canRequestChanges && (
                      <button
                        type="button"
                        onClick={() => setShowChangeForm(true)}
                        className="px-4 py-2 rounded-full text-[12.5px] font-medium text-gray-600 hover:bg-gray-100 cursor-pointer"
                      >
                        Request changes
                      </button>
                    )}
                  </div>
                ) : showChangeForm ? (
                  <form onSubmit={handleRequestChanges} className="space-y-2.5">
                    <textarea
                      rows={2}
                      required
                      autoFocus
                      value={changeReason}
                      onChange={(e) => setChangeReason(e.target.value)}
                      placeholder="What should change in this contract?"
                      className="w-full p-3 rounded-xl bg-[#F6F7F9] text-[13px] text-gray-800 resize-none focus:outline-none focus:ring-2 focus:ring-orange-200"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowChangeForm(false)}
                        className="px-4 py-2 rounded-full text-[12.5px] font-medium text-gray-600 hover:bg-gray-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        Send request
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {canAcceptCurrent ? (
                      <label className="flex items-start gap-2.5 cursor-pointer text-[12.5px] text-gray-600 leading-snug max-w-md">
                        <input
                          type="checkbox"
                          checked={ackChecked}
                          onChange={(e) => setAckChecked(e.target.checked)}
                          className="mt-0.5 w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                        <span>I&apos;ve reviewed the scope, milestones and payment terms and agree to sign this contract.</span>
                      </label>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-2 shrink-0">
                      {canRequestChanges && (
                        <button
                          type="button"
                          onClick={() => setShowChangeForm(true)}
                          className="px-4 py-2 rounded-full text-[12.5px] font-medium text-gray-600 hover:bg-gray-100 cursor-pointer"
                        >
                          Request changes
                        </button>
                      )}
                      {canAcceptCurrent && (
                        <button
                          type="button"
                          disabled={busy || !ackChecked}
                          onClick={handleAcceptContract}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          <PenLine className="w-4 h-4" />
                          {busy ? 'Signing…' : 'Accept & sign'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
