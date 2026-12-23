'use client';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useRef, use } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Clock,
  Flag,
  Loader2,
  MapPin,
  MessageSquare,
  Paperclip,
  Send,
  ShieldCheck,
  Star,
  Users,
  X,
  Briefcase,
  Globe,
} from 'lucide-react';
import { api } from '@/lib/api';
import ClientIdentityBlock, { formatProjectBudget } from '@/components/ClientIdentityBlock';
import EligibilityNotice, { useEligibility } from '@/components/EligibilityNotice';
import toast from 'react-hot-toast';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

export default function ProjectDetailsPage({ params }) {
  const resolvedParams = use(params);
  const projectId = resolvedParams?.id;

  const [user, setUser] = useState(null);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  const [alreadyApplied, setAlreadyApplied] = useState(false);

  // Proposal form state
  const [showProposalForm, setShowProposalForm] = useState(false);
  const [proposalBid, setProposalBid] = useState('');
  const [proposalDelivery, setProposalDelivery] = useState('1 to 2 weeks');
  const [proposalCover, setProposalCover] = useState('');
  const [proposalSending, setProposalSending] = useState(false);
  const [proposalSuccess, setProposalSuccess] = useState(false);

  // Report modal state
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading or unclear scope');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSending, setReportSending] = useState(false);
  const [reportSent, setReportSent] = useState(false);

  // A refused submission (server-side suitability check) replaces the preview result,
  // so the requirements box always shows what the server said was missing.
  const [refusal, setRefusal] = useState(null);
  const [flashRequirements, setFlashRequirements] = useState(false);
  const requirementsRef = useRef(null);
  const showRequirements = () => {
    setFlashRequirements(true);
    requestAnimationFrame(() =>
      requirementsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    );
    setTimeout(() => setFlashRequirements(false), 1600);
  };

  // Rule-based suitability check, only for signed-in freelancers who have not applied yet.
  const isFreelancer = String(user?.role || '').toLowerCase() === 'freelancer';
  const eligibility = useEligibility(project?.id, isFreelancer && !alreadyApplied);
  const shownEligibility =
    refusal && project && refusal.projectId === project.id
      ? { status: 'done', result: refusal.result, eligible: false }
      : eligibility;
  const notEligible = shownEligibility.eligible === false;
  const mandatorySet = new Set((project?.mandatorySkills || []).map((s) => s.toLowerCase()));

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [me, proj] = await Promise.all([
          api.auth.me().catch(() => null),
          api.projects.getById(projectId),
        ]);
        setUser(me);
        setProject(proj);

        if (proj) {
          setProposalBid(proj.budget ? String(proj.budget) : '400');
          try {
            const saved = JSON.parse(localStorage.getItem('saved_projects') || '[]');
            setIsSaved(Array.isArray(saved) && saved.includes(proj.id));
          } catch (_) {}

          if (me?.id && me.role?.toLowerCase() === 'freelancer') {
            const openForMe = await api.projects.getAll({ freelancer_id: me.id }).catch(() => null);
            if (Array.isArray(openForMe) && !openForMe.some((p) => p.id === proj.id) && proj.status === 'open') {
              setAlreadyApplied(true);
            }
          }
        }
      } catch (err) {
        setError(err.message || 'Unable to load project details');
      } finally {
        setLoading(false);
      }
    }
    if (projectId) load();
  }, [projectId]);

  const toggleSave = () => {
    if (!project) return;
    try {
      const saved = JSON.parse(localStorage.getItem('saved_projects') || '[]');
      const next = saved.includes(project.id)
        ? saved.filter((x) => x !== project.id)
        : [...saved, project.id];
      localStorage.setItem('saved_projects', JSON.stringify(next));
      setIsSaved(next.includes(project.id));
      window.dispatchEvent(new Event('saved-items-updated'));
      toast.success(next.includes(project.id) ? 'Saved to bookmarks' : 'Removed from bookmarks');
    } catch (_) {}
  };

  const handleOpenProposal = () => {
    if (!project) return;
    if (notEligible) {
      showRequirements();
      return;
    }
    setProposalCover('');
    setProposalSuccess(false);
    setShowProposalForm(true);
  };

  const handleSubmitProposal = async (e) => {
    e.preventDefault();
    if (!project) return;
    setProposalSending(true);
    try {
      const activeUser = user || (await api.auth.me().catch(() => null));
      if (!activeUser?.id) {
        toast.error('Please sign in to submit a proposal');
        setProposalSending(false);
        return;
      }
      if (!user) setUser(activeUser);

      await api.projects.submitProposal(project.id, {
        proposed_price: parseFloat(proposalBid) || project.budget || 400,
        estimated_delivery: proposalDelivery,
        cover_letter: proposalCover,
        freelancer_id: activeUser.id,
      });
      setProposalSuccess(true);
      setAlreadyApplied(true);
      setProject((prev) =>
        prev ? { ...prev, proposalCount: (prev.proposalCount || 0) + 1 } : prev
      );
      toast.success('Proposal submitted successfully!');
    } catch (err) {
      if (err.suitability) {
        setRefusal({ projectId: project.id, result: err.suitability });
        setShowProposalForm(false);
        showRequirements();
        return;
      }
      toast.error(err.message || 'Failed to submit proposal');
    } finally {
      setProposalSending(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!project) return;
    setReportSending(true);
    try {
      await api.projects.report(project.id, {
        reporter_id: user?.id || null,
        reason: reportReason,
        details: reportDetails,
      });
      setReportSent(true);
      toast.success('Thank you. Your report has been submitted for safety review.');
      setTimeout(() => {
        setShowReportModal(false);
        setReportDetails('');
      }, 900);
    } catch (err) {
      toast.error(err.message || 'Could not submit report');
    } finally {
      setReportSending(false);
    }
  };

  const handleMessageClient = () => {
    if (!project?.client) return;
    const c = project.client;
    window.dispatchEvent(
      new CustomEvent('open-messaging-sidebar', {
        detail: {
          partner: {
            partnerId: c.id,
            partnerName: c.companyVisibility === 'public' && c.companyName ? c.companyName : c.displayName,
            partnerRole: 'client',
            partnerTitle: project.title,
            partnerAvatar: c.profileImage || null,
          },
        },
      })
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <SkeletonRegion label="Loading project" className="max-w-5xl mx-auto px-6 py-8"><DetailSkeleton /></SkeletonRegion>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-white">
        <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
          <h1 className="text-2xl font-medium text-gray-900">Project Unavailable</h1>
          <p className="text-sm text-gray-500">{error || 'This project could not be found.'}</p>
          <Link
            href="/freelancer/find-projects"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Find Projects
          </Link>
        </div>
      </div>
    );
  }

  const { primary: budgetText, secondary: budgetLabel } = formatProjectBudget(project);
  const client = project.client || {};
  const backHref = user?.role?.toLowerCase() === 'client' ? '/projects' : '/freelancer/find-projects';

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* Back Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Jobs
          </Link>
          <button
            onClick={() => {
              setReportSent(false);
              setShowReportModal(true);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" /> Report Project
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Column: Full Project Details */}
          <div className="lg:col-span-8 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className="bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-7"
            >
              {/* Header */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <span className="text-xs font-medium text-emerald-600 uppercase tracking-wider">
                    {project.category}
                  </span>
                  <span className="text-xs text-gray-400 font-medium">{project.posted}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-medium text-gray-900 leading-tight">
                  {project.title}
                </h1>
                <ClientIdentityBlock project={project} />
              </div>

              {/* Key Attributes Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-[#F5F7F8] rounded-2xl">
                <div>
                  <span className="text-xs text-gray-400 block font-medium">Budget</span>
                  <span className="text-base font-medium text-gray-900 block mt-0.5">{budgetText}</span>
                  <span className="text-[11px] text-gray-500">{budgetLabel}</span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block font-medium">Experience Level</span>
                  <span className="text-sm font-medium text-gray-900 block mt-1">
                    {project.experienceLevel || 'Not specified'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block font-medium">Est. Duration</span>
                  <span className="text-sm font-medium text-gray-900 block mt-1">
                    {project.estimatedDuration || 'Not specified'}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block font-medium">Proposals</span>
                  <span className="text-sm font-medium text-gray-900 block mt-1">
                    {project.proposalCount} submitted
                  </span>
                </div>
              </div>

              {/* Deadline if present */}
              {project.deadline && (
                <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#F5F7F8] rounded-xl text-xs font-medium text-gray-700">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  Target Deadline: {new Date(project.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>
              )}

              {/* Full Description */}
              <div>
                <h2 className="text-base font-medium text-gray-900 mb-3">Project Description</h2>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                  {project.description}
                </p>
              </div>

              {/* Required Skills */}
              {project.skills?.length > 0 && (
                <div>
                  <h2 className="text-base font-medium text-gray-900 mb-3">Required Skills</h2>
                  <div className="flex flex-wrap gap-2">
                    {project.skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-3.5 py-1.5 bg-emerald-50/70 text-emerald-700 text-xs font-medium rounded-full"
                      >
                        {skill}
                        {mandatorySet.has(skill.toLowerCase()) && ' · Mandatory'}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Attachments if supported & present */}
              {project.attachments?.length > 0 && (
                <div>
                  <h2 className="text-base font-medium text-gray-900 mb-3">Project Attachments</h2>
                  <div className="space-y-2">
                    {project.attachments.map((att, idx) => {
                      const label = typeof att === 'string' ? att : att.name || att.url || `Attachment ${idx + 1}`;
                      const href = typeof att === 'string' ? att : att.url;
                      return (
                        <a
                          key={idx}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 p-3 bg-[#F5F7F8] hover:bg-gray-200/70 rounded-xl text-xs font-medium text-gray-700 transition-colors"
                        >
                          <Paperclip className="w-4 h-4 text-emerald-600" />
                          <span className="truncate">{label}</span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Inline Proposal Submission Flow (reuses existing proposal API) */}
              <AnimatePresence>
                {(showProposalForm || proposalSuccess) && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                    className="border-t border-gray-100 pt-6"
                  >
                    {proposalSuccess ? (
                      <div className="bg-emerald-50/60 border border-emerald-200/70 rounded-2xl p-6 text-center space-y-3">
                        <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto">
                          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <motion.path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M5 13l4 4L19 7"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.4 }}
                            />
                          </svg>
                        </div>
                        <h3 className="text-base font-medium text-gray-900">Proposal Submitted!</h3>
                        <p className="text-xs text-gray-600">
                          Your proposal (₹{proposalBid}, {proposalDelivery}) is now under review.
                        </p>
                        <Link
                          href="/freelancer/applications"
                          className="inline-block px-5 py-2 bg-emerald-600 text-white text-xs font-medium rounded-xl hover:bg-emerald-700 transition-colors"
                        >
                          View My Applications
                        </Link>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitProposal} className="bg-[#FAFAFB] border border-gray-200/80 rounded-2xl p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-medium text-gray-900">Submit Proposal</h3>
                          <button
                            type="button"
                            onClick={() => setShowProposalForm(false)}
                            className="text-xs font-medium text-gray-500 hover:text-gray-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                              Proposed Price (₹)
                            </label>
                            <input
                              type="number"
                              required
                              value={proposalBid}
                              onChange={(e) => setProposalBid(e.target.value)}
                              className="w-full bg-white border border-gray-200/80 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                              Estimated Delivery
                            </label>
                            <select
                              value={proposalDelivery}
                              onChange={(e) => setProposalDelivery(e.target.value)}
                              className="w-full bg-white border border-gray-200/80 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-emerald-500"
                            >
                              <option value="Less than 1 week">Less than 1 week</option>
                              <option value="1 to 2 weeks">1 to 2 weeks</option>
                              <option value="2 to 4 weeks">2 to 4 weeks</option>
                              <option value="1 to 3 months">1 to 3 months</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Cover Letter
                          </label>
                          <textarea
                            rows={5}
                            required
                            value={proposalCover}
                            onChange={(e) => setProposalCover(e.target.value)}
                            className="w-full bg-white border border-gray-200/80 rounded-xl p-3.5 text-sm font-medium focus:outline-none focus:border-emerald-500 leading-relaxed"
                            placeholder="Explain your relevant experience and implementation approach..."
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={proposalSending}
                          className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          {proposalSending ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" /> Submitting...
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4" /> Confirm & Submit Proposal
                            </>
                          )}
                        </button>
                      </form>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Right Column: Actions & Truthful Client History */}
          <div className="lg:col-span-4 space-y-5">
            {/* Actions Card */}
            <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3">
              {alreadyApplied ? (
                <div className="w-full py-3 px-4 bg-emerald-50 text-emerald-700 rounded-xl text-sm font-medium text-center">
                  Proposal Submitted ✓
                </div>
              ) : notEligible ? (
                <button
                  disabled
                  className="w-full py-3 px-4 bg-gray-100 text-gray-400 rounded-xl text-sm font-medium cursor-not-allowed"
                >
                  Requirements not met
                </button>
              ) : (
                <button
                  onClick={handleOpenProposal}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors cursor-pointer"
                >
                  Submit Proposal
                </button>
              )}
              {!alreadyApplied && (
              <div
                        ref={requirementsRef}
                        className={`rounded-xl transition-shadow duration-300 ${
                          flashRequirements ? 'ring-2 ring-amber-400 ring-offset-2' : ''
                        }`}
                      >
                        <EligibilityNotice eligibility={shownEligibility} />
                      </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={toggleSave}
                  className="py-2.5 px-3 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Bookmark
                    className={`w-4 h-4 ${isSaved ? 'fill-emerald-600 text-emerald-600' : ''}`}
                  />
                  {isSaved ? 'Saved' : 'Save Job'}
                </button>

                <button
                  onClick={handleMessageClient}
                  className="py-2.5 px-3 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  Message
                </button>
              </div>
            </div>

            {/* About the Client (Strictly Real DB Data) */}
            <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-medium text-gray-900">About the Client</h2>
                {client.id && (
                  <Link
                    href={`/clients/${client.id}`}
                    className="text-xs font-medium text-emerald-600 hover:underline"
                  >
                    View profile
                  </Link>
                )}
              </div>

              <div className="space-y-3 text-xs text-gray-600 font-medium">
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 ${
                      client.isVerified ? 'text-emerald-600' : 'text-gray-300'
                    }`}
                  />
                  <span className={client.isVerified ? 'text-gray-900' : 'text-gray-500'}>
                    {client.isVerified ? 'Verified Client' : 'Identity Verification Pending'}
                  </span>
                </div>

                {client.companyVisibility === 'public' && client.companyName && (
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>Company: {client.companyName}</span>
                  </div>
                )}

                {client.companyVisibility === 'confidential' && (
                  <div className="text-gray-500">
                    Company identity kept confidential by client
                  </div>
                )}

                {client.industry && client.companyVisibility === 'public' && (
                  <div className="text-gray-500">Industry: {client.industry}</div>
                )}

                {client.website && client.companyVisibility === 'public' && (
                  <a
                    href={client.website.startsWith('http') ? client.website : `https://${client.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-emerald-600 hover:underline"
                  >
                    <Globe className="w-3.5 h-3.5" /> {client.website}
                  </a>
                )}

                {client.location && (
                  <div className="flex items-center gap-2 text-gray-500">
                    <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>{client.location}</span>
                  </div>
                )}

                {/* Real ratings ONLY when reviews exist */}
                {client.reviewCount > 0 && client.rating !== null ? (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center text-yellow-400">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= Math.round(client.rating)
                              ? 'fill-current'
                              : 'text-gray-200 fill-current'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-gray-800">
                      {client.rating} ({client.reviewCount} review{client.reviewCount === 1 ? '' : 's'})
                    </span>
                  </div>
                ) : (
                  <div className="text-gray-400">No client reviews yet</div>
                )}

                <div className="pt-2 border-t border-gray-100 space-y-1.5 text-gray-500">
                  <div>
                    {client.jobsPostedCount || 1} job{(client.jobsPostedCount || 1) === 1 ? '' : 's'} posted
                    {client.hiresCount > 0 ? ` • ${client.hiresCount} hires` : ''}
                  </div>
                  {client.totalSpent !== null && client.totalSpent > 0 && (
                    <div>₹{Number(client.totalSpent).toLocaleString()} total spent</div>
                  )}
                  {client.memberSince && (
                    <div className="text-gray-400">Member since {client.memberSince}</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Report Project Modal */}
      <AnimatePresence>
        {showReportModal && (
          <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !reportSending && setShowReportModal(false)}
              className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative bg-white border border-gray-200/80 rounded-2xl w-full max-w-md p-6 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-medium text-gray-900">Report Project</h3>
                <button
                  onClick={() => setShowReportModal(false)}
                  className="p-1.5 text-gray-400 hover:text-gray-700 rounded-full cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {reportSent ? (
                <p className="text-sm text-emerald-700 bg-emerald-50 p-4 rounded-xl font-medium">
                  Report recorded. Our safety team will review this listing.
                </p>
              ) : (
                <form onSubmit={handleSubmitReport} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">Reason</label>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full bg-[#F5F7F8] rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-800 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="Misleading or unclear scope">Misleading or unclear scope</option>
                      <option value="Spam or duplicate listing">Spam or duplicate listing</option>
                      <option value="Suspicious off-platform payment request">Suspicious off-platform payment request</option>
                      <option value="Inappropriate or abusive content">Inappropriate or abusive content</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                      Additional details (optional)
                    </label>
                    <textarea
                      rows={3}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Provide context to help our moderation team..."
                      className="w-full bg-[#F5F7F8] rounded-xl p-3 text-sm font-medium text-gray-800 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowReportModal(false)}
                      className="px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={reportSending}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-xl transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {reportSending ? 'Submitting...' : 'Submit Report'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
