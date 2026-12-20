'use client';

const BADGE_STYLES = {
  // Offer statuses
  draft: 'bg-gray-100 text-gray-700 border-gray-200/80',
  pending_response: 'bg-amber-50 text-amber-700 border-amber-200/80',
  counteroffered: 'bg-sky-50 text-sky-700 border-sky-200/80',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  declined: 'bg-red-50 text-red-700 border-red-200/80',
  withdrawn: 'bg-gray-100 text-gray-600 border-gray-200/80',
  superseded: 'bg-slate-100 text-slate-600 border-slate-200/80',
  // Contract & milestone statuses
  pending_acceptance: 'bg-amber-50 text-amber-700 border-amber-200/80',
  draft_review: 'bg-amber-50 text-amber-700 border-amber-200/80',
  revision_requested: 'bg-orange-50 text-orange-700 border-orange-200/80',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  closed: 'bg-gray-100 text-gray-700 border-gray-200/80',
  shortlisted: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  not_started: 'bg-gray-100 text-gray-700 border-gray-200/80',
  in_progress: 'bg-sky-50 text-sky-700 border-sky-200/80',
  submitted: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  // Payment statuses
  unpaid: 'bg-gray-100 text-gray-600 border-gray-200/80',
  pending_confirmation: 'bg-amber-50 text-amber-700 border-amber-200/80',
  recorded: 'bg-amber-50 text-amber-700 border-amber-200/80',
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  disputed: 'bg-red-50 text-red-700 border-red-200/80',
};

const LABEL_MAP = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  submitted: 'Submitted',
  revision_requested: 'Revision Requested',
  approved: 'Approved',
  completed: 'Completed',
  pending_acceptance: 'Pending Acceptance',
  draft_review: 'Draft Review',
  pending_confirmation: 'Pending Confirmation',
  unpaid: 'Unpaid',
  recorded: 'Recorded',
  confirmed: 'Confirmed',
  disputed: 'Disputed',
  pending_response: 'Pending Response',
};

export default function StatusBadge({ status, className = '' }) {
  const raw = String(status || 'pending').trim();
  const key = raw.toLowerCase().replace(/\s+/g, '_');
  const style = BADGE_STYLES[key] || 'bg-gray-100 text-gray-700 border-gray-200/80';
  const label = LABEL_MAP[key] || raw.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11.5px] font-medium capitalize whitespace-nowrap ${style} ${className}`}
    >
      {label}
    </span>
  );
}
