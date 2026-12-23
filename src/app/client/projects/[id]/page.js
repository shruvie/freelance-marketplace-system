'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import UnderlineTabs from '@/components/UnderlineTabs';
import DirectChat from '@/components/workflow/DirectChat';
import ProjectOverviewCard from '@/components/workflow/ProjectOverviewCard';
import WorkflowStepper from '@/components/workflow/WorkflowStepper';
import ProjectContractMilestonesView from '@/components/workflow/ProjectContractMilestonesView';
import ProjectCompletedView from '@/components/workflow/ProjectCompletedView';
import {
  ArrowLeft,
  Star,
  CheckCircle2,
  RotateCcw,
  Archive,
  ExternalLink,
  Clock,
  Inbox,
  ShieldCheck,
  MessageSquare,
  XCircle,
  Bookmark,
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
  { id: 'proposals', label: 'Review proposals & hire' },
  { id: 'milestones_contract', label: 'Contract & milestones' },
  { id: 'completed', label: 'Completed' },
];

const STATUS_STYLE = {
  open: { label: 'Open', cls: 'bg-sky-50 text-sky-600' },
  in_progress: { label: 'In progress', cls: 'bg-amber-50 text-amber-600' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-red-50 text-red-600' },
};

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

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
            ₹{Number(prop.proposedPrice || 0).toLocaleString()}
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
  // null = follow the project's current stage; set when the client picks an unlocked tab
  const [selectedStep, setSelectedStep] = useState(null);
  // null = default tab (Shortlisted when anyone is shortlisted, otherwise all proposals)
  const [tabChoice, setActiveTab] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [milestoneForm, setMilestoneForm] = useState({
    contractId: '',
    title: '',
    amount: '',
    description: '',
  });
  const [profileProp, setProfileProp] = useState(null);
  const [chatPartner, setChatPartner] = useState(null);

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
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load project details', { id: 'load-project-detail-err' });
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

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
    if (!prop?.id) return;
    handleRespond(prop.id, 'accepted');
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
          ? 'Candidate hired! Review contract & milestones below.'
          : 'Proposal declined.'
      );
      await loadDetail(true);
      if (action === 'accepted') {
        setSelectedStep('milestones_contract');
      }
    } catch (err) {
      toast.error(err.message || 'Unable to process proposal');
    } finally {
      setBusyId(null);
    }
  };

  // Opens the full project chat (same as Messages: offers, propose terms, attachments) in a drawer.
  const handleMessage = (prop) => {
    if (!prop?.freelancerId) return;
    setChatPartner({
      partnerId: prop.freelancerId,
      partnerName: prop.freelancerName,
      partnerTitle: prop.freelancerTitle,
      partnerAvatar: prop.freelancerAvatar,
      partnerRole: 'freelancer',
      projectId,
      projectTitle: project?.title,
      proposalId:
        prop.id ??
        proposals.find((p) => String(p.freelancerId) === String(prop.freelancerId))?.id ??
        null,
    });
  };

  if (loading) {
    return (
      <SkeletonRegion label="Loading project"><DetailSkeleton /></SkeletonRegion>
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

  const shortlistedProposals = proposals.filter((p) => p.isShortlisted);
  const activeTab = tabChoice ?? (shortlistedProposals.length > 0 ? 'shortlist' : 'proposals');
  const displayedProposals = activeTab === 'shortlist' ? shortlistedProposals : proposals;

  // An offer counts as accepted once a (non-cancelled) contract exists or a proposal was hired.
  const liveContracts = projectContracts.filter(
    (c) => !['cancelled', 'rejected', 'terminated'].includes(String(c.status || '').toLowerCase())
  );
  const hasContract = liveContracts.length > 0 || proposals.some((p) => p.status === 'accepted');
  // Completion only counts after hiring — a project manually marked "completed" without a
  // contract must not unlock the later stages.
  const isProjectCompleted =
    hasContract &&
    (project.status === 'completed' ||
      (liveContracts.length > 0 && liveContracts.every((c) => c.status === 'completed')));

  // Stage the project is currently in. Details is done once the project is posted;
  // proposals is done once an offer is accepted (contract exists); contract & milestones
  // is done once the project is completed.
  const currentStepIndex = isProjectCompleted ? 3 : hasContract ? 2 : 1;
  const activeStep =
    selectedStep && WORKFLOW_STEPS.findIndex((s) => s.id === selectedStep) <= currentStepIndex
      ? selectedStep
      : WORKFLOW_STEPS[currentStepIndex].id;

  const totalAgreedValue = projectContracts.reduce((sum, c) => sum + Number(c.agreedAmount || 0), 0);
  const totalPaidValue = projectPayments
    .filter((p) => p.status === 'completed' || p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const remainingBalance = Math.max(0, totalAgreedValue - totalPaidValue);

  return (
    <div className="space-y-5 pb-10">
      <WorkflowStepper
        steps={WORKFLOW_STEPS}
        currentIndex={currentStepIndex}
        activeId={activeStep}
        finished={isProjectCompleted}
        onSelect={setSelectedStep}
      />

      {/* Top Quick Actions */}
      {activeStep !== 'proposals' && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {hasContract && !isProjectCompleted && (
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
            <ProjectOverviewCard
              project={project}
              highlight={{
                label: 'Proposals',
                value: `${proposals.length} received (${shortlistedProposals.length} shortlisted)`,
              }}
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
              onGoToPayment={() => setSelectedStep('milestones_contract')}
              onViewProfile={setProfileProp}
            />
          </motion.div>
        )}

        {activeStep === 'milestones_contract' && (
          <motion.div
            key="step-milestones"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <ProjectContractMilestonesView
              projectId={project.id}
              projectContracts={projectContracts}
              legacyMilestones={projectMilestones}
              legacyPayments={projectPayments}
              onGoToReviewProposals={() => setSelectedStep('proposals')}
              onRefreshParent={() => loadDetail(true)}
            />
          </motion.div>
        )}

        {activeStep === 'completed' && (
          <motion.div
            key="step-completed"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <ProjectCompletedView
              project={project}
              proposals={proposals}
              projectContracts={projectContracts}
              projectMilestones={projectMilestones}
              projectPayments={projectPayments}
              busyId={busyId}
              onMarkCompleted={() => handleStatusChange('completed')}
              onMessageFreelancer={(fl) =>
                handleMessage({
                  id: null,
                  freelancerId: fl.id,
                  freelancerName: fl.name,
                  freelancerTitle: fl.title,
                  freelancerAvatar: fl.avatar,
                })
              }
              onRefreshParent={() => loadDetail(true)}
            />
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
                      {profileProp.freelancerHourlyRate ? `₹${profileProp.freelancerHourlyRate}/hr` : 'Flexible'}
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
                    Hire (₹{Number(profileProp.proposedPrice || 0).toLocaleString()})
                  </button>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Project chat drawer — same chat as the Messages page. Slides in like the profile drawer;
          framer-motion drops the transform once x settles at 0, so the offer/propose sidebars
          (position: fixed) opened from inside it still cover the whole screen. */}
      <AnimatePresence>
        {chatPartner && user && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setChatPartner(null)}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="relative z-10 h-full w-full max-w-[640px] bg-white border-l border-gray-200/80 shadow-2xl flex flex-col pt-5 overflow-hidden"
            >
              <DirectChat
                key={`${chatPartner.partnerId}:${chatPartner.proposalId || ''}`}
                className="h-full min-h-0 flex-1"
                user={user}
                partner={chatPartner}
                rolePrefix="client"
                backHiddenClass=""
                onBack={() => setChatPartner(null)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
