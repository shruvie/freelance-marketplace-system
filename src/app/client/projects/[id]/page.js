'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { openRazorpayCheckout } from '@/lib/razorpay-checkout';
import UnderlineTabs from '@/components/UnderlineTabs';
import {
  ArrowLeft,
  Star,
  Lock,
  Building2,
  Copy,
  CheckCircle2,
  RotateCcw,
  Archive,
  Paperclip,
  ExternalLink,
  Clock,
  Inbox,
  ShieldCheck,
  MessageSquare,
  XCircle,
  Bookmark,
  Check,
  CreditCard,
  DollarSign,
  FileCheck2,
  Plus,
  ArrowRight,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  Briefcase,
  GitFork,
  SlidersHorizontal,
  X,
  Globe,
} from 'lucide-react';
import toast from 'react-hot-toast';

const WORKFLOW_STEPS = [
  { id: 'details', label: 'Project details' },
  { id: 'proposals', label: 'Review proposals' },
  { id: 'hire_payment', label: 'Hire & payment' },
  { id: 'milestones_contract', label: 'Milestones & contract' },
  { id: 'completed', label: 'Completed' },
];

const STATUS_STYLE = {
  open: { label: 'Open', cls: 'bg-sky-50 text-sky-600' },
  in_progress: { label: 'In progress', cls: 'bg-amber-50 text-amber-600' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-red-50 text-red-600' },
};

const STAR_KEY = 'starred_projects';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatBudget = (p) =>
  p?.budgetType === 'hourly' && p?.hourlyMin && p?.hourlyMax
    ? `$${p.hourlyMin}–$${p.hourlyMax}/hr`
    : `$${Number(p?.budget || 0).toLocaleString()}`;

const getRatingPillClass = (rating) => {
  if (rating == null) return 'bg-gray-700';
  if (Number(rating) >= 4) return 'bg-emerald-600';
  if (Number(rating) >= 2) return 'bg-amber-500';
  return 'bg-red-500';
};

function ProposalCard({
  prop,
  busyId,
  onToggleShortlist,
  onRespond,
  onMessage,
  onHireAndPay,
  onGoToPayment,
  onViewProfile,
}) {
  const [expandedCover, setExpandedCover] = useState(false);
  const hasRating = prop.freelancerRating != null;
  const ratingText = hasRating ? Number(prop.freelancerRating).toFixed(1) : 'New';
  const expText =
    prop.freelancerExperienceYears != null
      ? `${prop.freelancerExperienceYears} yrs. exp`
      : 'Experience N/A';
  const projectsCount = Number(prop.freelancerProjectsCount || 0);
  const availabilityLabel =
    prop.freelancerAvailability === 'now'
      ? 'Available now'
      : prop.freelancerAvailability || formatDate(prop.createdAt);

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* Left 4 cols: Avatar + Bottom Rating Pill + Identity */}
      <div className="lg:col-span-4 flex items-start gap-4 min-w-0">
        <div className="w-20 shrink-0 flex flex-col items-center">
          <div className="w-16 h-16 rounded-full border border-gray-200/80 bg-[#F5F7F8] overflow-hidden flex items-center justify-center">
            {prop.freelancerAvatar ? (
              <img
                src={prop.freelancerAvatar}
                alt={prop.freelancerName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[16px] font-medium text-emerald-700">
                {(prop.freelancerName || 'F').charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <span
            className={`-mt-2.5 relative z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-white ${getRatingPillClass(
              prop.freelancerRating
            )}`}
          >
            <Star className="w-2.5 h-2.5 fill-current" />
            {ratingText}
          </span>
        </div>

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15.5px] font-medium text-gray-900 truncate">
              {prop.freelancerName}
            </h3>
            {prop.status === 'accepted' && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                Hired
              </span>
            )}
            {prop.status === 'rejected' && (
              <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-600 text-[11px] font-medium">
                Declined
              </span>
            )}
          </div>

          <p className="text-[12.5px] text-gray-500 truncate">
            {prop.freelancerTitle || 'Independent Specialist'}
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-0.5 text-[12px] text-gray-600">
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-gray-400" />
              {expText}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <GitFork className="w-3.5 h-3.5 text-gray-400" />
              {projectsCount} {projectsCount === 1 ? 'project' : 'projects'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onViewProfile?.(prop)}
            className="inline-flex items-center gap-1 pt-0.5 text-[12px] font-medium text-emerald-600 hover:text-emerald-700 cursor-pointer"
          >
            View profile <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Middle 4 cols: 2x2 Proposal Grid */}
      <div className="lg:col-span-4 grid grid-cols-2 gap-x-6 gap-y-3.5">
        <div>
          <p className="text-[14.5px] font-medium text-gray-900 tabular-nums">
            ${Number(prop.proposedPrice || 0).toLocaleString()}
            {prop.projectBudgetType === 'hourly' ? '/hr' : ''}
          </p>
          <p className="text-[11px] text-gray-400 mt-0.5">proposed price</p>
        </div>

        <div>
          <p className="text-[14.5px] font-medium text-gray-900">
            {prop.estimatedDelivery || 'Standard'}
          </p>
          <p className="text-[11px] text-gray-400 mt-0.5">Estimated Completion time</p>
        </div>

        <div>
          <p className="text-[13.5px] font-medium text-gray-900">{availabilityLabel}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">
            {prop.freelancerAvailability ? 'Availability' : 'Submitted'}
          </p>
        </div>
      </div>

      {/* Right 4 cols: Cover Letter Excerpt + View more + Actions Row */}
      <div className="lg:col-span-4 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          <p
            className={`text-[13px] text-gray-700 leading-relaxed whitespace-pre-line ${
              expandedCover ? '' : 'line-clamp-3'
            }`}
          >
            {prop.coverLetter || 'No cover letter included.'}
          </p>
          {(prop.coverLetter || '').length > 110 && (
            <button
              type="button"
              onClick={() => setExpandedCover((v) => !v)}
              className="text-[12px] font-medium text-emerald-600 hover:text-emerald-700 cursor-pointer"
            >
              {expandedCover ? 'View less' : 'View more'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center lg:justify-end gap-2.5">
          <button
            type="button"
            disabled={busyId === `sl-${prop.id}`}
            onClick={() => onToggleShortlist(prop)}
            aria-label={prop.isShortlisted ? 'Remove from shortlist' : 'Shortlist candidate'}
            title={prop.isShortlisted ? 'Shortlisted' : 'Shortlist'}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
              prop.isShortlisted
                ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                : 'bg-[#F3F4F6] text-gray-400 hover:bg-emerald-50 hover:text-emerald-600'
            }`}
          >
            <ThumbsUp className={`w-4 h-4 ${prop.isShortlisted ? 'fill-current' : ''}`} />
          </button>

          {prop.status !== 'accepted' && (
            <button
              type="button"
              disabled={busyId === `resp-${prop.id}` || prop.status === 'rejected'}
              onClick={() => onRespond(prop.id, 'rejected')}
              aria-label="Decline proposal"
              title="Decline"
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
                prop.status === 'rejected'
                  ? 'bg-red-50 text-red-600 border border-red-200'
                  : 'bg-[#F3F4F6] text-gray-400 hover:bg-red-50 hover:text-red-600'
              }`}
            >
              <ThumbsDown className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onMessage(prop)}
            className="px-3 py-2 text-[13px] font-medium text-gray-800 hover:text-emerald-700 transition-colors cursor-pointer"
          >
            Message
          </button>

          {prop.status === 'pending' && onHireAndPay && (
            <button
              type="button"
              onClick={() => onHireAndPay(prop)}
              className="px-6 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors cursor-pointer"
            >
              Hire
            </button>
          )}

          {prop.status === 'accepted' && onGoToPayment && (
            <button
              type="button"
              onClick={() => onGoToPayment(prop)}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors cursor-pointer"
            >
              Pay / Contract
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function ProposalListSection({
  layoutId,
  activeTab,
  onTabChange,
  proposals,
  shortlistedCount,
  busyId,
  onToggleShortlist,
  onRespond,
  onMessage,
  onHireAndPay,
  onGoToPayment,
  onViewProfile,
}) {
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  const baseList =
    activeTab === 'shortlist' ? proposals.filter((p) => p.isShortlisted) : proposals;

  const filteredList = baseList
    .filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${p.freelancerName || ''} ${p.freelancerTitle || ''} ${(p.freelancerSkills || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.proposedPrice || 0) - Number(b.proposedPrice || 0);
      if (sortBy === 'exp_desc') return Number(b.freelancerExperienceYears || 0) - Number(a.freelancerExperienceYears || 0);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const hasActiveFilter = searchQuery.trim() !== '' || statusFilter !== 'all' || sortBy !== 'newest';

  return (
    <section className="space-y-4">
      <div className="border-b border-gray-200/80 flex flex-wrap items-center justify-between gap-4">
        <UnderlineTabs
          layoutId={layoutId}
          value={activeTab}
          onChange={onTabChange}
          tabs={[
            { value: 'proposals', label: `Proposals (${proposals.length})` },
            { value: 'shortlist', label: shortlistedCount > 0 ? `Shortlisted (${shortlistedCount})` : 'Shortlisted' },
          ]}
        />

        <div className="pb-1.5">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-[12.5px] font-medium transition-colors cursor-pointer ${
              showFilters || hasActiveFilter
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-white border-gray-200/80 text-emerald-700 hover:bg-gray-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white border border-gray-200/80 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
              <input
                type="text"
                placeholder="Search by freelancer name, role or skill..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-lg bg-[#F5F7F8] border border-gray-200/80 text-[12.5px] text-gray-800 focus:outline-none focus:border-emerald-500"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#F5F7F8] border border-gray-200/80 text-[12.5px] text-gray-700 focus:outline-none focus:border-emerald-500"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="accepted">Hired / Accepted</option>
                <option value="rejected">Declined</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#F5F7F8] border border-gray-200/80 text-[12.5px] text-gray-700 focus:outline-none focus:border-emerald-500"
              >
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Sort: Lowest Price</option>
                <option value="exp_desc">Sort: Highest Experience</option>
              </select>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setSortBy('newest');
                  }}
                  className="text-[12px] font-medium text-gray-500 hover:text-gray-800 px-2 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {filteredList.length === 0 ? (
        <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
            {activeTab === 'shortlist' ? (
              <Bookmark className="w-5 h-5 text-gray-500" />
            ) : (
              <Inbox className="w-5 h-5 text-gray-500" />
            )}
          </div>
          <p className="text-[15px] font-medium text-gray-900">
            {hasActiveFilter
              ? 'No proposals match your current filters'
              : activeTab === 'shortlist'
              ? 'No shortlisted candidates yet'
              : 'No proposals received yet'}
          </p>
          <p className="text-[13px] text-gray-500 max-w-md mx-auto">
            {hasActiveFilter
              ? 'Try clearing or adjusting the search query or status filter.'
              : activeTab === 'shortlist'
              ? 'Click the thumbs-up button on any applicant to keep top candidates organized here.'
              : 'Proposals submitted by freelancers for this project will appear here for review.'}
          </p>
          {!hasActiveFilter && activeTab === 'proposals' && (
            <Link
              href="/client/find-freelancers"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700"
            >
              Browse Talent
            </Link>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl px-1 sm:px-2">
          {/* Column Header Row */}
          <div className="hidden lg:grid lg:grid-cols-12 pb-3 pt-1 border-b border-gray-200/80 text-[12px] font-medium text-gray-400">
            <div className="lg:col-span-4 lg:pl-24">Freelancer</div>
            <div className="lg:col-span-4">Proposal</div>
            <div className="lg:col-span-4">Details</div>
          </div>

          <div className="divide-y divide-gray-200/80">
            {filteredList.map((prop) => (
              <ProposalCard
                key={prop.id}
                prop={prop}
                busyId={busyId}
                onToggleShortlist={onToggleShortlist}
                onRespond={onRespond}
                onMessage={onMessage}
                onHireAndPay={onHireAndPay}
                onGoToPayment={onGoToPayment}
                onViewProfile={onViewProfile}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default function ClientProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = Number(params?.id);

  const [user, setUser] = useState(null);
  const [project, setProject] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [projectContracts, setProjectContracts] = useState([]);
  const [projectMilestones, setProjectMilestones] = useState([]);
  const [projectPayments, setProjectPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeStep, setActiveStep] = useState('details');
  const [activeTab, setActiveTab] = useState('proposals');
  const [starred, setStarred] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [milestoneForm, setMilestoneForm] = useState({
    contractId: '',
    title: '',
    amount: '',
    description: '',
  });
  const [checkout, setCheckout] = useState({
    mode: 'contract', // 'proposal' | 'milestone' | 'custom'
    proposalId: '',
    contractId: '',
    milestoneId: '',
    title: '',
    amount: '',
  });
  const [lastReceipt, setLastReceipt] = useState(null);
  const [profileProp, setProfileProp] = useState(null);

  const loadDetail = useCallback(async (force = false) => {
    if (!projectId || isNaN(projectId)) {
      setLoading(false);
      return;
    }
    try {
      const me = await api.auth.me();
      setUser(me);
      const ws = await api.clients.getWorkspace(me.id, force);
      const found = (ws?.projects || []).find((p) => Number(p.id) === projectId) || null;
      const filteredProposals = (ws?.proposals || []).filter((prop) => Number(prop.projectId) === projectId);
      const filteredContracts = (ws?.contracts || []).filter((c) => Number(c.projectId) === projectId);
      const filteredMilestones = (ws?.milestones || []).filter((ms) => Number(ms.projectId) === projectId);
      const filteredPayments = (ws?.payments || []).filter((pay) => Number(pay.projectId) === projectId);

      setProject(found);
      setProposals(filteredProposals);
      setProjectContracts(filteredContracts);
      setProjectMilestones(filteredMilestones);
      setProjectPayments(filteredPayments);

      if (filteredContracts.length > 0) {
        setMilestoneForm((prev) =>
          prev.contractId ? prev : { ...prev, contractId: String(filteredContracts[0].id) }
        );
      }

      const paidTotal = filteredPayments
        .filter((p) => p.status === 'completed' || p.status === 'paid')
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      const agreedTotal = filteredContracts.reduce((s, c) => s + Number(c.agreedAmount || 0), 0);
      const remainingDue = Math.max(0, agreedTotal - paidTotal);
      const firstUnpaidMs = filteredMilestones.find((m) => m.status !== 'paid');

      setCheckout((prev) => {
        if (filteredContracts.length === 0) {
          const bestProp =
            filteredProposals.find((p) => p.status === 'pending' && p.isShortlisted) ||
            filteredProposals.find((p) => p.status === 'pending');
          return {
            ...prev,
            mode: 'proposal',
            proposalId: prev.proposalId || (bestProp ? String(bestProp.id) : ''),
            contractId: '',
            milestoneId: '',
            title: prev.title || (found?.title ? `Contract Payment — ${found.title}` : ''),
            amount: prev.amount || (bestProp ? String(bestProp.proposedPrice || '') : ''),
          };
        }
        if (firstUnpaidMs && remainingDue > 0) {
          return {
            ...prev,
            mode: 'milestone',
            proposalId: '',
            contractId: String(firstUnpaidMs.contractId),
            milestoneId: String(firstUnpaidMs.id),
            title: firstUnpaidMs.title || '',
            amount: String(firstUnpaidMs.amount || ''),
          };
        }
        return {
          ...prev,
          mode: 'custom',
          proposalId: '',
          contractId: String(filteredContracts[0].id),
          milestoneId: '',
          title: found?.title ? `Project Payment — ${found.title}` : 'Project Payment',
          amount: remainingDue > 0 ? String(remainingDue) : '',
        };
      });
      try {
        const ids = JSON.parse(localStorage.getItem(STAR_KEY) || '[]');
        if (Array.isArray(ids)) setStarred(ids);
      } catch (_) {}
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load project details', { id: 'load-project-detail-err' });
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const handleCheckoutPay = async (e) => {
    e.preventDefault();
    if (!user?.id || !project) return;
    const numericAmount = Number(checkout.amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error('Please enter a valid payment amount greater than $0');
      return;
    }
    if (projectContracts.length === 0 && !checkout.proposalId) {
      toast.error('Select a candidate proposal to hire and pay');
      return;
    }

    setBusyId('checkout-pay');
    let paymentId = null;
    try {
      const title = checkout.title.trim() || `Payment — ${project.title}`;
      const order = await api.clients.createPaymentOrder({
        amount: Math.round(numericAmount * 100),
        proposal_id: checkout.mode === 'proposal' && checkout.proposalId ? Number(checkout.proposalId) : null,
        contract_id: checkout.contractId ? Number(checkout.contractId) : projectContracts[0]?.id || null,
        milestone_id: checkout.mode === 'milestone' && checkout.milestoneId ? Number(checkout.milestoneId) : null,
        title,
      });
      const result = await openRazorpayCheckout({
        order,
        description: title,
        prefill: { name: user.full_name || '', email: user.email || '' },
        onFailed: (message) => toast.error(message),
      });
      if (!result) {
        toast('Payment cancelled');
        return;
      }
      paymentId = result.razorpay_payment_id;
      const res = await api.clients.verifyPayment({
        razorpay_order_id: result.razorpay_order_id,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_signature: result.razorpay_signature,
      });
      setLastReceipt(res.payment);
      toast.success(`Payment of $${numericAmount.toLocaleString()} completed!`);
      await loadDetail(true);
    } catch (err) {
      toast.error(
        paymentId
          ? `We could not confirm payment ${paymentId}: ${err.message}. Please contact support before paying again.`
          : err.message || 'Payment failed',
        paymentId ? { duration: 15000 } : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMilestone = async (milestoneId) => {
    if (!user?.id) return;
    setBusyId(`del-ms-${milestoneId}`);
    try {
      await api.clients.deleteMilestone(milestoneId, user.id);
      toast.success('Unpaid milestone removed');
      await loadDetail(true);
    } catch (err) {
      toast.error(err.message || 'Failed to remove milestone');
    } finally {
      setBusyId(null);
    }
  };

  const openHireAndPayForProposal = (prop) => {
    setLastReceipt(null);
    setCheckout((prev) => ({
      ...prev,
      mode: 'proposal',
      proposalId: String(prop.id),
      contractId: '',
      milestoneId: '',
      title: `Initial Payment — ${project?.title || 'Project'}`,
      amount: String(prop.proposedPrice || ''),
    }));
    setActiveStep('hire_payment');
  };

  const openPaymentForContractOrMilestone = (ms = null) => {
    setLastReceipt(null);
    if (ms) {
      setCheckout((prev) => ({
        ...prev,
        mode: 'milestone',
        proposalId: '',
        contractId: String(ms.contractId),
        milestoneId: String(ms.id),
        title: ms.title || '',
        amount: String(ms.amount || ''),
      }));
    }
    setActiveStep('hire_payment');
  };

  const handleCreateMilestone = async (e) => {
    e.preventDefault();
    if (!user?.id || !milestoneForm.contractId) return;
    const numericAmount = Number(milestoneForm.amount);
    if (!milestoneForm.title.trim() || isNaN(numericAmount) || numericAmount <= 0) {
      toast.error('Enter a valid milestone title and amount');
      return;
    }
    setBusyId('create-milestone');
    try {
      await api.clients.createMilestone({
        contract_id: Number(milestoneForm.contractId),
        client_id: user.id,
        title: milestoneForm.title.trim(),
        description: milestoneForm.description.trim() || null,
        amount: numericAmount,
      });
      toast.success('Milestone added to contract');
      setMilestoneForm((prev) => ({ ...prev, title: '', amount: '', description: '' }));
      await loadDetail(true);
    } catch (err) {
      toast.error(err.message || 'Failed to add milestone');
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveMilestone = async (milestoneId) => {
    if (!user?.id) return;
    setBusyId(`approve-ms-${milestoneId}`);
    try {
      await api.clients.approveMilestone(milestoneId, user.id);
      toast.success('Milestone payout released');
      await loadDetail(true);
    } catch (err) {
      toast.error(err.message || 'Failed to release payout');
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteContract = async (contractId) => {
    if (!user?.id) return;
    setBusyId(`complete-contract-${contractId}`);
    try {
      await api.clients.completeContract(contractId, user.id);
      toast.success('Contract marked completed');
      await loadDetail(true);
    } catch (err) {
      toast.error(err.message || 'Failed to complete contract');
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    loadDetail(false);
  }, [loadDetail]);

  const toggleStar = () => {
    if (!project) return;
    setStarred((prev) => {
      const next = prev.includes(project.id)
        ? prev.filter((x) => x !== project.id)
        : [...prev, project.id];
      localStorage.setItem(STAR_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleStatusChange = async (nextStatus) => {
    if (!user?.id || !project) return;
    setBusyId('status');
    try {
      await api.clients.updateProjectStatus(project.id, user.id, nextStatus);
      toast.success(`Project marked as ${STATUS_STYLE[nextStatus]?.label.toLowerCase() || nextStatus}`);
      await loadDetail(true);
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleShortlist = async (prop) => {
    if (!user?.id) return;
    const nextVal = !prop.isShortlisted;
    setBusyId(`sl-${prop.id}`);
    // Optimistic update
    setProposals((prev) =>
      prev.map((item) => (item.id === prop.id ? { ...item, isShortlisted: nextVal } : item))
    );
    try {
      await api.clients.toggleProposalShortlist(prop.id, user.id, nextVal);
      toast.success(nextVal ? `${prop.freelancerName} added to shortlist` : 'Removed from shortlist');
    } catch (err) {
      // Revert on failure
      setProposals((prev) =>
        prev.map((item) => (item.id === prop.id ? { ...item, isShortlisted: !nextVal } : item))
      );
      toast.error(err.message || 'Could not update shortlist');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (proposalId, action) => {
    if (!user?.id) return;
    setBusyId(`resp-${proposalId}`);
    try {
      await api.clients.respondToProposal(proposalId, user.id, action);
      toast.success(
        action === 'accepted'
          ? 'Candidate hired! Proceed below to make a payment.'
          : 'Proposal declined.'
      );
      await loadDetail(true);
      if (action === 'accepted') {
        setActiveStep('hire_payment');
      }
    } catch (err) {
      toast.error(err.message || 'Unable to process proposal');
    } finally {
      setBusyId(null);
    }
  };

  const handleMessage = (prop) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('open-messages-sidebar', {
          detail: {
            partner: {
              partnerId: prop.freelancerId,
              partnerName: prop.freelancerName,
              partnerTitle: prop.freelancerTitle,
              partnerAvatar: prop.freelancerAvatar,
            },
          },
        })
      );
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-9 w-40 rounded-full bg-[#F5F7F8] animate-pulse" />
        <div className="h-72 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
        <div className="h-56 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-3">
        <h1 className="text-[18px] font-medium text-gray-900">Project not found</h1>
        <p className="text-[13.5px] text-gray-500">
          This project could not be located in your client workspace.
        </p>
        <Link
          href="/client/projects"
          className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </Link>
      </div>
    );
  }

  const st = STATUS_STYLE[project.status] || { label: project.status, cls: 'bg-gray-100 text-gray-700' };
  const isStarred = starred.includes(project.id);
  const shortlistedProposals = proposals.filter((p) => p.isShortlisted);
  const displayedProposals = activeTab === 'shortlist' ? shortlistedProposals : proposals;

  const hasProposals = proposals.length > 0;
  const hasContract = projectContracts.length > 0 || proposals.some((p) => p.status === 'accepted');
  const hasMilestonesOrWork =
    projectMilestones.length > 0 ||
    projectPayments.length > 0 ||
    (hasContract && project.status === 'in_progress');
  const isProjectCompleted =
    project.status === 'completed' ||
    (projectContracts.length > 0 && projectContracts.every((c) => c.status === 'completed'));

  const reachedStepIndex = isProjectCompleted
    ? 4
    : hasMilestonesOrWork
    ? 3
    : hasContract
    ? 2
    : hasProposals
    ? 1
    : 0;

  const totalAgreedValue = projectContracts.reduce((sum, c) => sum + Number(c.agreedAmount || 0), 0);
  const totalPaidValue = projectPayments
    .filter((p) => p.status === 'completed' || p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const remainingBalance = Math.max(0, totalAgreedValue - totalPaidValue);
  const unpaidMilestones = projectMilestones.filter((m) => m.status !== 'paid');
  const pendingProposalsList = proposals.filter((p) => p.status === 'pending');

  return (
    <div className="space-y-5 pb-10">
      {/* Workflow Chevron Stepper */}
      <div className="rounded-xl border border-gray-200/80 bg-gray-200/75 overflow-x-auto">
        <div className="flex min-w-[780px] w-full items-stretch">
          {WORKFLOW_STEPS.map((step, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === WORKFLOW_STEPS.length - 1;
            const isActive = step.id === activeStep;
            const isReached = idx <= reachedStepIndex;

            const clipPath = isFirst
              ? 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)'
              : isLast
              ? 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 14px 50%)'
              : 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)';

            const stateCls = isActive
              ? 'bg-emerald-600 text-white'
              : 'bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900';

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStep(step.id)}
                style={{
                  clipPath,
                  marginLeft: isFirst ? 0 : '-13px',
                  zIndex: WORKFLOW_STEPS.length - idx,
                }}
                className={`relative flex-1 h-11 flex items-center justify-center gap-1.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap select-none ${
                  isFirst ? 'pl-4 pr-6' : isLast ? 'pl-6 pr-4' : 'pl-6 pr-6'
                } ${stateCls}`}
              >
                {!isActive && isReached && (
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Breadcrumb + Quick Actions */}
      {activeStep !== 'proposals' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push('/client/projects')}
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Projects
          </button>

          <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleStar}
            aria-label={isStarred ? 'Unstar project' : 'Star project'}
            className="w-9 h-9 rounded-full border border-gray-200/80 bg-white flex items-center justify-center hover:bg-[#F5F7F8] transition-colors"
          >
            <Star className={`w-4 h-4 ${isStarred ? 'fill-amber-400 text-amber-400' : 'text-gray-400'}`} />
          </button>

          {project.status !== 'completed' && (
            <button
              type="button"
              disabled={busyId === 'status'}
              onClick={() => handleStatusChange('completed')}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-gray-200/80 bg-white text-[12.5px] font-medium text-gray-700 hover:bg-[#F5F7F8] disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Complete
            </button>
          )}
          {project.status !== 'open' && (
            <button
              type="button"
              disabled={busyId === 'status'}
              onClick={() => handleStatusChange('open')}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-gray-200/80 bg-white text-[12.5px] font-medium text-gray-700 hover:bg-[#F5F7F8] disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reopen
            </button>
          )}
          {project.status !== 'cancelled' && (
            <button
              type="button"
              disabled={busyId === 'status'}
              onClick={() => handleStatusChange('cancelled')}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-gray-200/80 bg-white text-[12.5px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              <Archive className="w-3.5 h-3.5" />
              Archive
            </button>
          )}
        </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {activeStep === 'details' && (
          <motion.div
            key="step-details"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="space-y-6"
          >
            {/* Full Project Overview Card */}
            <section className="bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-7 space-y-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] font-medium text-gray-700">
              #{project.id}
            </span>
            <span className={`inline-flex items-center justify-center px-3.5 py-1 rounded-full text-[12px] font-medium ${st.cls}`}>
              {st.label}
            </span>
            {project.client?.companyVisibility === 'confidential' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] font-medium text-gray-600">
                <Lock className="w-3 h-3" /> Confidential
              </span>
            ) : (
              project.client?.companyName && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] font-medium text-gray-600">
                  <Building2 className="w-3 h-3 text-emerald-600" /> {project.client.companyName}
                </span>
              )
            )}
          </div>

          <h1 className="text-[22px] sm:text-[24px] font-medium text-gray-900 tracking-tight">
            {project.title}
          </h1>
          <p className="text-[13px] text-gray-500">
            {project.category} · {project.posted || `Posted ${formatDate(project.createdAt)}`}
          </p>
        </div>

        {/* Highlights Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80">
          <div>
            <p className="text-[11.5px] text-gray-500">Budget</p>
            <p className="text-[16px] font-medium text-gray-900 mt-0.5">{formatBudget(project)}</p>
            <p className="text-[11px] text-gray-400">
              {project.budgetType === 'hourly' ? 'Hourly range' : 'Fixed price'}
            </p>
          </div>
          <div>
            <p className="text-[11.5px] text-gray-500">Experience Level</p>
            <p className="text-[16px] font-medium text-gray-900 mt-0.5">
              {project.experienceLevel || 'Intermediate'}
            </p>
          </div>
          <div>
            <p className="text-[11.5px] text-gray-500">Estimated Duration</p>
            <p className="text-[16px] font-medium text-gray-900 mt-0.5">
              {project.estimatedDuration || 'Flexible'}
            </p>
          </div>
          <div>
            <p className="text-[11.5px] text-gray-500">Proposals</p>
            <p className="text-[16px] font-medium text-emerald-700 mt-0.5">
              {proposals.length} received ({shortlistedProposals.length} shortlisted)
            </p>
          </div>
        </div>

        {/* Project Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <div className="space-y-2">
              <h2 className="text-[14.5px] font-medium text-gray-900">About the Project</h2>
              <div className="p-4 rounded-xl bg-white border border-gray-200/80">
                <p className="text-[13.5px] text-gray-700 leading-relaxed whitespace-pre-line">
                  {project.description || 'No description provided.'}
                </p>
              </div>
            </div>

            {project.skills?.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-[14.5px] font-medium text-gray-900">Required Skills</h2>
                <div className="flex flex-wrap gap-1.5">
                  {project.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-3 py-1 rounded-full bg-emerald-50/70 border border-emerald-200/60 text-emerald-700 text-[12px] font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {project.attachments?.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-[14.5px] font-medium text-gray-900">Attachments</h2>
                <div className="space-y-2">
                  {project.attachments.map((att, idx) => (
                    <a
                      key={idx}
                      href={att}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-700 hover:text-emerald-700"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Paperclip className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span className="truncate">{String(att)}</span>
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-2">
            <h2 className="text-[14.5px] font-medium text-gray-900">Listing Details</h2>
            <div className="rounded-xl border border-gray-200/80 divide-y divide-gray-200/70 text-[13px]">
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-gray-500">Posted Date</span>
                <span className="font-medium text-gray-900">{formatDate(project.createdAt)}</span>
              </div>
              {project.deadline && (
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-gray-500">Target Deadline</span>
                  <span className="font-medium text-gray-900">{formatDate(project.deadline)}</span>
                </div>
              )}
              <div className="flex items-center justify-between px-4 py-3 gap-3">
                <span className="text-gray-500 shrink-0">Client Identity</span>
                <span className="font-medium text-gray-900 text-right truncate">
                  {project.client?.companyVisibility === 'confidential'
                    ? `${project.client?.displayName || 'Client'} (Confidential)`
                    : project.client?.companyName || project.client?.displayName || 'Individual Client'}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-gray-500">Project ID</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(String(project.id));
                    toast.success('Project ID copied');
                  }}
                  className="inline-flex items-center gap-1.5 font-medium text-gray-900 hover:text-emerald-600 cursor-pointer"
                >
                  #{project.id} <Copy className="w-3.5 h-3.5 text-gray-400" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

            <ProposalListSection
              layoutId="project-detail-tabs"
              activeTab={activeTab}
              onTabChange={setActiveTab}
              proposals={proposals}
              shortlistedCount={shortlistedProposals.length}
              busyId={busyId}
              onToggleShortlist={handleToggleShortlist}
              onRespond={handleRespond}
              onMessage={handleMessage}
              onHireAndPay={openHireAndPayForProposal}
              onGoToPayment={() => openPaymentForContractOrMilestone(null)}
              onViewProfile={setProfileProp}
            />
          </motion.div>
        )}

        {activeStep === 'proposals' && (
          <motion.div
            key="step-proposals"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <ProposalListSection
              layoutId="project-detail-tabs-review"
              activeTab={activeTab}
              onTabChange={setActiveTab}
              proposals={proposals}
              shortlistedCount={shortlistedProposals.length}
              busyId={busyId}
              onToggleShortlist={handleToggleShortlist}
              onRespond={handleRespond}
              onMessage={handleMessage}
              onHireAndPay={openHireAndPayForProposal}
              onGoToPayment={() => openPaymentForContractOrMilestone(null)}
              onViewProfile={setProfileProp}
            />
          </motion.div>
        )}

        {activeStep === 'hire_payment' && (
          <motion.div
            key="step-hire-payment"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="space-y-6"
          >
            {/* Financial Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
                <p className="text-[12.5px] text-gray-500">Agreed Contract Value</p>
                <p className="text-[24px] font-medium text-gray-900 mt-1 tabular-nums">
                  ${totalAgreedValue.toLocaleString()}
                </p>
              </div>
              <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
                <p className="text-[12.5px] text-gray-500">Total Paid Out</p>
                <p className="text-[24px] font-medium text-emerald-700 mt-1 tabular-nums">
                  ${totalPaidValue.toLocaleString()}
                </p>
              </div>
              <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
                <p className="text-[12.5px] text-gray-500">Remaining Balance</p>
                <p className={`text-[24px] font-medium mt-1 tabular-nums ${remainingBalance === 0 && hasContract ? 'text-emerald-700' : 'text-gray-900'}`}>
                  ${remainingBalance.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Animated Receipt Banner after Payment */}
            <AnimatePresence>
              {lastReceipt && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[15px] font-medium text-gray-900">
                        Payment Confirmed — ${Number(lastReceipt.amount || 0).toLocaleString()}
                      </p>
                      <p className="text-[12.5px] text-gray-600 mt-0.5">
                        Transaction <span className="font-medium text-gray-900">{lastReceipt.transactionId}</span> • Paid via{' '}
                        <span className="uppercase font-medium">{lastReceipt.provider}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveStep('milestones_contract')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-[12.5px] font-medium hover:bg-emerald-700 cursor-pointer"
                    >
                      Continue to Milestones & Contract
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 Cols: Interactive Payment Checkout */}
              <div className="lg:col-span-7 bg-white border border-gray-200/80 rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                  <div>
                    <h2 className="text-[17px] font-medium text-gray-900 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-600" />
                      {projectContracts.length === 0 ? 'Hire Freelancer & Make Payment' : 'Send Contract / Milestone Payment'}
                    </h2>
                    <p className="text-[12.5px] text-gray-500 mt-0.5">
                      {projectContracts.length === 0
                        ? 'Select a freelancer bid below to hire and process payment in one seamless step.'
                        : 'Pay a queued milestone or send a direct contract payment anytime.'}
                    </p>
                  </div>
                  {projectContracts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveStep('milestones_contract')}
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-emerald-600 hover:text-emerald-700 cursor-pointer"
                    >
                      Milestones & Contract
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {projectContracts.length === 0 && proposals.length === 0 ? (
                  <div className="bg-[#F5F7F8] border border-gray-200/80 rounded-xl p-8 text-center space-y-3">
                    <p className="text-[14.5px] font-medium text-gray-900">No freelancer proposals yet</p>
                    <p className="text-[13px] text-gray-500">
                      Once a freelancer submits a proposal on this project, you can hire and pay directly here.
                    </p>
                    <Link
                      href="/client/find-freelancers"
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700"
                    >
                      Invite Talent
                    </Link>
                  </div>
                ) : projectContracts.length === 0 && pendingProposalsList.length === 0 ? (
                  <div className="bg-[#F5F7F8] border border-gray-200/80 rounded-xl p-6 text-center space-y-3">
                    <p className="text-[14px] font-medium text-gray-900">No pending proposals available to hire</p>
                    <button
                      type="button"
                      onClick={() => setActiveStep('proposals')}
                      className="px-4 py-2 rounded-full bg-white border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      Back to Review Proposals
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleCheckoutPay} className="space-y-5">
                    {/* Case A: Candidate selector when not yet hired */}
                    {projectContracts.length === 0 && (
                      <div className="space-y-2">
                        <label className="block text-[12px] font-medium text-gray-500">
                          1. Select Candidate to Hire
                        </label>
                        <div className="space-y-2">
                          {pendingProposalsList.map((prop) => {
                            const selected = String(prop.id) === String(checkout.proposalId);
                            return (
                              <button
                                key={prop.id}
                                type="button"
                                onClick={() =>
                                  setCheckout((prev) => ({
                                    ...prev,
                                    mode: 'proposal',
                                    proposalId: String(prop.id),
                                    title: `Initial Payment — ${project.title}`,
                                    amount: String(prop.proposedPrice || ''),
                                  }))
                                }
                                className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-emerald-50/70 border-emerald-500'
                                    : 'bg-[#F5F7F8] border-gray-200/80 hover:border-gray-300'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                    selected ? 'border-emerald-600 bg-emerald-600' : 'border-gray-300 bg-white'
                                  }`}>
                                    {selected && <Check className="w-2.5 h-2.5 text-white" />}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-[13.5px] font-medium text-gray-900 truncate">
                                      {prop.freelancerName}
                                      {prop.isShortlisted ? ' · Shortlisted' : ''}
                                    </p>
                                    <p className="text-[12px] text-gray-500 truncate">
                                      {prop.freelancerTitle || 'Specialist'} • {prop.estimatedDelivery || 'Standard'}
                                    </p>
                                  </div>
                                </div>
                                <span className="text-[14px] font-medium text-gray-900 shrink-0">
                                  ${Number(prop.proposedPrice || 0).toLocaleString()}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Case B: Contract & Milestone Target selector when hired */}
                    {projectContracts.length > 0 && (
                      <div className="space-y-3">
                        {projectContracts.length > 1 && (
                          <div>
                            <label className="block text-[12px] font-medium text-gray-500 mb-1">
                              Contract Recipient
                            </label>
                            <select
                              value={checkout.contractId}
                              onChange={(e) =>
                                setCheckout((p) => ({ ...p, contractId: e.target.value }))
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-500"
                            >
                              {projectContracts.map((c) => (
                                <option key={c.id} value={String(c.id)}>
                                  Contract #{c.id} — {c.freelancerName}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <label className="block text-[12px] font-medium text-gray-500">
                            What are you paying for?
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {unpaidMilestones.map((ms) => {
                              const activeMs =
                                checkout.mode === 'milestone' && String(checkout.milestoneId) === String(ms.id);
                              return (
                                <button
                                  key={ms.id}
                                  type="button"
                                  onClick={() =>
                                    setCheckout((prev) => ({
                                      ...prev,
                                      mode: 'milestone',
                                      contractId: String(ms.contractId),
                                      milestoneId: String(ms.id),
                                      title: ms.title || '',
                                      amount: String(ms.amount || ''),
                                    }))
                                  }
                                  className={`px-3.5 py-2 rounded-xl border text-[12.5px] font-medium transition-colors cursor-pointer ${
                                    activeMs
                                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                                      : 'bg-[#F5F7F8] border-gray-200/80 text-gray-700 hover:border-gray-300'
                                  }`}
                                >
                                  {ms.title} (${Number(ms.amount || 0).toLocaleString()})
                                </button>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() =>
                                setCheckout((prev) => ({
                                  ...prev,
                                  mode: 'custom',
                                  milestoneId: '',
                                  contractId: prev.contractId || String(projectContracts[0]?.id || ''),
                                  title: `Direct Payment — ${project.title}`,
                                  amount: remainingBalance > 0 ? String(remainingBalance) : '',
                                }))
                              }
                              className={`px-3.5 py-2 rounded-xl border text-[12.5px] font-medium transition-colors cursor-pointer ${
                                checkout.mode === 'custom'
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                                  : 'bg-[#F5F7F8] border-gray-200/80 text-gray-700 hover:border-gray-300'
                              }`}
                            >
                              + Custom / Direct Payment
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Payment Amount & Label */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[12px] font-medium text-gray-500 mb-1">
                          Payment Label
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g., Full Delivery Payment or Milestone 1"
                          value={checkout.title}
                          onChange={(e) => setCheckout((p) => ({ ...p, title: e.target.value }))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[12px] font-medium text-gray-500 mb-1">
                          Amount (USD)
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          required
                          placeholder="50"
                          value={checkout.amount}
                          onChange={(e) => setCheckout((p) => ({ ...p, amount: e.target.value }))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    {/* Checkout Summary & Pay CTA */}
                    <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-2 text-[13px]">
                      <div className="flex items-center justify-between text-gray-600">
                        <span>Payment Subtotal</span>
                        <span>${Number(checkout.amount || 0).toLocaleString()} USD</span>
                      </div>
                      <div className="flex items-center justify-between text-gray-600">
                        <span>Marketplace Escrow Protection</span>
                        <span className="text-emerald-700 font-medium">$0.00</span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-gray-200/80 text-[15px] font-medium text-gray-900">
                        <span>Total Due Now</span>
                        <span>${Number(checkout.amount || 0).toLocaleString()} USD</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {projectContracts.length === 0 && checkout.proposalId ? (
                        <button
                          type="button"
                          disabled={busyId === `resp-${checkout.proposalId}`}
                          onClick={() => handleRespond(Number(checkout.proposalId), 'accepted')}
                          className="px-4 py-2.5 rounded-full bg-white border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
                        >
                          Hire First, Pay Later
                        </button>
                      ) : (
                        <span className="text-[12px] text-gray-500 inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          Secure payment via Razorpay
                        </span>
                      )}

                      <button
                        type="submit"
                        disabled={busyId === 'checkout-pay' || !checkout.amount || Number(checkout.amount) <= 0}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-emerald-600 text-white text-[13.5px] font-medium hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <CreditCard className="w-4 h-4" />
                        {busyId === 'checkout-pay'
                          ? 'Processing Payment...'
                          : projectContracts.length === 0
                          ? `Confirm Hire & Pay $${Number(checkout.amount || 0).toLocaleString()}`
                          : `Pay $${Number(checkout.amount || 0).toLocaleString()} Now`}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Right 5 Cols: Contracted Freelancer & Payment Ledger */}
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-medium text-gray-900">Hired Freelancer</h3>
                    <span className="text-[12px] text-gray-500">
                      {projectContracts.length} contract{projectContracts.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {projectContracts.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-500">
                      Select a candidate on the left to establish an active contract and send payment.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {projectContracts.map((contract) => {
                        const pct =
                          Number(contract.agreedAmount) > 0
                            ? Math.min(100, Math.round((Number(contract.paidValue || 0) / Number(contract.agreedAmount)) * 100))
                            : 0;
                        return (
                          <div
                            key={contract.id}
                            className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[13px] font-medium text-emerald-700 shrink-0 overflow-hidden">
                                  {contract.freelancerAvatar ? (
                                    <img
                                      src={contract.freelancerAvatar}
                                      alt={contract.freelancerName || 'Freelancer'}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    (contract.freelancerName || 'F').charAt(0).toUpperCase()
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[14px] font-medium text-gray-900 truncate">
                                    {contract.freelancerName || 'Freelancer'}
                                  </p>
                                  <p className="text-[12px] text-gray-500 truncate">
                                    {contract.freelancerTitle || 'Contracted Specialist'}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium capitalize shrink-0 ${
                                  contract.status === 'completed'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-sky-50 text-sky-700'
                                }`}
                              >
                                {contract.status}
                              </span>
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between text-[12px] text-gray-500">
                                <span>${Number(contract.paidValue || 0).toLocaleString()} paid</span>
                                <span>${Number(contract.agreedAmount || 0).toLocaleString()} agreed</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-gray-200/80 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-600 rounded-full transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4">
                  <h3 className="text-[16px] font-medium text-gray-900">
                    Payment History ({projectPayments.length})
                  </h3>

                  {projectPayments.length === 0 ? (
                    <div className="bg-[#F5F7F8] border border-gray-200/80 rounded-xl p-5 text-center text-[13px] text-gray-500">
                      No transactions recorded yet for this project.
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {projectPayments.map((pay) => (
                        <div key={pay.id} className="py-3 flex items-center justify-between gap-3 text-[13px]">
                          <div className="min-w-0">
                            <p className="font-medium text-gray-900 truncate">
                              {pay.milestoneTitle || 'Project payment'}
                            </p>
                            <p className="text-[11.5px] text-gray-500 truncate">
                              <span className="uppercase">{pay.provider || 'escrow'}</span> • {pay.transactionId} •{' '}
                              {formatDate(pay.createdAt)}
                            </p>
                          </div>
                          <span className="font-medium text-emerald-700 shrink-0 tabular-nums">
                            +${Number(pay.amount || 0).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeStep === 'milestones_contract' && (
          <motion.div
            key="step-milestones"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="space-y-6"
          >
            {projectContracts.length === 0 ? (
              <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-3">
                <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
                  <FileCheck2 className="w-5 h-5 text-gray-500" />
                </div>
                <p className="text-[15px] font-medium text-gray-900">No active contract for this project yet</p>
                <p className="text-[13px] text-gray-500 max-w-md mx-auto">
                  Review and hire a freelancer first to unlock contract milestones and payout releases.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveStep('hire_payment')}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700 cursor-pointer"
                >
                  Go to Hire & Payment
                </button>
              </div>
            ) : (
              <>
                <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[17px] font-medium text-gray-900">Active Contracts & Deliverables</h2>
                      <p className="text-[13px] text-gray-500 mt-0.5">
                        Create deliverables, pay milestones via checkout, and finalize contracts.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveStep('hire_payment')}
                        className="px-4 py-2 rounded-full bg-white border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                      >
                        Payment Checkout
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveStep('completed')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-[12.5px] font-medium hover:bg-emerald-700 cursor-pointer"
                      >
                        Completion View
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {projectContracts.map((contract) => (
                      <div
                        key={contract.id}
                        className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[14.5px] font-medium text-gray-900">
                              Contract #{contract.id} — {contract.freelancerName || 'Freelancer'}
                            </p>
                            <p className="text-[12.5px] text-gray-500 mt-0.5">
                              Agreed ${Number(contract.agreedAmount || 0).toLocaleString()} • Paid $
                              {Number(contract.paidValue || 0).toLocaleString()} ({contract.paidMilestoneCount || 0}/
                              {contract.milestoneCount || 0} milestones)
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium capitalize ${
                              contract.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-sky-50 text-sky-700'
                            }`}
                          >
                            {contract.status}
                          </span>
                        </div>

                        {contract.status === 'active' && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={busyId === `complete-contract-${contract.id}`}
                              onClick={() => handleCompleteContract(contract.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:border-emerald-300 hover:text-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Complete Contract
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleCreateMilestone}
                  className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4"
                >
                  <h3 className="text-[16px] font-medium text-gray-900 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-600" />
                    Add Contract Milestone
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    {projectContracts.length > 1 && (
                      <div>
                        <label className="block text-[12px] text-gray-500 mb-1">Contract</label>
                        <select
                          value={milestoneForm.contractId}
                          onChange={(e) => setMilestoneForm((p) => ({ ...p, contractId: e.target.value }))}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-500"
                        >
                          {projectContracts.map((c) => (
                            <option key={c.id} value={String(c.id)}>
                              #{c.id} {c.freelancerName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="sm:col-span-2">
                      <label className="block text-[12px] text-gray-500 mb-1">Milestone Title</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g., API Integration & Testing"
                        value={milestoneForm.title}
                        onChange={(e) => setMilestoneForm((p) => ({ ...p, title: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] text-gray-500 mb-1">Amount (USD)</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        placeholder="250"
                        value={milestoneForm.amount}
                        onChange={(e) => setMilestoneForm((p) => ({ ...p, amount: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="sm:col-span-1 flex items-end">
                      <button
                        type="submit"
                        disabled={busyId === 'create-milestone'}
                        className="w-full px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {busyId === 'create-milestone' ? 'Adding...' : 'Add Milestone'}
                      </button>
                    </div>
                  </div>
                </form>

                <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4">
                  <h3 className="text-[16px] font-medium text-gray-900">
                    Project Milestones ({projectMilestones.length})
                  </h3>

                  {projectMilestones.length === 0 ? (
                    <div className="bg-[#F5F7F8] border border-gray-200/80 rounded-xl p-6 text-center text-[13px] text-gray-500">
                      No milestones created yet. Add your first deliverable above or send a payment directly from Hire & Payment.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {projectMilestones.map((ms) => {
                        const isPaid = ms.status === 'paid';
                        return (
                          <div
                            key={ms.id}
                            className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-white border border-gray-200/80"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2">
                                <p className="text-[14.5px] font-medium text-gray-900">{ms.title}</p>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium capitalize ${
                                    isPaid
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : ms.status === 'submitted'
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-gray-100 text-gray-700'
                                  }`}
                                >
                                  {ms.status}
                                </span>
                              </div>
                              <p className="text-[12.5px] text-gray-500">
                                {ms.freelancerName || 'Freelancer'} • Contract #{ms.contractId}
                                {ms.description ? ` — ${ms.description}` : ''}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[14px] font-medium text-gray-900 mr-1">
                                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                                {Number(ms.amount || 0).toLocaleString()}
                              </span>

                              {!isPaid && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openPaymentForContractOrMilestone(ms)}
                                    className="px-3.5 py-1.5 rounded-full bg-white border border-gray-200/80 text-[12px] font-medium text-gray-700 hover:border-emerald-300 hover:text-emerald-700 transition-colors cursor-pointer"
                                  >
                                    Pay via Checkout
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === `approve-ms-${ms.id}`}
                                    onClick={() => handleApproveMilestone(ms.id)}
                                    className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-[12.5px] font-medium hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    {busyId === `approve-ms-${ms.id}` ? 'Releasing...' : 'Release Payout'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === `del-ms-${ms.id}`}
                                    onClick={() => handleDeleteMilestone(ms.id)}
                                    aria-label="Remove unpaid milestone"
                                    className="w-8 h-8 rounded-full border border-gray-200/80 bg-white flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.div>
        )}

        {activeStep === 'completed' && (
          <motion.div
            key="step-completed"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 pb-6">
              <div className="space-y-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium ${
                    project.status === 'completed'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-[#F5F7F8] text-gray-700 border border-gray-200/80'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {project.status === 'completed' ? 'Project Completed' : 'Ready to Finalize'}
                </span>
                <h2 className="text-[20px] font-medium text-gray-900">{project.title}</h2>
                <p className="text-[13px] text-gray-500">
                  Review hiring milestones and close out this project once deliverables are verified.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {project.status === 'completed' ? (
                  <button
                    type="button"
                    disabled={busyId === 'status'}
                    onClick={() => handleStatusChange('open')}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white border border-gray-200/80 text-[13px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reopen Project
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === 'status'}
                    onClick={() => handleStatusChange('completed')}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 text-white text-[13px] font-medium hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Mark Project Completed
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Project Posted', done: true, detail: `#${project.id} published` },
                {
                  label: 'Proposals Reviewed',
                  done: hasProposals,
                  detail: `${proposals.length} received`,
                },
                {
                  label: 'Freelancer Hired',
                  done: hasContract,
                  detail: hasContract ? `${projectContracts.length} contract(s)` : 'Awaiting hire',
                },
                {
                  label: 'Payments Settled',
                  done: totalPaidValue > 0 && remainingBalance === 0,
                  detail: `$${totalPaidValue.toLocaleString()} paid (${projectPayments.length} payouts)`,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-gray-900">{item.label}</span>
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${item.done ? 'text-emerald-600' : 'text-gray-300'}`}
                    />
                  </div>
                  <p className="text-[12.5px] text-gray-500">{item.detail}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Freelancer Profile Slide-Over Drawer */}
      <AnimatePresence>
        {profileProp && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setProfileProp(null)}
              className="fixed inset-0 bg-black/25"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-full max-w-md bg-white border-l border-gray-200/80 h-full overflow-y-auto p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-full border border-gray-200/80 bg-[#F5F7F8] overflow-hidden shrink-0 flex items-center justify-center">
                      {profileProp.freelancerAvatar ? (
                        <img
                          src={profileProp.freelancerAvatar}
                          alt={profileProp.freelancerName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[16px] font-medium text-emerald-700">
                          {(profileProp.freelancerName || 'F').charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[17px] font-medium text-gray-900 truncate">
                          {profileProp.freelancerName}
                        </h3>
                        {profileProp.freelancerVerified && (
                          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-[13px] text-gray-500 truncate">
                        {profileProp.freelancerTitle || 'Independent Specialist'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium text-white ${getRatingPillClass(
                            profileProp.freelancerRating
                          )}`}
                        >
                          <Star className="w-2.5 h-2.5 fill-current" />
                          {profileProp.freelancerRating != null
                            ? `${Number(profileProp.freelancerRating).toFixed(1)} (${profileProp.freelancerReviewCount})`
                            : 'New'}
                        </span>
                        {profileProp.freelancerLocation && (
                          <span className="text-[12px] text-gray-500">{profileProp.freelancerLocation}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileProp(null)}
                    aria-label="Close profile drawer"
                    className="w-8 h-8 rounded-full border border-gray-200/80 flex items-center justify-center text-gray-500 hover:bg-gray-50 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F5F7F8] border border-gray-200/80">
                    <p className="text-[11px] text-gray-500">Experience</p>
                    <p className="text-[14px] font-medium text-gray-900 mt-0.5">
                      {profileProp.freelancerExperienceYears != null
                        ? `${profileProp.freelancerExperienceYears} yrs`
                        : '—'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F7F8] border border-gray-200/80">
                    <p className="text-[11px] text-gray-500">Projects</p>
                    <p className="text-[14px] font-medium text-gray-900 mt-0.5">
                      {profileProp.freelancerProjectsCount ?? 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F7F8] border border-gray-200/80">
                    <p className="text-[11px] text-gray-500">Rate</p>
                    <p className="text-[14px] font-medium text-gray-900 mt-0.5">
                      {profileProp.freelancerHourlyRate ? `$${profileProp.freelancerHourlyRate}/hr` : 'Flexible'}
                    </p>
                  </div>
                </div>

                {profileProp.freelancerBio && (
                  <div className="space-y-1.5">
                    <p className="text-[12px] font-medium text-gray-500">About</p>
                    <p className="text-[13.5px] text-gray-700 leading-relaxed whitespace-pre-line">
                      {profileProp.freelancerBio}
                    </p>
                  </div>
                )}

                {profileProp.freelancerSkills?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[12px] font-medium text-gray-500">Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {profileProp.freelancerSkills.map((sk) => (
                        <span
                          key={sk}
                          className="px-2.5 py-1 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] text-gray-700"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(profileProp.freelancerPortfolioUrl ||
                  profileProp.freelancerGithubUrl ||
                  profileProp.freelancerLinkedinUrl) && (
                  <div className="space-y-2">
                    <p className="text-[12px] font-medium text-gray-500">Links</p>
                    <div className="space-y-2">
                      {profileProp.freelancerPortfolioUrl && (
                        <a
                          href={profileProp.freelancerPortfolioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-700 hover:text-emerald-700"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Globe className="w-4 h-4 text-gray-400" />
                            Portfolio
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                        </a>
                      )}
                      {profileProp.freelancerGithubUrl && (
                        <a
                          href={profileProp.freelancerGithubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-700 hover:text-emerald-700"
                        >
                          <span>GitHub</span>
                          <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                        </a>
                      )}
                      {profileProp.freelancerLinkedinUrl && (
                        <a
                          href={profileProp.freelancerLinkedinUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-700 hover:text-emerald-700"
                        >
                          <span>LinkedIn</span>
                          <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-gray-200/80 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    handleMessage(profileProp);
                    setProfileProp(null);
                  }}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-gray-200/80 text-[13px] font-medium text-gray-800 hover:bg-gray-50 cursor-pointer"
                >
                  Message
                </button>
                {profileProp.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = profileProp;
                      setProfileProp(null);
                      openHireAndPayForProposal(chosen);
                    }}
                    className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium cursor-pointer"
                  >
                    Hire (${Number(profileProp.proposedPrice || 0).toLocaleString()})
                  </button>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
