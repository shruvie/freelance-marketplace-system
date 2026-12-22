'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, User, Bell, MessageSquare, Star, LogOut, FileText, Settings, Briefcase, ArrowLeft, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { useRouter, usePathname } from 'next/navigation';
import NotificationSidebar from './NotificationSidebar';
import MessagingSidebar from './MessagingSidebar';
import SavedSidebar from './SavedSidebar';

// Title and subtitle shown in the top bar for shell workspace routes.
// Dashboard overview routes keep the dynamic "Welcome back, <name>" greeting.
const SHELL_PAGE_HEADINGS = {
  // Client pages
  '/client/messages': { title: 'Messages', sub: 'Chat with freelancers about your projects.' },
  '/client/find-freelancers': { title: 'Find Talent', sub: 'Browse verified freelancers and invite them to your projects.' },
  '/client/projects/new': { title: 'Post a Project', sub: 'Describe the work and freelancers can start sending proposals.', back: '/client/projects' },
  '/client/projects': { title: 'Your Posted Projects', sub: 'Create scopes, monitor freelancer proposal volume, and manage hiring lifecycles.' },
  '/client/proposals': { title: 'Proposals Received', sub: 'Compare cover letters, delivery timelines, and rates. Accepting a proposal creates an active contract.' },
  '/client/contracts': { title: 'Contracts Management', sub: 'Review drafts, activate mutual agreements, track milestones, and close contracts.' },
  '/client/milestones': { title: 'Milestones & Deliverables', sub: 'Track deliverables across every active contract and manage milestone approvals.' },
  '/client/payments': { title: 'Payments & Billing', sub: 'Transparent ledger of recorded external transfers and freelancer payment confirmations.' },
  '/client/notifications': { title: 'Notifications', sub: 'Updates on your projects, proposals and payments.' },
  '/client/profile': { title: 'Company Profile', sub: 'How your company appears to freelancers.' },
  '/client/settings': { title: 'Settings', sub: 'Manage your account, privacy and preferences.' },
  // Freelancer pages
  '/freelancer/messages': { title: 'Messages', sub: 'Chat with clients about shortlisted proposals and active contracts.' },
  '/freelancer/find-projects': { title: 'Find Work', sub: 'Browse live opportunities and submit tailored proposals.' },
  '/freelancer/applications': { title: 'Proposals & Discussions', sub: 'Track submitted proposals, shortlisted conversations, and structured offers.' },
  '/freelancer/projects': { title: 'Project Discussions & Offers', sub: 'Coordinate shortlisted work, pre-contract terms, and offer revisions.' },
  '/freelancer/contracts': { title: 'Contracts Management', sub: 'Review drafts, accept final agreements, submit milestones, and confirm payments.' },
  '/freelancer/milestones': { title: 'Milestones & Deliverables', sub: 'Submit deliverables and track approval status independently from payment confirmation.' },
  '/freelancer/earnings': { title: 'Earnings & Payment Ledger', sub: 'Verify external UPI and bank transfers recorded across your contracts.' },
  '/freelancer/notifications': { title: 'Notifications', sub: 'Updates on shortlisted proposals, offers, milestones, and payments.' },
  '/freelancer/profile': { title: 'Freelancer Profile', sub: 'How your expertise, hourly rate, and portfolio appear to clients.' },
  '/freelancer/portfolio': { title: 'Portfolio & Showcases', sub: 'Highlight external portfolio links, GitHub repositories, and case studies.' },
  '/freelancer/settings': { title: 'Settings', sub: 'Manage your account, privacy and preferences.' },
  // Admin pages
  '/admin/users': { title: 'All Users', sub: 'Directory of registered clients, freelancers, and administrators.' },
  '/admin/clients': { title: 'Clients Directory', sub: 'Monitor client accounts, companies, and hiring activity.' },
  '/admin/freelancers': { title: 'Freelancers Directory', sub: 'Monitor verified freelancers, skills, and active engagements.' },
  '/admin/projects': { title: 'Marketplace Projects', sub: 'Inspect posted project scopes, budgets, and live statuses.' },
  '/admin/proposals': { title: 'Proposals Registry', sub: 'Monitor submitted bids, shortlisted candidates, and acceptance status.' },
  '/admin/contracts': { title: 'Contracts Registry', sub: 'Audit contract drafts, acceptances, active milestones, and closures.' },
  '/admin/transactions': { title: 'Payments & Ledger', sub: 'Audit recorded external UPI and bank transfer confirmations.' },
  '/admin/analytics': { title: 'Platform Analytics', sub: 'Live marketplace conversion, volume, and contract metrics.' },
  '/admin/reports': { title: 'Listing Reports', sub: 'Review user-submitted moderation reports and flags.' },
  '/admin/disputes': { title: 'Disputes & Resolutions', sub: 'Monitor disputed external payments and revision requests.' },
  '/admin/blockchain': { title: 'Audit & Verification Log', sub: 'Inspect immutable contract versions and formal acceptance timestamps.' },
  '/admin/settings': { title: 'Admin Settings', sub: 'System status, database summary, and cross-role shortcuts.' },
  '/admin': { title: 'Admin Control Center', sub: 'Unified access to marketplace operations, records, and every portal view.' },
};

export default function Navbar() {
  const [user, setUser] = useState(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Slide-over sidebar state: null | 'notifications' | 'messages' | 'saved'
  const [activeSidebar, setActiveSidebar] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [initialChatPartner, setInitialChatPartner] = useState(null);

  const dropdownRef = useRef(null);
  const loadedTokenRef = useRef(null);
  const router = useRouter();
  const pathname = usePathname();

  const refreshCountsAndData = useCallback(async (currentUser) => {
    if (!currentUser?.id) return;
    setLoadingNotifs(true);
    setLoadingMsgs(true);
    try {
      const [notifsData, convsData] = await Promise.all([
        api.notifications.getAll(currentUser.id).catch(() => []),
        api.messages.getConversations(currentUser.id).catch(() => []),
      ]);
      setNotifications(notifsData || []);
      setConversations(convsData || []);
    } finally {
      setLoadingNotifs(false);
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (!token) {
      loadedTokenRef.current = null;
      setUser(null);
      return;
    }
    if (loadedTokenRef.current === token && user) {
      return;
    }
    api.auth
      .me()
      .then((data) => {
        loadedTokenRef.current = token;
        setUser(data);
        refreshCountsAndData(data);
      })
      .catch(() => {
        loadedTokenRef.current = null;
        setUser(null);
      });
  }, [refreshCountsAndData, pathname, user]);

  // Listen for custom global triggers (e.g. open chat with client, or saved count changed)
  useEffect(() => {
    const onOpenNotifs = () => setActiveSidebar('notifications');
    const onOpenMessages = (e) => {
      const d = e?.detail || {};
      const raw = d.partner || d;
      const pid = raw.partnerId || raw.id || d.partnerId;
      if (pid) {
        setInitialChatPartner({
          partnerId: pid,
          partnerName: raw.partnerName || raw.name || d.partnerName || 'User',
          partnerRole: raw.partnerRole || raw.role || d.partnerRole || 'freelancer',
          partnerTitle: raw.partnerTitle || raw.title || d.partnerTitle || '',
          partnerAvatar: raw.partnerAvatar || raw.avatar || raw.imageUrl || d.partnerAvatar || null,
        });
      } else {
        setInitialChatPartner(null);
      }
      setActiveSidebar('messages');
    };
    window.addEventListener('open-notifications-sidebar', onOpenNotifs);
    window.addEventListener('open-messaging-sidebar', onOpenMessages);
    window.addEventListener('open-messages-sidebar', onOpenMessages);
    return () => {
      window.removeEventListener('open-notifications-sidebar', onOpenNotifs);
      window.removeEventListener('open-messaging-sidebar', onOpenMessages);
      window.removeEventListener('open-messages-sidebar', onOpenMessages);
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refresh_token');
    api.auth.clearCache?.();
    loadedTokenRef.current = null;
    setUser(null);
    setIsDropdownOpen(false);
    setActiveSidebar(null);
    router.push('/');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (user?.role?.toLowerCase() === 'client') {
      router.push(q ? `/client/find-freelancers?q=${encodeURIComponent(q)}` : '/client/find-freelancers');
    } else {
      router.push(q ? `/freelancer/find-projects?q=${encodeURIComponent(q)}` : '/freelancer/find-projects');
    }
  };

  const toggleSidebar = (name) => {
    setIsDropdownOpen(false);
    setInitialChatPartner(null);
    setActiveSidebar((prev) => {
      const next = prev === name ? null : name;
      if (next && user?.id) {
        refreshCountsAndData(user);
      }
      return next;
    });
  };

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;
  const unreadMsgCount = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  const displayName = user?.full_name || user?.name || 'User';
  const isClient = user?.role?.toLowerCase() === 'client';
  const isClientRoute = Boolean(pathname?.startsWith('/client'));
  const isFreelancerRoute = Boolean(pathname?.startsWith('/freelancer'));
  const isAdminRoute = Boolean(pathname?.startsWith('/admin'));
  const isShellArea = Boolean((user && (isClientRoute || isFreelancerRoute)) || isAdminRoute);
  const isClientArea = Boolean(user && (isClient || isClientRoute));
  const pageHeading = Object.entries(SHELL_PAGE_HEADINGS)
    .sort((a, b) => b[0].length - a[0].length)
    .find(([path]) => pathname === path || pathname?.startsWith(`${path}/`))?.[1] || null;
  const defaultSub = isFreelancerRoute
    ? 'Discover live projects, negotiate structured terms, deliver milestones, and confirm payments.'
    : 'Manage projects, review proposals, track contracts, and release milestone payments.';

  return (
    <>
      <nav className={`sticky top-0 z-50 w-full bg-white ${isShellArea ? 'lg:pl-[112px]' : 'border-b border-gray-100'}`}>
        <div className="max-w-[1400px] mx-auto px-6 h-[76px] flex items-center justify-between gap-4">
          {/* Left: Page Heading for Workspace Shell Areas; Freloz Logo + Links for Public/Guest Areas */}
          {isShellArea ? (
            <motion.div
              key={pageHeading ? pageHeading.title : `welcome-${isFreelancerRoute ? 'fl' : 'cl'}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="min-w-0 flex items-center gap-3"
            >
              {pageHeading?.back && (
                <Link
                  href={pageHeading.back}
                  aria-label="Go back"
                  className="w-9 h-9 shrink-0 rounded-md border border-gray-200 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              )}
              <div className="min-w-0 flex flex-col justify-center">
                <span className="text-[17px] sm:text-[19px] font-medium text-gray-900 tracking-tight truncate">
                  {pageHeading ? pageHeading.title : `Welcome back, ${displayName}`}
                </span>
                <p className="hidden md:block text-[12px] text-gray-500 truncate mt-0.5">
                  {pageHeading ? pageHeading.sub : defaultSub}
                </p>
              </div>
            </motion.div>
          ) : (
            <div className={`flex items-center min-w-0 ${!user ? 'lg:flex-1' : 'shrink-0'}`}>
              <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
                <span className="w-9 h-9 rounded-xl bg-[#1C1B20] flex items-center justify-center group-hover:bg-emerald-600 transition-colors">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="8" cy="9" r="3.4" fill="white" />
                    <circle cx="15.5" cy="10.5" r="2.1" fill="white" fillOpacity="0.88" />
                    <circle cx="12" cy="16" r="2.4" fill="white" fillOpacity="0.92" />
                  </svg>
                </span>
                <span className="text-[20px] font-semibold tracking-tight text-gray-900">
                  Freloz
                </span>
              </Link>
            </div>
          )}

          {!isShellArea && (
            <div className={`hidden lg:flex items-center justify-center gap-4 xl:gap-6 text-[13.5px] font-medium text-gray-600 ${!user ? 'shrink-0' : 'flex-1 min-w-0'}`}>
              <Link href="/#features" className="hover:text-gray-900 transition-colors whitespace-nowrap">
                Features
              </Link>
              <Link href="/#how-it-works" className="hover:text-gray-900 transition-colors whitespace-nowrap">
                How It Works
              </Link>
              <Link href="/freelancers" className="hover:text-gray-900 transition-colors whitespace-nowrap">
                Find Talent
              </Link>
              <Link href="/projects" className="hover:text-gray-900 transition-colors whitespace-nowrap">
                Find Projects
              </Link>
              <Link href="/blogs" className="hover:text-gray-900 transition-colors whitespace-nowrap">
                Blogs
              </Link>
              <Link href="/about" className="hover:text-gray-900 transition-colors whitespace-nowrap">
                About Us
              </Link>
              <Link href="/#faq" className="hover:text-gray-900 transition-colors whitespace-nowrap">
                FAQ
              </Link>
            </div>
          )}

          {/* Right: Search Bar + Icons & Profile (or Guest Auth CTAs) */}
          <div className={`flex items-center justify-end gap-3 shrink-0 ${!isShellArea && !user ? 'lg:flex-1' : 'ml-auto'}`}>
            {user ? (
              <div className="flex items-center gap-3">
                <form
                  onSubmit={handleSearchSubmit}
                  className="hidden md:flex items-center w-[200px] lg:w-[240px] mr-1 relative"
                >
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isClientArea ? 'Search talent...' : 'Search projects...'}
                    className="w-full bg-[#F3F4F6] hover:bg-gray-200/70 focus:bg-white text-gray-800 placeholder-gray-400 text-xs font-medium rounded-full pl-9 pr-3.5 py-2 transition-all outline-none border border-transparent focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </form>

                {!isShellArea && (
                  /* Messaging Button -> Opens Slide-Over Messaging Sidebar */
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.93 }}
                    onClick={() => toggleSidebar('messages')}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all relative cursor-pointer ${
                      activeSidebar === 'messages'
                        ? 'bg-emerald-600 text-white border border-emerald-600 shadow-xs'
                        : 'border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300'
                    }`}
                    title="Messages"
                    aria-label="Open messaging sidebar"
                  >
                    <MessageSquare className="w-[18px] h-[18px]" />
                    {unreadMsgCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-emerald-500 text-white text-[10px] font-medium rounded-full flex items-center justify-center ring-2 ring-white">
                        {unreadMsgCount}
                      </span>
                    )}
                  </motion.button>
                )}

                {/* Notifications Button -> Opens Slide-Over Notifications Sidebar */}
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => toggleSidebar('notifications')}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all relative cursor-pointer ${
                    activeSidebar === 'notifications'
                      ? 'bg-emerald-600 text-white border border-emerald-600 shadow-xs'
                      : 'border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300'
                  }`}
                  title="Notifications"
                  aria-label="Open notifications sidebar"
                >
                  <Bell className="w-[18px] h-[18px]" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-emerald-500 text-white text-[10px] font-medium rounded-full flex items-center justify-center ring-2 ring-white">
                      {unreadNotifCount}
                    </span>
                  )}
                </motion.button>

                {!isClientArea && !isAdminRoute && (
                  /* Saved / Starred Button -> Opens Slide-Over Saved Sidebar */
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.93 }}
                    onClick={() => toggleSidebar('saved')}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all relative cursor-pointer ${
                      activeSidebar === 'saved'
                        ? 'bg-amber-500 text-white border border-amber-500 shadow-xs'
                        : 'border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300'
                    }`}
                    title="Saved items"
                    aria-label="Open saved items sidebar"
                  >
                    <Star className={`w-[18px] h-[18px] ${activeSidebar === 'saved' ? 'fill-current' : ''}`} />
                  </motion.button>
                )}

                {/* Profile Dropdown */}
                <div className="relative" ref={dropdownRef}>
                  <motion.button
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 border border-gray-200 hover:border-emerald-400 transition-all overflow-hidden focus:outline-none cursor-pointer"
                  >
                    {user.profile?.profile_image ? (
                      <img
                        src={user.profile.profile_image}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5 text-gray-400" />
                    )}
                  </motion.button>

                  <AnimatePresence>
                    {isDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.96 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                        className="absolute right-0 mt-3 w-56 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 origin-top-right"
                      >
                        <div className="px-4 py-2.5 border-b border-gray-50 mb-1.5">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {displayName}
                          </p>
                          <p className="text-xs text-gray-400 truncate">{user.email}</p>
                        </div>

                        {user.role?.toLowerCase() === 'client' ? (
                          <Link href="/client/dashboard">
                            <div
                              onClick={() => setIsDropdownOpen(false)}
                              className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
                            >
                              <Briefcase className="w-4 h-4 text-emerald-600" />
                              Client Dashboard
                            </div>
                          </Link>
                        ) : (
                          <Link href="/freelancer/dashboard">
                            <div
                              onClick={() => setIsDropdownOpen(false)}
                              className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
                            >
                              <Briefcase className="w-4 h-4 text-emerald-600" />
                              Freelancer Dashboard
                            </div>
                          </Link>
                        )}

                        <Link href="/admin">
                          <div
                            onClick={() => setIsDropdownOpen(false)}
                            className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
                          >
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            Admin Control Center
                          </div>
                        </Link>

                        <Link href={`/${user.role?.toLowerCase() === 'client' ? 'client' : 'freelancer'}/profile`}>
                          <div
                            onClick={() => setIsDropdownOpen(false)}
                            className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
                          >
                            <User className="w-4 h-4 text-gray-400" />
                            My Profile
                          </div>
                        </Link>

                        <Link
                          href={
                            user.role?.toLowerCase() === 'client'
                              ? '/client/proposals'
                              : '/freelancer/applications'
                          }
                        >
                          <div
                            onClick={() => setIsDropdownOpen(false)}
                            className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
                          >
                            <Briefcase className="w-4 h-4 text-gray-400" />
                            {user.role?.toLowerCase() === 'client'
                              ? 'Proposals Received'
                              : 'My Applications'}
                          </div>
                        </Link>

                        <Link href={`/${user.role?.toLowerCase() === 'client' ? 'client' : 'freelancer'}/contracts`}>
                          <div
                            onClick={() => setIsDropdownOpen(false)}
                            className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
                          >
                            <FileText className="w-4 h-4 text-gray-400" />
                            My Contracts
                          </div>
                        </Link>

                        <Link href={`/${user.role?.toLowerCase() === 'client' ? 'client' : 'freelancer'}/settings`}>
                          <div
                            onClick={() => setIsDropdownOpen(false)}
                            className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
                          >
                            <Settings className="w-4 h-4 text-gray-400" />
                            Settings
                          </div>
                        </Link>

                        <div className="border-t border-gray-50 mt-1.5 pt-1.5">
                          <div
                            onClick={handleSignOut}
                            className="flex items-center gap-3 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
                          >
                            <LogOut className="w-4 h-4 text-red-500" />
                            Log Out
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="text-[14px] font-medium text-gray-700 hover:text-black px-2 py-1.5 transition-colors whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-5 py-2.5 bg-black text-white rounded-full text-[14px] font-medium hover:bg-gray-800 transition-colors whitespace-nowrap"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Slide-Over Sidebars triggered from Navbar */}
      <NotificationSidebar
        isOpen={activeSidebar === 'notifications'}
        onClose={() => setActiveSidebar(null)}
        user={user}
        notifications={notifications}
        loading={loadingNotifs}
        onNotificationsChange={setNotifications}
      />

      <MessagingSidebar
        isOpen={activeSidebar === 'messages'}
        onClose={() => {
          setActiveSidebar(null);
          setInitialChatPartner(null);
        }}
        user={user}
        conversations={conversations}
        loading={loadingMsgs}
        onConversationsChange={setConversations}
        initialPartner={initialChatPartner}
      />

      <SavedSidebar
        isOpen={activeSidebar === 'saved'}
        onClose={() => setActiveSidebar(null)}
        user={user}
      />
    </>
  );
}
