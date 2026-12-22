'use client';

import {
  LayoutDashboard,
  MessageSquare,
  Search,
  FolderKanban,
  FileSignature,
  CreditCard,
  Settings,
} from 'lucide-react';
import WorkspaceShellNav from './WorkspaceShellNav';

const MAIN_ITEMS = [
  { href: '/client/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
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

const BADGE_EVENTS = ['client-workspace-updated'];

export default function ClientShellNav() {
  return (
    <WorkspaceShellNav
      mainItems={MAIN_ITEMS}
      bottomItems={BOTTOM_ITEMS}
      homeHref="/client/dashboard"
      homeTitle="Client Overview"
      mobileAriaLabel="Client Mobile Workspace Navigation"
      desktopAriaLabel="Client Workspace Sidebar"
      badgeEvents={BADGE_EVENTS}
    />
  );
}
