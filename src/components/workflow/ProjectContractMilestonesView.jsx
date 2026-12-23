'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  CreditCard,
  Eye,
  FileCheck2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { openCashfreeCheckout } from '@/lib/cashfree-checkout';
import { PLATFORM_FEE_PERCENT, splitAmount } from '@/lib/platform-fees';
import OfferNegotiationWorkspace from '@/components/workflow/OfferNegotiationWorkspace';
import ContractViewModal from '@/components/workflow/ContractViewModal';
import DeliverableSubmitForm, { formatLabel } from '@/components/workflow/DeliverableSubmitForm';
import toast from 'react-hot-toast';

const parseDeliverableRows = (rawText, fallbackTitle = '') => {
  if (!rawText) {
    return fallbackTitle ? [{ name: fallbackTitle, format: '—', description: '' }] : [];
  }
  const lines = String(rawText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows = lines.map((line) => {
    if (line.includes(' | ')) {
      const [name = '', format = '', ...rest] = line.split(' | ').map((s) => s.trim());
      return { name, format: format || '—', description: rest.join(' | ') };
    }
    return { name: line, format: '—', description: '' };
  });
  return rows.length > 0
    ? rows
    : fallbackTitle
      ? [{ name: fallbackTitle, format: '—', description: '' }]
      : [];
};

const formatSlashDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
};

const formatCreatedDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const cleanText = (s) =>
  String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

const formatAmountLabel = (amount, currency = 'USD') => {
  const sym = currency === 'INR' ? '₹' : '$';
  const cur = (currency || 'USD').toUpperCase();
  return `${sym}${Number(amount || 0).toLocaleString()} ${cur}`;
};

export function MilestonePaymentModal({ milestone, contract, onClose, onPaid }) {
  const currency = (contract?.currency || 'INR').toUpperCase();
  const amount = Number(milestone?.amount || 0);
  const [payMethod, setPayMethod] = useState(currency === 'INR' ? 'cashfree' : 'upi');
  const [reference, setReference] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!milestone) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [milestone, submitting, onClose]);

  if (!milestone || !contract) return null;

  const feeInfo = splitAmount(amount);

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (submitting || amount <= 0) return;

    if (payMethod === 'cashfree') {
      setSubmitting(true);
      let orderId = null;
      try {
        const order = await api.clients.createPaymentOrder({
          amount: Math.round(amount * 100),
          contract_id: Number(contract.id),
          milestone_id: Number(milestone.id),
          title: milestone.title || `Milestone #${milestone.id}`,
        });
        const finished = await openCashfreeCheckout({ order });
        if (!finished) {
          toast('Payment cancelled');
          return;
        }
        orderId = order.order_id;
        await api.clients.verifyPayment({ order_id: order.order_id });
        toast.success(`Payment of ${formatAmountLabel(amount, currency)} completed!`);
        await onPaid?.();
        onClose?.();
      } catch (err) {
        toast.error(
          orderId
            ? `Could not verify payment ${orderId}: ${err.message}. Please verify before retrying.`
            : err.message || 'Payment failed',
          orderId ? { duration: 12000 } : undefined
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!reference.trim()) {
      toast.error('Enter a UPI / bank reference or transaction ID');
      return;
    }
    setSubmitting(true);
    try {
      await api.contracts.recordPayment(contract.id, {
        milestone_id: milestone.id,
        amount,
        currency,
        payment_method: payMethod,
        payment_reference: reference.trim(),
        payment_date: payDate,
        notes: notes.trim() || null,
      });
      toast.success('Payment recorded and awaiting freelancer confirmation');
      await onPaid?.();
      onClose?.();
    } catch (err) {
      toast.error(err.message || 'Could not record payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => !submitting && onClose?.()}
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Pay Milestone"
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-gray-200/80 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-gray-200/80 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-medium text-gray-900">Pay Milestone</h3>
            <p className="text-[12px] text-gray-500 mt-0.5 truncate max-w-[300px]">
              {cleanText(milestone.title)}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close payment modal"
            className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 hover:text-gray-900 cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePaySubmit} className="p-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-gray-500">
                Milestone Amount
              </p>
              <p className="text-[20px] font-medium text-gray-900 tabular-nums mt-0.5">
                {formatAmountLabel(amount, currency)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11.5px] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Deliverables submitted
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F5F7F8] border border-gray-200/70">
            {[
              { id: 'cashfree', label: 'Online' },
              { id: 'upi', label: 'UPI Record' },
              { id: 'bank_transfer', label: 'Bank UTR' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPayMethod(tab.id)}
                className={`py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                  payMethod === tab.id
                    ? 'bg-white text-gray-900 shadow-xs border border-gray-200/70'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {payMethod === 'cashfree' ? (
            <div className="space-y-2.5 text-[12px]">
              <div className="p-3.5 rounded-xl border border-gray-200/70 space-y-1.5">
                <div className="flex justify-between text-gray-600">
                  <span>Milestone Total</span>
                  <span className="font-medium text-gray-900 tabular-nums">
                    ₹{feeInfo.amount.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Platform Fee ({PLATFORM_FEE_PERCENT}%)</span>
                  <span className="tabular-nums">₹{feeInfo.platformFee.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-medium pt-1.5 border-t border-gray-100">
                  <span>Freelancer Receives ({100 - PLATFORM_FEE_PERCENT}%)</span>
                  <span className="tabular-nums">₹{feeInfo.freelancerAmount.toLocaleString()}</span>
                </div>
              </div>
              <p className="text-[11.5px] text-gray-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Secured checkout via Cashfree (INR).
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-[12.5px]">
              <div>
                <label className="block text-[11.5px] font-medium text-gray-700 mb-1">
                  {payMethod === 'upi' ? 'UPI Transaction / Ref ID *' : 'Bank UTR / Reference *'}
                </label>
                <input
                  type="text"
                  required
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder={payMethod === 'upi' ? 'e.g. 432198765432' : 'e.g. HDFC26122200123'}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-gray-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-gray-700 mb-1">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-gray-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-gray-700 mb-1">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional payment note..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-gray-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-gray-200 text-[12.5px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#0B0B0F] hover:bg-gray-800 text-white text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
            >
              <CreditCard className="w-3.5 h-3.5" />
              {submitting
                ? 'Processing...'
                : payMethod === 'cashfree'
                ? `Pay ₹${feeInfo.amount.toLocaleString()}`
                : 'Record Payment'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function MilestoneBlock({
  ms,
  contract,
  submissions,
  payments,
  busyId,
  onApprove,
  onSubmitRevision,
  onPayMilestone,
  role = 'client',
  onDeliverablesSubmitted,
  onConfirmPayment,
}) {
  const isFreelancer = role === 'freelancer';
  const [uploadOpen, setUploadOpen] = useState(false);
  const [expandedMore, setExpandedMore] = useState(false);
  const [reviseOpen, setReviseOpen] = useState(false);
  const [feedback, setFeedback] = useState('');

  const msSubs = useMemo(
    () => (submissions || []).filter((s) => Number(s.milestoneId) === Number(ms.id)),
    [submissions, ms.id]
  );
  const latestSub = msSubs[0] || null;
  const subItems = useMemo(() => {
    if (!latestSub) return [];
    const items = [];
    (latestSub.attachments || []).forEach((a) => {
      items.push({ label: a?.name || 'Attachment', url: a?.url || null, deliverable: a?.deliverable || null });
    });
    (latestSub.links || []).forEach((l) => {
      items.push({
        label: l?.label || (l?.url ? l.url.replace(/^https?:\/\//, '').slice(0, 28) : 'Deliverable'),
        url: l?.url || null,
        deliverable: l?.deliverable || null,
      });
    });
    return items;
  }, [latestSub]);

  const rows = useMemo(
    () => parseDeliverableRows(ms.deliverables || ms.description, ms.title),
    [ms.deliverables, ms.description, ms.title]
  );

  const statusKey = String(ms.status || 'not_started').toLowerCase();
  const isSubmitted = statusKey === 'submitted';
  const isApprovedOrDone = ['approved', 'completed', 'paid'].includes(statusKey);
  const isRevisionReq = statusKey === 'revision_requested';
  const isContractActive = contract?.status === 'active';
  const isPaid =
    String(ms.rawStatus || '').toLowerCase() === 'paid' ||
    statusKey === 'paid' ||
    String(ms.paymentStatus || '').toLowerCase() === 'confirmed' ||
    (payments || []).some(
      (p) =>
        Number(p.milestoneId) === Number(ms.id) &&
        (['completed', 'paid'].includes(String(p.status || '').toLowerCase()) ||
          String(p.confirmationStatus || '').toLowerCase() === 'confirmed')
    );
  const isPendingConfirm =
    !isPaid &&
    (String(ms.paymentStatus || '').toLowerCase() === 'pending_confirmation' ||
      (payments || []).some(
        (p) =>
          Number(p.milestoneId) === Number(ms.id) &&
          String(p.confirmationStatus || '').toLowerCase() === 'pending_confirmation' &&
          String(p.status || '').toLowerCase() === 'recorded'
      ));
  const pendingPayment = (payments || []).find(
    (p) =>
      Number(p.milestoneId) === Number(ms.id) &&
      String(p.confirmationStatus || '').toLowerCase() === 'pending_confirmation'
  );
  const canUpload =
    isFreelancer && isContractActive && ['not_started', 'in_progress', 'revision_requested'].includes(statusKey);
  const canPayMilestone =
    !isFreelancer &&
    !isPaid &&
    !isPendingConfirm &&
    isContractActive &&
    (isSubmitted || isApprovedOrDone) &&
    (Boolean(latestSub) || Number(ms.submissionCount || 0) > 0 || isApprovedOrDone);

  const descLine = ms.description && ms.description !== ms.deliverables ? cleanText(ms.description) : '';
  const summaryBullets = rows.map((r) => cleanText(r.name)).filter(Boolean).join(', ');
  const showMoreToggle = summaryBullets.length > 48 || rows.length > 2;

  const handleSendRevision = async (e) => {
    e.preventDefault();
    if (!feedback.trim()) {
      toast.error('Please enter revision feedback');
      return;
    }
    const ok = await onSubmitRevision(ms.id, feedback.trim());
    if (ok) {
      setFeedback('');
      setReviseOpen(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Milestone Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="w-3 h-3 rounded-full bg-[#15803D] shrink-0" />
            {ms.isPlanned ? (
              <span className="text-[15.5px] font-medium text-gray-900">{cleanText(ms.title)}</span>
            ) : (
              <Link
                href={`/${role}/contracts/${contract.id}/milestones/${ms.id}`}
                className="text-[15.5px] font-medium text-gray-900 hover:text-emerald-700 transition-colors"
              >
                {cleanText(ms.title)}
              </Link>
            )}
          </div>
          {descLine && (
            <p className="pl-5 text-[12.5px] text-gray-500 leading-relaxed">{descLine}</p>
          )}
          {summaryBullets && (
            <div className="pl-5 text-[12.5px] text-gray-500">
              <span>• {expandedMore ? summaryBullets : `${summaryBullets.slice(0, 44)}${summaryBullets.length > 44 ? '...' : ''}`}</span>
              {showMoreToggle && (
                <button
                  type="button"
                  onClick={() => setExpandedMore((v) => !v)}
                  className="ml-1.5 font-medium text-gray-900 hover:underline cursor-pointer"
                >
                  {expandedMore ? 'less' : 'more'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0 pt-0.5">
          {canPayMilestone && onPayMilestone && (
            <button
              type="button"
              onClick={() => onPayMilestone(ms)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0B0B0F] hover:bg-gray-800 text-white text-[11.5px] font-medium transition-colors cursor-pointer"
            >
              <CreditCard className="w-3 h-3" />
              Pay
            </button>
          )}
          <span className="text-[13px] font-medium text-gray-700 tabular-nums">
            {formatAmountLabel(ms.amount, contract?.currency)}
          </span>
        </div>
      </div>

      {/* Deliverables Table (Borderless airy layout matching design) */}
      <div className="overflow-x-auto">
        <div className="min-w-[540px]">
          <div className="grid grid-cols-12 gap-3 px-2 pb-2 text-[12px] font-medium text-gray-400">
            <span className="col-span-5">Deliverable</span>
            <span className="col-span-2">Format</span>
            <span className="col-span-2 text-center">Status</span>
            <span className="col-span-3 text-center">Actions</span>
          </div>

          <div className="space-y-1">
            {rows.map((row, rIdx) => {
              const isPrimaryRow = rows.length === 1 || rIdx === rows.length - 1;
              // Newer submissions name the deliverable each item belongs to; older ones go by position.
              const rowSub =
                subItems.find((it) => it.deliverable && it.deliverable === row.name) ||
                (subItems.some((it) => it.deliverable)
                  ? null
                  : subItems.length >= rows.length
                  ? subItems[rIdx]
                  : subItems.length > 0 && isPrimaryRow
                  ? subItems[0]
                  : null);
              const fallbackSubLabel =
                latestSub && isPrimaryRow ? `Submission v${latestSub.versionNumber || 1}` : null;

              return (
                <div
                  key={rIdx}
                  className="grid grid-cols-12 gap-3 items-center px-2 py-2.5 text-[13px]"
                >
                  <span className="col-span-5 text-gray-800 leading-snug break-words">
                    {cleanText(row.name)}
                  </span>

                  <span className="col-span-2 text-gray-500 italic text-[12.5px] break-words">
                    {formatLabel(row.format)}
                  </span>

                  <div className="col-span-2 flex justify-center">
                    {rowSub?.url ? (
                      <a
                        href={rowSub.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[12.5px] font-medium text-blue-600 hover:underline truncate max-w-full"
                        title={rowSub.label}
                      >
                        {rowSub.label}
                      </a>
                    ) : rowSub?.label ? (
                      <Link
                        href={`/${role}/contracts/${contract.id}/milestones/${ms.id}`}
                        className="text-[12.5px] font-medium text-blue-600 hover:underline truncate max-w-full"
                      >
                        {rowSub.label}
                      </Link>
                    ) : fallbackSubLabel && isSubmitted ? (
                      <Link
                        href={`/${role}/contracts/${contract.id}/milestones/${ms.id}`}
                        className="text-[12.5px] font-medium text-blue-600 hover:underline truncate max-w-full"
                      >
                        {fallbackSubLabel}
                      </Link>
                    ) : isApprovedOrDone ? (
                      <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11.5px] font-medium lowercase">
                        approved
                      </span>
                    ) : isSubmitted ? (
                      <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-sky-50 text-sky-700 text-[11.5px] font-medium lowercase">
                        submitted
                      </span>
                    ) : isRevisionReq ? (
                      <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11.5px] font-medium lowercase">
                        revise req.
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-4 py-1 rounded-full bg-[#FDE8DB] text-[#D97746] text-[12px] font-medium lowercase">
                        pending
                      </span>
                    )}
                  </div>

                  <div className="col-span-3 flex items-center justify-center gap-2">
                    {isPaid && isPrimaryRow ? (
                      <span className="inline-flex items-center gap-1 px-3.5 py-1 rounded-full bg-[#2EA44F] text-white text-[12px] font-medium lowercase">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        paid
                      </span>
                    ) : isPendingConfirm && isPrimaryRow && isFreelancer && pendingPayment && onConfirmPayment ? (
                      <button
                        type="button"
                        disabled={busyId === `confirm-pay-${pendingPayment.id}`}
                        onClick={() => onConfirmPayment(pendingPayment.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#2EA44F] hover:bg-emerald-700 text-white text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        confirm payment
                      </button>
                    ) : isPendingConfirm && isPrimaryRow ? (
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-[11.5px] font-medium lowercase">
                        pending confirm
                      </span>
                    ) : isFreelancer ? (
                      isPrimaryRow && canUpload ? (
                        <button
                          type="button"
                          onClick={() => setUploadOpen((v) => !v)}
                          className="inline-flex items-center gap-1 px-3.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-medium transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {isRevisionReq ? 're-submit' : 'submit'}
                        </button>
                      ) : isPrimaryRow && isSubmitted ? (
                        <span className="text-[12px] text-gray-500">awaiting review</span>
                      ) : (
                        <span className="text-gray-400 text-[13px]">—</span>
                      )
                    ) : isPrimaryRow && isSubmitted && isContractActive ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === `review-ms-${ms.id}`}
                          onClick={() => setReviseOpen((v) => !v)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5B914] hover:bg-amber-500 text-white text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          revise
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `review-ms-${ms.id}`}
                          onClick={() => onApprove(ms.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#2EA44F] hover:bg-emerald-700 text-white text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          approve
                        </button>
                      </>
                    ) : isPrimaryRow && canPayMilestone && onPayMilestone ? (
                      <button
                        type="button"
                        onClick={() => onPayMilestone(ms)}
                        className="inline-flex items-center gap-1 px-3.5 py-1 rounded-full bg-[#0B0B0F] hover:bg-gray-800 text-white text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        pay
                      </button>
                    ) : (
                      <span className="text-gray-400 text-[13px]">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Freelancer: client's revision feedback + inline deliverable upload */}
      {isFreelancer && isRevisionReq && ms.latestFeedback && (
        <p className="ml-2 px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 text-[12.5px] text-amber-900">
          <span className="font-medium">Client feedback:</span> {ms.latestFeedback}
        </p>
      )}
      {isFreelancer && uploadOpen && canUpload && (
        <DeliverableSubmitForm
          milestone={ms}
          deliverables={rows}
          onCancel={() => setUploadOpen(false)}
          onSubmitted={() => {
            setUploadOpen(false);
            onDeliverablesSubmitted?.();
          }}
        />
      )}

      {/* Inline Revision Feedback Input */}
      {!isFreelancer && reviseOpen && (
        <form
          onSubmit={handleSendRevision}
          className="ml-2 p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <input
            type="text"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Write what needs to be revised..."
            className="flex-1 px-3.5 py-2 rounded-lg bg-white border border-gray-200/80 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-600"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setReviseOpen(false)}
              className="px-3 py-2 rounded-lg text-[12px] font-medium text-gray-600 hover:bg-gray-200/60 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === `review-ms-${ms.id}`}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
            >
              {busyId === `review-ms-${ms.id}` ? 'Sending...' : 'Request Revision'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function ProjectContractMilestonesView({
  projectId,
  projectContracts = [],
  legacyMilestones = [],
  legacyPayments = [],
  onGoToReviewProposals,
  onRefreshParent,
  role = 'client',
}) {
  const isFreelancer = role === 'freelancer';
  const [selectedContractId, setSelectedContractId] = useState(
    projectContracts[0]?.id ? String(projectContracts[0].id) : ''
  );
  const [workspace, setWorkspace] = useState(null);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [addForm, setAddForm] = useState({ title: '', amount: '', description: '' });
  const [inspectOfferId, setInspectOfferId] = useState(null);
  const [showContractModal, setShowContractModal] = useState(false);
  const [payingMilestone, setPayingMilestone] = useState(null);

  useEffect(() => {
    if (!selectedContractId && projectContracts[0]?.id) {
      setSelectedContractId(String(projectContracts[0].id));
    }
  }, [projectContracts, selectedContractId]);

  const loadData = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const activeCid = selectedContractId || projectContracts[0]?.id || null;
      const [wsRes, offersRes] = await Promise.all([
        activeCid ? api.contracts.getWorkspace(activeCid).catch(() => null) : Promise.resolve(null),
        api.offers.listForProject(projectId).catch(() => []),
      ]);
      setWorkspace(wsRes);
      setOffers(Array.isArray(offersRes) ? offersRes : []);
    } finally {
      setLoading(false);
    }
  }, [projectId, selectedContractId, projectContracts]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeContractSummary =
    projectContracts.find((c) => String(c.id) === String(selectedContractId)) ||
    projectContracts[0] ||
    null;

  const contract = workspace?.contract || activeContractSummary;
  const currentVersion = workspace?.currentVersion || null;
  // Milestones are created when both parties accept the contract. Until then, show the
  // milestones planned in the current contract version (read-only).
  const plannedMilestones = (currentVersion?.milestones || []).map((m, i) => ({
    id: `planned-${i}`,
    isPlanned: true,
    sortOrder: m.sort_order || i + 1,
    title: m.title,
    description: m.description || '',
    deliverables: m.deliverables || m.description || m.title,
    amount: m.amount,
    deadline: m.due_date || null,
    status: 'not_started',
    paymentStatus: 'unpaid',
  }));
  const liveMilestones =
    workspace?.milestones?.length > 0
      ? workspace.milestones
      : legacyMilestones.filter((m) => Number(m.contractId) === Number(contract?.id));
  const milestones = liveMilestones.length > 0 ? liveMilestones : plannedMilestones;
  const acceptance = workspace?.acceptanceState || {};
  const submissions = workspace?.submissions || [];
  const payments =
    workspace?.payments?.length > 0 ? workspace.payments : legacyPayments;

  // Flatten all offer versions sorted newest first ("Offer v2", "Offer v1", ...)
  const offerVersions = useMemo(() => {
    const items = [];
    for (const o of offers) {
      const vers = Array.isArray(o.versions) && o.versions.length ? o.versions : [];
      for (const v of vers) {
        items.push({ offer: o, version: v });
      }
    }
    return items.sort(
      (a, b) =>
        Number(b.version.versionNumber || 0) - Number(a.version.versionNumber || 0) ||
        new Date(b.version.createdAt || 0).getTime() - new Date(a.version.createdAt || 0).getTime()
    );
  }, [offers]);

  const handleDownloadPdf = async () => {
    if (!contract?.id || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const blob = await api.contracts.downloadPdf(contract.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contract-${contract.id}-v${contract.latestVersionNumber || 1}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Contract PDF downloaded');
    } catch (err) {
      toast.error(err.message || 'Failed to download contract PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleApproveMilestone = async (milestoneId) => {
    setBusyId(`review-ms-${milestoneId}`);
    try {
      await api.milestones.review(milestoneId, { decision: 'approved' });
      toast.success('Milestone deliverables approved');
      await loadData();
      onRefreshParent?.();
    } catch (err) {
      toast.error(err.message || 'Could not approve milestone');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevisionMilestone = async (milestoneId, feedback) => {
    setBusyId(`review-ms-${milestoneId}`);
    try {
      await api.milestones.review(milestoneId, {
        decision: 'revision_requested',
        feedback,
      });
      toast.success('Revision requested with feedback');
      await loadData();
      onRefreshParent?.();
      return true;
    } catch (err) {
      toast.error(err.message || 'Could not request revision');
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmPayment = async (paymentId) => {
    setBusyId(`confirm-pay-${paymentId}`);
    try {
      await api.payments.confirm(paymentId, { action: 'confirm', note: null });
      toast.success('Payment receipt confirmed');
      await loadData();
      onRefreshParent?.();
    } catch (err) {
      toast.error(err.message || 'Could not confirm payment');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddMilestoneSubmit = async (e) => {
    e.preventDefault();
    if (!contract?.id) return;
    const numericAmt = Number(addForm.amount);
    if (!addForm.title.trim() || isNaN(numericAmt) || numericAmt <= 0) {
      toast.error('Enter a valid milestone title and amount');
      return;
    }
    setBusyId('add-ms');
    try {
      await api.clients.createMilestone({
        contract_id: Number(contract.id),
        client_id: contract.clientId || contract.client?.id,
        title: addForm.title.trim(),
        description: addForm.description.trim() || null,
        amount: numericAmt,
      });
      toast.success('Milestone added');
      setAddForm({ title: '', amount: '', description: '' });
      setShowAddMilestone(false);
      await loadData();
      onRefreshParent?.();
    } catch (err) {
      toast.error(err.message || 'Failed to add milestone');
    } finally {
      setBusyId(null);
    }
  };

  if (!contract && offers.length === 0 && !loading) {
    return (
      <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-3">
        <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
          <FileCheck2 className="w-5 h-5 text-gray-500" />
        </div>
        <p className="text-[15px] font-medium text-gray-900">
          No active contract for this project yet
        </p>
        <p className="text-[13px] text-gray-500 max-w-md mx-auto">
          Review and hire a freelancer first to view contract terms, milestones, and deliverables here.
        </p>
        {onGoToReviewProposals && (
          <button
            type="button"
            onClick={onGoToReviewProposals}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700 cursor-pointer"
          >
            Review Proposals &amp; Hire
          </button>
        )}
      </div>
    );
  }

  const contractDeadline =
    contract?.completionDeadline ||
    contract?.expectedCompletionDate ||
    currentVersion?.completionDeadline ||
    null;
  const contractAmount =
    contract?.agreedPrice ?? contract?.agreedAmount ?? currentVersion?.totalPrice ?? 0;
  const contractCurrency = contract?.currency || currentVersion?.currency || 'USD';
  const creatorName =
    contract?.freelancer?.name ||
    activeContractSummary?.freelancerName ||
    contract?.client?.name ||
    'Freelancer';
  const contractDate = contract?.createdAt || contract?.startDate || currentVersion?.createdAt;
  const contractHref = contract?.id
    ? `/${role}/contracts/${contract.id}${['pending_acceptance', 'revision_requested'].includes(contract.status) ? '/review' : ''}`
    : '#';

  return (
    <div className="bg-white rounded-2xl py-2">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Left Column: Milestones & Deliverables */}
        <div className="lg:col-span-8 space-y-8 lg:pr-10 lg:border-r lg:border-gray-200/80">
          {contract?.status === 'pending_acceptance' && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-[12.5px] text-amber-900">
              <span>
                {acceptance.acceptedByCurrentUser
                  ? `You've accepted. Waiting for the ${isFreelancer ? 'client' : 'freelancer'} to accept before milestones go live.`
                  : 'Accept the contract to start work on milestones. Both parties need to accept.'}
              </span>
              <button
                type="button"
                onClick={() => setShowContractModal(true)}
                className="px-4 py-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-[12px] font-medium cursor-pointer"
              >
                {acceptance.acceptedByCurrentUser ? 'View contract' : 'Review & accept'}
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[20px] font-medium text-gray-900">Milestones</h2>
            <div className="flex items-center gap-2">
              {projectContracts.length > 1 && (
                <select
                  value={selectedContractId}
                  onChange={(e) => setSelectedContractId(e.target.value)}
                  className="px-3 py-1.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-xs font-medium text-gray-700 focus:outline-none"
                >
                  {projectContracts.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      Contract #{c.id} — {c.freelancerName}
                    </option>
                  ))}
                </select>
              )}
              {contract?.id && !isFreelancer && (
                <button
                  type="button"
                  onClick={() => setShowAddMilestone((v) => !v)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#F5F7F8] hover:bg-gray-200/70 text-[12px] font-medium text-gray-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add milestone
                </button>
              )}
            </div>
          </div>

          {showAddMilestone && contract?.id && !isFreelancer && (
            <form
              onSubmit={handleAddMilestoneSubmit}
              className="p-4 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-medium text-gray-500 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={addForm.title}
                  onChange={(e) => setAddForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Milestone title"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200/80 text-[13px] focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-gray-500 mb-1">Amount</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={addForm.amount}
                  onChange={(e) => setAddForm((p) => ({ ...p, amount: e.target.value }))}
                  placeholder="250"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200/80 text-[13px] focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="sm:col-span-4 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={busyId === 'add-ms'}
                  className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium cursor-pointer disabled:opacity-50"
                >
                  {busyId === 'add-ms' ? 'Adding...' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddMilestone(false)}
                  className="px-3 py-2 rounded-xl text-[12.5px] text-gray-600 hover:bg-gray-200/60 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-28 bg-[#F5F7F8] rounded-2xl" />
              <div className="h-28 bg-[#F5F7F8] rounded-2xl" />
            </div>
          ) : milestones.length === 0 ? (
            <div className="py-10 text-[13px] text-gray-500">
              No milestones recorded on this contract yet.
            </div>
          ) : (
            <div className="space-y-8">
              {milestones.map((ms) => (
                <MilestoneBlock
                  key={ms.id}
                  ms={ms}
                  contract={contract}
                  submissions={submissions}
                  payments={payments}
                  busyId={busyId}
                  onApprove={handleApproveMilestone}
                  onSubmitRevision={handleRevisionMilestone}
                  onPayMilestone={isFreelancer ? null : (m) => setPayingMilestone(m)}
                  role={role}
                  onDeliverablesSubmitted={() => {
                    loadData();
                    onRefreshParent?.();
                  }}
                  onConfirmPayment={isFreelancer ? handleConfirmPayment : null}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Contract Summary + Offers History */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Contract Summary */}
          <div className="space-y-5 pb-6 border-b border-gray-200/80">
            <div>
              <h2 className="text-[20px] font-medium text-gray-900">Contract</h2>
              {contract ? (
                <p className="text-[12px] text-gray-400 mt-0.5">
                  created by {creatorName} on {formatCreatedDate(contractDate)}
                </p>
              ) : (
                <p className="text-[12px] text-gray-400 mt-0.5">No contract generated yet</p>
              )}
            </div>

            {contract && (
              <>
                <div className="grid grid-cols-2 gap-6 pt-1">
                  <div>
                    <p className="text-[15.5px] font-medium text-gray-900 tabular-nums">
                      {formatSlashDate(contractDeadline)}
                    </p>
                    <p className="text-[11.5px] text-gray-400 mt-0.5">Deadline</p>
                  </div>
                  <div>
                    <p className="text-[15.5px] font-medium text-gray-900 tabular-nums">
                      {formatAmountLabel(contractAmount, contractCurrency)}
                    </p>
                    <p className="text-[11.5px] text-gray-400 mt-0.5">Amount</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowContractModal(true)}
                    className="px-5 py-2 rounded-full bg-[#F5F7F8] hover:bg-gray-200/80 text-[12.5px] font-medium text-gray-900 transition-colors cursor-pointer"
                  >
                    View Contract
                  </button>
                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={handleDownloadPdf}
                    className="px-5 py-2 rounded-full bg-[#0B0B0F] hover:bg-gray-800 text-[12.5px] font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {downloadingPdf ? 'Downloading...' : 'Download pdf'}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Offers List */}
          <div className="space-y-3">
            <h2 className="text-[18px] font-medium text-gray-900">Offers</h2>
            {offerVersions.length === 0 ? (
              <p className="text-[12.5px] text-gray-400">No formal offers recorded for this project yet.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {offerVersions.map(({ offer, version }) => (
                  <button
                    key={`${offer.id}-${version.id || version.versionNumber}`}
                    type="button"
                    onClick={() =>
                      setInspectOfferId({
                        offerId: offer.id,
                        freelancerId: offer.freelancerId,
                        proposalId: offer.proposalId,
                        versionNumber: version.versionNumber,
                      })
                    }
                    className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] rounded-lg px-1.5 transition-colors cursor-pointer"
                  >
                    <span className="text-[14px] font-medium text-gray-800">
                      Offer v{version.versionNumber}
                    </span>
                    <span className="inline-flex items-center gap-3 shrink-0">
                      <span className="inline-flex items-baseline gap-1.5">
                        <span className="text-[11px] text-gray-400">Amount</span>
                        <span className="text-[14px] font-medium text-gray-900 tabular-nums">
                          {formatAmountLabel(version.totalPrice, version.currency)}
                        </span>
                      </span>
                      <Eye className="w-4 h-4 text-gray-500" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Offer Inspection Drawer when clicking Eye / Offer row */}
      {inspectOfferId && (
        <OfferNegotiationWorkspace
          panel="offer"
          projectId={projectId}
          initialOfferId={inspectOfferId.offerId}
          initialFreelancerId={inspectOfferId.freelancerId}
          initialProposalId={inspectOfferId.proposalId}
          initialVersionNumber={inspectOfferId.versionNumber}
          rolePrefix={role}
          onClose={() => setInspectOfferId(null)}
          onOfferUpdated={() => {
            loadData();
            onRefreshParent?.();
          }}
        />
      )}

      {/* Contract Preview & Acceptance Popup Modal */}
      <ContractViewModal
        isOpen={showContractModal}
        onClose={() => setShowContractModal(false)}
        contractId={contract?.id}
        initialWorkspace={workspace}
        contractHref={contractHref}
        onUpdated={() => {
          loadData();
          onRefreshParent?.();
        }}
      />

      {/* Milestone Payment Popup Modal (only openable after deliverables are submitted) */}
      <AnimatePresence>
        {payingMilestone && (
          <MilestonePaymentModal
            milestone={payingMilestone}
            contract={contract}
            onClose={() => setPayingMilestone(null)}
            onPaid={async () => {
              await loadData();
              onRefreshParent?.();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
