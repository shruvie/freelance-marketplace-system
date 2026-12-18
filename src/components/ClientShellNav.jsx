'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import {
  LayoutDashboard,
  MessageSquare,
  Search,
  FolderKanban,
  Inbox,
  FileSignature,
  Flag,
  CreditCard,
  Building2,
  Settings,
} from 'lucide-react';

const SECTIONS = [
  {
    id: 'core',
    items: [
      { href: '/client/dashboard', label: 'Overview', icon: LayoutDashboard },
      { href: '/client/messages', label: 'Messages', icon: MessageSquare, badgeKey: 'unreadMessages' },
    ],
  },
  {
    id: 'work',
    items: [
      { href: '/client/find-freelancers', label: 'Talent', icon: Search },
      { href: '/client/projects', label: 'Projects', icon: FolderKanban },
      { href: '/client/proposals', label: 'Proposals', icon: Inbox, badgeKey: 'pendingProposals' },
      { href: '/client/contracts', label: 'Contracts', icon: FileSignature },
    ],
  },
  {
    id: 'finance',
    items: [
      { href: '/client/milestones', label: 'Milestones', icon: Flag },
      { href: '/client/payments', label: 'Payments', icon: CreditCard },
      { href: '/client/profile', label: 'Company', icon: Building2 },
    ],
  },
];

const BOTTOM_ITEM = { href: '/client/settings', label: 'Settings', icon: Settings };

export default function ClientShellNav() {
  const pathname = usePathname();
  const [counts, setCounts] = useState({ pendingProposals: 0, unreadMessages: 0 });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const me = await api.auth.me();
        if (!me?.id || !mounted) return;
        const [ws, convs] = await Promise.all([
          api.clients.getWorkspace(me.id).catch(() => null),
          api.messages.getConversations(me.id).catch(() => []),
        ]);
        if (!mounted) return;
        const pendingProposals = ws?.stats?.pendingProposals || 0;
        const unreadMessages = Array.isArray(convs)
          ? convs.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
          : 0;
        setCounts({ pendingProposals, unreadMessages });
      } catch (_) {}
    })();
    return () => {
      mounted = false;
    };
  }, [pathname]);

  const isRouteActive = (href) =>
    pathname === href || (href !== '/client/dashboard' && pathname?.startsWith(href));

  const renderItem = (item) => {
    const Icon = item.icon;
    const active = isRouteActive(item.href);
    const badgeVal = item.badgeKey ? counts[item.badgeKey] || 0 : 0;

    return (
      <Link
        key={item.href}
        href={item.href}
        className={`group relative flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 px-1 w-full bg-transparent transition-colors ${
          active ? 'text-gray-900' : 'text-gray-300 hover:text-white'
        }`}
      >
        {active && (
          <motion.span
            layoutId="clientDarkSidebarActivePill"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute inset-0 bg-white rounded-2xl"
          />
        )}

        <Icon
          strokeWidth={1.75}
          className={`relative z-10 w-[22px] h-[22px] transition-colors ${
            active ? 'text-gray-900' : 'text-gray-300 group-hover:text-white'
          }`}
        />

        <span
          className={`relative z-10 text-[10px] font-medium leading-tight tracking-tight text-center ${
            active ? 'text-gray-900' : 'text-gray-400 group-hover:text-white'
          }`}
        >
          {item.label}
        </span>

        {badgeVal > 0 && (
          <span className="absolute top-0.5 right-2.5 z-20 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-500 text-white text-[9.5px] font-medium flex items-center justify-center">
            {badgeVal}
          </span>
        )}
      </Link>
    );
  };

  const allItemsFlat = [...SECTIONS.flatMap(s => s.items), BOTTOM_ITEM];

  return (
    <>
      {/* Mobile & Tablet Dark Strip with Icon above Title */}
      <nav
        aria-label="Client Mobile Workspace Navigation"
        className="lg:hidden w-full bg-[#1C1B20] text-white rounded-2xl p-2 flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] mb-5"
      >
        {allItemsFlat.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 flex flex-col items-center justify-center gap-1 min-w-[62px] px-2 py-1.5 rounded-xl text-[10px] font-medium transition-colors ${
                active
                  ? 'bg-white text-gray-900'
                  : 'text-gray-300 bg-transparent hover:text-white'
              }`}
            >
              <Icon strokeWidth={1.75} className="w-5 h-5" />
              <span className="whitespace-nowrap leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Desktop Full-Height Dark Floating Rail (Large Icon + Title Below, All Items Fit in 100vh) */}
      <aside
        aria-label="Client Workspace Sidebar"
        className="hidden lg:flex flex-col justify-between bg-[#1C1B20] text-white rounded-[26px] px-2 py-2.5 w-[90px] fixed top-2.5 bottom-2.5 left-3 z-[55] overflow-hidden"
      >
        <div className="flex flex-col items-center w-full min-h-0 flex-1 justify-start">
          {/* Top Emblem */}
          <Link
            href="/client/dashboard"
            title="Client Overview"
            className="flex items-center justify-center py-1.5 mb-1 hover:opacity-85 transition-opacity shrink-0"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="8" cy="9" r="3.4" fill="white" />
              <circle cx="15.5" cy="10.5" r="2.1" fill="white" fillOpacity="0.88" />
              <circle cx="12" cy="16" r="2.4" fill="white" fillOpacity="0.92" />
            </svg>
          </Link>

          {/* Vertical Navigation Links — seamless spacing with no divider lines */}
          <div className="w-full space-y-1 flex-1 flex flex-col justify-evenly min-h-0">
            {SECTIONS.map((section) => (
              <div key={section.id} className="space-y-1">
                {section.items.map(renderItem)}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Pinned Settings */}
        <div className="pt-1 mt-1 w-full shrink-0">
          {renderItem(BOTTOM_ITEM)}
        </div>
      </aside>
    </>
  );
}
