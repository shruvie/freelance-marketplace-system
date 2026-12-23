'use client';
import { SkeletonRegion, ChatThreadSkeleton } from '@/components/Skeleton';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCheck,
  ChevronRight,
  CreditCard,
  DollarSign,
  FileText,
  Layers,
  RefreshCw,
  User,
} from 'lucide-react';

const BACK_CLS = 'p-1.5 -ml-1.5 rounded-full text-gray-500 hover:bg-[#F5F7F8] cursor-pointer';

const formatSentAt = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  return `${date}, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
};

const formatSize = (bytes) =>
  bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round((bytes || 0) / 1024))} KB`;

function Attachment({ att }) {
  return (
    <a
      href={att.url}
      target="_blank"
      rel="noreferrer"
      className="max-w-[78%] mb-1 rounded-2xl border border-gray-200 overflow-hidden hover:border-emerald-500 transition-colors"
    >
      {att.isImage ? (
        <img src={att.url} alt={att.name} className="max-h-64 max-w-full object-contain" />
      ) : (
        <span className="flex items-center gap-3 px-4 py-3">
          <FileText className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="min-w-0">
            <span className="block text-[13.5px] text-gray-900 truncate">{att.name}</span>
            <span className="block text-[11.5px] text-gray-500">{formatSize(att.size)}</span>
          </span>
        </span>
      )}
    </a>
  );
}

const formatShortDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

function OfferSentCard({ msg, isMe, activeOffer, onOpenOffer }) {
  const meta = msg.metadata || {};
  const matchedVersion =
    activeOffer?.versions?.find((v) => v.versionNumber === meta.version_number) ||
    (activeOffer?.id && meta.offer_id === activeOffer.id ? activeOffer.currentVersion : null) ||
    (!meta.offer_id ? activeOffer?.currentVersion : null);

  const currency = meta.currency || matchedVersion?.currency || 'INR';
  const totalPrice = meta.total_price ?? matchedVersion?.totalPrice ?? null;
  const milestonesCount = meta.milestones_count ?? matchedVersion?.milestones?.length ?? null;
  const isSingleDelivery =
    matchedVersion?.milestones?.length === 1 &&
    matchedVersion?.milestones?.[0]?.title === 'Full Project Delivery';
  const startDate = meta.estimated_start_date || matchedVersion?.estimatedStartDate || null;
  const deadline = meta.completion_deadline || matchedVersion?.completionDeadline || null;
  const paymentArrangement = meta.payment_arrangement || matchedVersion?.paymentArrangement || null;
  const revisionPolicy = meta.revision_policy || matchedVersion?.revisionPolicy || null;
  const scopeSummary = meta.scope_summary || matchedVersion?.scopeSummary || null;
  const versionNumber = meta.version_number || matchedVersion?.versionNumber || null;

  const isCounter = msg.eventType === 'offer_countered';
  const heading = isCounter
    ? `Counteroffer${versionNumber ? ` v${versionNumber}` : ''}`
    : `Offer Terms Sent${versionNumber ? ` (v${versionNumber})` : ''}`;

  const dateRange =
    startDate && deadline
      ? `${formatShortDate(startDate)} – ${formatShortDate(deadline)}`
      : deadline
        ? `Due ${formatShortDate(deadline)}`
        : null;

  return (
    <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
      <div className="w-full max-w-[360px] rounded-2xl bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="text-[13.5px] font-medium text-gray-900 truncate">{heading}</span>
          </div>
          {onOpenOffer && (
            <button
              type="button"
              onClick={onOpenOffer}
              className="inline-flex items-center gap-0.5 text-[12px] font-medium text-emerald-700 hover:text-emerald-800 shrink-0 cursor-pointer"
            >
              View <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {scopeSummary ? (
          <p className="text-[12.5px] text-gray-600 line-clamp-2 leading-relaxed">{scopeSummary}</p>
        ) : (
          <p className="text-[12.5px] text-gray-600 line-clamp-2 leading-relaxed">{msg.message}</p>
        )}

        <div className="grid grid-cols-1 gap-2 pt-1 text-[12.5px] text-gray-700">
          {totalPrice != null && (
            <div className="flex items-center gap-2">
              <DollarSign className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <span className="font-medium text-gray-900">
                {currency} {Number(totalPrice).toLocaleString()}
              </span>
            </div>
          )}
          {milestonesCount != null && (
            <div className="flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <span>
                {isSingleDelivery
                  ? 'Single completion delivery'
                  : `${milestonesCount} milestone${milestonesCount === 1 ? '' : 's'}`}
              </span>
            </div>
          )}
          {dateRange && (
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <span className="truncate">{dateRange}</span>
            </div>
          )}
          {paymentArrangement && (
            <div className="flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <span className="truncate">{paymentArrangement}</span>
            </div>
          )}
          {revisionPolicy && (
            <div className="flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <span className="truncate">{revisionPolicy}</span>
            </div>
          )}
        </div>
      </div>

      <span className="text-[11px] text-gray-500 mt-1 px-1">{formatSentAt(msg.createdAt)}</span>
    </div>
  );
}

function Message({ msg, isMe, activeOffer, onOpenOffer }) {
  if (msg.messageType === 'system_event') {
    if (msg.eventType === 'offer_proposed' || msg.eventType === 'offer_countered') {
      return <OfferSentCard msg={msg} isMe={isMe} activeOffer={activeOffer} onOpenOffer={onOpenOffer} />;
    }
    const isOfferEvent = msg.eventType?.startsWith('offer_');
    return (
      <p className="text-center text-[12px] text-gray-500 px-6">
        {msg.message}
        {isOfferEvent && onOpenOffer && (
          <button
            type="button"
            onClick={onOpenOffer}
            className="ml-2 font-medium text-emerald-700 hover:underline cursor-pointer"
          >
            View offer
          </button>
        )}
        <span className="block text-[11px] mt-0.5">{formatSentAt(msg.createdAt)}</span>
      </p>
    );
  }
  return (
    <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
      {msg.attachments?.map((att) => <Attachment key={att.name} att={att} />)}
      {msg.message && !msg.isFileOnly && (
        <div
          className={`max-w-[78%] px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-line break-words rounded-2xl ${
            isMe ? 'bg-emerald-600 text-white rounded-br-sm' : 'bg-white text-gray-900 shadow-2xs rounded-bl-sm'
          }`}
        >
          {msg.message}
        </div>
      )}
      <span className="flex items-center gap-1 text-[11px] text-gray-500 mt-1 px-1">
        {formatSentAt(msg.createdAt)}
        {isMe && (
          <CheckCheck
            aria-label={msg.isRead ? 'Read' : 'Sent'}
            className={`w-3.5 h-3.5 ${msg.isRead ? 'text-emerald-600' : 'text-gray-300'}`}
          />
        )}
      </span>
    </div>
  );
}

/**
 * Chat layout shared by the project discussion and the Messages page.
 * `person` is { name, subtitle, avatar, href }; `actions` and `composer` are rendered as given.
 */
export default function ChatView({
  person,
  backHref,
  onBack,
  backHiddenClass = 'md:hidden',
  actions,
  messages,
  activeOffer = null,
  currentUserId,
  loading,
  composer,
  onOpenOffer,
  className = '',
}) {
  const threadRef = useRef(null);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages?.length, loading]);

  return (
    <section className={`flex flex-col min-w-0 bg-white ${className}`}>
      {/* Top Chat Details Bar separated with bottom line only */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 pb-3.5 bg-white border-b border-gray-200/80 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {backHref && (
            <Link href={backHref} aria-label="Back" className={BACK_CLS}>
              <ArrowLeft className="w-5 h-5" />
            </Link>
          )}
          {onBack && (
            <button type="button" onClick={onBack} aria-label="Back to conversations" className={`${BACK_CLS} ${backHiddenClass}`}>
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          {person && (
            <div className="flex items-center gap-3 min-w-0">
              <Link href={person.href} className="w-11 h-11 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                {person.avatar ? (
                  <img src={person.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-5 h-5 text-gray-500" />
                )}
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Link href={person.href} className="text-[16px] font-medium text-gray-900 truncate hover:text-emerald-700">
                    {person.name}
                  </Link>
                  {person.subtitle && (
                    <span className="text-[12px] text-gray-500 truncate">{person.subtitle}</span>
                  )}
                </div>
                {person.projectName && (
                  person.onOpenProject ? (
                    <button
                      type="button"
                      onClick={person.onOpenProject}
                      className="mt-0.5 inline-flex items-center gap-1 max-w-full text-[12.5px] font-medium text-emerald-700 hover:text-emerald-800 group/proj cursor-pointer"
                    >
                      <span className="truncate">{person.projectName}</span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover/proj:translate-x-0.5" />
                    </button>
                  ) : (
                    <p className="mt-0.5 text-[12.5px] text-gray-600 truncate">{person.projectName}</p>
                  )
                )}
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </header>

      {/* Off-white chat area */}
      <div className="flex-1 min-h-0 flex flex-col bg-[#F5F7F8] px-6 pb-4">
        <div ref={threadRef} className="flex-1 min-h-0 overflow-y-auto py-5 space-y-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {loading ? (
            <SkeletonRegion label="Loading messages"><ChatThreadSkeleton /></SkeletonRegion>
          ) : messages?.length ? (
            messages.map((msg) => (
              <Message
                key={msg.id}
                msg={msg}
                isMe={msg.senderId === currentUserId}
                activeOffer={activeOffer}
                onOpenOffer={onOpenOffer}
              />
            ))
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-1">
              <p className="text-sm font-medium text-gray-700">{composer ? 'Start the conversation' : 'No applicants yet'}</p>
              <p className="text-[13px] text-gray-500">
                {composer
                  ? 'Messages and files you send will appear here.'
                  : 'You can chat here once a freelancer submits a proposal.'}
              </p>
            </div>
          )}
        </div>

        {composer}
      </div>
    </section>
  );
}
