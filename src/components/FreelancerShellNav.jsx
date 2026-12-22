'use client';

import {
  LayoutDashboard,
  MessageSquare,
  Search,
  Briefcase,
  FileSignature,
  CreditCard,
  Settings,
} from 'lucide-react';
import WorkspaceShellNav from './WorkspaceShellNav';

const MAIN_ITEMS = [
  { href: '/freelancer/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/freelancer/messages', label: 'Messages', icon: MessageSquare, badgeKey: 'unreadMessages' },
  { href: '/freelancer/find-projects', label: 'Find Work', icon: Search },
  {
    href: '/freelancer/applications',
    label: 'Proposals',
    icon: Briefcase,
    matchPrefixes: ['/freelancer/applications', '/freelancer/projects'],
  },
  {
    href: '/freelancer/contracts',
    label: 'Contracts',
    icon: FileSignature,
    matchPrefixes: ['/freelancer/contracts', '/freelancer/milestones'],
  },
  { href: '/freelancer/earnings', label: 'Earnings', icon: CreditCard },
];

const BOTTOM_ITEMS = [
  { href: '/ai', label: 'Ask AI', isAi: true },
  { href: '/freelancer/settings', label: 'Settings', icon: Settings },
];

const BADGE_EVENTS = ['client-workspace-updated', 'freelancer-workspace-updated'];

export default function FreelancerShellNav() {
  return (
    <WorkspaceShellNav
      mainItems={MAIN_ITEMS}
      bottomItems={BOTTOM_ITEMS}
      homeHref="/freelancer/dashboard"
      homeTitle="Freelancer Overview"
      mobileAriaLabel="Freelancer Mobile Workspace Navigation"
      desktopAriaLabel="Freelancer Workspace Sidebar"
      badgeEvents={BADGE_EVENTS}
    />
  );
}
