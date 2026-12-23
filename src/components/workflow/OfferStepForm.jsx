'use client';

import { useRef, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  Calendar,
  Check,
  ChevronDown,
  CreditCard,
  Landmark,
  Smartphone,
  FileText,
  Layers,
  Link2,
  PackageCheck,
  Plus,
  Trash2,
} from 'lucide-react';

const INPUT_CLS =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] focus:bg-white border border-gray-200/80 text-[13.5px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 transition';

const STEPS = [
  { id: 1, title: 'Basics' },
  { id: 2, title: 'Milestones' },
  { id: 3, title: 'Terms' },
];

// Deliverable format: "Link", or "File (.ext)" with a chosen file type.
const FILE_TYPE_GROUPS = [
  { label: 'Archive', exts: ['.zip'] },
  { label: 'Documents', exts: ['.pdf', '.docx', '.xlsx', '.pptx', '.csv', '.txt', '.json'] },
  { label: 'Design', exts: ['.fig', '.psd', '.ai', '.svg'] },
  { label: 'Images', exts: ['.png', '.jpg'] },
  { label: 'Video', exts: ['.mp4', '.mov'] },
];
const DEFAULT_EXT = '.zip';

function parseFormat(value) {
  const v = String(value || '').trim();
  if (/^file/i.test(v)) {
    const ext = (v.match(/\.[a-z0-9]+/i) || [DEFAULT_EXT])[0].toLowerCase();
    return { kind: 'file', ext };
  }
  return { kind: 'link', ext: DEFAULT_EXT };
}

/** Link / File toggle, plus a grouped file-type picker when File is chosen. */
function FormatPicker({ value, onChange }) {
  const { kind, ext } = parseFormat(value);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const segBtn = (active) =>
    `inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
      active ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
    }`;

  return (
    <div ref={wrapRef} className="relative flex items-center gap-1.5 min-w-0">
      <div role="radiogroup" aria-label="Deliverable format" className="flex items-center p-1 rounded-xl bg-[#F0F2F3] shrink-0">
        <button
          type="button"
          role="radio"
          aria-checked={kind === 'link'}
          onClick={() => {
            setOpen(false);
            onChange('Link');
          }}
          className={segBtn(kind === 'link')}
        >
          <Link2 className={`w-3.5 h-3.5 ${kind === 'link' ? 'text-emerald-600' : ''}`} /> Link
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={kind === 'file'}
          onClick={() => {
            if (kind !== 'file') onChange(`File (${ext})`);
            setOpen(true);
          }}
          className={segBtn(kind === 'file')}
        >
          <FileText className={`w-3.5 h-3.5 ${kind === 'file' ? 'text-emerald-600' : ''}`} /> File
        </button>
      </div>

      {kind === 'file' && (
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`File type ${ext}`}
          onClick={() => setOpen((v) => !v)}
          className={`inline-flex items-center gap-1 h-[42px] pl-3 pr-2 rounded-xl border text-[12.5px] font-semibold tabular-nums transition-colors cursor-pointer shrink-0 ${
            open
              ? 'bg-white border-emerald-600 text-emerald-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:border-emerald-400'
          }`}
        >
          {ext}
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? '' : 'rotate-180'}`} />
        </button>
      )}

      <AnimatePresence>
        {open && kind === 'file' && (
          <motion.div
            role="listbox"
            aria-label="File type"
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 bottom-full mb-2 z-30 w-[260px] p-3 rounded-2xl bg-white border border-gray-200/80 shadow-xl space-y-2.5 origin-bottom-right"
          >
            {FILE_TYPE_GROUPS.map((g) => (
              <div key={g.label}>
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-gray-400 mb-1.5">{g.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {g.exts.map((x) => {
                    const selected = x === ext;
                    return (
                      <button
                        key={x}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          onChange(`File (${x})`);
                          setOpen(false);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[12px] font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-[#F5F7F8] border-gray-200/80 text-gray-700 hover:border-emerald-400 hover:text-emerald-700'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        {x}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Payment methods the client can offer; several can be picked. Saved as "UPI, Net Banking".
const PAYMENT_METHODS = [
  { id: 'UPI', label: 'UPI', hint: 'GPay, PhonePe, Paytm', Icon: Smartphone },
  { id: 'Net Banking', label: 'Net Banking', hint: 'Internet banking', Icon: Landmark },
  { id: 'Card', label: 'Debit / Credit Card', hint: 'Visa, Mastercard, RuPay', Icon: CreditCard },
  { id: 'Bank Transfer', label: 'Bank Transfer', hint: 'NEFT, IMPS, RTGS', Icon: Building2 },
];
const parsePaymentMethods = (value) => {
  const parts = String(value || '').split(',').map((x) => x.trim().toLowerCase());
  return PAYMENT_METHODS.filter((m) => parts.includes(m.id.toLowerCase())).map((m) => m.id);
};

const STEP_TRANSITION = {
  duration: 0.24,
  ease: [0.22, 1, 0.36, 1],
};

const stepVariants = {
  enter: (dir) => ({
    opacity: 0,
    x: dir >= 0 ? 18 : -18,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (dir) => ({
    opacity: 0,
    x: dir >= 0 ? -18 : 18,
  }),
};

const formatShortDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const dayDiff = (startIso, endIso) => {
  if (!startIso || !endIso) return null;
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return null;
  const days = Math.round((e.getTime() - s.getTime()) / 86400000);
  return days >= 0 ? days : null;
};

const currencySymbol = (cur) => (cur === 'USD' ? '$' : '₹');

export function OfferStepHeader({ step, onStepClick }) {
  return (
    <div className="bg-[#F5F7F8] border border-gray-200/70 rounded-2xl px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        {STEPS.map((s, idx) => {
          const isCompleted = step > s.id;
          const isActive = step === s.id;
          const canJump = isCompleted;
          return (
            <div key={s.id} className="flex items-center flex-1 min-w-0 last:flex-initial">
              <button
                type="button"
                disabled={!canJump}
                onClick={() => canJump && onStepClick(s.id)}
                className={`flex items-center gap-2 text-left min-w-0 rounded-xl px-1.5 py-1 transition-colors ${
                  canJump ? 'cursor-pointer hover:bg-white/70' : 'cursor-default'
                }`}
              >
                <motion.span
                  layout
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 transition-colors duration-200 ${
                    isCompleted
                      ? 'bg-emerald-600 text-white'
                      : isActive
                        ? 'bg-[#1C1B20] text-white'
                        : 'bg-white border border-gray-200 text-gray-400'
                  }`}
                >
                  {isCompleted ? (
                    <motion.span
                      key="check"
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.18 }}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </motion.span>
                  ) : (
                    s.id
                  )}
                </motion.span>
                <span className="min-w-0 hidden sm:block">
                  <span
                    className={`block text-[12px] font-medium truncate transition-colors duration-200 ${
                      isCompleted
                        ? 'text-emerald-700'
                        : isActive
                          ? 'text-gray-900'
                          : 'text-gray-400'
                    }`}
                  >
                    {s.title}
                  </span>
                </span>
              </button>
              {idx < STEPS.length - 1 && (
                <div className="flex-1 h-[2px] mx-2 rounded-full bg-gray-200/80 overflow-hidden">
                  <motion.div
                    className="h-full bg-emerald-500 origin-left"
                    initial={false}
                    animate={{ scaleX: step > s.id ? 1 : 0 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="sm:hidden text-[11.5px] font-medium text-gray-700 mt-1.5 px-1">
        Step {step} of {STEPS.length} · {STEPS[step - 1]?.title}
      </p>
    </div>
  );
}

export default function OfferStepForm({
  step,
  onStepChange,
  form,
  setForm,
  milestoneSum,
  totalNumeric,
  sumDiff,
  onAddMilestone,
  onUpdateMilestone,
  onRemoveMilestone,
  onDistributeEvenly,
}) {
  const prevStepRef = useRef(step);
  const direction = step >= prevStepRef.current ? 1 : -1;
  useEffect(() => {
    prevStepRef.current = step;
  }, [step]);

  const sym = currencySymbol(form.currency);
  const durationDays = dayDiff(form.estimated_start_date, form.completion_deadline);
  const allocationPct =
    totalNumeric > 0 ? Math.min(100, Math.round((milestoneSum / totalNumeric) * 100)) : 0;

  const totalMilestoneDeliverables = (form.milestones || []).reduce(
    (sum, m) =>
      sum +
      (m.deliverable_items || []).filter((d) => String(d.name || '').trim()).length,
    0
  );
  const totalSingleDeliverables = (form.deliverable_items || []).filter((d) =>
    String(d.name || '').trim()
  ).length;

  const addMilestoneDeliverable = (msIdx) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, idx) =>
        idx === msIdx
          ? {
              ...m,
              deliverable_items: [
                ...(m.deliverable_items || []),
                { name: '', format: 'Link' },
              ],
            }
          : m
      ),
    }));
  };

  const updateMilestoneDeliverable = (msIdx, dIdx, patch) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, idx) =>
        idx === msIdx
          ? {
              ...m,
              deliverable_items: (m.deliverable_items || []).map((d, j) =>
                j === dIdx ? { ...d, ...patch } : d
              ),
            }
          : m
      ),
    }));
  };

  const removeMilestoneDeliverable = (msIdx, dIdx) => {
    setForm((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m, idx) =>
        idx === msIdx
          ? {
              ...m,
              deliverable_items: (m.deliverable_items || []).filter((_, j) => j !== dIdx),
            }
          : m
      ),
    }));
  };

  return (
    <div className="space-y-5 overflow-x-hidden">
      <OfferStepHeader step={step} onStepClick={onStepChange} />

      <AnimatePresence mode="wait" custom={direction} initial={false}>
        {step === 1 && (
          <motion.div
            key="step-1"
            custom={direction}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={STEP_TRANSITION}
            className="space-y-4"
          >
            <h3 className="text-[15.5px] font-medium text-gray-900">1. Basics</h3>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-gray-700">Scope</label>
              <textarea
                rows={4}
                value={form.scope_summary}
                onChange={(e) => setForm((p) => ({ ...p, scope_summary: e.target.value }))}
                placeholder="Describe what will be delivered..."
                className={INPUT_CLS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-gray-700">Currency</label>
                <select
                  value={form.currency}
                  onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                  className={INPUT_CLS}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-gray-700">Total Price</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-gray-500 pointer-events-none">
                    {sym}
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.total_price}
                    onChange={(e) => setForm((p) => ({ ...p, total_price: e.target.value }))}
                    placeholder="0.00"
                    className={`${INPUT_CLS} pl-8 tabular-nums font-medium`}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-gray-700">Start Date</label>
                <input
                  type="date"
                  value={form.estimated_start_date}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, estimated_start_date: e.target.value }))
                  }
                  className={INPUT_CLS}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-gray-700">Deadline</label>
                  {durationDays !== null && (
                    <span className="text-[11px] text-emerald-700 font-medium inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {durationDays}d
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  value={form.completion_deadline}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, completion_deadline: e.target.value }))
                  }
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step-2"
            custom={direction}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={STEP_TRANSITION}
            className="space-y-4"
          >
            <h3 className="text-[15.5px] font-medium text-gray-900">
              2. Create milestones?
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() =>
                  setForm((prev) => {
                    const hasMs = Array.isArray(prev.milestones) && prev.milestones.length > 0;
                    return {
                      ...prev,
                      use_milestones: true,
                      milestones: hasMs
                        ? prev.milestones.map((m, idx) => ({
                            ...m,
                            amount:
                              idx === 0 && !m.amount && prev.total_price
                                ? String(prev.total_price)
                                : m.amount,
                            deliverable_items:
                              m.deliverable_items?.length > 0
                                ? m.deliverable_items
                                : [{ name: '', format: 'Link' }],
                          }))
                        : [
                            {
                              title: 'Milestone 1',
                              amount: prev.total_price ? String(prev.total_price) : '',
                              due_date: prev.completion_deadline,
                              deliverable_items: [{ name: '', format: 'Link' }],
                            },
                          ],
                    };
                  })
                }
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  form.use_milestones === true
                    ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                    : 'border-gray-200/80 bg-white hover:bg-[#FAFAFB] hover:border-gray-300'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    form.use_milestones === true
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#F5F7F8] text-gray-600'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium text-gray-900">Yes, milestones</p>
                  <p className="text-[11.5px] text-gray-500">Split phases &amp; deliverables</p>
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    use_milestones: false,
                    deliverable_items:
                      prev.deliverable_items?.length > 0
                        ? prev.deliverable_items
                        : [{ name: '', format: 'Link', description: '' }],
                  }))
                }
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                  form.use_milestones === false
                    ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                    : 'border-gray-200/80 bg-white hover:bg-[#FAFAFB] hover:border-gray-300'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    form.use_milestones === false
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#F5F7F8] text-gray-600'
                  }`}
                >
                  <PackageCheck className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium text-gray-900">No, single delivery</p>
                  <p className="text-[11.5px] text-gray-500">One final deliverables list</p>
                </div>
              </motion.button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {form.use_milestones === true && (
                <motion.div
                  key="branch-milestones"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3.5 pt-1"
                >
                  <div className="p-3 rounded-2xl bg-[#F5F7F8] border border-gray-200/70 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs">
                        <span
                          className={`font-semibold tabular-nums ${
                            sumDiff <= 1 && totalNumeric > 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {sym}
                          {milestoneSum.toLocaleString()}
                        </span>
                        <span className="text-gray-500 tabular-nums">
                          {' '}
                          / {sym}
                          {totalNumeric.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {form.milestones.length > 1 && totalNumeric > 0 && (
                          <button
                            type="button"
                            onClick={onDistributeEvenly}
                            className="px-2.5 py-1 rounded-full bg-white border border-gray-200 text-[11px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                          >
                            Split evenly
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onAddMilestone}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-medium cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Add milestone
                        </button>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-gray-200 overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${
                          sumDiff <= 1 && totalNumeric > 0 ? 'bg-emerald-600' : 'bg-amber-500'
                        }`}
                        initial={false}
                        animate={{ width: `${allocationPct}%` }}
                        transition={{ duration: 0.25 }}
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {form.milestones.map((ms, idx) => (
                      <motion.div
                        key={idx}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18 }}
                        className="p-4 rounded-2xl bg-white border border-gray-200/90 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-gray-800">
                            Milestone #{idx + 1}
                          </span>
                          {form.milestones.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onRemoveMilestone(idx)}
                              className="text-xs text-gray-400 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={ms.title}
                          onChange={(e) => onUpdateMilestone(idx, { title: e.target.value })}
                          placeholder="Milestone title"
                          className={INPUT_CLS}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-500 pointer-events-none">
                              {sym}
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={ms.amount}
                              onChange={(e) => onUpdateMilestone(idx, { amount: e.target.value })}
                              placeholder="Amount"
                              className={`${INPUT_CLS} pl-8 tabular-nums`}
                            />
                          </div>
                          <input
                            type="date"
                            value={ms.due_date}
                            onChange={(e) => onUpdateMilestone(idx, { due_date: e.target.value })}
                            className={INPUT_CLS}
                          />
                        </div>

                        <div className="pt-2 border-t border-gray-100 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-medium text-gray-600">
                              Deliverables
                            </span>
                            <button
                              type="button"
                              onClick={() => addMilestoneDeliverable(idx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F7F8] hover:bg-gray-200/70 text-[11px] font-medium text-gray-700 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> Add
                            </button>
                          </div>

                          <div className="space-y-2">
                            {(ms.deliverable_items || []).map((deliv, dIdx) => (
                              <div
                                key={dIdx}
                                className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center"
                              >
                                <input
                                  type="text"
                                  value={deliv.name}
                                  onChange={(e) =>
                                    updateMilestoneDeliverable(idx, dIdx, { name: e.target.value })
                                  }
                                  placeholder="Deliverable name"
                                  className={`flex-1 min-w-0 ${INPUT_CLS}`}
                                />
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <FormatPicker
                                    value={deliv.format}
                                    onChange={(format) => updateMilestoneDeliverable(idx, dIdx, { format })}
                                  />
                                  {(ms.deliverable_items || []).length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeMilestoneDeliverable(idx, dIdx)}
                                      className="p-2 text-gray-400 hover:text-red-500 cursor-pointer shrink-0"
                                      aria-label="Remove deliverable"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}

              {form.use_milestones === false && (
                <motion.div
                  key="branch-single"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3 pt-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[13.5px] font-medium text-gray-900">Deliverables</h4>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          deliverable_items: [
                            ...(p.deliverable_items || []),
                            { name: '', format: 'Link', description: '' },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-medium cursor-pointer shrink-0"
                    >
                      <Plus className="w-3 h-3" /> Add deliverable
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {(form.deliverable_items || []).map((item, idx) => (
                      <motion.div
                        key={idx}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18 }}
                        className="p-3.5 rounded-2xl bg-[#FAFAFB] border border-gray-200/80 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-gray-600">
                            <FileText className="w-3.5 h-3.5 text-emerald-600" />
                            #{idx + 1}
                          </span>
                          {(form.deliverable_items || []).length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setForm((p) => ({
                                  ...p,
                                  deliverable_items: p.deliverable_items.filter(
                                    (_, i) => i !== idx
                                  ),
                                }))
                              }
                              className="text-xs text-gray-400 hover:text-red-500 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                deliverable_items: p.deliverable_items.map((it, i) =>
                                  i === idx ? { ...it, name: e.target.value } : it
                                ),
                              }))
                            }
                            placeholder="Deliverable name"
                            className={`sm:col-span-7 ${INPUT_CLS}`}
                          />
                          <div className="sm:col-span-5">
                            <FormatPicker
                              value={item.format}
                              onChange={(format) =>
                                setForm((p) => ({
                                  ...p,
                                  deliverable_items: p.deliverable_items.map((it, i) =>
                                    i === idx ? { ...it, format } : it
                                  ),
                                }))
                              }
                            />
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step-3"
            custom={direction}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={STEP_TRANSITION}
            className="space-y-4"
          >
            <h3 className="text-[15.5px] font-medium text-gray-900">3. Terms & Propose</h3>

            <div className="rounded-2xl bg-[#1C1B20] text-white p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[20px] font-medium tabular-nums">
                  {sym}
                  {totalNumeric.toLocaleString()} {form.currency}
                </p>
                <p className="text-[11.5px] text-gray-300 mt-0.5">
                  {formatShortDate(form.estimated_start_date)} →{' '}
                  {formatShortDate(form.completion_deadline)}
                </p>
              </div>
              <div className="text-right space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-medium">
                  {form.use_milestones
                    ? `${form.milestones.length} Milestone${form.milestones.length === 1 ? '' : 's'}`
                    : 'Single delivery'}
                </span>
                <p className="text-[11.5px] text-gray-300">
                  {form.use_milestones ? totalMilestoneDeliverables : totalSingleDeliverables}{' '}
                  deliverable
                  {(form.use_milestones ? totalMilestoneDeliverables : totalSingleDeliverables) === 1
                    ? ''
                    : 's'}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <label className="block text-xs font-medium text-gray-700">Payment method</label>
                <span className="text-[11px] text-gray-400">Pick one or more</span>
              </div>
              <div role="group" aria-label="Payment methods" className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map(({ id, label, hint, Icon }) => {
                  const chosen = parsePaymentMethods(form.payment_arrangement);
                  const on = chosen.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const next = on ? chosen.filter((x) => x !== id) : [...chosen, id];
                        // keep the fixed order of PAYMENT_METHODS
                        const ordered = PAYMENT_METHODS.map((m) => m.id).filter((x) => next.includes(x));
                        setForm((p) => ({ ...p, payment_arrangement: ordered.join(', ') }));
                      }}
                      className={`relative flex items-center gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        on
                          ? 'bg-emerald-50/60 border-emerald-500'
                          : 'bg-white border-gray-200/80 hover:border-gray-300'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          on ? 'bg-emerald-600 text-white' : 'bg-[#F5F7F8] text-gray-500'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium text-gray-900">{label}</span>
                        <span className="block text-[11.5px] text-gray-500 truncate">{hint}</span>
                      </span>
                      {on && (
                        <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
