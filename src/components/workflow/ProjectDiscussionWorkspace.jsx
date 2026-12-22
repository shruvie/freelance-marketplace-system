'use client';
import { SkeletonRegion, ChatWorkspaceSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, MessageSquare, Search, Sparkles, User } from 'lucide-react';
import { api } from '@/lib/api';
import ChatComposer from '@/components/workflow/ChatComposer';
import ChatView from '@/components/workflow/ChatView';
import ProjectChatActions from '@/components/workflow/ProjectChatActions';
import { ProjectDetailsPanel } from '@/components/workflow/ProjectDetailsSidebar';
import toast from 'react-hot-toast';

const DISC_CACHE = new Map();

/**
 * 3-column Project Discussion layout on dedicated discussion pages:
 *   1) Left: List of project chats
 *   2) Center: Active conversation + composer (+ -> Attach file / Propose terms sidebar) + View offer sidebar
 *   3) Right: Inline Project Details panel
 * When `embedded` is true (Messages page), omits the duplicate left chat list & right panel so the split Messages shell owns it.
 */
export default function ProjectDiscussionWorkspace({
  projectId,
  initialProposalId = null,
  initialFreelancerId = null,
  rolePrefix = '',
  embedded = false,
  onBack,
}) {
  const router = useRouter();
  const [selectedFreelancerId, setSelectedFreelancerId] = useState(initialFreelancerId || '');
  const discKey = `${projectId}:${selectedFreelancerId || initialFreelancerId || ''}:${initialProposalId || ''}`;
  const [user, setUser] = useState(null);
  const [data, setData] = useState(() => DISC_CACHE.get(discKey) ?? null);
  const [myDiscussions, setMyDiscussions] = useState([]);
  const [chatSearch, setChatSearch] = useState('');
  const [mobileChatOpen, setMobileChatOpen] = useState(Boolean(initialFreelancerId || initialProposalId));
  const [loading, setLoading] = useState(() => !DISC_CACHE.has(discKey));
  const [switchingChat, setSwitchingChat] = useState(false);
  const [error, setError] = useState(null);
  const [panel, setPanel] = useState(null);
  const hasLoadedRef = useRef(DISC_CACHE.has(discKey));

  const loadDiscussion = useCallback(
    async (quiet = false) => {
      if (!projectId) return;
      const key = `${projectId}:${selectedFreelancerId || initialFreelancerId || ''}:${initialProposalId || ''}`;
      const cached = DISC_CACHE.get(key);
      if (cached && !quiet) {
        setData(cached);
        setLoading(false);
        setSwitchingChat(false);
        quiet = true;
      }
      if (!quiet) {
        if (hasLoadedRef.current) setSwitchingChat(true);
        else setLoading(true);
      }
      if (!quiet) setError(null);
      try {
        const [me, discList] = await Promise.all([
          api.auth.me(),
          embedded ? Promise.resolve([]) : api.discussions.listMine().catch(() => []),
        ]);
        setUser(me);
        if (!embedded && Array.isArray(discList)) {
          setMyDiscussions(discList);
        }

        const res = await api.discussions.getProjectDiscussion(projectId, {
          proposalId: !selectedFreelancerId ? initialProposalId : null,
          freelancerId: selectedFreelancerId || initialFreelancerId || null,
        });
        DISC_CACHE.set(key, res);
        setData((prev) => {
          const optimistic = (prev?.messages || []).filter((m) => m._optimistic);
          if (!optimistic.length) return res;
          const serverMsgs = res?.messages || [];
          return {
            ...res,
            messages: [
              ...serverMsgs,
              ...optimistic.filter(
                (opt) =>
                  !serverMsgs.some(
                    (real) => Number(real.senderId) === Number(opt.senderId) && real.message === opt.message
                  )
              ),
            ],
          };
        });
        hasLoadedRef.current = true;
        if (res?.freelancer?.id && !selectedFreelancerId) {
          setSelectedFreelancerId(String(res.freelancer.id));
        }
      } catch (err) {
        if (!quiet) setError(err.message || 'Unable to load project discussion');
      } finally {
        if (!quiet) {
          setLoading(false);
          setSwitchingChat(false);
        }
      }
    },
    [projectId, initialProposalId, initialFreelancerId, selectedFreelancerId, embedded]
  );

  useEffect(() => {
    loadDiscussion(false);
  }, [loadDiscussion]);

  useEffect(() => {
    if (!data?.conversationId) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      loadDiscussion(true);
    }, 6000);
    return () => clearInterval(timer);
  }, [data?.conversationId, loadDiscussion]);

  const handleSend = async ({ text, file }) => {
    if (!data?.freelancer?.id) return false;
    const participant = {
      proposal_id: data?.proposal?.id || null,
      freelancer_id: data.freelancer.id,
    };
    const key = `${projectId}:${selectedFreelancerId || initialFreelancerId || ''}:${initialProposalId || ''}`;
    const tempId = !file ? `opt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` : null;

    if (tempId) {
      const optimisticMsg = {
        id: tempId,
        senderId: user?.id,
        receiverId: isClient ? data.freelancer.id : data.client?.id,
        messageType: 'user',
        message: text,
        isRead: false,
        createdAt: new Date().toISOString(),
        _optimistic: true,
      };
      setData((prev) => {
        if (!prev) return prev;
        const next = { ...prev, messages: [...(prev.messages || []), optimisticMsg] };
        DISC_CACHE.set(key, next);
        return next;
      });
    }

    try {
      const attachment = file ? await api.discussions.uploadFile(projectId, file, participant) : null;
      const saved = await api.discussions.sendMessage(projectId, { ...participant, message: text, attachment });
      setData((prev) => {
        if (!prev) return prev;
        const msgs = prev.messages || [];
        let nextMsgs;
        if (tempId) {
          const withoutDup = msgs.filter((m) => m.id !== saved.id);
          nextMsgs = withoutDup.map((m) => (m.id === tempId ? saved : m));
        } else {
          nextMsgs = msgs.some((m) => m.id === saved.id) ? msgs : [...msgs, saved];
        }
        const next = { ...prev, messages: nextMsgs };
        DISC_CACHE.set(key, next);
        return next;
      });
      if (!embedded) {
        api.discussions.listMine().then((d) => Array.isArray(d) && setMyDiscussions(d)).catch(() => {});
      }
      return true;
    } catch (err) {
      if (tempId) {
        setData((prev) => {
          if (!prev) return prev;
          const next = { ...prev, messages: (prev.messages || []).filter((m) => m.id !== tempId) };
          DISC_CACHE.set(key, next);
          return next;
        });
      }
      toast.error(err.message || 'Failed to send message');
      return false;
    }
  };

  const isClient = (user?.role || '').toLowerCase() === 'client';
  const effectivePrefix = rolePrefix || (isClient ? 'client' : 'freelancer');

  // Build normalized left-rail chat list (current project candidates + other project discussions)
  const chatList = useMemo(() => {
    if (embedded || !data) return [];
    const byKey = new Map();
    const discLookup = new Map(
      (myDiscussions || []).map((d) => [`${d.projectId}-${d.partner?.id || d.proposalId}`, d])
    );

    if (isClient) {
      for (const c of data.candidates || []) {
        const dMatch = discLookup.get(`${data.project.id}-${c.freelancerId}`);
        const key = `${data.project.id}-${c.freelancerId}`;
        byKey.set(key, {
          key,
          isSameProject: true,
          projectId: data.project.id,
          projectTitle: data.project.title,
          proposalId: c.proposalId,
          partnerId: c.freelancerId,
          name: c.freelancerName,
          subtitle: c.freelancerTitle || 'Freelancer',
          avatar: c.freelancerAvatar,
          isShortlisted: Boolean(c.isShortlisted),
          offerStatus: dMatch?.offerStatus || null,
          contractStatus: dMatch?.contractStatus || null,
          lastMessage: dMatch?.lastMessage || null,
          unreadCount: dMatch?.unreadCount || 0,
        });
      }
      for (const d of myDiscussions || []) {
        const key = `${d.projectId}-${d.partner?.id || d.proposalId}`;
        if (!byKey.has(key)) {
          byKey.set(key, {
            key,
            isSameProject: Number(d.projectId) === Number(data.project.id),
            projectId: d.projectId,
            projectTitle: d.projectTitle,
            proposalId: d.proposalId,
            partnerId: d.partner?.id,
            name: d.partner?.name || 'Freelancer',
            subtitle: d.projectTitle,
            avatar: d.partner?.avatar || null,
            isShortlisted: Boolean(d.isShortlisted),
            offerStatus: d.offerStatus || null,
            contractStatus: d.contractStatus || null,
            lastMessage: d.lastMessage || null,
            unreadCount: d.unreadCount || 0,
          });
        }
      }
    } else {
      for (const d of myDiscussions || []) {
        const key = `${d.projectId}-${d.proposalId}`;
        byKey.set(key, {
          key,
          isSameProject: Number(d.projectId) === Number(data.project.id),
          projectId: d.projectId,
          projectTitle: d.projectTitle,
          proposalId: d.proposalId,
          partnerId: d.partner?.id,
          name: d.partner?.name || 'Client',
          subtitle: d.projectTitle,
          avatar: d.partner?.avatar || null,
          isShortlisted: Boolean(d.isShortlisted),
          offerStatus: d.offerStatus || null,
          contractStatus: d.contractStatus || null,
          lastMessage: d.lastMessage || null,
          unreadCount: d.unreadCount || 0,
        });
      }
    }

    const q = chatSearch.trim().toLowerCase();
    const list = Array.from(byKey.values());
    if (!q) return list;
    return list.filter(
      (item) =>
        item.name?.toLowerCase().includes(q) ||
        item.subtitle?.toLowerCase().includes(q) ||
        item.projectTitle?.toLowerCase().includes(q) ||
        item.lastMessage?.toLowerCase().includes(q)
    );
  }, [embedded, data, myDiscussions, isClient, chatSearch]);

  const handleSelectChat = (item) => {
    setPanel(null);
    setMobileChatOpen(true);
    if (isClient && item.isSameProject && item.partnerId) {
      setSelectedFreelancerId(String(item.partnerId));
      return;
    }
    const base = effectivePrefix ? `/${effectivePrefix}` : '';
    const qs = new URLSearchParams();
    if (item.proposalId) qs.set('proposal_id', String(item.proposalId));
    if (isClient && item.partnerId) qs.set('freelancer_id', String(item.partnerId));
    router.push(`${base}/projects/${item.projectId}/discussion?${qs.toString()}`);
  };

  if (loading) {
    return (
      <SkeletonRegion label="Loading discussion" className="max-w-6xl mx-auto px-4 sm:px-6 py-6"><ChatWorkspaceSkeleton /></SkeletonRegion>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="text-xl font-medium text-gray-900">Discussion Unavailable</h1>
        <p className="text-sm text-gray-500">{error || 'You do not have access to this project conversation.'}</p>
        <Link
          href={isClient ? '/client/dashboard' : '/freelancer/dashboard'}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>
    );
  }

  const { project, client, freelancer } = data;
  const counterparty = isClient ? freelancer : client;

  const chatViewEl = (
    <ChatView
      className="h-full"
      onBack={embedded ? onBack : () => setMobileChatOpen(false)}
      backHiddenClass={embedded ? 'md:hidden' : 'lg:hidden'}
      onOpenOffer={() => setPanel('offer')}
      person={
        counterparty && {
          name: counterparty.name,
          subtitle: isClient ? counterparty.title || 'Freelancer' : counterparty.company_name || 'Client',
          avatar: counterparty.avatar,
          href: isClient
            ? `/freelancers/${counterparty.id}?project_id=${project.id}`
            : `/clients/${counterparty.id}`,
          projectName: project?.title,
          onOpenProject: () => setPanel('project'),
        }
      }
      actions={
        <ProjectChatActions
          discussion={data}
          rolePrefix={rolePrefix || effectivePrefix}
          panel={panel}
          onPanelChange={setPanel}
          onOfferUpdated={() => loadDiscussion(true)}
        />
      }
      messages={data.messages}
      activeOffer={data.offer || null}
      loading={switchingChat}
      currentUserId={user?.id}
      composer={
        freelancer && (
          <ChatComposer
            key={freelancer.id}
            recipientName={counterparty?.name}
            onProposeTerms={() => setPanel('propose')}
            onSend={handleSend}
          />
        )
      }
    />
  );

  if (embedded) {
    return chatViewEl;
  }

  return (
    <div className="pb-2 h-full min-h-0 flex-1 flex flex-col overflow-hidden">
      <div className="bg-white flex-1 min-h-0 h-full flex flex-col lg:flex-row gap-6 overflow-hidden">
        {/* Column 1: List of Chats */}
        <aside
          className={`w-full lg:w-[295px] xl:w-[320px] shrink-0 flex flex-col min-h-0 h-full lg:pr-3 lg:border-r border-gray-100 bg-white overflow-hidden ${
            mobileChatOpen ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="pb-3 bg-white shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder="Search chats..."
                className="w-full bg-[#F5F7F8] rounded-xl pl-9 pr-3 py-2 text-xs font-medium text-gray-800 placeholder-gray-400 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500 transition-all"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {chatList.length === 0 ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4 text-gray-400">
                <MessageSquare className="w-7 h-7 mb-2 text-gray-300" />
                <p className="text-xs font-medium text-gray-500">No project chats yet</p>
                <p className="text-[11px] text-gray-400 mt-1">
                  Shortlisted or active project conversations will appear here.
                </p>
              </div>
            ) : (
              chatList.map((item) => {
                const isActive = isClient
                  ? Number(item.projectId) === Number(project.id) &&
                    String(item.partnerId) === String(freelancer?.id)
                  : Number(item.projectId) === Number(project.id);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectChat(item)}
                    className={`w-full text-left p-3 rounded-xl flex items-start gap-3 transition-colors cursor-pointer ${
                      isActive ? 'bg-[#F5F7F8]' : 'hover:bg-[#FAFAFB]'
                    }`}
                  >
                    <span className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                      {item.avatar ? (
                        <img src={item.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-4 h-4 text-gray-500" />
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-gray-900 truncate">{item.name}</span>
                        {item.unreadCount > 0 && !isActive && (
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-medium shrink-0">
                            {item.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-gray-500 truncate">{item.subtitle}</p>
                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        {item.isShortlisted && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-medium">
                            <Sparkles className="w-2.5 h-2.5" /> Shortlisted
                          </span>
                        )}
                        {item.offerStatus && (
                          <span className="px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-medium">
                            {item.offerStatus}
                          </span>
                        )}
                      </div>
                      {item.lastMessage && (
                        <p className="text-[11px] text-gray-400 truncate mt-1">{item.lastMessage}</p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Column 2: Chat Stream + Composer */}
        <div
          className={`flex-1 min-w-0 min-h-[520px] lg:min-h-0 flex flex-col ${
            !mobileChatOpen && chatList.length > 0 ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {chatViewEl}
        </div>

        {/* Column 3: Inline Project Details */}
        <aside className="w-full lg:w-[300px] xl:w-[320px] shrink-0 lg:pl-4 lg:border-l border-gray-100 lg:overflow-y-auto min-h-0 bg-white">
          <ProjectDetailsPanel project={project} />
        </aside>
      </div>
    </div>
  );
}
