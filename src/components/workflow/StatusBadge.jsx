'use client';

const BADGE_STYLES = {
  // Offer statuses (solid crisp minimal pills)
  draft: 'bg-gray-200 text-gray-700',
  pending_response: 'bg-amber-500 text-white',
  counteroffered: 'bg-sky-500 text-white',
  accepted: 'bg-emerald-600 text-white',
  declined: 'bg-red-500 text-white',
  withdrawn: 'bg-gray-200 text-gray-700',
  superseded: 'bg-gray-200 text-gray-600',
  // Contract & milestone statuses
  pending_acceptance: 'bg-amber-500 text-white',
  draft_review: 'bg-amber-500 text-white',
  revision_requested: 'bg-orange-500 text-white',
  active: 'bg-emerald-600 text-white',
  completed: 'bg-emerald-600 text-white',
  closed: 'bg-gray-200 text-gray-700',
  shortlisted: 'bg-emerald-600 text-white',
  not_started: 'bg-gray-200 text-gray-700',
  in_progress: 'bg-sky-500 text-white',
  submitted: 'bg-indigo-500 text-white',
  approved: 'bg-emerald-600 text-white',
  // Payment statuses
  unpaid: 'bg-gray-200 text-gray-700',
  pending_confirmation: 'bg-amber-500 text-white',
  recorded: 'bg-amber-500 text-white',
  confirmed: 'bg-emerald-600 text-white',
  disputed: 'bg-red-500 text-white',
};

const LABEL_MAP = {
  not_started: 'not started',
  in_progress: 'in progress',
  submitted: 'submitted',
  revision_requested: 'revision requested',
  approved: 'approved',
  completed: 'completed',
  pending_acceptance: 'pending acceptance',
  draft_review: 'draft review',
  pending_confirmation: 'pending confirmation',
  unpaid: 'unpaid',
  recorded: 'recorded',
  confirmed: 'confirmed',
  disputed: 'disputed',
  pending_response: 'pending approval',
  accepted: 'accepted',
  declined: 'declined',
  withdrawn: 'withdrawn',
  superseded: 'superseded',
  counteroffered: 'counteroffered',
  draft: 'draft',
};

export default function StatusBadge({ status, label: customLabel = null, className = '' }) {
  const raw = String(status || 'pending').trim();
  const key = raw.toLowerCase().replace(/\s+/g, '_');
  const style = BADGE_STYLES[key] || 'bg-gray-200 text-gray-700';
  const text = customLabel || LABEL_MAP[key] || raw.replace(/_/g, ' ').toLowerCase();
  return (
    <span
      className={`inline-flex items-center px-3 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${style} ${className}`}
    >
      {text}
    </span>
  );
}
