'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api';
import AiAirOrb from './AiAirOrb';
import {
  LayoutDashboard,
  MessageSquare,
  Search,
  FolderKanban,
  FileSignature,
  CreditCard,
  Settings,
} from 'lucide-react';

const MAIN_ITEMS = [
  { href: '/client/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/client/messages', label: 'Messages', icon: MessageSquare, badgeKey: 'unreadMessages' },
  { href: '/client/find-freelancers', label: 'Talent', icon: Search },
  { href: '/client/projects', label: 'Projects', icon: FolderKanban },
  { href: '/client/contracts', label: 'Contracts', icon: FileSignature },
  { href: '/client/payments', label: 'Payments', icon: CreditCard },
];

const BOTTOM_ITEMS = [
  { href: '/ai', label: 'Ask AI', isAi: true },
  { href: '/client/settings', label: 'Settings', icon: Settings },
];

export default function ClientShellNav() {
  const pathname = usePathname();
  const [counts, setCounts] = useState({ unreadMessages: 0 });

  useEffect(() => {
    let mounted = true;
    const syncCounts = async () => {
      try {
        const me = await api.auth.me();
        if (!me?.id || !mounted) return;
        const convs = await api.messages.getConversations(me.id).catch(() => []);
        if (!mounted) return;
        const unreadMessages = Array.isArray(convs)
          ? convs.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
          : 0;
        setCounts({ unreadMessages });
      } catch (_) {}
    };
    syncCounts();
    window.addEventListener('client-workspace-updated', syncCounts);
    return () => {
      mounted = false;
      window.removeEventListener('client-workspace-updated', syncCounts);
    };
  }, []);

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
        onClick={() => {
          if (item.isAi && typeof window !== 'undefined') {
            window.dispatchEvent(new Event('ai-new-chat'));
          }
        }}
        className={`group relative flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 px-1 w-full transition-colors ${
          active ? 'bg-white/15 text-white' : 'bg-transparent text-gray-300 hover:text-white hover:bg-white/5'
        }`}
      >
        {item.isAi ? (
          <div className="relative z-10 flex items-center justify-center">
            <AiAirOrb
              sizeClass="w-[24px] h-[24px]"
              className="ring-1 ring-emerald-400/50 group-hover:ring-emerald-300 transition-shadow"
            />
          </div>
        ) : (
          <Icon
            strokeWidth={1.75}
            className={`relative z-10 w-[22px] h-[22px] transition-colors ${
              active ? 'text-white' : 'text-gray-300 group-hover:text-white'
            }`}
          />
        )}

        <span
          className={`relative z-10 text-[10px] font-medium leading-tight tracking-tight text-center ${
            active ? 'text-white' : 'text-gray-400 group-hover:text-white'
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

  const allItemsFlat = [...MAIN_ITEMS, ...BOTTOM_ITEMS];

  return (
    <>
      {/* Mobile & Tablet Dark Strip */}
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
              onClick={() => {
                if (item.isAi && typeof window !== 'undefined') {
                  window.dispatchEvent(new Event('ai-new-chat'));
                }
              }}
              className={`shrink-0 flex flex-col items-center justify-center gap-1 min-w-[62px] px-2 py-1.5 rounded-xl text-[10px] font-medium transition-colors ${
                active
                  ? 'bg-white/15 text-white'
                  : 'text-gray-300 bg-transparent hover:text-white hover:bg-white/5'
              }`}
            >
              {item.isAi ? (
                <AiAirOrb sizeClass="w-5 h-5" />
              ) : (
                <Icon strokeWidth={1.75} className="w-5 h-5" />
              )}
              <span className="whitespace-nowrap leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Desktop Split Left Sidebar: Top Capsule + Bottom Capsule (Ask AI & Settings) */}
      <aside
        aria-label="Client Workspace Sidebar"
        className="hidden lg:flex flex-col justify-between gap-3 w-[90px] fixed top-2.5 bottom-2.5 left-3 z-[55]"
      >
        {/* Top Navigation Capsule */}
        <div className="bg-[#1C1B20] text-white rounded-[26px] px-2 py-2.5 flex flex-col items-center">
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

          <div className="w-full flex flex-col items-center gap-1">
            {MAIN_ITEMS.map(renderItem)}
          </div>
        </div>

        {/* Bottom Utility Capsule: Ask AI + Settings */}
        <div className="bg-[#1C1B20] text-white rounded-[26px] px-2 py-2.5 shrink-0 flex flex-col items-center gap-1">
          {BOTTOM_ITEMS.map(renderItem)}
        </div>
      </aside>
    </>
  );
}
