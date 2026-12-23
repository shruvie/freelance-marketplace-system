'use client';
import { SkeletonRegion, CardListSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useRef, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Star,
  Bookmark,
  ShieldCheck,
  ChevronDown,
  Check,
  X,
  Send,
  Loader2,
  MessageSquare,
  SlidersHorizontal,
  ArrowUpRight,
  Flag,
  Calendar,
} from 'lucide-react';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import ProjectCard from '@/components/ProjectCard';
import ClientIdentityBlock, { formatProjectBudget } from '@/components/ClientIdentityBlock';
import EligibilityNotice, { useEligibility } from '@/components/EligibilityNotice';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

function FindProjectsContent() {
  const searchParams = useSearchParams();
  const searchQ = searchParams?.get('q') || '';
  const [cached] = useState(() => readPageCache(`freelancer:find-projects:${searchQ}`));

  const [user, setUser] = useState(cached?.user ?? null);
  const [rawProjects, setRawProjects] = useState(cached?.projects ?? []);
  const [projects, setProjects] = useState(cached?.projects ?? []);
  const [loading, setLoading] = useState(!cached);
  const [selectedProject, setSelectedProject] = useState(null);
  const [savedProjects, setSavedProjects] = useState([]);

  // Proposal submission section state inside drawer
  const [isSubmittingProposal, setIsSubmittingProposal] = useState(false);
  const [proposalSuccess, setProposalSuccess] = useState(false);
  const [submittedProjectIds, setSubmittedProjectIds] = useState([]);
  const [proposalBid, setProposalBid] = useState('');
  const [proposalDelivery, setProposalDelivery] = useState('1 to 2 weeks');
  const [proposalCover, setProposalCover] = useState('');
  const [proposalSending, setProposalSending] = useState(false);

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

  // Report modal state inside drawer
  const [isReporting, setIsReporting] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading or unclear scope');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSending, setReportSending] = useState(false);

  // Filter States
  const [levelFilter, setLevelFilter] = useState('');
  const [budgetTypeFilter, setBudgetTypeFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  useEffect(() => {
    const syncSaved = () => {
      try {
        const ids = JSON.parse(localStorage.getItem('saved_projects') || '[]');
        setSavedProjects(Array.isArray(ids) ? ids : []);
      } catch (_) {
        setSavedProjects([]);
      }
    };
    syncSaved();

    const onSelectSaved = (e) => {
      if (e?.detail) {
        setSelectedProject(e.detail);
      }
    };

    window.addEventListener('saved-items-updated', syncSaved);
    window.addEventListener('select-saved-item', onSelectSaved);
    return () => {
      window.removeEventListener('saved-items-updated', syncSaved);
      window.removeEventListener('select-saved-item', onSelectSaved);
    };
  }, []);

  // 1. Fetch current user and live projects (excluding already-applied projects)
  useEffect(() => {
    let active = true;
    async function initLoad() {
      const cacheKey = `freelancer:find-projects:${searchQ}`;
      const snapshot = readPageCache(cacheKey);
      if (snapshot) {
        setRawProjects(snapshot.projects);
        setProjects(snapshot.projects);
      } else {
        setLoading(true);
      }
      try {
        const me = await api.auth.me().catch(() => null);
        if (!active) return;
        setUser(me);
        const data = await api.projects.getAll({
          q: searchQ,
          ...(me?.id ? { freelancer_id: me.id } : {}),
        });
        if (!active) return;
        setRawProjects(data || []);
        setProjects(data || []);
        writePageCache(cacheKey, { user: me, projects: data || [] });
      } catch (err) {
        console.error('Failed to fetch projects:', err);
        toast.error('Failed to load projects from server');
      } finally {
        if (active) setLoading(false);
      }
    }
    initLoad();
    return () => {
      active = false;
    };
  }, [searchQ]);

  const closeDrawer = () => {
    if (proposalSending || reportSending) return;
    setSelectedProject(null);
    setIsSubmittingProposal(false);
    setProposalSuccess(false);
    setIsReporting(false);
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isReporting) {
          setIsReporting(false);
        } else if (isSubmittingProposal || proposalSuccess) {
          setIsSubmittingProposal(false);
          setProposalSuccess(false);
        } else {
          closeDrawer();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmittingProposal, proposalSuccess, proposalSending, isReporting, reportSending]);

  useEffect(() => {
    if (selectedProject) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedProject]);

  // Filter Logic over live DB data
  useEffect(() => {
    let filtered = [...rawProjects];

    if (searchQ) {
      const q = searchQ.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          (p.title && p.title.toLowerCase().includes(q)) ||
          (p.description && p.description.toLowerCase().includes(q)) ||
          (p.client?.displayName && p.client.displayName.toLowerCase().includes(q)) ||
          (p.client?.companyVisibility === 'public' &&
            p.client?.companyName &&
            p.client.companyName.toLowerCase().includes(q)) ||
          (p.skills && p.skills.some((s) => s.toLowerCase().includes(q)))
      );
    }

    if (levelFilter) {
      filtered = filtered.filter((p) =>
        (p.experienceLevel || p.level || '').toLowerCase().includes(levelFilter.toLowerCase())
      );
    }

    if (budgetTypeFilter) {
      filtered = filtered.filter((p) => (p.budgetType || 'fixed') === budgetTypeFilter);
    }

    if (minPrice && !isNaN(minPrice)) {
      filtered = filtered.filter((p) => Number(p.budget ?? p.price ?? 0) >= Number(minPrice));
    }

    if (maxPrice && !isNaN(maxPrice)) {
      filtered = filtered.filter((p) => Number(p.budget ?? p.price ?? 0) <= Number(maxPrice));
    }

    setProjects(filtered);
  }, [levelFilter, budgetTypeFilter, minPrice, maxPrice, searchQ, rawProjects]);

  const hasActiveFilters = Boolean(levelFilter || budgetTypeFilter || minPrice || maxPrice);

  const resetFilters = () => {
    setLevelFilter('');
    setBudgetTypeFilter('');
    setMinPrice('');
    setMaxPrice('');
  };

  const toggleSave = (id) => {
    setSavedProjects((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('saved_projects', JSON.stringify(next));
      window.dispatchEvent(new Event('saved-items-updated'));
      return next;
    });
  };

  const handleOpenProposalForm = (project) => {
    if (notEligible) {
      showRequirements();
      return;
    }
    setProposalSuccess(false);
    setIsReporting(false);
    setProposalBid(project.budget ? String(project.budget) : '400');
    setProposalDelivery('1 to 2 weeks');
    setProposalCover('');
    setIsSubmittingProposal(true);
  };

  const handleSubmitProposal = async (e) => {
    e.preventDefault();
    if (!selectedProject) return;

    setProposalSending(true);
    try {
      const activeUser = user || (await api.auth.me().catch(() => null));
      if (!activeUser?.id) {
        toast.error('Please sign in to submit a proposal');
        setProposalSending(false);
        return;
      }
      if (!user) setUser(activeUser);

      await api.projects.submitProposal(selectedProject.id, {
        proposed_price: parseFloat(proposalBid) || selectedProject.budget || 400,
        estimated_delivery: proposalDelivery,
        cover_letter: proposalCover,
        freelancer_id: activeUser.id,
      });

      const appliedProjectId = selectedProject.id;
      toast.success('Proposal submitted successfully!');
      setProposalSuccess(true);
      setIsSubmittingProposal(false);
      setSubmittedProjectIds((prev) =>
        prev.includes(appliedProjectId) ? prev : [...prev, appliedProjectId]
      );

      // Remove applied project from the feed immediately
      setRawProjects((prev) => prev.filter((p) => p.id !== appliedProjectId));

      setSelectedProject((prev) =>
        prev
          ? {
              ...prev,
              proposalCount: (prev.proposalCount || 0) + 1,
            }
          : null
      );
    } catch (err) {
      if (err.suitability) {
        setRefusal({ projectId: selectedProject.id, result: err.suitability });
        showRequirements();
        return;
      }
      toast.error(err.message || 'Failed to submit proposal');
    } finally {
      setProposalSending(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProject) return;
    setReportSending(true);
    try {
      await api.projects.report(selectedProject.id, {
        reporter_id: user?.id || null,
        reason: reportReason,
        details: reportDetails,
      });
      toast.success('Project reported for safety review.');
      setIsReporting(false);
      setReportDetails('');
    } catch (err) {
      toast.error(err.message || 'Could not submit report');
    } finally {
      setReportSending(false);
    }
  };

  const handleMessageClient = (project) => {
    const c = project.client || {};
    const partner = {
      partnerId: c.id || project.client_id || 9,
      partnerName:
        c.companyVisibility === 'public' && c.companyName
          ? c.companyName
          : c.displayName || 'Client',
      partnerRole: 'client',
      partnerTitle: project.title,
      partnerAvatar: c.profileImage || null,
    };
    setSelectedProject(null);
    window.dispatchEvent(new CustomEvent('open-messaging-sidebar', { detail: { partner } }));
  };

  const selectedBudget = selectedProject ? formatProjectBudget(selectedProject) : null;
  const alreadyApplied = Boolean(selectedProject && submittedProjectIds.includes(selectedProject.id));
  const eligibility = useEligibility(selectedProject?.id, Boolean(selectedProject) && !alreadyApplied);
  const shownEligibility =
    refusal && selectedProject && refusal.projectId === selectedProject.id
      ? { status: 'done', result: refusal.result, eligible: false }
      : eligibility;
  const notEligible = shownEligibility.eligible === false;
  const mandatorySet = new Set((selectedProject?.mandatorySkills || []).map((s) => s.toLowerCase()));
  const selectedClient = selectedProject?.client || {};

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: Property Filter */}
        {/* Sticky on the column itself: the column is only as tall as the card, so a sticky card inside it never sticks. */}
        <div className="lg:col-span-3 lg:sticky lg:top-[92px] lg:self-start">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
            className="bg-white border border-gray-200/80 rounded-2xl p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
                <h2 className="text-base font-medium text-gray-900">Project Filters</h2>
              </div>
              <button
                onClick={resetFilters}
                className={`text-xs font-medium cursor-pointer transition-colors ${
                  hasActiveFilters
                    ? 'text-emerald-600 hover:text-emerald-700'
                    : 'text-gray-400 hover:text-emerald-600'
                }`}
              >
                Reset all
              </button>
            </div>

            {/* Experience Level */}
            <div className="mb-6">
              <label className="block text-[13px] font-medium text-gray-500 mb-2">
                Experience Level
              </label>
              <div className="relative">
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                  className="w-full bg-[#F5F7F8] hover:bg-gray-100/90 focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-700 appearance-none outline-none ring-1 ring-transparent focus:ring-emerald-500 transition-all cursor-pointer"
                >
                  <option value="">All experience levels</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Expert">Expert</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Budget Type */}
            <div className="mb-6">
              <label className="block text-[13px] font-medium text-gray-500 mb-2">
                Project Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'All', val: '' },
                  { label: 'Fixed', val: 'fixed' },
                  { label: 'Hourly', val: 'hourly' },
                ].map((opt) => {
                  const active = budgetTypeFilter === opt.val;
                  return (
                    <motion.button
                      key={opt.label}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setBudgetTypeFilter(opt.val)}
                      className={`py-2 text-xs font-medium rounded-xl transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#F5F7F8] text-gray-600 hover:bg-gray-200/70'
                      }`}
                    >
                      {opt.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Price Range */}
            <div>
              <label className="block text-[13px] font-medium text-gray-500 mb-2">
                Budget range (₹)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="Min"
                  className="w-full bg-[#F5F7F8] hover:bg-gray-100/90 focus:bg-white rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-800 placeholder-gray-400 outline-none ring-1 ring-transparent focus:ring-emerald-500 transition-all"
                />
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Max"
                  className="w-full bg-[#F5F7F8] hover:bg-gray-100/90 focus:bg-white rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-800 placeholder-gray-400 outline-none ring-1 ring-transparent focus:ring-emerald-500 transition-all"
                />
              </div>
            </div>
          </motion.div>
        </div>

        {/* Projects Feed */}
        <div className="lg:col-span-9 space-y-5">
          <AnimatePresence>
            {searchQ && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex items-center justify-between text-xs font-medium text-gray-600 bg-white border border-gray-200/80 px-4 py-3 rounded-2xl"
              >
                <span>
                  Showing {projects.length} result{projects.length === 1 ? '' : 's'} for &ldquo;
                  {searchQ}&rdquo;
                </span>
                <Link
                  href="/freelancer/find-projects"
                  className="text-emerald-600 hover:text-emerald-700 font-medium"
                >
                  Clear search
                </Link>
              </motion.div>
            )}
          </AnimatePresence>

          {loading ? (
            <div className="space-y-5" role="status" aria-busy="true">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl skeleton" />
                      <div className="space-y-2">
                        <div className="h-3.5 w-32 skeleton rounded" />
                        <div className="h-2.5 w-24 skeleton rounded" />
                      </div>
                    </div>
                    <div className="h-7 w-16 skeleton rounded-full" />
                  </div>
                  <div className="h-5 w-3/4 skeleton rounded" />
                  <div className="h-3.5 w-full skeleton rounded" />
                  <div className="flex items-center justify-between pt-2">
                    <div className="h-6 w-24 skeleton rounded" />
                    <div className="h-10 w-32 skeleton rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : projects.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white border border-gray-200/80 rounded-2xl p-10 text-center text-gray-500"
            >
              <p className="text-sm font-medium text-gray-700">
                No projects match your current filters.
              </p>
              <div className="mt-4 flex items-center justify-center gap-3">
                {hasActiveFilters && (
                  <button
                    onClick={resetFilters}
                    className="px-4 py-2 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
                {searchQ && (
                  <Link
                    href="/freelancer/find-projects"
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-medium hover:bg-emerald-700 transition-colors"
                  >
                    Clear search query
                  </Link>
                )}
              </div>
            </motion.div>
          ) : (
            <AnimatePresence mode="popLayout">
              {projects.map((project, idx) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  index={idx}
                  isSaved={savedProjects.includes(project.id)}
                  onToggleSave={toggleSave}
                  onSelect={(proj) => {
                    setIsSubmittingProposal(false);
                    setProposalSuccess(false);
                    setIsReporting(false);
                    setSelectedProject(proj);
                  }}
                  onApply={(proj) => {
                    setSelectedProject(proj);
                    handleOpenProposalForm(proj);
                  }}
                />
              ))}
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Right-Side Slide-Over Overlay Drawer for Complete Project Details + Proposal Section */}
      <AnimatePresence>
        {selectedProject && (
          <div className="fixed inset-0 z-[65] overflow-hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              onClick={closeDrawer}
              className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            />

            <div className="fixed inset-y-0 right-0 max-w-full flex pl-4 sm:pl-12">
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 35, mass: 0.85 }}
                className={`w-screen bg-white shadow-2xl flex flex-col h-full overflow-hidden transition-[max-width] duration-300 ease-out ${
                  isSubmittingProposal || proposalSuccess ? 'max-w-[1060px]' : 'max-w-2xl'
                }`}
              >
                {/* Drawer Top Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0 z-10 gap-3">
                  <ClientIdentityBlock project={selectedProject} compact />

                  <div className="flex items-center gap-1 shrink-0">
                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setIsReporting((v) => !v)}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors cursor-pointer"
                      title="Report Project"
                    >
                      <Flag className="w-4 h-4" />
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      onClick={() => handleMessageClient(selectedProject)}
                      className="p-2 text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-full transition-colors cursor-pointer"
                      title="Message Client"
                    >
                      <MessageSquare className="w-5 h-5" />
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      onClick={() => toggleSave(selectedProject.id)}
                      className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                      title="Save Job"
                    >
                      <Bookmark
                        className={`w-5 h-5 ${
                          savedProjects.includes(selectedProject.id)
                            ? 'fill-emerald-600 text-emerald-600'
                            : ''
                        }`}
                      />
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      onClick={closeDrawer}
                      className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                      title="Close"
                    >
                      <X className="w-5 h-5" />
                    </motion.button>
                  </div>
                </div>

                {/* Main Split Area: Job Details (left) + Added Right-Side Proposal Section */}
                <div className="flex-1 flex overflow-hidden min-h-0">
                  {/* Left Section: Job Details + Sticky Footer */}
                  <div
                    className={`flex-1 min-w-0 flex flex-col h-full overflow-hidden ${
                      isSubmittingProposal || proposalSuccess ? 'hidden md:flex' : 'flex'
                    }`}
                  >
                    <div className="flex-1 overflow-y-auto no-scrollbar p-6 sm:p-8 space-y-7">
                      {/* Optional Report Form */}
                      <AnimatePresence>
                        {isReporting && (
                          <motion.form
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            onSubmit={handleReportSubmit}
                            className="bg-red-50/60 border border-red-200/70 rounded-2xl p-4 space-y-3 overflow-hidden"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-medium text-red-800">Report this project</span>
                              <button
                                type="button"
                                onClick={() => setIsReporting(false)}
                                className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                            <select
                              value={reportReason}
                              onChange={(e) => setReportReason(e.target.value)}
                              className="w-full bg-white border border-red-200 rounded-xl px-3 py-2 text-xs font-medium"
                            >
                              <option value="Misleading or unclear scope">Misleading or unclear scope</option>
                              <option value="Spam or duplicate listing">Spam or duplicate listing</option>
                              <option value="Suspicious payment request">Suspicious payment request</option>
                              <option value="Other">Other</option>
                            </select>
                            <textarea
                              rows={2}
                              value={reportDetails}
                              onChange={(e) => setReportDetails(e.target.value)}
                              placeholder="Optional context..."
                              className="w-full bg-white border border-red-200 rounded-xl p-2.5 text-xs font-medium"
                            />
                            <button
                              type="submit"
                              disabled={reportSending}
                              className="px-4 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 cursor-pointer"
                            >
                              {reportSending ? 'Submitting...' : 'Submit Report'}
                            </button>
                          </motion.form>
                        )}
                      </AnimatePresence>

                      {/* Title & Category */}
                      <div>
                        <span className="text-xs font-medium text-emerald-600 uppercase tracking-wider">
                          {selectedProject.category}
                        </span>
                        <h1 className="text-2xl font-medium text-gray-900 mt-2 leading-tight">
                          {selectedProject.title}
                        </h1>
                      </div>

                      {/* Highlights Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-[#F5F7F8] rounded-2xl">
                        <div>
                          <span className="text-xs text-gray-400 block font-medium">Budget</span>
                          <span className="text-lg font-medium text-gray-900">
                            {selectedBudget?.primary}
                          </span>
                          <span className="text-[11px] text-gray-500 block">
                            {selectedBudget?.secondary}
                          </span>
                        </div>
                        <div>
                          <span className="text-xs text-gray-400 block font-medium">Experience</span>
                          <span className="text-sm font-medium text-gray-900 block mt-1">
                            {selectedProject.experienceLevel || 'Not specified'}
                          </span>
                        </div>
                        <div>
                          <span className="text-xs text-gray-400 block font-medium">Duration</span>
                          <span className="text-sm font-medium text-gray-900 block mt-1">
                            {selectedProject.estimatedDuration || 'Not specified'}
                          </span>
                        </div>
                        <div>
                          <span className="text-xs text-gray-400 block font-medium">Proposals</span>
                          <span className="text-sm font-medium text-gray-900 block mt-1">
                            {selectedProject.proposalCount} submitted
                          </span>
                        </div>
                      </div>

                      {selectedProject.deadline && (
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#F5F7F8] rounded-xl text-xs font-medium text-gray-700">
                          <Calendar className="w-4 h-4 text-emerald-600" />
                          Deadline: {new Date(selectedProject.deadline).toLocaleDateString()}
                        </div>
                      )}

                      {/* Description */}
                      <div>
                        <h3 className="text-base font-medium text-gray-900 mb-3">
                          About the Project
                        </h3>
                        <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                          {selectedProject.description}
                        </p>
                      </div>

                      {/* Skills & Expertise */}
                      {selectedProject.skills?.length > 0 && (
                        <div>
                          <h3 className="text-base font-medium text-gray-900 mb-3">
                            Skills & Expertise
                          </h3>
                          <div className="flex flex-wrap gap-2">
                            {selectedProject.skills.map((skill) => (
                              <span
                                key={skill}
                                className={`px-3.5 py-1.5 text-xs font-medium rounded-full ${
                                  mandatorySet.has(skill.toLowerCase())
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-[#F5F7F8] text-gray-700'
                                }`}
                              >
                                {skill}
                                {mandatorySet.has(skill.toLowerCase()) && ' · Mandatory'}
                              </span>
                            ))}
                          </div>
                        </div>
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

                      {/* Attachments (when present) */}
                      {selectedProject.attachments?.length > 0 && (
                        <div>
                          <h3 className="text-base font-medium text-gray-900 mb-3">Attachments</h3>
                          <div className="space-y-2">
                            {selectedProject.attachments.map((att, idx) => (
                              <div
                                key={idx}
                                className="p-3 bg-[#F5F7F8] rounded-xl text-xs font-medium text-gray-700 truncate"
                              >
                                {typeof att === 'string' ? att : att.name || att.url}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* About the Client (Strictly Real DB Data) */}
                      <div className="border-t border-gray-100 pt-6">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-base font-medium text-gray-900">About the Client</h3>
                          {selectedClient.id && (
                            <Link
                              href={`/clients/${selectedClient.id}`}
                              onClick={closeDrawer}
                              className="text-xs font-medium text-emerald-600 hover:underline"
                            >
                              View public profile
                            </Link>
                          )}
                        </div>
                        <div className="space-y-2.5 text-sm text-gray-600">
                          <div className="flex items-center gap-2">
                            <ShieldCheck
                              className={`w-4 h-4 shrink-0 ${
                                selectedClient.isVerified ? 'text-emerald-600' : 'text-gray-300'
                              }`}
                            />
                            <span className="font-medium text-gray-800">
                              {selectedClient.isVerified
                                ? 'Verified Client'
                                : 'Verification Pending'}
                            </span>
                          </div>

                          {selectedClient.reviewCount > 0 && selectedClient.rating !== null ? (
                            <div className="flex items-center gap-2">
                              <div className="flex items-center text-yellow-400">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`w-3.5 h-3.5 ${
                                      star <= Math.round(selectedClient.rating)
                                        ? 'fill-current'
                                        : 'text-gray-200 fill-current'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="font-medium text-gray-800 text-xs">
                                {selectedClient.rating} of 5 ({selectedClient.reviewCount} reviews)
                              </span>
                            </div>
                          ) : (
                            <div className="text-xs text-gray-400">No client reviews yet</div>
                          )}

                          {selectedClient.location && (
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <MapPin className="w-4 h-4 shrink-0" />
                              <span>{selectedClient.location}</span>
                            </div>
                          )}

                          <div className="text-xs text-gray-400">
                            {selectedClient.jobsPostedCount || 1} job
                            {(selectedClient.jobsPostedCount || 1) === 1 ? '' : 's'} posted
                            {selectedClient.hiresCount > 0
                              ? ` • ${selectedClient.hiresCount} hires`
                              : ''}
                            {selectedClient.totalSpent
                              ? ` • ₹${Number(selectedClient.totalSpent).toLocaleString()} spent`
                              : ''}
                            {selectedClient.memberSince
                              ? ` • Member since ${selectedClient.memberSince}`
                              : ''}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Sticky Action Bar */}
                    <div className="p-4 sm:p-6 border-t border-gray-100 bg-white flex items-center gap-3 shrink-0">
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleOpenProposalForm(selectedProject)}
                        disabled={
                          (submittedProjectIds.includes(selectedProject.id) && proposalSuccess) ||
                          (!alreadyApplied && notEligible)
                        }
                        className={`flex-1 py-3 px-6 font-medium rounded-xl text-sm transition-colors text-center cursor-pointer ${
                          submittedProjectIds.includes(selectedProject.id)
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : notEligible
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : isSubmittingProposal
                            ? 'bg-emerald-700 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {submittedProjectIds.includes(selectedProject.id)
                          ? 'Proposal Submitted ✓'
                          : notEligible
                          ? 'Requirements not met'
                          : isSubmittingProposal
                          ? 'Editing Proposal →'
                          : 'Apply Now & Submit Proposal'}
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handleMessageClient(selectedProject)}
                        className="py-3 px-4 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-800 font-medium rounded-xl text-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                        Message
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => toggleSave(selectedProject.id)}
                        className="py-3 px-4 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 font-medium rounded-xl text-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Bookmark
                          className={`w-4 h-4 ${
                            savedProjects.includes(selectedProject.id)
                              ? 'fill-emerald-600 text-emerald-600'
                              : ''
                          }`}
                        />
                        {savedProjects.includes(selectedProject.id) ? 'Saved' : 'Save'}
                      </motion.button>
                    </div>
                  </div>

                  {/* Right Added Section: Slide-In Proposal Form & Animated Submission Success */}
                  <AnimatePresence>
                    {(isSubmittingProposal || proposalSuccess) && (
                      <motion.div
                        initial={{ opacity: 0, x: 48 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 48 }}
                        transition={{ type: 'spring', stiffness: 340, damping: 32, mass: 0.85 }}
                        className="w-full md:w-[420px] shrink-0 border-l border-gray-200/80 bg-[#FAFAFB] flex flex-col h-full overflow-hidden"
                      >
                        <AnimatePresence mode="wait">
                          {proposalSuccess ? (
                            <motion.div
                              key="proposal-submitted"
                              initial={{ opacity: 0, scale: 0.94 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.94 }}
                              transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                              className="flex-1 flex flex-col items-center justify-center p-8 text-center"
                            >
                              <div className="relative flex items-center justify-center mb-6">
                                <motion.span
                                  initial={{ scale: 0.7, opacity: 0.7 }}
                                  animate={{ scale: 1.85, opacity: 0 }}
                                  transition={{ duration: 1.0, ease: 'easeOut' }}
                                  className="absolute w-20 h-20 rounded-full bg-emerald-400/35 pointer-events-none"
                                />
                                <motion.span
                                  initial={{ scale: 0.8, opacity: 0.5 }}
                                  animate={{ scale: 1.45, opacity: 0 }}
                                  transition={{ duration: 0.8, delay: 0.12, ease: 'easeOut' }}
                                  className="absolute w-20 h-20 rounded-full bg-emerald-500/25 pointer-events-none"
                                />
                                <motion.div
                                  initial={{ scale: 0.4, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  transition={{ type: 'spring', stiffness: 380, damping: 18 }}
                                  className="w-20 h-20 rounded-full bg-emerald-600 flex items-center justify-center relative z-10"
                                >
                                  <svg
                                    className="w-10 h-10 text-white"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2.5}
                                  >
                                    <motion.path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M5 13l4 4L19 7"
                                      initial={{ pathLength: 0 }}
                                      animate={{ pathLength: 1 }}
                                      transition={{ duration: 0.45, delay: 0.16, ease: 'easeOut' }}
                                    />
                                  </svg>
                                </motion.div>
                              </div>

                              <motion.h3
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.22, duration: 0.3, ease: EASE_OUT_EXPO }}
                                className="text-xl font-medium text-gray-900 mb-2"
                              >
                                Proposal Submitted!
                              </motion.h3>

                              <motion.p
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.28, duration: 0.3, ease: EASE_OUT_EXPO }}
                                className="text-xs text-gray-500 leading-relaxed max-w-[290px] mb-6"
                              >
                                Your application for{' '}
                                <span className="text-gray-800 font-medium">
                                  {selectedProject.title}
                                </span>{' '}
                                has been delivered.
                              </motion.p>

                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.34, duration: 0.3, ease: EASE_OUT_EXPO }}
                                className="w-full bg-white border border-gray-200/80 rounded-2xl p-4 mb-6 text-left space-y-2.5"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-gray-400 font-medium">Proposed Bid</span>
                                  <span className="text-gray-900 font-medium">₹{proposalBid}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-gray-400 font-medium">Delivery</span>
                                  <span className="text-gray-900 font-medium">{proposalDelivery}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-gray-400 font-medium">Status</span>
                                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full font-medium">
                                    In Review
                                  </span>
                                </div>
                              </motion.div>

                              <motion.div
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.4, duration: 0.3, ease: EASE_OUT_EXPO }}
                                className="w-full space-y-2.5"
                              >
                                <Link
                                  href="/freelancer/applications"
                                  onClick={closeDrawer}
                                  className="block w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-xl transition-colors"
                                >
                                  View My Applications
                                </Link>
                                <button
                                  type="button"
                                  onClick={closeDrawer}
                                  className="w-full py-2.5 px-4 bg-white border border-gray-200/80 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-xl transition-colors cursor-pointer"
                                >
                                  Back to Projects
                                </button>
                              </motion.div>
                            </motion.div>
                          ) : (
                            <motion.div
                              key="proposal-form"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="flex flex-col h-full"
                            >
                              <div className="px-6 py-4 border-b border-gray-200/70 bg-white flex items-center justify-between">
                                <div>
                                  <h4 className="font-medium text-gray-900 text-base">
                                    Submit Your Proposal
                                  </h4>
                                  <p className="text-xs text-gray-400 font-medium mt-0.5">
                                    {selectedClient.companyVisibility === 'public' && selectedClient.companyName
                                      ? `Applying to ${selectedClient.companyName}`
                                      : `Applying to ${selectedClient.displayName || 'Client'}`}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setIsSubmittingProposal(false)}
                                  className="text-xs text-gray-500 hover:text-gray-800 font-medium px-2.5 py-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                                >
                                  <span className="md:hidden">← Details</span>
                                  <span className="hidden md:inline">Close form</span>
                                </button>
                              </div>

                              <form
                                onSubmit={handleSubmitProposal}
                                className="flex-1 flex flex-col overflow-hidden"
                              >
                                <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-5">
                                  <div>
                                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                      Your Proposed Price (₹)
                                    </label>
                                    <input
                                      type="number"
                                      required
                                      value={proposalBid}
                                      onChange={(e) => setProposalBid(e.target.value)}
                                      className="w-full bg-white border border-gray-200/80 rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-900 focus:outline-none focus:border-emerald-500 transition-colors"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                      Estimated Delivery
                                    </label>
                                    <select
                                      value={proposalDelivery}
                                      onChange={(e) => setProposalDelivery(e.target.value)}
                                      className="w-full bg-white border border-gray-200/80 rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-900 focus:outline-none focus:border-emerald-500 transition-colors"
                                    >
                                      <option value="Less than 1 week">Less than 1 week</option>
                                      <option value="1 to 2 weeks">1 to 2 weeks</option>
                                      <option value="2 to 4 weeks">2 to 4 weeks</option>
                                      <option value="1 to 3 months">1 to 3 months</option>
                                    </select>
                                  </div>

                                  <div>
                                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                                      Cover Letter & Approach
                                    </label>
                                    <textarea
                                      rows={6}
                                      required
                                      value={proposalCover}
                                      onChange={(e) => setProposalCover(e.target.value)}
                                      className="w-full bg-white border border-gray-200/80 rounded-xl p-3.5 text-sm font-medium text-gray-800 focus:outline-none focus:border-emerald-500 leading-relaxed transition-colors no-scrollbar resize-none"
                                      placeholder="Describe your technical approach, relevant past work, and how you will tackle the deliverables..."
                                    />
                                  </div>

                                  <div className="p-3.5 bg-emerald-50/70 rounded-xl flex items-start gap-2.5 text-xs text-emerald-800">
                                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    <span className="leading-relaxed">
                                      Protected by platform escrow milestone custody once your proposal is accepted.
                                    </span>
                                  </div>
                                </div>

                                <div className="p-4 sm:p-6 border-t border-gray-200/70 bg-white">
                                  <motion.button
                                    whileHover={{ scale: 1.01 }}
                                    whileTap={{ scale: 0.97 }}
                                    type="submit"
                                    disabled={proposalSending}
                                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                                  >
                                    {proposalSending ? (
                                      <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Submitting Proposal...
                                      </>
                                    ) : (
                                      <>
                                        <Send className="w-4 h-4" />
                                        Confirm & Submit Proposal
                                      </>
                                    )}
                                  </motion.button>
                                </div>
                              </form>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function FindProjects() {
  return (
    <Suspense fallback={<SkeletonRegion label="Loading projects"><CardListSkeleton count={3} lines={2} /></SkeletonRegion>}>
      <FindProjectsContent />
    </Suspense>
  );
}
