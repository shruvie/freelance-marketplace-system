'use client';

import Link from 'next/link';
import {
  UsersIcon,
  BriefcaseIcon,
  HandshakeIcon,
  WalletIcon,
  DotsThreeIcon,
  ArrowUpRightIcon,
  ShieldCheckIcon,
} from '@phosphor-icons/react';
import { AdminAuthPrompt, useAdminOverview } from '@/components/admin/AdminSectionView';
import StatusBadge from '@/components/workflow/StatusBadge';

const PORTAL_GROUPS = [
  {
    title: 'Client Workspace',
    subtitle: 'Hire talent, manage posted projects, proposals, offers & contracts',
    badge: 'Client View',
    links: [
      { href: '/client/dashboard', label: 'Client Overview' },
      { href: '/client/messages', label: 'Client Messages' },
      { href: '/client/find-freelancers', label: 'Find Talent' },
      { href: '/client/projects', label: 'Posted Projects' },
      { href: '/client/projects/new', label: 'Post a Project' },
      { href: '/client/proposals', label: 'Review Proposals' },
      { href: '/client/contracts', label: 'Client Contracts' },
      { href: '/client/milestones', label: 'Client Milestones' },
      { href: '/client/payments', label: 'Client Payments' },
      { href: '/client/notifications', label: 'Notifications' },
      { href: '/client/profile', label: 'Company Profile' },
      { href: '/client/settings', label: 'Settings' },
    ],
  },
  {
    title: 'Freelancer Workspace',
    subtitle: 'Client-matched UI for finding projects, negotiating offers & delivering work',
    badge: 'Freelancer View',
    links: [
      { href: '/freelancer/dashboard', label: 'Freelancer Overview' },
      { href: '/freelancer/messages', label: 'Freelancer Messages' },
      { href: '/freelancer/find-projects', label: 'Find Work' },
      { href: '/freelancer/applications', label: 'Submitted Proposals' },
      { href: '/freelancer/projects', label: 'Project Discussions' },
      { href: '/freelancer/contracts', label: 'Freelancer Contracts' },
      { href: '/freelancer/milestones', label: 'Milestones' },
      { href: '/freelancer/earnings', label: 'Earnings & Ledger' },
      { href: '/freelancer/notifications', label: 'Notifications' },
      { href: '/freelancer/profile', label: 'Freelancer Profile' },
      { href: '/freelancer/portfolio', label: 'Portfolio Showcases' },
      { href: '/freelancer/settings', label: 'Settings' },
    ],
  },
  {
    title: 'Admin & Operations',
    subtitle: 'Inspect marketplace tables, analytics, version audits & moderation reports',
    badge: 'Admin Hub',
    links: [
      { href: '/admin/users', label: 'All Users' },
      { href: '/admin/clients', label: 'Clients Directory' },
      { href: '/admin/freelancers', label: 'Freelancers Directory' },
      { href: '/admin/projects', label: 'Projects Registry' },
      { href: '/admin/proposals', label: 'Proposals & Shortlists' },
      { href: '/admin/contracts', label: 'Contracts & Drafts' },
      { href: '/admin/transactions', label: 'Payment Ledger' },
      { href: '/admin/analytics', label: 'Analytics & Events' },
      { href: '/admin/reports', label: 'Moderation Reports' },
      { href: '/admin/disputes', label: 'Disputes' },
      { href: '/admin/blockchain', label: 'Contract Audit Trail' },
      { href: '/admin/settings', label: 'Admin Settings' },
    ],
  },
  {
    title: 'Public & Shared Platform',
    subtitle: 'Landing page, directories, AI assistant & authentication views',
    badge: 'Public / Auth',
    links: [
      { href: '/', label: 'Home Landing' },
      { href: '/projects', label: 'Public Projects' },
      { href: '/freelancers', label: 'Public Freelancers' },
      { href: '/ai', label: 'Ask AI Workspace' },
      { href: '/login', label: 'Sign In / Role Login' },
      { href: '/register', label: 'Create Account' },
      { href: '/onboarding', label: 'Onboarding Flow' },
      { href: '/help', label: 'Help & Policies' },
    ],
  },
];

export default function AdminControlCenterPage() {
  const { data, loading, authRequired, error } = useAdminOverview();
  const s = data?.summary || {};
  const viewer = data?.viewer || null;

  return (
    <div className="space-y-6 pb-8">
      {/* Top Role Status Banner */}
      <div className="bg-white border border-gray-200/80 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#1C1B20] text-white flex items-center justify-center shrink-0">
            <ShieldCheckIcon weight="fill" className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[16px] font-medium text-gray-900">Universal Navigation &amp; Admin Operations</h2>
              {viewer?.role && (
                <StatusBadge status="active" label={`Signed in as ${viewer.role}: ${viewer.name}`} />
              )}
            </div>
            <p className="text-[12.5px] text-gray-500 mt-0.5">
              Jump directly to every Client, Freelancer, Admin, and workflow page across the marketplace.
              {viewer?.role && viewer.role.toLowerCase() !== 'admin'
                ? ' Note: client-only and freelancer-only routes automatically route back to your signed-in role unless signed in as Admin.'
                : ''}
            </p>
          </div>
        </div>
        <Link
          href="/login"
          className="px-4 py-2 rounded-full bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-800 text-[12.5px] font-medium transition-colors shrink-0"
        >
          Switch Account / Login
        </Link>
      </div>

      {authRequired && <AdminAuthPrompt />}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700">{error}</div>
      )}

      {/* 4 Live Marketplace KPIs */}
      {!authRequired && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Users',
              value: loading ? '…' : s.users?.total ?? 0,
              sub: `${s.users?.clients ?? 0} clients · ${s.users?.freelancers ?? 0} freelancers`,
              href: '/admin/users',
              Icon: UsersIcon,
              color: 'text-blue-500',
            },
            {
              label: 'Projects & Bids',
              value: loading ? '…' : s.projects?.total ?? 0,
              sub: `${s.projects?.open_count ?? 0} open · ${s.proposals?.total ?? 0} proposals`,
              href: '/admin/projects',
              Icon: BriefcaseIcon,
              color: 'text-violet-500',
            },
            {
              label: 'Contracts',
              value: loading ? '…' : s.contracts?.total ?? 0,
              sub: `${s.contracts?.active_count ?? 0} active · ${s.contracts?.pending_count ?? 0} pending`,
              href: '/admin/contracts',
              Icon: HandshakeIcon,
              color: 'text-orange-500',
            },
            {
              label: 'Confirmed Volume',
              value: loading ? '…' : `$${Number(s.payments?.confirmed_volume || 0).toLocaleString()}`,
              sub: `${s.payments?.total ?? 0} ledger records`,
              href: '/admin/transactions',
              Icon: WalletIcon,
              color: 'text-emerald-500',
            },
          ].map(({ label, value, sub, href, Icon, color }) => (
            <Link
              key={label}
              href={href}
              className="bg-white border border-gray-200/80 hover:border-gray-300 rounded-2xl p-5 transition-colors block"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <Icon weight="fill" className={`w-6 h-6 shrink-0 ${color}`} />
                  <span className="text-[14px] font-medium text-gray-900">{label}</span>
                </div>
                <DotsThreeIcon weight="bold" className="w-5 h-5 text-gray-400" />
              </div>
              <p className="text-[26px] font-semibold text-gray-900 leading-none tabular-nums">{value}</p>
              <p className="text-[12px] text-gray-500 mt-2">{sub}</p>
            </Link>
          ))}
        </section>
      )}

      {/* Complete Route Directory ("Access Everything") */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {PORTAL_GROUPS.map((group) => (
          <div key={group.title} className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-medium text-gray-900">{group.title}</h3>
                <p className="text-[12.5px] text-gray-500 mt-0.5">{group.subtitle}</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[11px] font-medium text-gray-600 shrink-0">
                {group.badge}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {group.links.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F7F8] hover:bg-emerald-50 hover:text-emerald-800 border border-transparent hover:border-emerald-200/80 text-[13px] font-medium text-gray-800 transition-colors group"
                >
                  <span className="truncate">{item.label}</span>
                  <ArrowUpRightIcon weight="bold" className="w-3.5 h-3.5 text-gray-400 group-hover:text-emerald-600 shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Live Quick Jump into Active Contracts & Recent Projects */}
      {data && ((data.contracts || []).length > 0 || (data.proposals || []).length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-medium text-gray-900">Recent Contracts Quick Access</h3>
              <Link href="/admin/contracts" className="text-[12.5px] font-medium text-emerald-600 hover:underline">
                View all
              </Link>
            </div>
            {(data.contracts || []).slice(0, 5).map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900 truncate">{c.project_title}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="text-[11.5px] text-gray-500 mt-0.5">
                    {c.client_name} ↔ {c.freelancer_name} · {c.currency} {Number(c.agreed_price || 0).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Link
                    href={`/client/contracts/${c.id}`}
                    className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-medium"
                  >
                    Client
                  </Link>
                  <Link
                    href={`/freelancer/contracts/${c.id}`}
                    className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                  >
                    Freelancer
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-medium text-gray-900">Recent Shortlisted &amp; Submitted Proposals</h3>
              <Link href="/admin/proposals" className="text-[12.5px] font-medium text-emerald-600 hover:underline">
                View all
              </Link>
            </div>
            {(data.proposals || []).slice(0, 5).map((pr) => (
              <div
                key={pr.id}
                className="p-3.5 rounded-xl bg-[#F5F7F8] border border-gray-200/70 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900 truncate">{pr.project_title}</span>
                    <StatusBadge status={pr.status} />
                  </div>
                  <p className="text-[11.5px] text-gray-500 mt-0.5">
                    {pr.freelancer_name} → {pr.client_name} · ${Number(pr.proposed_price || 0).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Link
                    href={`/client/messages?project_id=${pr.project_id}&proposal_id=${pr.id}`}
                    className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-medium"
                  >
                    Discussion (Client)
                  </Link>
                  <Link
                    href={`/freelancer/messages?project_id=${pr.project_id}&proposal_id=${pr.id}`}
                    className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                  >
                    Discussion (Freelancer)
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
