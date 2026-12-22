'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import ChatComposer from '@/components/workflow/ChatComposer';
import ChatView from '@/components/workflow/ChatView';
import ProjectChatActions from '@/components/workflow/ProjectChatActions';
import { ProjectDetailsPanel } from '@/components/workflow/ProjectDetailsSidebar';

const POLL_MS = 6000;

// Session-level memory caches so switching chats renders immediately with zero reload spinner
const THREAD_CACHE = new Map();
const DISCUSSION_CACHE = new Map();
const THREAD_INFLIGHT = new Map();
const DISCUSSION_INFLIGHT = new Map();

function fetchThreadDeduped(userId, partnerId) {
  const key = `${userId}:${partnerId}`;
  if (THREAD_INFLIGHT.has(key)) return THREAD_INFLIGHT.get(key);
  const req = api.messages
    .getThread(userId, partnerId)
    .then((rows) => {
      const list = Array.isArray(rows) ? rows : [];
      THREAD_CACHE.set(key, list);
      return list;
    })
    .finally(() => THREAD_INFLIGHT.delete(key));
  THREAD_INFLIGHT.set(key, req);
  return req;
}

function fetchDiscussionDeduped(projectId, freelancerId, proposalId = null) {
  const key = `${projectId}:${freelancerId || ''}:${proposalId || ''}`;
  if (DISCUSSION_INFLIGHT.has(key)) return DISCUSSION_INFLIGHT.get(key);
  const req = api.discussions
    .getProjectDiscussion(projectId, {
      freelancerId: freelancerId || null,
      proposalId: proposalId || null,
    })
    .then((res) => {
      if (res) DISCUSSION_CACHE.set(key, res);
      return res;
    })
    .finally(() => DISCUSSION_INFLIGHT.delete(key));
  DISCUSSION_INFLIGHT.set(key, req);
  return req;
}

export function prefetchDirectChat(userId, partnerId, projectId = null, freelancerId = null, proposalId = null) {
  if (userId && partnerId) {
    const tKey = `${userId}:${partnerId}`;
    if (!THREAD_CACHE.has(tKey)) {
      fetchThreadDeduped(userId, partnerId).catch(() => {});
    }
  }
  if (projectId) {
    const dKey = `${projectId}:${freelancerId || ''}:${proposalId || ''}`;
    if (!DISCUSSION_CACHE.has(dKey)) {
      fetchDiscussionDeduped(projectId, freelancerId, proposalId).catch(() => {});
    }
  }
}

function DirectContactDetailsPanel({ partner, rolePrefix }) {
  const isFreelancerPartner = partner?.partnerRole !== 'client';
  const profileHref = partner?.partnerId
    ? isFreelancerPartner
      ? `/freelancers/${partner.partnerId}`
      : `/clients/${partner.partnerId}`
    : null;
  const exploreHref = rolePrefix === 'client' ? '/client/find-freelancers' : '/freelancer/find-projects';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[16px] font-medium text-gray-900">Project Details</h2>
      </div>

      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden shrink-0">
          {partner?.partnerAvatar ? (
            <img src={partner.partnerAvatar} alt="" className="w-full h-full object-cover" />
          ) : (
            <User className="w-4 h-4 text-gray-500" />
          )}
        </span>
        <div className="min-w-0">
          <h3 className="text-[16px] font-medium text-emerald-950 truncate">
            {partner?.partnerName || 'Direct Conversation'}
          </h3>
          <p className="text-[12px] text-gray-500 truncate mt-0.5">
            {partner?.partnerTitle || (isFreelancerPartner ? 'Freelancer' : 'Client')}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 p-4 rounded-xl bg-[#F1F6F6] border border-gray-200/60">
        <div>
          <dt className="text-[11.5px] text-gray-500">Channel</dt>
          <dd className="text-[14px] font-medium text-gray-900 mt-0.5">Direct Message</dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-gray-500">Participant</dt>
          <dd className="text-[14px] font-medium text-emerald-700 mt-0.5 capitalize">
            {partner?.partnerRole || 'member'}
          </dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-gray-500">Linked Project</dt>
          <dd className="text-[14px] font-medium text-gray-900 mt-0.5">None yet</dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-gray-500">Contract Terms</dt>
          <dd className="text-[14px] font-medium text-gray-900 mt-0.5">Pre-project</dd>
        </div>
      </dl>

      <section className="space-y-2">
        <h4 className="text-[13.5px] font-medium text-gray-900">About this Chat</h4>
        <p className="p-4 rounded-xl border border-gray-200/80 text-[13px] leading-relaxed text-gray-600">
          Direct messages stay between participants. Once a proposal is shortlisted on a project, full project details, milestones, and formal offer terms appear right here.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        {profileHref && (
          <Link
            href={profileHref}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEFEF] hover:bg-gray-200/80 text-[12.5px] font-medium text-gray-900 transition-colors"
          >
            View Profile <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        )}
        <Link
          href={exploreHref}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[12.5px] font-medium text-emerald-700 transition-colors"
        >
          {rolePrefix === 'client' ? 'Find Talent' : 'Find Projects'}
        </Link>
      </div>
    </div>
  );
}

/**
 * Unified 3-column chat experience used inside Messages:
 *   Center: Active conversation + composer (+ -> Attach file / Propose terms) + View offer sidebar
 *   Right: Inline Project Details panel (or participant context for direct-only chats)
 */
export default function DirectChat({
  user,
  partner,
  sharedProjects = [],
  rolePrefix,
  initialPanel = null,
  onBack,
  onSent,
  className = '',
}) {
  const initialProjId = partner?.projectId ?? sharedProjects[0]?.projectId ?? null;
  const [projectId, setProjectId] = useState(initialProjId);
  const [panel, setPanel] = useState(initialPanel);

  const partnerId = partner?.partnerId || null;
  const threadKey = partnerId ? `${user.id}:${partnerId}` : null;
  const matchedShared =
    sharedProjects.find((p) => String(p.projectId) === String(projectId)) || sharedProjects[0] || null;
  const effectiveProposalId = partner?.proposalId ?? matchedShared?.proposalId ?? null;
  const freelancerId =
    rolePrefix === 'client'
      ? partnerId || null
      : user.id;

  const discKey = projectId ? `${projectId}:${freelancerId || ''}:${effectiveProposalId || ''}` : null;

  const [messages, setMessages] = useState(() => (threadKey ? THREAD_CACHE.get(threadKey) ?? null : []));
  const [discussion, setDiscussion] = useState(() => (discKey ? DISCUSSION_CACHE.get(discKey) ?? null : null));

  useEffect(() => {
    setPanel(initialPanel || null);
  }, [initialPanel]);

  useEffect(() => {
    if (!threadKey) {
      setMessages([]);
      return undefined;
    }
    let active = true;
    const load = async (quiet) => {
      try {
        const thread = await fetchThreadDeduped(user.id, partnerId);
        if (!active) return;
        setMessages((prev) => {
          const optimistic = (prev || []).filter((m) => m._optimistic);
          const merged = optimistic.length
            ? [
                ...thread,
                ...optimistic.filter(
                  (opt) =>
                    !thread.some(
                      (real) =>
                        Number(real.senderId) === Number(opt.senderId) &&
                        real.message === opt.message
                    )
                ),
              ]
            : thread;
          THREAD_CACHE.set(threadKey, merged);
          return merged;
        });
      } catch {
        if (!active || quiet) return;
        setMessages((prev) => prev ?? []);
        toast.error('Failed to load conversation');
      }
    };
    load(THREAD_CACHE.has(threadKey));
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      load(true);
    }, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user.id, partnerId, threadKey]);

  useEffect(() => {
    if (!projectId) {
      setDiscussion(null);
      return undefined;
    }
    let active = true;
    const dKey = `${projectId}:${freelancerId || ''}:${effectiveProposalId || ''}`;
    const cached = DISCUSSION_CACHE.get(dKey);
    if (cached) setDiscussion(cached);

    const loadDisc = (quiet) =>
      fetchDiscussionDeduped(projectId, freelancerId, effectiveProposalId)
        .then((res) => {
          if (active && res) setDiscussion(res);
        })
        .catch(() => {
          if (active && !quiet && !DISCUSSION_CACHE.has(dKey)) {
            toast.error('Could not load the project for this chat');
          }
        });

    loadDisc(Boolean(cached));
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      loadDisc(true);
    }, POLL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [projectId, freelancerId, effectiveProposalId]);

  // Ignore a previous project's details while the next one loads
  const current = discussion && String(discussion.project?.id) === String(projectId) ? discussion : null;
  const resolvedPartnerId =
    partnerId || (rolePrefix === 'client' ? current?.freelancer?.id : current?.client?.id) || null;
  const effectiveFreelancerId =
    rolePrefix === 'client' ? resolvedPartnerId : user.id;

  // Scope messages to the active project when a partner shares multiple projects
  const visibleMessages = useMemo(() => {
    if (messages === null) return current?.messages || null;
    const baseList = Array.isArray(messages) ? messages : [];
    const discMsgs = Array.isArray(current?.messages) ? current.messages : [];
    const byId = new Map();

    const multiProjectPartner = sharedProjects.length > 1 && projectId;
    const primaryProjectId = sharedProjects[0]?.projectId;

    for (const m of baseList) {
      if (multiProjectPartner) {
        const matchesThisProj = m.projectId != null && Number(m.projectId) === Number(projectId);
        const legacyDirectOnPrimary =
          m.projectId == null && String(primaryProjectId) === String(projectId);
        if (!matchesThisProj && !legacyDirectOnPrimary) continue;
      }
      byId.set(String(m.id), m);
    }

    for (const dm of discMsgs) {
      if (!byId.has(String(dm.id))) {
        byId.set(String(dm.id), dm);
      }
    }

    return Array.from(byId.values()).sort(
      (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
    );
  }, [messages, current?.messages, sharedProjects, projectId]);

  const handleSend = async ({ text, file }) => {
    if (!resolvedPartnerId && !current?.freelancer?.id) {
      toast.error('No recipient selected for this chat');
      return false;
    }
    const targetReceiverId = resolvedPartnerId || current.freelancer.id;
    const tempId = !file ? `opt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` : null;

    if (tempId) {
      const optimisticMsg = {
        id: tempId,
        senderId: user.id,
        receiverId: targetReceiverId,
        projectId: projectId ? Number(projectId) : null,
        messageType: 'user',
        message: text,
        isRead: false,
        createdAt: new Date().toISOString(),
        _optimistic: true,
      };
      setMessages((prev) => {
        const next = [...(prev || []), optimisticMsg];
        if (threadKey) THREAD_CACHE.set(threadKey, next);
        return next;
      });
      onSent?.(optimisticMsg, projectId);
    }

    try {
      let saved;
      if (current) {
        const participant = {
          proposal_id: current.proposal?.id || effectiveProposalId || null,
          freelancer_id: effectiveFreelancerId,
        };
        const attachment = file ? await api.discussions.uploadFile(projectId, file, participant) : null;
        saved = await api.discussions.sendMessage(projectId, { ...participant, message: text, attachment });
      } else {
        saved = await api.messages.send(user.id, targetReceiverId, text);
      }

      setMessages((prev) => {
        const list = prev || [];
        let next;
        if (tempId) {
          const withoutDup = list.filter((m) => m.id !== saved.id);
          next = withoutDup.map((m) => (m.id === tempId ? saved : m));
        } else {
          next = list.some((m) => m.id === saved.id) ? list : [...list, saved];
        }
        if (threadKey) THREAD_CACHE.set(threadKey, next);
        return next;
      });
      if (discKey && current) {
        fetchDiscussionDeduped(projectId, effectiveFreelancerId, effectiveProposalId)
          .then((res) => res && setDiscussion(res))
          .catch(() => {});
      }
      onSent?.(saved, projectId);
      return true;
    } catch (err) {
      if (tempId) {
        setMessages((prev) => {
          const next = (prev || []).filter((m) => m.id !== tempId);
          if (threadKey) THREAD_CACHE.set(threadKey, next);
          return next;
        });
      }
      toast.error(err.message || 'Could not send message');
      return false;
    }
  };

  const counterparty = rolePrefix === 'client' ? current?.freelancer : current?.client;
  const headerName = counterparty?.name || partner?.partnerName || current?.project?.title || 'Project Chat';
  const headerSubtitle =
    (rolePrefix === 'client' ? counterparty?.title : counterparty?.company_name) ||
    partner?.partnerTitle ||
    (current?.project ? '' : '');
  const headerAvatar = counterparty?.avatar ?? partner?.partnerAvatar ?? null;
  const headerPartnerRole = partner?.partnerRole || (rolePrefix === 'client' ? 'freelancer' : 'client');
  const headerHref = resolvedPartnerId
    ? headerPartnerRole === 'client'
      ? `/clients/${resolvedPartnerId}`
      : `/freelancers/${resolvedPartnerId}${projectId ? `?project_id=${projectId}` : ''}`
    : projectId
      ? `/${rolePrefix}/projects/${projectId}`
      : '#';

  const projectDisplayName = current?.project?.title || partner?.projectTitle || matchedShared?.projectTitle || null;
  const showInlineProjectSwitcher = sharedProjects.length > 1 && !partner?.projectId;

  return (
    <div className={`flex-1 min-h-0 h-full flex flex-col lg:flex-row gap-6 overflow-hidden ${className}`}>
      {/* Column 2: Chat Stream + Composer */}
      <ChatView
        className="flex-1 min-w-0 min-h-0"
        onBack={onBack}
        backHiddenClass="md:hidden"
        onOpenOffer={() => setPanel('offer')}
        person={{
          name: headerName,
          subtitle: headerSubtitle,
          avatar: headerAvatar,
          href: headerHref,
          projectName: projectDisplayName,
          onOpenProject: current ? () => setPanel('project') : null,
        }}
        actions={
          <>
            {showInlineProjectSwitcher && (
              <select
                value={projectId || ''}
                onChange={(e) => setProjectId(Number(e.target.value))}
                aria-label="Project for this chat"
                className="max-w-[180px] px-3.5 py-2 rounded-full bg-white border border-gray-200 text-[13px] text-gray-800 focus:outline-none focus:border-emerald-600"
              >
                {sharedProjects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectTitle}
                  </option>
                ))}
              </select>
            )}
            {current && (
              <ProjectChatActions
                discussion={current}
                rolePrefix={rolePrefix}
                panel={panel}
                onPanelChange={setPanel}
                onOfferUpdated={() => {
                  fetchDiscussionDeduped(projectId, effectiveFreelancerId, effectiveProposalId)
                    .then((res) => res && setDiscussion(res))
                    .catch(() => {});
                  if (resolvedPartnerId) {
                    fetchThreadDeduped(user.id, resolvedPartnerId)
                      .then((res) => setMessages(res))
                      .catch(() => {});
                  }
                }}
              />
            )}
          </>
        }
        messages={visibleMessages}
        activeOffer={current?.offer || null}
        loading={visibleMessages === null}
        currentUserId={user.id}
        composer={
          (resolvedPartnerId || current?.freelancer) && (
            <ChatComposer
              key={`${resolvedPartnerId || current?.freelancer?.id}-${projectId || 'direct'}`}
              recipientName={headerName}
              onProposeTerms={current ? () => setPanel('propose') : null}
              onSend={handleSend}
            />
          )
        }
      />

      {/* Column 3: Inline Project Details */}
      <aside className="hidden lg:block w-[300px] xl:w-[320px] shrink-0 lg:pl-4 lg:border-l border-gray-100 lg:overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] min-h-0 bg-white">
        {current?.project ? (
          <ProjectDetailsPanel project={current.project} />
        ) : projectId ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-5 w-32 bg-gray-100 rounded" />
            <div className="h-6 w-3/4 bg-gray-100 rounded" />
            <div className="h-36 w-full bg-[#F1F6F6] rounded-xl" />
            <div className="h-28 w-full bg-gray-50 rounded-xl border border-gray-100" />
          </div>
        ) : (
          <DirectContactDetailsPanel partner={partner} rolePrefix={rolePrefix} />
        )}
      </aside>
    </div>
  );
}
