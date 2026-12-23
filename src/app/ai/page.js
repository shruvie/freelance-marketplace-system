'use client';
import { Skeleton, SkeletonRegion, ChatThreadSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  History,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';
import AiAirOrb from '@/components/AiAirOrb';
import ClientShellNav from '@/components/ClientShellNav';
import FreelancerShellNav from '@/components/FreelancerShellNav';
import AdminShellNav from '@/components/AdminShellNav';
import ClientAiActionCard from '@/components/ai/ClientAiActionCard';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

function FormattedAiMessage({ text, animateReveal = false, onProgress }) {
  const [visibleChars, setVisibleChars] = useState(animateReveal ? 0 : text.length);

  useEffect(() => {
    if (!animateReveal) {
      setVisibleChars(text.length);
      return;
    }
    setVisibleChars(0);
    let current = 0;
    const step = Math.max(3, Math.ceil(text.length / 45));
    const timer = setInterval(() => {
      current = Math.min(text.length, current + step);
      setVisibleChars(current);
      onProgress?.();
      if (current >= text.length) {
        clearInterval(timer);
      }
    }, 18);
    return () => clearInterval(timer);
  }, [text, animateReveal]);

  const displayed = text.slice(0, visibleChars);
  const lines = displayed.split('\n');

  const renderInlineBold = (line) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <span key={idx} className="font-medium text-gray-950">
            {part.slice(2, -2)}
          </span>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  return (
    <div className="space-y-2 text-sm text-gray-700 leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        if (line.startsWith('> ')) {
          return (
            <div
              key={i}
              className="border-l-2 border-emerald-500 pl-3.5 py-1 text-gray-600 bg-emerald-50/40 rounded-r-lg text-[13px]"
            >
              {renderInlineBold(line.slice(2))}
            </div>
          );
        }
        if (line.startsWith('• ') || line.startsWith('- ')) {
          return (
            <div key={i} className="flex items-start gap-2.5 pl-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 shrink-0" />
              <span>{renderInlineBold(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export default function FullAiChatPage() {
  const [user, setUser] = useState(null);
  const [isLeftOpen, setIsLeftOpen] = useState(true);
  const [isMobileLeftOpen, setIsMobileLeftOpen] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(false);

  const [messages, setMessages] = useState([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [latestAnimatedId, setLatestAnimatedId] = useState(null);

  // Batch / Single Proposal Modal State inside /ai
  const [selectedIdsByMsg, setSelectedIdsByMsg] = useState({});
  const [submittedProjectIds, setSubmittedProjectIds] = useState([]);
  const [proposalTargets, setProposalTargets] = useState([]);
  const [proposalBids, setProposalBids] = useState({});
  const [proposalDelivery, setProposalDelivery] = useState('1 to 2 weeks');
  const [proposalCover, setProposalCover] = useState('');
  const [sendingProposals, setSendingProposals] = useState(false);
  const [batchSuccessCount, setBatchSuccessCount] = useState(0);

  const endRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const refreshConversations = useCallback(async (uid) => {
    if (!uid) return;
    setLoadingConversations(true);
    try {
      const list = await api.ai.getConversations(uid);
      setConversations(list || []);
    } catch (_) {
      setConversations([]);
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  const startNewChat = useCallback(() => {
    setActiveConversationId(null);
    setMessages([]);
    setLatestAnimatedId(null);
    setIsMobileLeftOpen(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      const me = await api.auth.me().catch(() => null);
      if (!active) return;
      setUser(me);
      if (me?.id) {
        refreshConversations(me.id);
        if (me.role?.toLowerCase() !== 'client') {
          api.proposals.getAll(me.id).then((props) => {
            if (!active || !Array.isArray(props)) return;
            setSubmittedProjectIds(props.map((p) => p.projectId));
          }).catch(() => {});
        }
      }
      setTimeout(() => inputRef.current?.focus(), 120);
    }
    init();

    const onNewChatEvent = () => startNewChat();
    window.addEventListener('ai-new-chat', onNewChatEvent);
    return () => {
      active = false;
      window.removeEventListener('ai-new-chat', onNewChatEvent);
    };
  }, [refreshConversations, startNewChat]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, thinking]);

  const isClient = user?.role?.toLowerCase() === 'client';
  const displayName = user?.full_name || user?.name || 'there';

  const quickPrompts = isClient
    ? [
        {
          title: 'Post a Project',
          prompt: 'Create a project for a Next.js e-commerce website with Razorpay payments, budget 50k',
        },
        {
          title: 'Shortlist Proposals',
          prompt: 'Show proposals so I can shortlist the best candidates',
        },
        {
          title: 'Sign Contracts',
          prompt: 'Show contracts waiting for my signature',
        },
        {
          title: 'Pay & Complete',
          prompt: 'Review submitted work and pay my milestones',
        },
      ]
    : [
        {
          title: 'Best Matching Jobs',
          prompt: 'Recommend open jobs matching my skills',
        },
        {
          title: 'Fixed-Price Projects',
          prompt: 'Show fixed-price projects available right now',
        },
        {
          title: 'Apply to All Open Jobs',
          prompt: 'Show open jobs so I can send proposals altogether',
        },
        {
          title: 'Jobs I Applied To',
          prompt: 'Which jobs have I applied to?',
        },
      ];

  const handleOpenHistoryConversation = async (conv) => {
    if (!user?.id) return;
    setActiveConversationId(conv.id);
    setLatestAnimatedId(null);
    setIsMobileLeftOpen(false);
    setLoadingThread(true);
    try {
      const hist = await api.ai.getHistory(user.id, conv.id);
      setMessages(hist || []);
    } catch (_) {
      toast.error('Failed to load conversation history');
    } finally {
      setLoadingThread(false);
    }
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    if (!user?.id) return;
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConversationId === convId) {
      startNewChat();
    }
    await api.ai.deleteConversation(user.id, convId).catch(() => {});
    toast.success('Conversation removed');
  };

  const sendMessage = async (textToSend) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || thinking) return;

    setInput('');
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);

    try {
      const res = await api.ai.chat({
        userId: user?.id,
        userName: displayName,
        userRole: user?.role || 'freelancer',
        message: trimmed,
        conversationId: activeConversationId,
      });

      if (res.conversationId) {
        setActiveConversationId(res.conversationId);
      }

      const assistantMsg = {
        id: res.id || `a-${Date.now()}`,
        role: 'assistant',
        content: res.content,
        suggestedProjects: res.suggestedProjects || [],
        clientAction: res.clientAction || null,
        createdAt: res.createdAt || new Date().toISOString(),
      };
      setLatestAnimatedId(assistantMsg.id);
      setMessages((prev) => [...prev, assistantMsg]);

      if (assistantMsg.suggestedProjects?.length > 0) {
        setSelectedIdsByMsg((prev) => ({
          ...prev,
          [assistantMsg.id]: assistantMsg.suggestedProjects.map((p) => p.id),
        }));
      }

      if (user?.id) {
        refreshConversations(user.id);
      }
    } catch (err) {
      toast.error(err.message || 'Could not reach AI assistant');
    } finally {
      setThinking(false);
    }
  };

  const toggleProjectSelect = (msgId, projectId) => {
    setSelectedIdsByMsg((prev) => {
      const current = prev[msgId] || [];
      const next = current.includes(projectId)
        ? current.filter((x) => x !== projectId)
        : [...current, projectId];
      return { ...prev, [msgId]: next };
    });
  };

  const openBatchProposalModal = (projectsToApply) => {
    const valid = projectsToApply.filter((p) => !submittedProjectIds.includes(p.id));
    if (valid.length === 0) {
      toast('Proposals have already been submitted for these jobs.');
      return;
    }
    const bidMap = {};
    valid.forEach((p) => {
      bidMap[p.id] = p.budget ? String(p.budget) : '500';
    });
    setProposalBids(bidMap);
    setProposalDelivery('1 to 2 weeks');
    setProposalCover(
      valid.length === 1
        ? `Hi ${valid[0].clientLabel} team,\n\nI reviewed the requirements for "${valid[0].title}" and would love to deliver clean, production-ready results with clear milestone updates.`
        : `Hi there,\n\nI have carefully reviewed your project requirements and would love to collaborate. With hands-on full-stack & AI engineering experience, I can deliver clean, well-tested milestones on schedule.`
    );
    setBatchSuccessCount(0);
    setProposalTargets(valid);
  };

  const handleSubmitBatchProposals = async (e) => {
    e.preventDefault();
    if (proposalTargets.length === 0 || sendingProposals) return;

    setSendingProposals(true);
    try {
      const activeUser = user || (await api.auth.me().catch(() => null));
      if (!activeUser?.id) {
        toast.error('Please sign in to submit proposals');
        setSendingProposals(false);
        return;
      }
      if (!user) setUser(activeUser);

      // allSettled: a project whose mandatory requirements the freelancer does not
      // meet is refused by the server without failing the rest of the batch.
      const results = await Promise.allSettled(
        proposalTargets.map((proj) => {
          const personalizedCover =
            proposalTargets.length > 1
              ? `Project: ${proj.title}\n\n${proposalCover}`
              : proposalCover;
          return api.projects.submitProposal(proj.id, {
            proposed_price: parseFloat(proposalBids[proj.id]) || proj.budget || 500,
            estimated_delivery: proposalDelivery,
            cover_letter: personalizedCover,
            freelancer_id: activeUser.id,
          });
        })
      );

      const accepted = proposalTargets.filter((_, i) => results[i].status === 'fulfilled');
      const refused = proposalTargets
        .map((proj, i) => ({ proj, res: results[i] }))
        .filter(({ res }) => res.status === 'rejected');
      refused.forEach(({ proj, res }) => {
        toast.error(`${proj.title}: ${res.reason?.message || 'Failed to submit proposal'}`, { duration: 6000 });
      });
      if (accepted.length === 0) return;

      const newlyAppliedIds = accepted.map((p) => p.id);
      setSubmittedProjectIds((prev) => Array.from(new Set([...prev, ...newlyAppliedIds])));
      setBatchSuccessCount(newlyAppliedIds.length);

      // Persist & show applied jobs directly inside the AI chat thread
      const appliedPayload = accepted.map((proj) => ({
        id: proj.id,
        title: proj.title,
        proposedPrice: parseFloat(proposalBids[proj.id]) || proj.budget || 500,
        budget: proj.budget,
        budgetType: proj.budgetType,
        budgetText: proj.budgetText,
        delivery: proposalDelivery,
        clientLabel: proj.clientLabel,
      }));
      const chatSummary = await api.ai.recordApplied({
        userId: activeUser.id,
        conversationId: activeConversationId,
        submittedProjects: appliedPayload,
      }).catch(() => null);

      if (chatSummary) {
        if (chatSummary.conversationId) {
          setActiveConversationId(chatSummary.conversationId);
        }
        setLatestAnimatedId(chatSummary.id);
        setMessages((prev) => [...prev, chatSummary]);
        if (user?.id) {
          refreshConversations(user.id);
        }
      } else {
        const fallbackLines = appliedPayload
          .map((p) => `• **${p.title}** — ₹${Number(p.proposedPrice || 0).toLocaleString()} · ${p.delivery}`)
          .join('\n');
        setMessages((prev) => [
          ...prev,
          {
            id: `applied-${Date.now()}`,
            role: 'assistant',
            content: `You applied to **${appliedPayload.length} job${appliedPayload.length === 1 ? '' : 's'}**:\n\n${fallbackLines}`,
            suggestedProjects: appliedPayload.map((p) => ({ ...p, alreadyApplied: true })),
            createdAt: new Date().toISOString(),
          },
        ]);
      }

      toast.success(
        `Submitted ${newlyAppliedIds.length} proposal${newlyAppliedIds.length === 1 ? '' : 's'}!`
      );
    } catch (err) {
      toast.error(err.message || 'Failed to submit one or more proposals');
    } finally {
      setSendingProposals(false);
    }
  };

  const formatRelDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const diffMins = Math.floor((Date.now() - d.getTime()) / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      {/* Sidebar Header: Marketplace AI + Close Sidebar Button */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <AiAirOrb sizeClass="w-7 h-7" />
          <div className="min-w-0">
            <h1 className="text-sm font-medium text-gray-900 leading-tight truncate">
              Marketplace AI
            </h1>
            <p className="text-[11px] text-emerald-600 font-medium truncate">
              {activeConversationId ? 'Saved chat' : 'New chat'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => (isMobile ? setIsMobileLeftOpen(false) : setIsLeftOpen(false))}
          className="p-1.5 text-gray-400 hover:text-gray-800 hover:bg-gray-200/60 rounded-lg transition-colors cursor-pointer shrink-0"
          title="Close sidebar"
          aria-label="Close sidebar"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* + New Chat Tab Button in Left Bar */}
      <div className="px-4 pb-3 border-b border-gray-200/70">
        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.97 }}
          onClick={startNewChat}
          className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-medium flex items-center justify-between transition-all cursor-pointer ${
            activeConversationId === null
              ? 'bg-emerald-600 text-white'
              : 'bg-white border border-gray-200/80 text-gray-800 hover:border-emerald-400 hover:text-emerald-700'
          }`}
        >
          <span className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            New Chat
          </span>
        </motion.button>
      </div>

      {/* History Tab Header */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500 uppercase tracking-wider">
          <History className="w-3.5 h-3.5 text-emerald-600" />
          <span>History</span>
        </div>
        {conversations.length > 0 && (
          <span className="px-1.5 py-0.5 bg-gray-200/70 text-gray-600 text-[10px] font-medium rounded-full">
            {conversations.length}
          </span>
        )}
      </div>

      {/* History Conversations List */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
        {loadingConversations ? (
          <div className="space-y-2 pt-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-11 rounded-xl" />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-2 py-8 text-center">
            <p className="text-xs text-gray-400 font-medium leading-relaxed">
              No past chats yet. Your conversations will appear here.
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = activeConversationId === conv.id;
            return (
              <div
                key={conv.id}
                onClick={() => handleOpenHistoryConversation(conv)}
                className={`group px-3 py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isActive
                    ? 'bg-white border border-gray-200/80 text-emerald-700'
                    : 'text-gray-700 hover:bg-white/80 border border-transparent'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{conv.title}</p>
                  <p className="text-[10px] text-gray-400 font-medium mt-0.5">
                    {formatRelDate(conv.updatedAt)} • {conv.messageCount} msgs
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleDeleteConversation(e, conv.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-all cursor-pointer shrink-0"
                  title="Delete conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="h-[calc(100dvh-76px)] lg:pl-[112px] bg-white flex flex-col overflow-hidden">
      {user && (
        <div className="px-4 pt-2 lg:p-0 shrink-0">
          {user.role?.toLowerCase() === 'client' ? (
            <ClientShellNav />
          ) : user.role?.toLowerCase() === 'admin' ? (
            <AdminShellNav />
          ) : (
            <FreelancerShellNav />
          )}
        </div>
      )}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Desktop Left Sidebar: + New Chat & History */}
        <AnimatePresence initial={false}>
          {isLeftOpen && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 272, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              className="hidden md:flex flex-col shrink-0 bg-[#FAFAFB] border-r border-gray-200/80 overflow-hidden"
            >
              <div className="w-[272px] h-full">{renderSidebarContent(false)}</div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Mobile Slide-Over Left Sidebar */}
        <AnimatePresence>
          {isMobileLeftOpen && (
            <div className="fixed inset-0 z-[75] md:hidden overflow-hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileLeftOpen(false)}
                className="absolute inset-0 bg-black/25 backdrop-blur-[2px]"
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                className="relative w-72 max-w-[85vw] h-full bg-[#FAFAFB] border-r border-gray-200/80 shadow-xl z-10"
              >
                {renderSidebarContent(true)}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Right Chat Panel (no top section bar) */}
        <div className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden relative">
          {/* Floating Open Sidebar Button when collapsed on desktop or on mobile */}
          <AnimatePresence>
            {!isLeftOpen && (
              <motion.button
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18 }}
                type="button"
                onClick={() => setIsLeftOpen(true)}
                className="hidden md:inline-flex items-center gap-2 px-3 py-2 bg-white border border-gray-200/80 hover:border-emerald-400 text-gray-600 hover:text-emerald-700 rounded-xl transition-colors cursor-pointer absolute top-4 left-4 z-20 text-xs font-medium"
                title="Open sidebar"
                aria-label="Open sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
                <span>History</span>
              </motion.button>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setIsMobileLeftOpen(true)}
            className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200/80 text-gray-600 rounded-xl transition-colors cursor-pointer absolute top-4 left-4 z-20 text-xs font-medium"
            title="Open sidebar"
            aria-label="Open sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>

          {/* Scrollable Conversation Area */}
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className={`max-w-3xl w-full mx-auto px-6 py-8 space-y-6 ${messages.length === 0 && !loadingThread ? 'my-auto' : ''}`}>
              {loadingThread ? (
                <SkeletonRegion label="Loading conversation"><ChatThreadSkeleton /></SkeletonRegion>
              ) : messages.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                  className="py-4 space-y-8"
                >
                  <div className="text-center space-y-4">
                    <div className="relative inline-flex items-center justify-center">
                      <motion.div
                        animate={{ scale: [1, 1.18, 1], opacity: [0.35, 0.55, 0.35] }}
                        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                        className="absolute -inset-3 rounded-full bg-emerald-400/25 blur-xl pointer-events-none"
                      />
                      <AiAirOrb sizeClass="w-16 h-16" className="relative z-10" />
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="text-2xl font-medium text-gray-900">
                        Hi {displayName}, what can I help you explore?
                      </h2>
                      <p className="text-sm text-gray-500 font-medium max-w-md mx-auto">
                        {isClient
                          ? 'Post projects, shortlist proposals, sign contracts, pay milestones and complete projects right from this chat.'
                          : 'Ask for matching jobs, draft tailored proposals, or send proposals to multiple open jobs right from this chat.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {quickPrompts.map((item, idx) => (
                      <motion.button
                        key={item.title}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: 0.08 + idx * 0.05,
                          duration: 0.28,
                          ease: EASE_OUT_EXPO,
                        }}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => sendMessage(item.prompt)}
                        className="text-left p-4 bg-white border border-gray-200/80 hover:border-emerald-300 rounded-2xl transition-colors group cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-sm font-medium text-gray-900 group-hover:text-emerald-700 transition-colors">
                            {item.title}
                          </span>
                          <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-emerald-600 transition-colors shrink-0" />
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed">{item.prompt}</p>
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <AnimatePresence initial={false}>
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    const msgSelectedIds = selectedIdsByMsg[msg.id] || [];
                    const unappliedInMsg = (msg.suggestedProjects || []).filter(
                      (p) => !submittedProjectIds.includes(p.id) && !p.alreadyApplied
                    );
                    const selectedUnapplied = unappliedInMsg.filter((p) =>
                      msgSelectedIds.includes(p.id)
                    );

                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                      >
                        {isUser ? (
                          <div className="max-w-[78%] px-4 py-3 bg-emerald-600 text-white rounded-2xl rounded-br-sm text-sm font-medium leading-relaxed">
                            {msg.content}
                          </div>
                        ) : (
                          <div className="w-full flex items-start gap-3.5">
                            <AiAirOrb sizeClass="w-8 h-8" className="mt-0.5" />
                            <div className="flex-1 bg-white border border-gray-200/80 rounded-2xl rounded-tl-sm p-5 space-y-4">
                              <FormattedAiMessage
                                text={msg.content}
                                animateReveal={msg.id === latestAnimatedId}
                                onProgress={scrollToBottom}
                              />

                              {isClient && msg.clientAction && (
                                <ClientAiActionCard action={msg.clientAction} user={user} />
                              )}

                              {/* Interactive Suggested Projects + Batch Proposal Sending */}
                              {msg.suggestedProjects?.length > 0 && (
                                <div className="pt-3 border-t border-gray-100 space-y-3">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {msg.suggestedProjects.map((proj) => {
                                      const isSubmitted = submittedProjectIds.includes(proj.id) || Boolean(proj.alreadyApplied);
                                      const isChecked = msgSelectedIds.includes(proj.id);
                                      return (
                                        <div
                                          key={proj.id}
                                          className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                                            isSubmitted
                                              ? 'bg-emerald-50/40 border-emerald-200/70'
                                              : isChecked
                                              ? 'bg-[#F5F7F8] border-emerald-400/70'
                                              : 'bg-[#F5F7F8] border-transparent'
                                          }`}
                                        >
                                          <div className="flex items-start gap-2.5">
                                            {!isClient && !isSubmitted && (
                                              <button
                                                type="button"
                                                onClick={() => toggleProjectSelect(msg.id, proj.id)}
                                                className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                                  isChecked
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-white border border-gray-300'
                                                }`}
                                                aria-label={`Select ${proj.title}`}
                                              >
                                                {isChecked && <Check className="w-3 h-3" />}
                                              </button>
                                            )}
                                            <div className="min-w-0 flex-1">
                                              <Link
                                                href={`/projects/${proj.id}`}
                                                className="text-xs font-medium text-emerald-700 hover:underline line-clamp-1"
                                              >
                                                {proj.title}
                                              </Link>
                                              <div className="text-[11px] text-gray-500 font-medium mt-0.5">
                                                {proj.budgetText} • {proj.clientLabel}
                                              </div>
                                            </div>
                                          </div>

                                          <div className="flex items-center justify-between gap-2 pt-1">
                                            <Link
                                              href={`/projects/${proj.id}`}
                                              className="text-[11px] font-medium text-gray-500 hover:text-gray-800 inline-flex items-center gap-0.5"
                                            >
                                              View <ArrowUpRight className="w-3 h-3" />
                                            </Link>

                                            {!isClient && (
                                              isSubmitted ? (
                                                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-700 text-[11px] font-medium rounded-lg">
                                                  Submitted ✓
                                                </span>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => openBatchProposalModal([proj])}
                                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium rounded-lg transition-colors cursor-pointer"
                                                >
                                                  Send Proposal
                                                </button>
                                              )
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {!isClient && unappliedInMsg.length > 0 && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                      <span className="text-[11px] text-gray-500 font-medium">
                                        {selectedUnapplied.length} of {unappliedInMsg.length} selected
                                      </span>
                                      <motion.button
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.97 }}
                                        type="button"
                                        onClick={() =>
                                          openBatchProposalModal(
                                            selectedUnapplied.length > 0
                                              ? selectedUnapplied
                                              : unappliedInMsg
                                          )
                                        }
                                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                        {selectedUnapplied.length > 1
                                          ? `Send Proposals to Selected (${selectedUnapplied.length})`
                                          : unappliedInMsg.length > 1
                                          ? `Send Proposals to All (${unappliedInMsg.length})`
                                          : 'Send Proposal'}
                                      </motion.button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}

              {/* Animated Thinking Dots */}
              <AnimatePresence>
                {thinking && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className="flex items-start gap-3.5"
                  >
                    <AiAirOrb sizeClass="w-8 h-8" />
                    <div className="px-5 py-3.5 bg-white border border-gray-200/80 rounded-2xl rounded-tl-sm flex items-center gap-1.5">
                      {[0, 1, 2].map((dot) => (
                        <motion.span
                          key={dot}
                          animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                          transition={{
                            duration: 0.75,
                            repeat: Infinity,
                            delay: dot * 0.15,
                            ease: 'easeInOut',
                          }}
                          className="w-1.5 h-1.5 rounded-full bg-emerald-600"
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div ref={endRef} />
            </div>
          </div>

          {/* Bottom Sticky Composer */}
          <div className="bg-white border-t border-gray-100 px-6 py-4 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="max-w-3xl mx-auto flex items-center gap-3"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isClient ? 'Ask AI to post a project, shortlist proposals, sign contracts or pay milestones…' : 'Ask Marketplace AI about jobs, or ask to apply to projects together...'}
                className="flex-1 bg-[#F5F7F8] focus:bg-white text-gray-800 placeholder-gray-400 text-sm font-medium rounded-full px-5 py-3.5 outline-none border border-transparent focus:border-emerald-500 transition-all"
              />
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.93 }}
                type="submit"
                disabled={!input.trim() || thinking}
                className="w-11 h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label="Send message to AI"
              >
                <ArrowUp className="w-4 h-4" />
              </motion.button>
            </form>
          </div>
        </div>
      </div>
      </div>

      {/* Batch / Multi-Job Proposal Modal directly inside /ai */}
      <AnimatePresence>
        {proposalTargets.length > 0 && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !sendingProposals && setProposalTargets([])}
              className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className="relative bg-white border border-gray-200/80 rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden z-10 shadow-2xl"
            >
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-medium text-gray-900">
                    {batchSuccessCount > 0
                      ? 'Proposals Submitted!'
                      : proposalTargets.length === 1
                      ? 'Submit Proposal'
                      : `Send Proposals to ${proposalTargets.length} Jobs`}
                  </h3>
                  <p className="text-xs text-gray-400 font-medium mt-0.5">
                    {batchSuccessCount > 0
                      ? 'Your applications have been delivered to the clients'
                      : 'Review proposed pricing and submit together'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !sendingProposals && setProposalTargets([])}
                  className="p-2 text-gray-400 hover:text-gray-800 rounded-full hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {batchSuccessCount > 0 ? (
                <div className="p-8 text-center space-y-5">
                  <div className="relative inline-flex items-center justify-center">
                    <motion.span
                      initial={{ scale: 0.7, opacity: 0.7 }}
                      animate={{ scale: 1.75, opacity: 0 }}
                      transition={{ duration: 0.9, ease: 'easeOut' }}
                      className="absolute w-16 h-16 rounded-full bg-emerald-400/35"
                    />
                    <motion.div
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                      className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center"
                    >
                      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <motion.path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M5 13l4 4L19 7"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.45, delay: 0.12 }}
                        />
                      </svg>
                    </motion.div>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-lg font-medium text-gray-900">
                      {batchSuccessCount} Proposal{batchSuccessCount === 1 ? '' : 's'} Sent!
                    </h4>
                    <p className="text-xs text-gray-500">
                      You can track client responses anytime in My Applications.
                    </p>
                  </div>
                  <div className="flex justify-center gap-3 pt-2">
                    <Link
                      href="/freelancer/applications"
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-xl transition-colors"
                    >
                      View My Applications
                    </Link>
                    <button
                      type="button"
                      onClick={() => setProposalTargets([])}
                      className="px-5 py-2.5 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 text-xs font-medium rounded-xl cursor-pointer"
                    >
                      Back to AI Chat
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitBatchProposals} className="flex-1 flex flex-col overflow-hidden">
                  <div className="flex-1 overflow-y-auto p-6 space-y-5">
                    <div className="space-y-2.5">
                      <label className="block text-xs font-medium text-gray-600">
                        Selected Projects & Proposed Price (₹)
                      </label>
                      {proposalTargets.map((proj) => (
                        <div
                          key={proj.id}
                          className="p-3.5 bg-[#F5F7F8] rounded-xl flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-gray-900 truncate">
                              {proj.title}
                            </p>
                            <p className="text-[11px] text-gray-500">
                              {proj.clientLabel} • Listed: {proj.budgetText}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-xs text-gray-400 font-medium">$</span>
                            <input
                              type="number"
                              required
                              value={proposalBids[proj.id] || ''}
                              onChange={(e) =>
                                setProposalBids((prev) => ({ ...prev, [proj.id]: e.target.value }))
                              }
                              className="w-24 bg-white border border-gray-200/80 rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-900 focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1.5">
                        Estimated Delivery
                      </label>
                      <select
                        value={proposalDelivery}
                        onChange={(e) => setProposalDelivery(e.target.value)}
                        className="w-full bg-[#F5F7F8] rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-800 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500"
                      >
                        <option value="Less than 1 week">Less than 1 week</option>
                        <option value="1 to 2 weeks">1 to 2 weeks</option>
                        <option value="2 to 4 weeks">2 to 4 weeks</option>
                        <option value="1 to 3 months">1 to 3 months</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1.5">
                        Cover Letter {proposalTargets.length > 1 ? '(Applied cleanly to each job)' : ''}
                      </label>
                      <textarea
                        rows={5}
                        required
                        value={proposalCover}
                        onChange={(e) => setProposalCover(e.target.value)}
                        className="w-full bg-[#F5F7F8] focus:bg-white border border-transparent focus:border-emerald-500 rounded-xl p-3.5 text-xs font-medium text-gray-800 outline-none leading-relaxed"
                      />
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 border-t border-gray-100 bg-white flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setProposalTargets([])}
                      className="px-4 py-2.5 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
                    >
                      Cancel
                    </button>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="submit"
                      disabled={sendingProposals}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-xl inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                    >
                      {sendingProposals ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Submitting {proposalTargets.length}...
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          Confirm & Submit {proposalTargets.length === 1 ? 'Proposal' : `${proposalTargets.length} Proposals`}
                        </>
                      )}
                    </motion.button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
