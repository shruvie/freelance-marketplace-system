'use client';

import {
  ShieldCheck,
  Users,
  FolderKanban,
  FileText,
  FileSignature,
  CreditCard,
  BarChart3,
  Settings,
} from 'lucide-react';
import WorkspaceShellNav from './WorkspaceShellNav';

const MAIN_ITEMS = [
  { href: '/admin', label: 'Hub', icon: ShieldCheck, exact: true },
  {
    href: '/admin/users',
    label: 'Users',
    icon: Users,
    matchPrefixes: ['/admin/users', '/admin/clients', '/admin/freelancers'],
  },
  { href: '/admin/projects', label: 'Projects', icon: FolderKanban },
  { href: '/admin/proposals', label: 'Proposals', icon: FileText },
  { href: '/admin/contracts', label: 'Contracts', icon: FileSignature },
  { href: '/admin/transactions', label: 'Ledger', icon: CreditCard },
  {
    href: '/admin/analytics',
    label: 'Monitor',
    icon: BarChart3,
    matchPrefixes: ['/admin/analytics', '/admin/reports', '/admin/disputes', '/admin/blockchain'],
  },
];

const BOTTOM_ITEMS = [
  { href: '/ai', label: 'Ask AI', isAi: true },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

const BADGE_EVENTS = ['client-workspace-updated'];

export default function AdminShellNav() {
  return (
    <WorkspaceShellNav
      mainItems={MAIN_ITEMS}
      bottomItems={BOTTOM_ITEMS}
      homeHref="/admin"
      homeTitle="Admin Control Center"
      mobileAriaLabel="Admin Mobile Workspace Navigation"
      desktopAriaLabel="Admin Workspace Sidebar"
      badgeEvents={BADGE_EVENTS}
    />
  );
}
