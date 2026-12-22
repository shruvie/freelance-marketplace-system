'use client';
import { SkeletonRegion, CardListSkeleton } from '@/components/Skeleton';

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
  Briefcase, 
  Trash2
} from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import toast from 'react-hot-toast';
import UnderlineTabs from '@/components/UnderlineTabs';

export default function NotificationsPage() {
  // On shell workspace routes the page title lives in the top navbar.
  const pathname = usePathname();
  const isShellRoute = Boolean(
    pathname?.startsWith('/client') || pathname?.startsWith('/freelancer') || pathname?.startsWith('/admin')
  );
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [user, setUser] = useState(null);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const me = await api.auth.me().catch(() => null);
      setUser(me);
      const data = await api.notifications.getAll(me?.id);
      setNotifications(data || []);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkAsRead = async (id) => {
    try {
      await api.notifications.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
      toast.success("Notification marked as read");
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllAsRead = async () => {
    const unread = notifications.filter(n => !n.isRead);
    await Promise.all(unread.map(n => api.notifications.markAsRead(n.id).catch(() => null)));
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    toast.success("All notifications marked as read");
  };

  const filteredNotifications = notifications.filter(n => {
    if (filter === 'unread') return !n.isRead;
    return true;
  });

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'proposal_accepted':
      case 'offer_accepted':
      case 'contract_activated':
      case 'contract_closed':
      case 'milestone_approved':
      case 'amendment_approved':
        return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
      case 'proposal_shortlisted':
      case 'new_invitation':
      case 'discussion_message':
      case 'offer_received':
      case 'offer_counteroffered':
        return <Mail className="w-5 h-5 text-blue-600" />;
      case 'payment_received':
      case 'payment_recorded':
      case 'payment_confirmed':
        return <DollarSign className="w-5 h-5 text-emerald-600" />;
      case 'milestone_submitted':
      case 'revision_requested':
      case 'contract_changes_requested':
        return <Clock className="w-5 h-5 text-amber-600" />;
      case 'security_alert':
      case 'contract_ready':
      case 'contract_accepted_by_party':
      case 'amendment_proposed':
        return <ShieldCheck className="w-5 h-5 text-purple-600" />;
      case 'review_received':
        return <Star className="w-5 h-5 text-yellow-500 fill-current" />;
      default:
        return <Bell className="w-5 h-5 text-gray-600" />;
    }
  };

  const getNotificationBadgeColor = (type) => {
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
        return 'bg-emerald-50 text-emerald-700';
      case 'proposal_shortlisted':
      case 'new_invitation':
      case 'discussion_message':
      case 'offer_received':
      case 'offer_counteroffered':
        return 'bg-blue-50 text-blue-700';
      case 'milestone_submitted':
      case 'revision_requested':
      case 'contract_changes_requested':
        return 'bg-amber-50 text-amber-700';
      case 'security_alert':
      case 'contract_ready':
      case 'contract_accepted_by_party':
      case 'amendment_proposed':
        return 'bg-purple-50 text-purple-700';
      case 'review_received':
        return 'bg-yellow-50 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return 'Recent';
    const date = new Date(isoString);
    const now = new Date();
    const diffHours = Math.round((now - date) / (1000 * 60 * 60));
    if (diffHours < 1) return 'Just now';
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;
    const diffDays = Math.round(diffHours / 24);
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays} days ago`;
  };

  return (
    <div className={`space-y-6 ${isShellRoute ? 'pb-8' : 'max-w-4xl mx-auto py-8'}`}>

      {/* Header */}
      {!isShellRoute && (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-medium text-gray-900 tracking-tight">Notifications</h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 bg-emerald-600 text-white text-xs font-medium rounded-full">
                {unreadCount} new
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 font-medium mt-1">
            Real-time updates regarding your proposals, client invites, and escrow payments
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllAsRead}
            className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Check className="w-3.5 h-3.5" /> Mark all as read
          </button>
        )}
      </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-100">
        <UnderlineTabs
          layoutId="notifications-page-tab"
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: 'all', label: `All (${notifications.length})` },
            { value: 'unread', label: `Unread (${unreadCount})` },
          ]}
        />
        {isShellRoute && unreadCount > 0 && (
          <button
            onClick={handleMarkAllAsRead}
            className="ml-auto mb-2 px-4 py-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" /> Mark all as read
          </button>
        )}
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {loading ? (
          <SkeletonRegion label="Loading notifications"><CardListSkeleton count={4} lines={1} footer={false} /></SkeletonRegion>
        ) : filteredNotifications.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center text-gray-500 border border-gray-100">
            <Bell className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-medium text-gray-900 mb-1">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </h3>
            <p className="text-xs text-gray-400 font-medium">
              You will be notified when clients review your proposals or send job invitations.
            </p>
          </div>
        ) : (
          filteredNotifications.map((n) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-5 rounded-2xl border transition-all flex items-start gap-4 ${
                n.isRead
                  ? 'bg-white border-gray-100'
                  : 'bg-emerald-50/20 border-emerald-100 shadow-xs'
              }`}
            >
              {/* Icon Container */}
              <div className="w-10 h-10 rounded-full bg-white border border-gray-100 shadow-xs flex items-center justify-center shrink-0 mt-0.5">
                {getNotificationIcon(n.type)}
              </div>

              {/* Text Body */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                  <div className="flex items-center gap-2">
                    <h3 className={`text-sm font-medium ${n.isRead ? 'text-gray-800' : 'text-gray-900'}`}>
                      {n.title}
                    </h3>
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                    )}
                  </div>
                  <span className="text-xs text-gray-400 font-medium">
                    {formatTime(n.createdAt)}
                  </span>
                </div>

                <p className="text-xs text-gray-600 leading-relaxed font-medium">
                  {n.content}
                </p>

                <div className="flex items-center justify-between mt-3 pt-2">
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${getNotificationBadgeColor(n.type)}`}>
                    {(n.type || '').replace(/_/g, ' ').toUpperCase()}
                  </span>

                  <div className="flex items-center gap-3">
                    {n.linkUrl && (
                      <Link
                        href={
                          n.linkUrl.startsWith('/projects/') || n.linkUrl.startsWith('/contracts/')
                            ? `/${isClientRoute ? 'client' : 'freelancer'}${n.linkUrl}`
                            : n.linkUrl
                        }
                        onClick={() => {
                          if (!n.isRead) handleMarkAsRead(n.id);
                        }}
                        className="text-xs font-medium text-gray-700 hover:text-emerald-600 hover:underline"
                      >
                        Open Details →
                      </Link>
                    )}
                    {!n.isRead && (
                      <button
                        onClick={() => handleMarkAsRead(n.id)}
                        className="text-xs font-medium text-emerald-600 hover:text-emerald-700 hover:underline"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
