'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Search,
  Send,
  CheckCheck,
  Loader2,
  User,
  FolderKanban,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function MessagesPage() {
  const [user, setUser] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [projectDiscussions, setProjectDiscussions] = useState([]);
  const [sidebarMode, setSidebarMode] = useState('chats'); // 'chats' | 'discussions'
  const [activePartner, setActivePartner] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const messagesEndRef = useRef(null);

  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const me = await api.auth.me();
        setUser(me);
        if (me?.id) {
          const [convs, discList] = await Promise.all([
            api.messages.getConversations(me.id),
            api.discussions.listMine().catch(() => []),
          ]);
          setConversations(convs || []);
          setProjectDiscussions(Array.isArray(discList) ? discList : []);
          if (convs?.length > 0) {
            selectPartner(convs[0], me.id);
          } else if (discList?.length > 0) {
            setSidebarMode('discussions');
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages]);

  const selectPartner = async (partner, currentUserId = user?.id) => {
    if (!currentUserId || !partner) return;
    setActivePartner(partner);
    setLoadingThread(true);
    try {
      const msgs = await api.messages.getThread(currentUserId, partner.partnerId);
      setThreadMessages(msgs || []);
      setConversations((prev) =>
        prev.map((c) =>
          c.partnerId === partner.partnerId ? { ...c, unreadCount: 0 } : c
        )
      );
    } catch (err) {
      toast.error('Failed to load conversation');
    } finally {
      setLoadingThread(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = messageInput.trim();
    if (!text || !activePartner || !user?.id || sending) return;

    setMessageInput('');
    setSending(true);
    const tempId = `temp-${Date.now()}`;
    setThreadMessages((prev) => [
      ...prev,
      {
        id: tempId,
        senderId: user.id,
        receiverId: activePartner.partnerId,
        message: text,
        isRead: false,
        createdAt: new Date().toISOString(),
      },
    ]);

    try {
      const saved = await api.messages.send(user.id, activePartner.partnerId, text);
      setThreadMessages((prev) => prev.map((m) => (m.id === tempId ? saved : m)));
      setConversations((prev) => {
        const rest = prev.filter((c) => c.partnerId !== activePartner.partnerId);
        return [
          {
            ...activePartner,
            lastMessage: text,
            lastMessageAt: saved.createdAt,
            lastSenderId: user.id,
            unreadCount: 0,
          },
          ...rest,
        ];
      });
    } catch (err) {
      toast.error(err.message || 'Could not send message');
      setThreadMessages((prev) => prev.filter((m) => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      c.partnerName?.toLowerCase().includes(q) ||
      c.partnerTitle?.toLowerCase().includes(q) ||
      c.lastMessage?.toLowerCase().includes(q)
    );
  });

  const renderAvatar = (person, size = 'w-10 h-10') => {
    if (person?.partnerAvatar) {
      return (
        <img
          src={person.partnerAvatar}
          alt={person.partnerName}
          className={`${size} rounded-full object-cover bg-gray-100 shrink-0`}
        />
      );
    }
    return (
      <div
        className={`${size} rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm font-medium shrink-0`}
      >
        {person?.partnerName?.charAt(0)?.toUpperCase() || <User className="w-4 h-4" />}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-140px)] min-h-[540px]">
      {/* Left Conversation List */}
      <div className="md:col-span-4 border-r border-gray-100 flex flex-col h-full">
        <div className="p-3 border-b border-gray-100 space-y-2.5">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F5F7F8]">
            <button
              type="button"
              onClick={() => setSidebarMode('chats')}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                sidebarMode === 'chats' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Direct Chats ({conversations.length})
            </button>
            <button
              type="button"
              onClick={() => setSidebarMode('discussions')}
              className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                sidebarMode === 'discussions' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Projects ({projectDiscussions.length})
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={sidebarMode === 'chats' ? 'Search chats...' : 'Search project discussions...'}
              className="w-full bg-[#F5F7F8] rounded-xl pl-10 pr-3 py-2 text-xs font-medium text-gray-800 placeholder-gray-400 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500 transition-all"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
            </div>
          ) : sidebarMode === 'discussions' ? (
            (() => {
              const rolePrefix = user?.role?.toLowerCase() === 'client' ? 'client' : 'freelancer';
              const q = searchQuery.toLowerCase();
              const filteredDisc = projectDiscussions.filter(
                (d) =>
                  !q ||
                  d.projectTitle?.toLowerCase().includes(q) ||
                  d.partner?.name?.toLowerCase().includes(q)
              );
              if (filteredDisc.length === 0) {
                return (
                  <div className="py-16 text-center text-xs text-gray-400 font-medium">
                    No project discussion workspaces yet.
                  </div>
                );
              }
              return filteredDisc.map((d) => (
                <Link
                  key={`${d.projectId}-${d.proposalId}`}
                  href={`/${rolePrefix}/projects/${d.projectId}/discussion?proposal_id=${d.proposalId}${
                    d.partner?.id && rolePrefix === 'client' ? `&freelancer_id=${d.partner.id}` : ''
                  }`}
                  className="block p-3 rounded-xl hover:bg-[#F5F7F8] border border-transparent hover:border-gray-200/70 transition-all space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-gray-900 line-clamp-1">
                      {d.projectTitle}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  </div>
                  <p className="text-[11px] text-gray-600 truncate">
                    {d.partner?.name} · {d.proposalStatus}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {d.isShortlisted && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-medium">
                        Shortlisted
                      </span>
                    )}
                    {d.offerStatus && (
                      <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-medium">
                        Offer: {d.offerStatus.replace(/_/g, ' ')}
                      </span>
                    )}
                    {d.contractStatus && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-medium">
                        Contract: {d.contractStatus.replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                </Link>
              ));
            })()
          ) : filteredConversations.length === 0 ? (
            <div className="py-16 text-center text-xs text-gray-400 font-medium">
              No conversations found.
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const active = activePartner?.partnerId === conv.partnerId;
              return (
                <button
                  key={conv.partnerId}
                  onClick={() => selectPartner(conv)}
                  className={`w-full p-3 rounded-xl flex items-start gap-3 text-left transition-all cursor-pointer ${
                    active ? 'bg-emerald-50/70' : 'hover:bg-[#F5F7F8]'
                  }`}
                >
                  {renderAvatar(conv)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {conv.partnerName}
                      </h4>
                      {conv.unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 bg-emerald-600 text-white text-[10px] rounded-full">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-emerald-600 font-medium truncate">
                      {conv.partnerTitle}
                    </p>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{conv.lastMessage}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Chat Thread */}
      <div className="md:col-span-8 flex flex-col h-full bg-[#FAFAFB]">
        {activePartner ? (
          <>
            <div className="px-6 py-4 bg-white border-b border-gray-100 flex items-center gap-3">
              {renderAvatar(activePartner)}
              <div>
                <h2 className="text-sm font-medium text-gray-900">{activePartner.partnerName}</h2>
                <p className="text-xs text-emerald-600 font-medium">{activePartner.partnerTitle}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {loadingThread ? (
                <div className="h-full flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {threadMessages.map((m) => {
                    const isMe = m.senderId === user?.id;
                    return (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[70%] px-4 py-2.5 text-sm leading-relaxed ${
                            isMe
                              ? 'bg-emerald-600 text-white rounded-2xl rounded-br-sm'
                              : 'bg-white text-gray-800 rounded-2xl rounded-bl-sm'
                          }`}
                        >
                          {m.message}
                        </div>
                        <div className="flex items-center gap-1 mt-1 px-1">
                          <span className="text-[10px] text-gray-400">
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isMe && (
                            <CheckCheck
                              className={`w-3 h-3 ${
                                m.isRead ? 'text-emerald-600' : 'text-gray-300'
                              }`}
                            />
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-4 bg-white border-t border-gray-100 flex items-center gap-3"
            >
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder={`Write a message to ${activePartner.partnerName}...`}
                className="flex-1 bg-[#F5F7F8] focus:bg-white rounded-full px-5 py-2.5 text-sm font-medium text-gray-800 placeholder-gray-400 outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
              />
              <motion.button
                whileTap={{ scale: 0.94 }}
                type="submit"
                disabled={!messageInput.trim() || sending}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-full text-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" /> Send
              </motion.button>
            </form>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 p-8">
            <MessageSquare className="w-10 h-10 mb-2 text-gray-300" />
            <p className="text-sm font-medium">Select a conversation to start messaging</p>
          </div>
        )}
      </div>
    </div>
  );
}
