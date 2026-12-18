'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Search,
  Send,
  X,
  ChevronLeft,
  Plus,
  CheckCheck,
  Loader2,
  ArrowUpRight,
  User,
} from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';

const DRAWER_TRANSITION = {
  type: 'spring',
  stiffness: 380,
  damping: 36,
  mass: 0.85,
};

export default function MessagingSidebar({
  isOpen,
  onClose,
  user,
  conversations,
  loading,
  onConversationsChange,
  initialPartner = null,
}) {
  const [activePartner, setActivePartner] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen && initialPartner && user?.id) {
      openThread(initialPartner);
    } else if (isOpen && !initialPartner) {
      setActivePartner(null);
    }
  }, [initialPartner, isOpen, user?.id]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        if (activePartner) {
          setActivePartner(null);
        } else if (showNewChat) {
          setShowNewChat(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activePartner, showNewChat, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [threadMessages]);

  const openThread = async (partner) => {
    if (!user?.id || !partner) return;
    const pid = partner.partnerId || partner.id;
    if (!pid) return;
    const normalizedPartner = {
      ...partner,
      partnerId: pid,
      partnerName: partner.partnerName || partner.name || 'Marketplace User',
      partnerTitle: partner.partnerTitle || partner.title || '',
      partnerAvatar: partner.partnerAvatar || partner.avatar || null,
    };
    setActivePartner(normalizedPartner);
    setShowNewChat(false);
    setLoadingThread(true);
    try {
      const msgs = await api.messages.getThread(user.id, pid);
      setThreadMessages(msgs || []);
      // Mark unread count as 0 in conversation list
      onConversationsChange(
        conversations.map((c) =>
          c.partnerId === pid ? { ...c, unreadCount: 0 } : c
        )
      );
      setTimeout(() => inputRef.current?.focus(), 180);
    } catch (err) {
      console.error(err);
      toast.error('Could not load conversation');
    } finally {
      setLoadingThread(false);
    }
  };

  const handleOpenNewChat = async () => {
    setShowNewChat(true);
    if (contacts.length === 0 && user?.id) {
      setLoadingContacts(true);
      try {
        const list = await api.messages.getContacts(user.id);
        setContacts(list || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingContacts(false);
      }
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = messageInput.trim();
    if (!text || !activePartner || !user?.id || sending) return;

    setMessageInput('');
    setSending(true);

    const tempId = `temp-${Date.now()}`;
    const optimisticMsg = {
      id: tempId,
      senderId: user.id,
      receiverId: activePartner.partnerId,
      message: text,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    setThreadMessages((prev) => [...prev, optimisticMsg]);

    try {
      const saved = await api.messages.send(user.id, activePartner.partnerId, text);
      setThreadMessages((prev) =>
        prev.map((m) => (m.id === tempId ? saved : m))
      );

      // Update conversation list preview cleanly
      const existingIdx = conversations.findIndex(
        (c) => c.partnerId === activePartner.partnerId
      );
      const updatedConv = {
        ...activePartner,
        lastMessage: text,
        lastMessageAt: saved.createdAt,
        lastSenderId: user.id,
        unreadCount: 0,
      };
      if (existingIdx >= 0) {
        const next = conversations.filter(
          (c) => c.partnerId !== activePartner.partnerId
        );
        onConversationsChange([updatedConv, ...next]);
      } else {
        onConversationsChange([updatedConv, ...conversations]);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to send message');
      setThreadMessages((prev) => prev.filter((m) => m.id !== tempId));
      setMessageInput(text);
    } finally {
      setSending(false);
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    const now = new Date();
    const diffMins = Math.round((now - date) / (1000 * 60));
    if (diffMins < 1) return 'Now';
    if (diffMins < 60) return `${diffMins}m`;
    const diffHours = Math.round(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h`;
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const formatBubbleTime = (isoString) => {
    if (!isoString) return '';
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const totalUnread = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);

  const filteredConversations = conversations.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      c.partnerName?.toLowerCase().includes(q) ||
      c.partnerTitle?.toLowerCase().includes(q) ||
      c.lastMessage?.toLowerCase().includes(q)
    );
  });

  const filteredContacts = contacts.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      c.partnerName?.toLowerCase().includes(q) ||
      c.partnerTitle?.toLowerCase().includes(q)
    );
  });

  const rolePrefix = user?.role?.toLowerCase() === 'client' ? 'client' : 'freelancer';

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
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[70] overflow-hidden">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={onClose}
            className="absolute inset-0 bg-black/25 backdrop-blur-[2px]"
          />

          {/* Slide-over Sidebar */}
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-8">
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={DRAWER_TRANSITION}
              className="w-screen max-w-[440px] bg-white shadow-2xl flex flex-col h-full overflow-hidden border-l border-gray-100"
            >
              <AnimatePresence mode="wait" initial={false}>
                {!activePartner ? (
                  /* CONVERSATIONS LIST OR NEW CHAT */
                  <motion.div
                    key="list-view"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="flex flex-col h-full"
                  >
                    {/* Header */}
                    <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white">
                      <div className="flex items-center gap-2.5">
                        {showNewChat ? (
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            onClick={() => setShowNewChat(false)}
                            className="p-1.5 -ml-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </motion.button>
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600">
                            <MessageSquare className="w-4 h-4" />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-base font-medium text-gray-900">
                              {showNewChat ? 'New Conversation' : 'Messages'}
                            </h2>
                            {!showNewChat && totalUnread > 0 && (
                              <span className="px-2 py-0.5 bg-emerald-600 text-white text-[11px] font-medium rounded-full">
                                {totalUnread}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-400 font-medium">
                            {showNewChat
                              ? 'Select talent or client to message'
                              : 'Direct project discussions'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!showNewChat && (
                          <motion.button
                            whileTap={{ scale: 0.94 }}
                            onClick={handleOpenNewChat}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-full transition-colors cursor-pointer"
                            title="New Message"
                          >
                            <Plus className="w-4 h-4" />
                          </motion.button>
                        )}
                        <motion.button
                          whileTap={{ scale: 0.92 }}
                          onClick={onClose}
                          className="p-2 text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                          aria-label="Close messages"
                        >
                          <X className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>

                    {/* Search Bar */}
                    <div className="px-5 py-3 bg-[#F8F9FA] border-b border-gray-100 flex items-center justify-between gap-3">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={
                            showNewChat ? 'Search people...' : 'Search conversations...'
                          }
                          className="w-full bg-white text-gray-800 placeholder-gray-400 text-xs font-medium rounded-xl pl-9 pr-3 py-2 outline-none border border-gray-200/70 focus:border-emerald-500 transition-colors"
                        />
                      </div>
                      <Link
                        href={`/${rolePrefix}/messages`}
                        onClick={onClose}
                        className="text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors flex items-center gap-1 shrink-0"
                      >
                        Expand <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    {/* List Body */}
                    <div className="flex-1 overflow-y-auto p-3 space-y-1.5 bg-[#FAFAFB]">
                      {showNewChat ? (
                        loadingContacts ? (
                          <div className="py-12 flex justify-center">
                            <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
                          </div>
                        ) : filteredContacts.length === 0 ? (
                          <div className="py-12 text-center text-xs text-gray-400 font-medium">
                            No matching contacts found.
                          </div>
                        ) : (
                          filteredContacts.map((person, idx) => (
                            <motion.button
                              key={person.partnerId}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: Math.min(idx * 0.02, 0.15) }}
                              onClick={() => openThread(person)}
                              className="w-full p-3.5 bg-white hover:bg-emerald-50/40 rounded-2xl flex items-center gap-3.5 text-left transition-colors cursor-pointer"
                            >
                              {renderAvatar(person)}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between">
                                  <h4 className="text-[13px] font-medium text-gray-900 truncate">
                                    {person.partnerName}
                                  </h4>
                                  <span className="text-[10px] font-medium uppercase px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                                    {person.partnerRole}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-500 truncate mt-0.5">
                                  {person.partnerTitle}
                                </p>
                              </div>
                            </motion.button>
                          ))
                        )
                      ) : loading ? (
                        <div className="space-y-2.5 p-2">
                          {[1, 2, 3].map((i) => (
                            <div
                              key={i}
                              className="bg-white rounded-2xl p-3.5 animate-pulse flex items-center gap-3"
                            >
                              <div className="w-10 h-10 rounded-full bg-gray-100 shrink-0" />
                              <div className="flex-1 space-y-2">
                                <div className="h-3.5 bg-gray-100 rounded w-1/2" />
                                <div className="h-3 bg-gray-100 rounded w-4/5" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : filteredConversations.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center px-6 py-16">
                          <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-3">
                            <MessageSquare className="w-5 h-5" />
                          </div>
                          <h3 className="text-sm font-medium text-gray-900 mb-1">
                            No messages yet
                          </h3>
                          <p className="text-xs text-gray-400 font-medium max-w-[230px] mb-4">
                            Start a conversation with clients or AI specialists on the platform.
                          </p>
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            onClick={handleOpenNewChat}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-xl transition-colors cursor-pointer"
                          >
                            Start New Chat
                          </motion.button>
                        </div>
                      ) : (
                        filteredConversations.map((conv, idx) => (
                          <motion.button
                            key={conv.partnerId}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: Math.min(idx * 0.03, 0.18) }}
                            onClick={() => openThread(conv)}
                            className={`w-full p-3.5 rounded-2xl flex items-start gap-3 text-left transition-all cursor-pointer ${
                              conv.unreadCount > 0
                                ? 'bg-emerald-50/45 hover:bg-emerald-50/75'
                                : 'bg-white hover:bg-gray-50'
                            }`}
                          >
                            <div className="relative">
                              {renderAvatar(conv)}
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white absolute bottom-0 right-0" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="text-[13px] font-medium text-gray-900 truncate">
                                  {conv.partnerName}
                                </h4>
                                <span className="text-[11px] text-gray-400 font-medium shrink-0">
                                  {formatTime(conv.lastMessageAt)}
                                </span>
                              </div>
                              <p className="text-[11px] text-emerald-600 font-medium truncate">
                                {conv.partnerTitle}
                              </p>
                              <div className="flex items-center justify-between gap-2 mt-1">
                                <p
                                  className={`text-xs truncate ${
                                    conv.unreadCount > 0
                                      ? 'text-gray-900 font-medium'
                                      : 'text-gray-500'
                                  }`}
                                >
                                  {conv.lastSenderId === user?.id ? 'You: ' : ''}
                                  {conv.lastMessage}
                                </p>
                                {conv.unreadCount > 0 && (
                                  <span className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-emerald-600 text-white text-[10px] font-medium flex items-center justify-center shrink-0">
                                    {conv.unreadCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          </motion.button>
                        ))
                      )}
                    </div>
                  </motion.div>
                ) : (
                  /* ACTIVE CHAT THREAD */
                  <motion.div
                    key={`thread-${activePartner.partnerId}`}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="flex flex-col h-full bg-[#FAFAFB]"
                  >
                    {/* Chat Header */}
                    <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between bg-white">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <motion.button
                          whileTap={{ scale: 0.92 }}
                          onClick={() => setActivePartner(null)}
                          className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                          title="Back to messages"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </motion.button>
                        <div className="relative">
                          {renderAvatar(activePartner, 'w-9 h-9')}
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white absolute bottom-0 right-0" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-medium text-gray-900 truncate leading-tight">
                            {activePartner.partnerName || 'User'}
                          </h3>
                          {activePartner.partnerTitle && (
                            <p className="text-[11px] text-emerald-600 font-medium truncate">
                              {activePartner.partnerTitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </motion.button>
                    </div>

                    {/* Messages Scrollable Area */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                      {loadingThread ? (
                        <div className="h-full flex items-center justify-center">
                          <Loader2 className="w-6 h-6 text-emerald-500 animate-spin" />
                        </div>
                      ) : threadMessages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center px-6">
                          <p className="text-xs font-medium text-gray-400">
                            Say hello to {activePartner.partnerName || 'them'} to start the project conversation.
                          </p>
                        </div>
                      ) : (
                        threadMessages.map((msg) => {
                          const isMe = msg.senderId === user?.id;
                          return (
                            <motion.div
                              key={msg.id}
                              initial={{ opacity: 0, y: 6, scale: 0.97 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{ duration: 0.18 }}
                              className={`flex flex-col ${
                                isMe ? 'items-end' : 'items-start'
                              }`}
                            >
                              <div
                                className={`max-w-[82%] px-4 py-2.5 text-[13px] leading-relaxed ${
                                  isMe
                                    ? 'bg-emerald-600 text-white rounded-2xl rounded-br-sm'
                                    : 'bg-white text-gray-800 rounded-2xl rounded-bl-sm'
                                }`}
                              >
                                {msg.message}
                              </div>
                              <div className="flex items-center gap-1 mt-1 px-1">
                                <span className="text-[10px] text-gray-400 font-medium">
                                  {formatBubbleTime(msg.createdAt)}
                                </span>
                                {isMe && (
                                  <CheckCheck
                                    className={`w-3 h-3 ${
                                      msg.isRead ? 'text-emerald-600' : 'text-gray-300'
                                    }`}
                                  />
                                )}
                              </div>
                            </motion.div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Composer */}
                    <form
                      onSubmit={handleSendMessage}
                      className="p-3.5 bg-white border-t border-gray-100 flex items-center gap-2"
                    >
                      <input
                        ref={inputRef}
                        type="text"
                        value={messageInput}
                        onChange={(e) => setMessageInput(e.target.value)}
                        placeholder={`Message ${activePartner.partnerName || 'freelancer'}...`}
                        className="flex-1 bg-[#F4F5F7] focus:bg-white text-gray-800 placeholder-gray-400 text-xs font-medium rounded-full px-4 py-2.5 outline-none border border-transparent focus:border-emerald-500 transition-all"
                      />
                      <motion.button
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.93 }}
                        type="submit"
                        disabled={!messageInput.trim() || sending}
                        className="w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        aria-label="Send message"
                      >
                        <Send className="w-4 h-4" />
                      </motion.button>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.aside>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
