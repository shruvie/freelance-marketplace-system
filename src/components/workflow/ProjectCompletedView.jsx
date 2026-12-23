'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Pencil,
  Star,
  User,
} from 'lucide-react';
import { api } from '@/lib/api';
import ContractViewModal from '@/components/workflow/ContractViewModal';
import toast from 'react-hot-toast';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatBudget = (p) =>
  p?.budgetType === 'hourly' && p?.hourlyMin && p?.hourlyMax
    ? `₹${p.hourlyMin}–₹${p.hourlyMax}/hr`
    : p?.budget
    ? `₹${Number(p.budget).toLocaleString()}`
    : 'Custom budget';

const RATING_LABELS = {
  1: 'Needs improvement',
  2: 'Below expectations',
  3: 'Good collaboration',
  4: 'Very good work',
  5: 'Exceptional delivery',
};

export default function ProjectCompletedView({
  project,
  proposals = [],
  projectContracts = [],
  projectMilestones = [],
  projectPayments = [],
  busyId = null,
  onMarkCompleted,
  onMessageFreelancer,
  onRefreshParent,
}) {
  const acceptedProposal = proposals.find((p) => p.status === 'accepted') || null;
  const [selectedContractId, setSelectedContractId] = useState(
    projectContracts[0]?.id ? String(projectContracts[0].id) : ''
  );
  const [showContractModal, setShowContractModal] = useState(false);

  const activeContract =
    projectContracts.find((c) => String(c.id) === String(selectedContractId)) ||
    projectContracts[0] ||
    null;

  const [savedReview, setSavedReview] = useState(activeContract?.clientReview || null);
  const [isEditingReview, setIsEditingReview] = useState(!activeContract?.clientReview);
  const [rating, setRating] = useState(activeContract?.clientReview?.rating || 5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState(activeContract?.clientReview?.comment || '');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    const rev = activeContract?.clientReview || null;
    setSavedReview(rev);
    setIsEditingReview(!rev);
    setRating(rev?.rating || 5);
    setComment(rev?.comment || '');
  }, [activeContract?.id, activeContract?.clientReview]);

  useEffect(() => {
    if (!activeContract?.id || activeContract?.clientReview) return;
    let cancelled = false;
    api.contracts
      .getReview(activeContract.id)
      .then((res) => {
        if (cancelled) return;
        if (res?.review) {
          setSavedReview(res.review);
          setIsEditingReview(false);
          setRating(res.review.rating || 5);
          setComment(res.review.comment || '');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeContract?.id, activeContract?.clientReview]);

  const freelancer = activeContract
    ? {
        id: activeContract.freelancerId,
        name: activeContract.freelancerName || 'Freelancer',
        title: activeContract.freelancerTitle || 'Independent Specialist',
        email: activeContract.freelancerEmail || '',
        avatar: activeContract.freelancerAvatar || null,
      }
    : acceptedProposal
    ? {
        id: acceptedProposal.freelancerId,
        name: acceptedProposal.freelancerName || 'Freelancer',
        title: acceptedProposal.freelancerTitle || 'Independent Specialist',
        email: acceptedProposal.freelancerEmail || '',
        avatar: acceptedProposal.freelancerAvatar || null,
      }
    : null;

  const totalAgreedValue = projectContracts.reduce((sum, c) => sum + Number(c.agreedAmount || 0), 0);
  const totalPaidValue = projectPayments
    .filter((p) => p.status === 'completed' || p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const paidMilestoneCount = projectMilestones.filter(
    (m) => m.status === 'paid' || m.paymentStatus === 'confirmed'
  ).length;
  const isCompleted = project?.status === 'completed';

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!activeContract?.id || submittingReview) return;
    if (!rating || rating < 1 || rating > 5) {
      toast.error('Please select a star rating from 1 to 5');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await api.contracts.submitReview(activeContract.id, {
        rating,
        comment: comment.trim(),
      });
      setSavedReview(res.review);
      setIsEditingReview(false);
      toast.success(`Review submitted for ${freelancer?.name || 'freelancer'}!`);
      onRefreshParent?.();
    } catch (err) {
      toast.error(err.message || 'Could not submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const activeStarValue = hoverRating || rating;

  return (
    <div className="bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-8">
      {/* Completed Hero Header matching reference */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-5 min-w-0">
          <img
            src="/images/project-completed-badge.svg"
            alt="Project Completed"
            className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 select-none"
          />
          <div className="space-y-0.5 min-w-0">
            <p className="text-[13.5px] font-normal text-gray-800">
              {isCompleted ? 'Project Completed !' : 'Project Wrap-Up'}
            </p>
            <h2 className="text-[22px] sm:text-[26px] font-medium text-gray-900 tracking-tight break-words">
              {project?.title}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeContract?.id && (
            <button
              type="button"
              onClick={() => setShowContractModal(true)}
              className="px-4 py-2 rounded-full bg-[#F5F7F8] hover:bg-gray-200/80 text-[12.5px] font-medium text-gray-800 transition-colors cursor-pointer"
            >
              View Contract
            </button>
          )}
          {!isCompleted && onMarkCompleted && (
            <button
              type="button"
              disabled={busyId === 'status'}
              onClick={onMarkCompleted}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#2EA44F] hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {busyId === 'status' ? 'Completing...' : 'Mark Project Completed'}
            </button>
          )}
        </div>
      </div>

      {/* Main Two-Column Details + Freelancer & Review */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-6 border-t border-gray-200/80">
        {/* Left: Project Details */}
        <div className="lg:col-span-7 space-y-6 lg:pr-10 lg:border-r lg:border-gray-200/80">
          <div className="space-y-1">
            <h3 className="text-[17px] font-medium text-gray-900">Project Details</h3>
            <p className="text-[12.5px] text-gray-500">
              Summary of project scope, contract value, and completed payouts.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 space-y-0.5">
              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">Category</p>
              <p className="text-[13.5px] font-medium text-gray-900 truncate">
                {project?.category || 'General'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 space-y-0.5">
              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">Agreed Value</p>
              <p className="text-[13.5px] font-medium text-gray-900 tabular-nums">
                {totalAgreedValue > 0 ? `₹${totalAgreedValue.toLocaleString()}` : formatBudget(project)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 space-y-0.5">
              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">Total Paid</p>
              <p className="text-[13.5px] font-medium text-emerald-700 tabular-nums">
                ₹{totalPaidValue.toLocaleString()}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 space-y-0.5">
              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">Milestones</p>
              <p className="text-[13.5px] font-medium text-gray-900 tabular-nums">
                {paidMilestoneCount}/{projectMilestones.length || 0} paid
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 space-y-0.5">
              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">Posted On</p>
              <p className="text-[13.5px] font-medium text-gray-900 inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                {formatDate(project?.createdAt)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 space-y-0.5">
              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">Project ID</p>
              <p className="text-[13.5px] font-medium text-gray-900 tabular-nums">#{project?.id}</p>
            </div>
          </div>

          {project?.description && (
            <div className="space-y-1.5">
              <h4 className="text-[13px] font-medium text-gray-900">Scope &amp; Overview</h4>
              <p className="text-[13.5px] text-gray-600 leading-relaxed whitespace-pre-line">
                {project.description}
              </p>
            </div>
          )}

          {project?.skills?.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-[13px] font-medium text-gray-900">Skills</h4>
              <div className="flex flex-wrap gap-1.5">
                {project.skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 rounded-full bg-emerald-50/70 text-emerald-700 text-[12px] font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Freelancer Details + Leave Review */}
        <aside className="lg:col-span-5 space-y-6">
          {/* Freelancer Details */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[17px] font-medium text-gray-900">Freelancer Details</h3>
              {projectContracts.length > 1 && (
                <select
                  value={selectedContractId}
                  onChange={(e) => setSelectedContractId(e.target.value)}
                  className="px-3 py-1 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] font-medium text-gray-700 focus:outline-none"
                >
                  {projectContracts.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.freelancerName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {freelancer ? (
              <div className="p-4 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-white border border-gray-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                    {freelancer.avatar ? (
                      <img
                        src={freelancer.avatar}
                        alt={freelancer.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5 text-emerald-700" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[15px] font-medium text-gray-900 truncate">
                        {freelancer.name}
                      </p>
                      {activeContract?.status && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium capitalize shrink-0">
                          {activeContract.status}
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-gray-600 truncate">{freelancer.title}</p>
                    {freelancer.email && (
                      <p className="text-[11.5px] text-gray-400 truncate mt-0.5">{freelancer.email}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {freelancer.id && (
                    <Link
                      href={`/freelancers/${freelancer.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-gray-200/80 text-[12px] font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <span>View Profile</span>
                      <ExternalLink className="w-3 h-3 text-gray-400" />
                    </Link>
                  )}
                  {onMessageFreelancer && freelancer.id && (
                    <button
                      type="button"
                      onClick={() => onMessageFreelancer(freelancer)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-gray-200/80 text-[12px] font-medium text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Message</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-500">
                No freelancer hired on this project yet.
              </div>
            )}
          </div>

          {/* Client Review Prompt */}
          <div className="pt-6 border-t border-gray-200/80 space-y-3.5">
            <div>
              <h3 className="text-[16px] font-medium text-gray-900">
                {freelancer ? `Review ${freelancer.name}'s work` : 'Review Freelancer'}
              </h3>
              <p className="text-[12.5px] text-gray-500 mt-0.5">
                How was working with {freelancer?.name || 'your freelancer'} on this project? Leave a rating and feedback.
              </p>
            </div>

            {!activeContract ? (
              <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/70 text-[12.5px] text-gray-500">
                Accept a proposal and create a contract to submit a verified work review.
              </div>
            ) : savedReview && !isEditingReview ? (
              <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((starNum) => (
                      <Star
                        key={starNum}
                        className={`w-4 h-4 ${
                          starNum <= savedReview.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-gray-300'
                        }`}
                      />
                    ))}
                    <span className="ml-1.5 text-[12.5px] font-medium text-gray-900">
                      {savedReview.rating}.0 / 5
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingReview(true)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-gray-600 hover:text-gray-900 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                </div>

                {savedReview.comment ? (
                  <p className="text-[13px] text-gray-700 leading-relaxed whitespace-pre-line">
                    “{savedReview.comment}”
                  </p>
                ) : (
                  <p className="text-[12.5px] text-gray-500 italic">No written comment added.</p>
                )}

                {savedReview.createdAt && (
                  <p className="text-[11px] text-gray-400">
                    Submitted on {formatDate(savedReview.createdAt)}
                  </p>
                )}
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((starNum) => {
                      const filled = starNum <= activeStarValue;
                      return (
                        <button
                          key={starNum}
                          type="button"
                          onMouseEnter={() => setHoverRating(starNum)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setRating(starNum)}
                          aria-label={`Rate ${starNum} star${starNum > 1 ? 's' : ''}`}
                          className="p-1 rounded-md hover:scale-110 transition-transform cursor-pointer"
                        >
                          <Star
                            className={`w-6 h-6 transition-colors ${
                              filled
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-gray-300 hover:text-amber-300'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[12px] font-medium text-gray-600">
                    {RATING_LABELS[activeStarValue] || `${activeStarValue}/5`}
                  </span>
                </div>

                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={`Share how ${freelancer?.name || 'the freelancer'} performed on communication, quality, and deadlines...`}
                  className="w-full p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-600"
                />

                <div className="flex items-center justify-end gap-2">
                  {savedReview && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingReview(false);
                        setRating(savedReview.rating || 5);
                        setComment(savedReview.comment || '');
                      }}
                      className="px-4 py-2 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-gray-600 hover:bg-gray-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#0B0B0F] hover:bg-gray-800 text-white text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {submittingReview
                      ? 'Submitting...'
                      : savedReview
                      ? 'Update Review'
                      : 'Submit Review'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </aside>
      </div>

      {/* Contract Preview Popup */}
      <ContractViewModal
        isOpen={showContractModal}
        onClose={() => setShowContractModal(false)}
        contractId={activeContract?.id}
        contractHref={activeContract?.id ? `/client/contracts/${activeContract.id}` : null}
        onUpdated={() => onRefreshParent?.()}
      />
    </div>
  );
}
