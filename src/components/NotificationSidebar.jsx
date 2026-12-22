'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  CheckCircle2,
  DollarSign,
  Mail,
  ShieldCheck,
  Star,
  Clock,
  Check,
  X,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import UnderlineTabs from './UnderlineTabs';

const DRAWER_TRANSITION = {
  type: 'spring',
  stiffness: 380,
  damping: 36,
  mass: 0.85,
};

export default function NotificationSidebar({
  isOpen,
  onClose,
  user,
  notifications,
  loading,
  onNotificationsChange,
}) {
  const router = useRouter();
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const filteredNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  const handleMarkAsRead = async (id) => {
    // Optimistic update
    onNotificationsChange(
      notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    try {
      await api.notifications.markAsRead(id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    onNotificationsChange(notifications.map((n) => ({ ...n, isRead: true })));
    try {
      await api.notifications.markAllAsRead(user?.id);
      toast.success('All notifications marked as read');
    } catch (err) {
      console.error(err);
      toast.error('Could not update notifications');
    } finally {
      setMarkingAll(false);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'proposal_accepted':
      case 'offer_accepted':
      case 'contract_activated':
      case 'contract_closed':
      case 'milestone_approved':
      case 'amendment_approved':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case 'proposal_shortlisted':
        return <Sparkles className="w-4 h-4 text-blue-600" />;
      case 'new_invitation':
      case 'discussion_message':
      case 'offer_received':
      case 'offer_counteroffered':
        return <Mail className="w-4 h-4 text-blue-600" />;
      case 'payment_received':
      case 'payment_recorded':
      case 'payment_confirmed':
        return <DollarSign className="w-4 h-4 text-emerald-600" />;
      case 'milestone_submitted':
      case 'revision_requested':
      case 'contract_changes_requested':
        return <Clock className="w-4 h-4 text-amber-600" />;
      case 'security_alert':
      case 'contract_ready':
      case 'contract_accepted_by_party':
      case 'amendment_proposed':
        return <ShieldCheck className="w-4 h-4 text-purple-600" />;
      case 'review_received':
        return <Star className="w-4 h-4 text-amber-500 fill-current" />;
      default:
        return <Bell className="w-4 h-4 text-gray-600" />;
    }
  };

  const getIconBg = (type) => {
    switch (type) {
      case 'proposal_accepted':
      case 'offer_accepted':
      case 'contract_activated':
      case 'contract_closed':
      case 'milestone_approved':
      case 'amendment_approved':
      case 'payment_received':
      case 'payment_recorded':
      case 'payment_confirmed':
        return 'bg-emerald-50 text-emerald-600';
      case 'proposal_shortlisted':
      case 'new_invitation':
      case 'discussion_message':
      case 'offer_received':
      case 'offer_counteroffered':
        return 'bg-blue-50 text-blue-600';
      case 'milestone_submitted':
      case 'revision_requested':
      case 'contract_changes_requested':
        return 'bg-amber-50 text-amber-600';
      case 'security_alert':
      case 'contract_ready':
      case 'contract_accepted_by_party':
      case 'amendment_proposed':
        return 'bg-purple-50 text-purple-600';
      case 'review_received':
        return 'bg-yellow-50 text-amber-500';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return 'Recent';
    const date = new Date(isoString);
    const now = new Date();
    const diffMins = Math.round((now - date) / (1000 * 60));
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.round(diffMins / 60);
    if (diffHours === 1) return '1h ago';
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.round(diffHours / 24);
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays}d ago`;
  };

  const rolePrefix = user?.role?.toLowerCase() === 'client' ? 'client' : 'freelancer';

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
              {/* Header */}
              <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-medium text-gray-900">Notifications</h2>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 bg-emerald-600 text-white text-[11px] font-medium rounded-full">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400 font-medium">
                      Proposals, invites & escrow alerts
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {unreadCount > 0 && (
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={handleMarkAllAsRead}
                      disabled={markingAll}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-600 hover:bg-emerald-50 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Mark all as read"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Read all
                    </motion.button>
                  )}
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    onClick={onClose}
                    className="p-2 text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                    aria-label="Close notifications"
                  >
                    <X className="w-4 h-4" />
                  </motion.button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="px-6 pt-2 border-b border-gray-100 flex items-center justify-between">
                <UnderlineTabs
                  layoutId="notifSidebarTab"
                  value={filter}
                  onChange={setFilter}
                  tabs={[
                    { value: 'all', label: `All (${notifications.length})` },
                    { value: 'unread', label: `Unread (${unreadCount})` },
                  ]}
                />

                <Link
                  href={`/${rolePrefix}/notifications`}
                  onClick={onClose}
                  className="text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors flex items-center gap-1"
                >
                  Full view <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Notifications Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#FAFAFB]">
                {loading ? (
                  <div className="space-y-3 p-2" role="status" aria-busy="true">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="bg-white rounded-2xl p-4 flex items-start gap-3"
                      >
                        <div className="w-9 h-9 rounded-full skeleton shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 skeleton rounded w-2/3" />
                          <div className="h-3 skeleton rounded w-full" />
                          <div className="h-3 skeleton rounded w-4/5" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : filteredNotifications.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="h-full flex flex-col items-center justify-center text-center px-6 py-16"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-3">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-medium text-gray-900 mb-1">
                      {filter === 'unread' ? "You're all caught up!" : 'No notifications yet'}
                    </h3>
                    <p className="text-xs text-gray-400 font-medium max-w-[240px] leading-relaxed">
                      Updates on your proposals, client invitations, and milestone payouts will appear here.
                    </p>
                  </motion.div>
                ) : (
                  <AnimatePresence initial={false}>
                    {filteredNotifications.map((n, index) => (
                      <motion.div
                        key={n.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 16 }}
                        transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.2) }}
                        onClick={() => {
                          if (!n.isRead) handleMarkAsRead(n.id);
                          if (n.linkUrl) {
                            const discMatch = n.linkUrl.match(
                              /^\/(?:(?:client|freelancer)\/)?projects\/(\d+)\/discussion(?:\?(.*))?$/
                            );
                            let target;
                            if (discMatch) {
                              const qs = new URLSearchParams(discMatch[2] || '');
                              qs.set('project_id', discMatch[1]);
                              if (qs.has('freelancer_id') && !qs.has('partner_id')) {
                                qs.set('partner_id', qs.get('freelancer_id'));
                                qs.delete('freelancer_id');
                              }
                              target = `/${rolePrefix}/messages?${qs.toString()}`;
                            } else {
                              target =
                                n.linkUrl.startsWith('/projects/') || n.linkUrl.startsWith('/contracts/')
                                  ? `/${rolePrefix}${n.linkUrl}`
                                  : n.linkUrl;
                            }
                            onClose();
                            router.push(target);
                          }
                        }}
                        className={`p-4 rounded-2xl transition-all cursor-pointer flex items-start gap-3.5 ${
                          n.isRead
                            ? 'bg-white hover:bg-gray-50/90'
                            : 'bg-emerald-50/45 hover:bg-emerald-50/70'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${getIconBg(
                            n.type
                          )}`}
                        >
                          {getNotificationIcon(n.type)}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h4
                                className={`text-[13px] font-medium truncate ${
                                  n.isRead ? 'text-gray-800' : 'text-gray-950'
                                }`}
                              >
                                {n.title}
                              </h4>
                              {!n.isRead && (
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                              )}
                            </div>
                            <span className="text-[11px] text-gray-400 font-medium shrink-0">
                              {formatTime(n.createdAt)}
                            </span>
                          </div>

                          <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
                            {n.content}
                          </p>

                          <div className="flex items-center justify-between mt-2.5">
                            <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
                              {n.type?.replace(/_/g, ' ')}
                            </span>
                            <div className="flex items-center gap-2.5">
                              {n.linkUrl && (
                                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-gray-600">
                                  Open <ArrowUpRight className="w-3 h-3" />
                                </span>
                              )}
                              {!n.isRead && (
                                <span className="text-[11px] font-medium text-emerald-600 hover:text-emerald-700">
                                  Mark read
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </motion.aside>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
