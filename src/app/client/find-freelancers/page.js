'use client';
import { SkeletonRegion, CardGridSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useMemo, Suspense } from 'react';
import FilterCombobox from '@/components/FilterCombobox';
import { SKILL_KEYWORDS, DESIGNATION_KEYWORDS } from '@/lib/talentKeywords';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, MapPin, Star, Bookmark, ShieldCheck, ChevronDown, Check, X, Send, Loader2, ExternalLink, Briefcase, Mail, MessageSquare, SlidersHorizontal } from 'lucide-react';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';

function FindFreelancersContent() {
  const searchParams = useSearchParams();
  const searchQ = searchParams?.get('q') || '';
  const [cachedList] = useState(() => readPageCache(`client:find-freelancers:${searchQ}`));

  const [user, setUser] = useState(null);
  const [rawFreelancers, setRawFreelancers] = useState(cachedList ?? []);
  const [freelancers, setFreelancers] = useState(cachedList ?? []);
  const [loading, setLoading] = useState(!cachedList);
  const [selectedFreelancer, setSelectedFreelancer] = useState(null);
  const [savedFreelancers, setSavedFreelancers] = useState([]);

  // Invite modal state inside drawer
  const [isInviting, setIsInviting] = useState(false);
  const [inviteJobTitle, setInviteJobTitle] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteSending, setInviteSending] = useState(false);
  
  // Filter States
  const [minRate, setMinRate] = useState('');
  const [maxRate, setMaxRate] = useState('');
  const [ratingFilter, setRatingFilter] = useState(null);
  const [selectedSkill, setSelectedSkill] = useState('');
  const [locationFilter, setLocationFilter] = useState('');

  // 1. Fetch current client user
  useEffect(() => {
    api.auth.me().then(data => {
      setUser(data);
    }).catch(console.error);
  }, []);

  // 2. Fetch live freelancers from database
  const loadFreelancers = async () => {
    const cacheKey = `client:find-freelancers:${searchQ}`;
    const snapshot = readPageCache(cacheKey);
    if (snapshot) {
      setRawFreelancers(snapshot);
      setFreelancers(snapshot);
    } else {
      setLoading(true);
    }
    try {
      const data = await api.freelancers.getAll({ q: searchQ });
      setRawFreelancers(data || []);
      setFreelancers(data || []);
      writePageCache(cacheKey, data || []);
    } catch (err) {
      console.error("Failed to fetch freelancers:", err);
      toast.error("Failed to load freelancers from server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFreelancers();
  }, [searchQ]);

  // Close overlay on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isInviting) {
          setIsInviting(false);
        } else {
          setSelectedFreelancer(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isInviting]);

  // Lock background scroll when drawer is open
  useEffect(() => {
    if (selectedFreelancer) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [selectedFreelancer]);

  // Filter Logic over fetched data
  useEffect(() => {
    let filtered = [...rawFreelancers];

    if (searchQ) {
      const q = searchQ.toLowerCase();
      filtered = filtered.filter(f => 
        (f.name && f.name.toLowerCase().includes(q)) ||
        (f.title && f.title.toLowerCase().includes(q)) ||
        (f.skills && f.skills.some(s => s.toLowerCase().includes(q)))
      );
    }

    const term = selectedSkill.trim().toLowerCase();
    if (term) {
      filtered = filtered.filter(f =>
        (f.title && f.title.toLowerCase().includes(term)) ||
        (f.skills && f.skills.some(s => s.toLowerCase().includes(term))) ||
        (f.bio && f.bio.toLowerCase().includes(term))
      );
    }

    const loc = locationFilter.trim().toLowerCase();
    if (loc) {
      filtered = filtered.filter(f => f.location && f.location.toLowerCase().includes(loc));
    }
    
    if (ratingFilter) {
      filtered = filtered.filter(f => f.rating >= ratingFilter);
    }
    
    if (minRate && !isNaN(minRate)) {
      filtered = filtered.filter(f => (f.rawRate || 0) >= Number(minRate));
    }
    
    if (maxRate && !isNaN(maxRate)) {
      filtered = filtered.filter(f => (f.rawRate || 0) <= Number(maxRate));
    }
    
    setFreelancers(filtered);
  }, [selectedSkill, locationFilter, ratingFilter, minRate, maxRate, searchQ, rawFreelancers]);

  const resetFilters = () => {
    setSelectedSkill('');
    setLocationFilter('');
    setRatingFilter(null);
    setMinRate('');
    setMaxRate('');
  };

  const toggleSave = (id) => {
    setSavedFreelancers(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      localStorage.setItem('saved_freelancers', JSON.stringify(next));
      window.dispatchEvent(new Event('saved-items-updated'));
      return next;
    });
  };

  useEffect(() => {
    const syncSaved = () => {
      try {
        const ids = JSON.parse(localStorage.getItem('saved_freelancers') || '[]');
        setSavedFreelancers(Array.isArray(ids) ? ids : []);
      } catch (_) {}
    };
    syncSaved();
    const onSelectSaved = (e) => {
      if (e?.detail) setSelectedFreelancer(e.detail);
    };
    window.addEventListener('saved-items-updated', syncSaved);
    window.addEventListener('select-saved-item', onSelectSaved);
    return () => {
      window.removeEventListener('saved-items-updated', syncSaved);
      window.removeEventListener('select-saved-item', onSelectSaved);
    };
  }, []);

  const handleMessageTalent = (freelancer) => {
    const partner = {
      partnerId: freelancer.id,
      partnerName: freelancer.name,
      partnerRole: 'freelancer',
      partnerTitle: freelancer.title,
      partnerAvatar: freelancer.imageUrl || null,
    };
    setSelectedFreelancer(null);
    window.dispatchEvent(new CustomEvent('open-messaging-sidebar', { detail: { partner } }));
  };

  const handleOpenInvite = (freelancer) => {
    setInviteJobTitle('AI & Next.js Full-Stack Architecture');
    setInviteMessage(`Hello ${freelancer.name},\n\nWe came across your profile and would love to discuss an ongoing project with our team. Your background in ${freelancer.skills?.slice(0, 3).join(', ')} is an ideal match.`);
    setIsInviting(true);
  };

  const handleSendInvite = (e) => {
    e.preventDefault();
    setInviteSending(true);
    setTimeout(() => {
      setInviteSending(false);
      setIsInviting(false);
      toast.success(`Invitation sent to ${selectedFreelancer?.name}!`);
    }, 600);
  };

  // Suggestions: curated keywords + whatever real profiles contain.
  const specializationOptions = useMemo(() => {
    const seen = new Set();
    const out = [];
    const add = (label, tag) => {
      const key = label?.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({ label: label.trim(), tag });
    };
    rawFreelancers.forEach(f => {
      add(f.title, 'Role');
      (f.skills || []).forEach(s => add(s, 'Skill'));
    });
    DESIGNATION_KEYWORDS.forEach(d => add(d, 'Role'));
    SKILL_KEYWORDS.forEach(s => add(s, 'Skill'));
    return out;
  }, [rawFreelancers]);

  const locationOptions = useMemo(() => {
    const seen = new Set();
    const out = [];
    const add = (label) => {
      const key = label?.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({ label: label.trim() });
    };
    rawFreelancers.forEach(f => {
      if (!f.location) return;
      add(f.location);
      // also offer each part, e.g. "Bangalore, India" -> "India"
      f.location.split(',').forEach(part => add(part));
    });
    return out;
  }, [rawFreelancers]);

  const getRatingPillClass = (r) => {
    const score = Number(r || 0);
    if (score >= 4) return 'bg-emerald-500 text-white';
    if (score >= 2) return 'bg-yellow-500 text-white';
    return 'bg-red-500 text-white';
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        
        {/* Left Column: Property Filter */}
        <div className="lg:col-span-3 lg:sticky lg:top-[92px] self-start">
          <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
                <h2 className="text-base font-medium text-gray-900">Talent Filters</h2>
              </div>
              <button 
                onClick={resetFilters}
                className="text-emerald-600 hover:text-emerald-700 text-xs font-medium cursor-pointer transition-colors"
              >
                Reset all
              </button>
            </div>

            {/* Specialization Skill */}
            <div className="mb-6">
              <label className="block text-[13px] font-medium text-gray-500 mb-2">Specialization</label>
              <FilterCombobox
                value={selectedSkill}
                onChange={setSelectedSkill}
                options={specializationOptions}
                placeholder="Skill or role, e.g. React"
                icon={Search}
              />
            </div>

            {/* Location */}
            <div className="mb-6">
              <label className="block text-[13px] font-medium text-gray-500 mb-2">Location</label>
              <FilterCombobox
                value={locationFilter}
                onChange={setLocationFilter}
                options={locationOptions}
                placeholder="City or country"
                icon={MapPin}
              />
            </div>

            {/* Minimum Rating */}
            <div className="mb-6">
              <label className="block text-[13px] font-medium text-gray-500 mb-2">Minimum Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <motion.button 
                    key={star}
                    whileTap={{ scale: 0.93 }}
                    onClick={() => setRatingFilter(ratingFilter === star ? null : star)}
                    className={`flex-1 py-2 text-xs font-medium rounded-xl transition-all cursor-pointer ${
                      ratingFilter === star 
                        ? 'bg-emerald-600 text-white' 
                        : 'bg-[#F5F7F8] text-gray-600 hover:bg-gray-200/70'
                    }`}
                  >
                    {star}★
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Hourly Rate Range */}
            <div>
              <label className="block text-[13px] font-medium text-gray-500 mb-2">Hourly Rate ($/hr)</label>
              <div className="flex items-center gap-3">
                <input 
                  type="number" 
                  value={minRate}
                  onChange={(e) => setMinRate(e.target.value)}
                  placeholder="Min" 
                  className="w-full bg-[#F5F7F8] hover:bg-gray-100/90 focus:bg-white rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-800 placeholder-gray-400 outline-none ring-1 ring-transparent focus:ring-emerald-500 transition-all" 
                />
                <input 
                  type="number" 
                  value={maxRate}
                  onChange={(e) => setMaxRate(e.target.value)}
                  placeholder="Max" 
                  className="w-full bg-[#F5F7F8] hover:bg-gray-100/90 focus:bg-white rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-800 placeholder-gray-400 outline-none ring-1 ring-transparent focus:ring-emerald-500 transition-all" 
                />
              </div>
            </div>
          </div>
        </div>

        {/* Middle Column: Freelancers Feed */}
        <div className="lg:col-span-9 space-y-6">
          {searchQ && (
            <div className="flex items-center justify-between text-xs font-medium text-gray-500 bg-white border border-gray-200/80 px-4 py-2.5 rounded-xl">
              <span>Showing results for &ldquo;{searchQ}&rdquo;</span>
              <Link href="/client/find-freelancers" className="text-emerald-600 hover:underline">
                Clear filter
              </Link>
            </div>
          )}

          {loading ? (
            <SkeletonRegion label="Loading talent"><CardGridSkeleton count={6} /></SkeletonRegion>
          ) : freelancers.length === 0 ? (
            <div className="bg-white border border-gray-200/80 rounded-2xl p-8 text-center text-gray-500">
              No freelancers match your current filter parameters.
              {searchQ && (
                <div className="mt-3">
                  <Link href="/client/find-freelancers" className="text-emerald-600 font-medium text-sm hover:underline">
                    Clear search query
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {freelancers.map((freelancer, idx) => {
              const isSaved = savedFreelancers.includes(freelancer.id);
              return (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                key={freelancer.id}
                onClick={() => setSelectedFreelancer(freelancer)}
                className="bg-white border border-gray-200/80 hover:border-gray-300/90 hover:shadow-sm rounded-2xl p-5 relative cursor-pointer transition-all group flex flex-col"
              >
                {/* Save */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSave(freelancer.id);
                  }}
                  className="absolute top-4 right-4 flex items-center gap-1.5 px-3 py-1 rounded-full border border-gray-200 text-[11px] font-medium text-gray-600 hover:bg-gray-50 transition-colors z-10"
                >
                  {isSaved ? 'Saved' : 'Save'} <Bookmark className={`w-3 h-3 ${isSaved ? 'fill-emerald-600 text-emerald-600' : ''}`} />
                </button>

                {/* Avatar + Color-Coded Rating Pill Directly Below */}
                <div className="flex flex-col items-center mt-3">
                  <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-100">
                    <img src={freelancer.imageUrl} alt={freelancer.name} className="w-full h-full object-cover" />
                  </div>
                  <div
                    className={`mt-2 inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[12px] font-medium tabular-nums ${getRatingPillClass(
                      freelancer.rating
                    )}`}
                  >
                    <Star className="w-3 h-3 fill-current" />
                    <span>{Number(freelancer.rating).toFixed(1)}</span>
                  </div>
                </div>

                {/* Name & designation */}
                <div className="text-center mt-3">
                  <h3 className="text-[19px] font-medium text-gray-900 group-hover:text-emerald-600 transition-colors truncate">
                    {freelancer.name}
                  </h3>
                  <p className="text-[12px] text-gray-500 truncate mt-0.5">{freelancer.title}</p>
                </div>

                {/* Location */}
                {freelancer.location && (
                  <p className="mt-4 text-[13px] text-gray-800 flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" /> {freelancer.location}
                  </p>
                )}

                {/* Skills */}
                <div className="flex flex-wrap items-center gap-1.5 mt-3">
                  {freelancer.skills.slice(0, 4).map(skill => (
                    <span key={skill} className="px-2.5 py-0.5 bg-[#F5F7F8] text-gray-700 text-[10.5px] font-medium rounded-full">
                      {skill}
                    </span>
                  ))}
                  {freelancer.skills.length > 4 && (
                    <span className="text-gray-400 text-[10.5px] font-medium">
                      +{freelancer.skills.length - 4} more
                    </span>
                  )}
                </div>

                {/* Rate + CTA */}
                <div className="flex items-center justify-between gap-2 mt-auto pt-5">
                  <span className="text-[15px] font-medium text-gray-900 whitespace-nowrap">{freelancer.hourlyRate}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFreelancer(freelancer);
                      handleOpenInvite(freelancer);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[12px] font-medium transition-colors shrink-0"
                  >
                    Hire Talent
                  </button>
                </div>
              </motion.div>
              );
            })}
            </div>
          )}
        </div>

      </div>

      {/* Right-Side Slide-Over Overlay Drawer for Freelancer Details */}
      <AnimatePresence>
        {selectedFreelancer && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!inviteSending) setSelectedFreelancer(null);
              }}
              className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            />

            <div className="fixed inset-y-0 right-0 max-w-full flex pl-8 sm:pl-16">
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 28, stiffness: 260 }}
                className="w-screen max-w-2xl bg-white shadow-2xl flex flex-col h-full overflow-hidden"
              >
                {/* Header */}
                <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-100">
                      <img src={selectedFreelancer.imageUrl} alt={selectedFreelancer.name} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-medium text-gray-900 leading-none">{selectedFreelancer.name}</h3>
                        {selectedFreelancer.isVerified && <ShieldCheck className="w-4 h-4 text-emerald-600" />}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">{selectedFreelancer.title} • {selectedFreelancer.location}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => toggleSave(selectedFreelancer.id)}
                      className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors"
                      title="Save Freelancer"
                    >
                      <Bookmark className={`w-5 h-5 ${savedFreelancers.includes(selectedFreelancer.id) ? 'fill-emerald-600 text-emerald-600' : ''}`} />
                    </button>
                    <button 
                      onClick={() => setSelectedFreelancer(null)}
                      className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors"
                      title="Close"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8">
                  {/* Highlights Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-[#F8F9FA] rounded-2xl">
                    <div>
                      <span className="text-xs text-gray-400 block font-medium">Hourly Rate</span>
                      <span className="text-lg font-medium text-gray-900">{selectedFreelancer.hourlyRate}</span>
                      <span className="text-[11px] text-gray-500 block">Negotiable</span>
                    </div>
                    <div>
                      <span className="text-xs text-gray-400 block font-medium">Rating</span>
                      <span className="text-sm font-medium text-gray-900 block mt-1">★ {Number(selectedFreelancer.rating).toFixed(1)} / 5.0</span>
                    </div>
                    <div>
                      <span className="text-xs text-gray-400 block font-medium">Experience</span>
                      <span className="text-sm font-medium text-gray-900 block mt-1">{selectedFreelancer.experienceYears}+ years</span>
                    </div>
                    <div>
                      <span className="text-xs text-gray-400 block font-medium">Reviews</span>
                      <span className="text-sm font-medium text-gray-900 block mt-1">{selectedFreelancer.reviews} verified</span>
                    </div>
                  </div>

                  {/* Bio */}
                  <div>
                    <h3 className="text-base font-medium text-gray-900 mb-3">About the Freelancer</h3>
                    <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                      {selectedFreelancer.bio}
                    </p>
                  </div>

                  {/* Skills */}
                  <div>
                    <h3 className="text-base font-medium text-gray-900 mb-3">Verified Skills</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedFreelancer.skills.map((skill) => (
                        <span key={skill} className="px-3.5 py-1.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-full">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* External Links */}
                  {(selectedFreelancer.portfolioUrl || selectedFreelancer.githubUrl || selectedFreelancer.linkedinUrl) && (
                    <div>
                      <h3 className="text-base font-medium text-gray-900 mb-3">Verified Links</h3>
                      <div className="flex flex-wrap gap-3">
                        {selectedFreelancer.portfolioUrl && (
                          <a href={selectedFreelancer.portfolioUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:underline bg-emerald-50 px-3 py-1.5 rounded-lg">
                            <ExternalLink className="w-3.5 h-3.5" /> Portfolio
                          </a>
                        )}
                        {selectedFreelancer.githubUrl && (
                          <a href={selectedFreelancer.githubUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs font-medium text-gray-700 hover:underline bg-gray-100 px-3 py-1.5 rounded-lg">
                            <ExternalLink className="w-3.5 h-3.5" /> GitHub Profile
                          </a>
                        )}
                        {selectedFreelancer.linkedinUrl && (
                          <a href={selectedFreelancer.linkedinUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline bg-blue-50 px-3 py-1.5 rounded-lg">
                            <ExternalLink className="w-3.5 h-3.5" /> LinkedIn
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Invite to Job Modal */}
                  <AnimatePresence>
                    {isInviting && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="bg-emerald-50/60 rounded-2xl p-6 border border-emerald-100 space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-gray-900 text-base">Send Work Invitation</h4>
                          <button 
                            type="button" 
                            onClick={() => setIsInviting(false)}
                            className="text-xs text-gray-400 hover:text-gray-600 font-medium"
                          >
                            Cancel
                          </button>
                        </div>

                        <form onSubmit={handleSendInvite} className="space-y-4">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Project Name</label>
                            <input 
                              type="text" 
                              required
                              value={inviteJobTitle}
                              onChange={(e) => setInviteJobTitle(e.target.value)}
                              className="w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2 text-sm font-medium focus:outline-none focus:border-emerald-500"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">Invitation Message</label>
                            <textarea 
                              rows={4}
                              required
                              value={inviteMessage}
                              onChange={(e) => setInviteMessage(e.target.value)}
                              className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm font-medium focus:outline-none focus:border-emerald-500 leading-relaxed"
                            />
                          </div>

                          <button 
                            type="submit"
                            disabled={inviteSending}
                            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl text-sm transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
                          >
                            {inviteSending ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Sending Invitation...
                              </>
                            ) : (
                              <>
                                <Send className="w-4 h-4" />
                                Send Job Invitation
                              </>
                            )}
                          </button>
                        </form>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Sticky Action Footer */}
                <div className="p-4 sm:p-6 border-t border-gray-100 bg-white flex items-center gap-3">
                  <motion.button 
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleOpenInvite(selectedFreelancer)}
                    className="flex-1 py-3 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl text-sm transition-colors text-center cursor-pointer"
                  >
                    Hire / Send Job Invitation
                  </motion.button>
                  <motion.button 
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleMessageTalent(selectedFreelancer)}
                    className="py-3 px-4 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-800 font-medium rounded-xl text-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Message
                  </motion.button>
                  <motion.button 
                    whileTap={{ scale: 0.97 }}
                    onClick={() => toggleSave(selectedFreelancer.id)}
                    className="py-3 px-4 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 font-medium rounded-xl text-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bookmark className={`w-4 h-4 ${savedFreelancers.includes(selectedFreelancer.id) ? 'fill-emerald-600 text-emerald-600' : ''}`} />
                    {savedFreelancers.includes(selectedFreelancer.id) ? 'Saved' : 'Save'}
                  </motion.button>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function FindFreelancers() {
  return (
    <Suspense fallback={<SkeletonRegion label="Loading talent"><CardGridSkeleton count={6} /></SkeletonRegion>}>
      <FindFreelancersContent />
    </Suspense>
  );
}
