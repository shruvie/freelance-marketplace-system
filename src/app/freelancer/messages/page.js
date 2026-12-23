'use client';
import { SkeletonRegion, ListRowsSkeleton } from '@/components/Skeleton';

import { Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { MessageSquare, Search, User } from 'lucide-react';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import DirectChat, { prefetchDirectChat } from '@/components/workflow/DirectChat';

const LIST_REFRESH_MS = 12000;
// WhatsApp-style time: "1:18 AM" today, "Yesterday", weekday this week, else "12 Dec".
function formatChatTime(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const startOfDay = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86400000);
  if (days <= 0) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString('en-GB', { weekday: 'short' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

const PAGE_KEY = 'messages:unified:list';

function MessagesContent() {
  const searchParams = useSearchParams();
  const targetProjectId = searchParams?.get('project_id') || null;
  const targetPartnerId =
    searchParams?.get('partner_id') || searchParams?.get('freelancer_id') || null;
  const targetProposalId = searchParams?.get('proposal_id') || null;
  const targetPanel = searchParams?.get('panel') || null;

  const [cached] = useState(() => readPageCache(PAGE_KEY));
  const [user, setUser] = useState(cached?.user ?? null);
  const [conversations, setConversations] = useState(cached?.conversations ?? []);
  const [projectDiscussions, setProjectDiscussions] = useState(cached?.discussions ?? []);
  const [activeKey, setActiveKey] = useState(null);
  const [fallbackTarget, setFallbackTarget] = useState(null);
  const [chatOpenOnMobile, setChatOpenOnMobile] = useState(
    Boolean(targetProjectId || targetPartnerId || targetProposalId)
  );
  const [loading, setLoading] = useState(!cached);
  const [searchQuery, setSearchQuery] = useState('');
  const appliedQueryRef = useRef(null);
  const querySig = `${targetProjectId || ''}:${targetPartnerId || ''}:${targetProposalId || ''}`;

  useEffect(() => {
    let mounted = true;
    async function init() {
      const hadSnapshot = Boolean(readPageCache(PAGE_KEY));
      if (!hadSnapshot) setLoading(true);
      try {
        const me = await api.auth.me();
        if (!mounted) return;
        setUser(me);
        if (me?.id) {
          const [convs, discList] = await Promise.all([
            api.messages.getConversations(me.id),
            api.discussions.listMine().catch(() => []),
          ]);
          if (!mounted) return;
          const convList = Array.isArray(convs) ? convs : [];
          const discs = Array.isArray(discList) ? discList : [];
          setConversations(convList);
          setProjectDiscussions(discs);

          writePageCache(PAGE_KEY, {
            user: me,
            conversations: convList,
            discussions: discs,
          });

          // Silently pre-warm top threads & discussions so switching chats feels instant
          const prefix = me.role?.toLowerCase() === 'client' ? 'client' : 'freelancer';
          discs
            .filter((d) => d.isShortlisted || d.offerId || d.contractId || d.conversationId)
            .slice(0, 5)
            .forEach((d) => {
              const fId = prefix === 'client' ? d.partner?.id : me.id;
              prefetchDirectChat(me.id, d.partner?.id, d.projectId, fId, d.proposalId);
            });
          convList.slice(0, 4).forEach((c) => {
            prefetchDirectChat(me.id, c.partnerId);
          });
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      Promise.all([
        api.messages.getConversations(user.id).catch(() => null),
        api.discussions.listMine().catch(() => null),
      ]).then(([convs, discs]) => {
        if (Array.isArray(convs)) setConversations(convs);
        if (Array.isArray(discs)) setProjectDiscussions(discs);
      });
    }, LIST_REFRESH_MS);
    return () => clearInterval(timer);
  }, [user?.id]);

  const rolePrefix = user?.role?.toLowerCase() === 'client' ? 'client' : 'freelancer';

  // Build unified chat list combining project discussions (shortlisted/offered/chatted/targeted) & direct-only chats
  const unifiedItems = useMemo(() => {
    const convByPartner = new Map();
    for (const c of conversations) {
      convByPartner.set(String(c.partnerId), c);
    }

    const items = [];
    const seenKeys = new Set();
    const projCountByPartner = new Map();

    const activeDiscussions = projectDiscussions.filter((d) => {
      const isTargeted =
        (targetProjectId && String(d.projectId) === String(targetProjectId)) &&
        (!targetPartnerId || String(d.partner?.id) === String(targetPartnerId)) &&
        (!targetProposalId || String(d.proposalId) === String(targetProposalId));
      return Boolean(
        d.isShortlisted || d.offerId || d.contractId || d.conversationId || d.lastMessage || isTargeted
      );
    });

    for (const d of activeDiscussions) {
      const pid = d.partner?.id ? String(d.partner.id) : 'none';
      projCountByPartner.set(pid, (projCountByPartner.get(pid) || 0) + 1);
    }

    const coveredPartners = new Set();
    for (const d of activeDiscussions) {
      const partnerId = d.partner?.id || null;
      const partnerKey = partnerId ? String(partnerId) : null;
      const key = `proj:${d.projectId}:${partnerKey || 'none'}:${d.proposalId || ''}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      if (partnerKey) coveredPartners.add(partnerKey);

      const convMatch = partnerKey ? convByPartner.get(partnerKey) : null;
      const isSingleProjWithPartner = partnerKey && projCountByPartner.get(partnerKey) === 1;

      items.push({
        itemKey: key,
        partnerId,
        partnerName: d.partner?.name || (rolePrefix === 'client' ? 'Freelancer' : 'Client'),
        partnerTitle: d.partner?.title || '',
        partnerAvatar: d.partner?.avatar || null,
        partnerRole: d.partner?.role || (rolePrefix === 'client' ? 'freelancer' : 'client'),
        projectId: d.projectId,
        proposalId: d.proposalId || null,
        projectTitle: d.projectTitle,
        isShortlisted: Boolean(d.isShortlisted),
        offerStatus: d.offerStatus || null,
        contractStatus: d.contractStatus || null,
        lastMessage:
          d.lastMessage || (isSingleProjWithPartner ? convMatch?.lastMessage : null) || null,
        lastMessageAt:
          d.lastMessageAt || (isSingleProjWithPartner ? convMatch?.lastMessageAt : null) || null,
        unreadCount: Math.max(
          Number(d.unreadCount || 0),
          isSingleProjWithPartner ? Number(convMatch?.unreadCount || 0) : 0
        ),
      });
    }

    for (const c of conversations) {
      const partnerKey = String(c.partnerId);
      if (coveredPartners.has(partnerKey)) continue;
      items.push({
        itemKey: `dir:${partnerKey}`,
        partnerId: c.partnerId,
        partnerName: c.partnerName,
        partnerTitle: c.partnerTitle,
        partnerAvatar: c.partnerAvatar || null,
        partnerRole: c.partnerRole,
        projectId: null,
        proposalId: null,
        projectTitle: null,
        isShortlisted: false,
        offerStatus: null,
        contractStatus: null,
        lastMessage: c.lastMessage || null,
        lastMessageAt: c.lastMessageAt || null,
        unreadCount: Number(c.unreadCount || 0),
      });
    }

    // Most recent conversation first; chats with no messages yet go last.
    const ts = (i) => (i.lastMessageAt ? new Date(i.lastMessageAt).getTime() : 0);
    return items.sort((a, b) => ts(b) - ts(a));
  }, [conversations, projectDiscussions, rolePrefix, targetProjectId, targetPartnerId, targetProposalId]);

  // Apply URL deep-link query params once per navigation, without snapping back on list updates
  useEffect(() => {
    if (loading) return;
    const hasQueryTarget = Boolean(targetProjectId || targetPartnerId || targetProposalId);

    if (hasQueryTarget) {
      if (appliedQueryRef.current === querySig) return;

      const findMatch = () => {
        if (targetProposalId) {
          const m = unifiedItems.find((i) => String(i.proposalId) === String(targetProposalId));
          if (m) return m;
        }
        if (targetProjectId && targetPartnerId) {
          const m = unifiedItems.find(
            (i) =>
              String(i.projectId) === String(targetProjectId) &&
              String(i.partnerId) === String(targetPartnerId)
          );
          if (m) return m;
        }
        if (targetProjectId) {
          const m = unifiedItems.find((i) => String(i.projectId) === String(targetProjectId));
          if (m) return m;
        }
        if (targetPartnerId) {
          const m = unifiedItems.find((i) => String(i.partnerId) === String(targetPartnerId));
          if (m) return m;
        }
        return null;
      };

      appliedQueryRef.current = querySig;
      const match = findMatch();
      if (match) {
        setFallbackTarget(null);
        setActiveKey(match.itemKey);
        setChatOpenOnMobile(true);
        return;
      }

      // URL targets a project or partner not yet in list (e.g. client opened a project with 0 shortlisted yet)
      const pidNum = targetPartnerId ? Number(targetPartnerId) : null;
      const projNum = targetProjectId ? Number(targetProjectId) : null;
      const propNum = targetProposalId ? Number(targetProposalId) : null;
      const syntheticKey = `target:${projNum || ''}:${pidNum || ''}:${propNum || ''}`;
      setFallbackTarget({
        itemKey: syntheticKey,
        partnerId: pidNum,
        partnerName: rolePrefix === 'client' ? 'Freelancer' : 'Client',
        partnerTitle: '',
        partnerAvatar: null,
        partnerRole: rolePrefix === 'client' ? 'freelancer' : 'client',
        projectId: projNum,
        proposalId: propNum,
        projectTitle: null,
        isShortlisted: false,
        offerStatus: null,
        contractStatus: null,
      });
      setActiveKey(syntheticKey);
      setChatOpenOnMobile(true);
      return;
    }

    appliedQueryRef.current = null;
    setFallbackTarget(null);
    setActiveKey((prev) => {
      if (prev && unifiedItems.some((i) => i.itemKey === prev)) return prev;
      return unifiedItems[0]?.itemKey || null;
    });
  }, [
    loading,
    unifiedItems,
    querySig,
    targetProjectId,
    targetPartnerId,
    targetProposalId,
    rolePrefix,
  ]);

  const activeItem =
    unifiedItems.find((i) => i.itemKey === activeKey) ||
    (fallbackTarget && fallbackTarget.itemKey === activeKey ? fallbackTarget : null) ||
    null;

  const selectItem = (item) => {
    appliedQueryRef.current = querySig;
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setFallbackTarget(null);
    setActiveKey(item.itemKey);
    setChatOpenOnMobile(true);
    setConversations((prev) =>
      prev.map((c) => (c.partnerId === item.partnerId ? { ...c, unreadCount: 0 } : c))
    );
    setProjectDiscussions((prev) =>
      prev.map((d) =>
        d.projectId === item.projectId && d.partner?.id === item.partnerId
          ? { ...d, unreadCount: 0 }
          : d
      )
    );
  };

  const handleSent = (saved, sentProjectId) => {
    if (!activeItem) return;
    setConversations((prev) => [
      {
        partnerId: activeItem.partnerId,
        partnerName: activeItem.partnerName,
        partnerTitle: activeItem.partnerTitle,
        partnerAvatar: activeItem.partnerAvatar,
        partnerRole: activeItem.partnerRole,
        lastMessage: saved.message,
        lastMessageAt: saved.createdAt,
        lastSenderId: user?.id,
        unreadCount: 0,
      },
      ...prev.filter((c) => c.partnerId !== activeItem.partnerId),
    ]);
    if (sentProjectId) {
      setProjectDiscussions((prev) =>
        prev.map((d) =>
          Number(d.projectId) === Number(sentProjectId) &&
          Number(d.partner?.id) === Number(activeItem.partnerId)
            ? { ...d, lastMessage: saved.message, lastMessageAt: saved.createdAt, unreadCount: 0 }
            : d
        )
      );
    }
  };

  const filteredItems = unifiedItems.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      item.partnerName?.toLowerCase().includes(q) ||
      item.projectTitle?.toLowerCase().includes(q) ||
      item.partnerTitle?.toLowerCase().includes(q) ||
      item.lastMessage?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="pb-2 h-full min-h-0 flex-1 flex flex-col overflow-hidden">
      <div className="bg-white flex-1 min-h-0 h-full flex flex-col md:flex-row gap-4 overflow-hidden">
        {/* Column 1: List of Chats */}
        <aside
          className={`w-full md:w-[320px] lg:w-[350px] xl:w-[360px] shrink-0 flex flex-col min-h-0 h-full md:pr-3 md:border-r border-gray-100 bg-white overflow-hidden ${
            chatOpenOnMobile ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="pb-3 bg-white shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats..."
                className="w-full bg-[#F5F7F8] rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-gray-800 placeholder-gray-400 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500 transition-all"
              />
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-1 space-y-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {loading ? (
              <SkeletonRegion label="Loading conversations"><ListRowsSkeleton count={6} /></SkeletonRegion>
            ) : filteredItems.length === 0 ? (
              <div className="py-16 text-center text-xs text-gray-400 font-medium">
                No conversations found.
              </div>
            ) : (
              filteredItems.map((item) => {
                const active = activeItem?.itemKey === item.itemKey;
                const unread = item.unreadCount > 0 && !active;
                return (
                  <button
                    key={item.itemKey}
                    type="button"
                    onClick={() => selectItem(item)}
                    className={`w-full text-left p-3 rounded-xl flex items-start gap-3 transition-colors cursor-pointer ${
                      active ? 'bg-[#F5F7F8]' : 'hover:bg-[#FAFAFB]'
                    }`}
                  >
                    <span className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                      {item.partnerAvatar ? (
                        <img src={item.partnerAvatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-4 h-4 text-gray-500" />
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[13px] truncate ${unread ? 'font-semibold text-gray-900' : 'font-medium text-gray-900'}`}>
                          {item.partnerName}
                        </span>
                        {item.lastMessageAt && (
                          <span className={`text-[10.5px] shrink-0 tabular-nums ${unread ? 'text-emerald-600 font-medium' : 'text-gray-400'}`}>
                            {formatChatTime(item.lastMessageAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-gray-500 truncate">
                        {item.projectTitle || item.partnerTitle}
                      </p>
                      {(item.lastMessage || unread) && (
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <p className={`text-[11px] truncate ${unread ? 'text-gray-700 font-medium' : 'text-gray-400'}`}>
                            {item.lastMessage || ''}
                          </p>
                          {unread && (
                            <span
                              aria-label={`${item.unreadCount} unread`}
                              className="min-w-5 h-5 px-1.5 rounded-full bg-emerald-500 text-white text-[10.5px] font-semibold flex items-center justify-center shrink-0 tabular-nums"
                            >
                              {item.unreadCount > 99 ? '99+' : item.unreadCount}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Columns 2 + 3: Active Chat Thread + Inline Project Details */}
        <div
          className={`flex-1 md:flex flex-col min-h-0 min-w-0 h-full overflow-hidden ${
            chatOpenOnMobile ? 'flex' : 'hidden'
          }`}
        >
          {activeItem && user && !loading ? (
            <DirectChat
              key={`${activeItem.itemKey}:${targetPanel || ''}`}
              className="h-full min-h-0 flex-1"
              user={user}
              partner={activeItem}
              sharedProjects={
                activeItem.partnerId
                  ? projectDiscussions.filter((d) => String(d.partner?.id) === String(activeItem.partnerId))
                  : []
              }
              rolePrefix={rolePrefix}
              initialPanel={targetPanel}
              onBack={() => setChatOpenOnMobile(false)}
              onSent={handleSent}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-gray-500 p-8">
              <MessageSquare className="w-10 h-10 mb-2 text-gray-300" />
              <p className="text-sm font-medium">Select a conversation to start messaging</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4">
          <SkeletonRegion label="Loading messages"><ListRowsSkeleton count={6} /></SkeletonRegion>
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
