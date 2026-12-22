'use client';
import { SkeletonRegion, DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import EmptyProjectsState from '@/components/EmptyProjectsState';
import {
  BriefcaseIcon,
  PlusIcon,
  ArrowUpRightIcon,
  HandshakeIcon,
  WalletIcon,
  DotsThreeIcon,
  TrayIcon,
  CalendarBlankIcon,
  UserIcon,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';

function StatusPill({ status }) {
  const s = (status || 'open').toLowerCase();
  const styles = {
    open: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    completed: 'bg-[#F5F7F8] text-gray-700 border-gray-200/80',
    in_progress: 'bg-amber-50 text-amber-700 border-amber-200/70',
    pending: 'bg-amber-50 text-amber-700 border-amber-200/70',
    submitted: 'bg-blue-50 text-blue-700 border-blue-200/70',
    rejected: 'bg-red-50 text-red-700 border-red-200/70',
    cancelled: 'bg-red-50 text-red-700 border-red-200/70',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-medium capitalize ${styles[s] || 'bg-[#F5F7F8] text-gray-600 border-gray-200/80'}`}>
      {s.replace('_', ' ')}
    </span>
  );
}

const PAGE_KEY = 'client:dashboard';

export default function ClientDashboard() {
  const [cached] = useState(() => readPageCache(PAGE_KEY));
  const [user, setUser] = useState(cached?.user ?? null);
  const [workspace, setWorkspace] = useState(cached?.workspace ?? null);
  const [structuredContracts, setStructuredContracts] = useState(cached?.contracts ?? []);
  const [loading, setLoading] = useState(!cached);
  const router = useRouter();
  const [busyId, setBusyId] = useState(null);

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet && !readPageCache(PAGE_KEY)) setLoading(true);
    try {
      const userData = await api.auth.me();
      setUser(userData);
      const [ws, mine] = await Promise.all([
        api.clients.getWorkspace(userData.id),
        api.contracts.listMine().catch(() => []),
      ]);
      const contractsList = Array.isArray(mine) ? mine : [];
      setWorkspace(ws);
      setStructuredContracts(contractsList);
      writePageCache(PAGE_KEY, { user: userData, workspace: ws, contracts: contractsList });
    } catch (err) {
      console.error('Client dashboard load error:', err);
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Unable to load client workspace', { id: 'load-dashboard-err' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
    const onWorkspaceUpdated = () => loadData(true);
    window.addEventListener('client-workspace-updated', onWorkspaceUpdated);
    return () => window.removeEventListener('client-workspace-updated', onWorkspaceUpdated);
  }, [loadData]);

  const handleApproveMilestone = async (milestoneId) => {
    if (!user?.id) return;
    setBusyId(`ms-${milestoneId}`);
    try {
      await api.clients.approveMilestone(milestoneId, user.id);
      toast.success('Milestone approved & payment released!');
      await loadData(true);
    } catch (err) {
      toast.error(err.message || 'Failed to release payment');
    } finally {
      setBusyId(null);
    }
  };

  const stats = workspace?.stats || {
    totalProjects: 0,
    openProjects: 0,
    inProgressProjects: 0,
    completedProjects: 0,
    totalProposals: 0,
    pendingProposals: 0,
    activeContracts: 0,
    completedContracts: 0,
    pendingMilestones: 0,
    totalSpent: 0,
    pendingEscrow: 0,
  };
  const projects = workspace?.projects || [];
  const proposals = workspace?.proposals || [];
  const contracts = workspace?.contracts || [];
  const milestones = workspace?.milestones || [];
  const payments = workspace?.payments || [];


  const unpaidMilestones = milestones.filter(m => m.status !== 'paid');
  const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString() : '');
  const formatRecentDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
  const RECENT_STATUS_STYLE = {
    open: { label: 'Open', cls: 'bg-sky-50 text-sky-600' },
    in_progress: { label: 'In progress', cls: 'bg-amber-50 text-amber-600' },
    completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-600' },
    cancelled: { label: 'Cancelled', cls: 'bg-red-50 text-red-600' },
  };
  const billingRows = [
    ...payments.map(pay => ({
      key: `pay-${pay.id}`,
      kind: 'payment',
      title: pay.projectTitle,
      milestone: pay.milestoneTitle,
      freelancer: pay.freelancerName,
      freelancerAvatar: pay.freelancerAvatar || null,
      amount: pay.amount,
      status: pay.status,
      date: formatRecentDate(pay.createdAt),
    })),
    ...unpaidMilestones.map(m => ({
      key: `ms-${m.id}`,
      kind: 'milestone',
      milestoneId: m.id,
      title: m.projectTitle,
      milestone: m.title,
      freelancer: m.freelancerName,
      freelancerAvatar: m.freelancerAvatar || null,
      amount: m.amount,
      status: m.status,
      date: m.deadline ? `Due ${formatDate(m.deadline)}` : 'Awaiting release',
    })),
  ];

  if (loading) {
    return (
      <SkeletonRegion label="Loading dashboard"><DashboardSkeleton /></SkeletonRegion>
    );
  }

  return (
    <div className="space-y-6">
      {structuredContracts.some((c) => c.status === 'pending_acceptance' || c.status === 'revision_requested') && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-amber-900">
            <span className="font-semibold">Contract drafts require review or acceptance: </span>
            {structuredContracts
              .filter((c) => c.status === 'pending_acceptance' || c.status === 'revision_requested')
              .map((c) => `${c.projectTitle} (v${c.latestVersionNumber})`)
              .join(', ')}
          </div>
          <Link
            href="/client/contracts"
            className="px-4 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium shrink-0"
          >
            Review Contracts
          </Link>
        </div>
      )}

      {/* 4 Real KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Posted Projects', value: stats.totalProjects, href: '/client/projects', Icon: BriefcaseIcon, color: 'text-blue-500' },
          { label: 'Proposals Received', value: stats.totalProposals, href: '/client/proposals', Icon: TrayIcon, color: 'text-violet-500' },
          { label: 'Active Contracts', value: stats.activeContracts, href: '/client/contracts', Icon: HandshakeIcon, color: 'text-orange-500' },
          { label: 'Total Spend', value: `$${Number(stats.totalSpent || 0).toLocaleString()}`, href: '/client/payments', Icon: WalletIcon, color: 'text-emerald-500' },
        ].map(({ label, value, href, Icon, color }) => (
          <button
            key={label}
            type="button"
            onClick={() => router.push(href)}
            className="text-left bg-white border border-gray-200/80 hover:border-gray-300 rounded-2xl p-5 transition-colors"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <Icon weight="fill" className={`w-6 h-6 shrink-0 ${color}`} aria-hidden="true" />
                <span className="text-[14px] font-medium text-gray-900">{label}</span>
              </div>
              <DotsThreeIcon weight="bold" className="w-5 h-5 text-gray-400" aria-hidden="true" />
            </div>
            <p className="text-[26px] font-semibold text-gray-900 leading-none">{value}</p>
          </button>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols: Recent projects */}
            <div className="lg:col-span-8">
              <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <h2 className="text-[17px] font-medium text-gray-900">Recent projects</h2>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => router.push('/client/projects/new')}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium transition-colors"
                    >
                      <PlusIcon weight="bold" className="w-3.5 h-3.5" />
                      Post Project
                    </button>
                    <Link href="/client/projects" className="ml-1 text-[13px] font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1">
                      Manage all <ArrowUpRightIcon weight="bold" className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {projects.length === 0 ? (
                  <EmptyProjectsState compact onPost={() => router.push('/client/projects/new')} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[600px]">
                      <thead>
                        <tr className="border-b border-gray-100 text-[12px] font-medium text-gray-400">
                          <th className="pb-3 pr-4 font-medium w-12">#</th>
                          <th className="pb-3 pr-4 font-medium">Project</th>
                          <th className="pb-3 pr-4 font-medium">Freelancer</th>
                          <th className="pb-3 pr-4 font-medium">Date</th>
                          <th className="pb-3 font-medium text-right w-32">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-[13.5px]">
                        {projects.slice(0, 6).map((proj, idx) => {
                          const contractMatch = contracts.find(c => c.projectId === proj.id);
                          const acceptedMatch = proposals.find(p => p.projectId === proj.id && p.status === 'accepted');
                          const applicantMatch = proposals.find(p => p.projectId === proj.id);
                          const assigned = contractMatch || acceptedMatch || applicantMatch || null;
                          const isApplicantOnly = !contractMatch && !acceptedMatch && Boolean(applicantMatch);
                          const freelancerName = assigned?.freelancerName || null;
                          const freelancerAvatar = assigned?.freelancerAvatar || null;
                          const st = RECENT_STATUS_STYLE[(proj.status || 'open').toLowerCase()] || {
                            label: (proj.status || 'open').replace('_', ' '),
                            cls: 'bg-gray-100 text-gray-700',
                          };

                          return (
                            <tr
                              key={proj.id}
                              onClick={() => router.push(`/client/projects/${proj.id}`)}
                              className="hover:bg-[#FAFBFB] cursor-pointer transition-colors"
                            >
                              <td className="py-3.5 pr-4 text-[13px] text-gray-500 tabular-nums">
                                {String(idx + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3.5 pr-4 max-w-[240px]">
                                <span className="block font-medium text-gray-800 truncate">
                                  {proj.title}
                                </span>
                              </td>
                              <td className="py-3.5 pr-4">
                                {freelancerName ? (
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {freelancerAvatar ? (
                                      <img
                                        src={freelancerAvatar}
                                        alt={freelancerName}
                                        className="w-8 h-8 rounded-full object-cover shrink-0 bg-gray-100"
                                      />
                                    ) : (
                                      <span className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 text-[12px] font-medium flex items-center justify-center shrink-0">
                                        {freelancerName.charAt(0).toUpperCase()}
                                      </span>
                                    )}
                                    <span className="text-[13px] font-medium text-gray-900 truncate">
                                      {freelancerName}
                                    </span>
                                    {isApplicantOnly && (
                                      <span className="text-[11px] text-gray-400 shrink-0">(Applicant)</span>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2.5">
                                    <span className="w-8 h-8 rounded-full bg-[#F5F7F8] text-gray-400 flex items-center justify-center shrink-0">
                                      <UserIcon className="w-4 h-4" />
                                    </span>
                                    <span className="text-[13px] text-gray-400">Awaiting proposals</span>
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 pr-4 whitespace-nowrap">
                                <span className="inline-flex items-center gap-2 text-[13px] text-gray-800">
                                  <CalendarBlankIcon weight="fill" className="w-4 h-4 text-blue-500 shrink-0" />
                                  {formatRecentDate(proj.createdAt)}
                                </span>
                              </td>
                              <td className="py-3.5 text-right whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center justify-center min-w-[100px] px-3.5 py-1.5 rounded-xl text-[12px] font-medium ${st.cls}`}
                                >
                                  {st.label}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 cols: Payments & Recipients */}
            <div className="lg:col-span-4">
              <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-[16px] font-medium text-gray-900">Payments</h2>
                  <Link href="/client/payments" className="text-[12.5px] font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1">
                    Full ledger <ArrowUpRightIcon weight="bold" className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <p className="text-[12px] text-gray-500 mb-4">
                  ${Number(stats.totalSpent || 0).toLocaleString()} paid · ${Number(stats.pendingEscrow || 0).toLocaleString()} pending
                </p>

                {billingRows.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center text-[12.5px] text-gray-500">
                    No payments yet. Released payouts will display the freelancer and project here.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {billingRows.slice(0, 6).map((row) => (
                      <div
                        key={row.key}
                        className="p-3.5 rounded-xl border border-gray-200/80 hover:border-gray-300 transition-colors space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {row.freelancerAvatar ? (
                              <img
                                src={row.freelancerAvatar}
                                alt={row.freelancer}
                                className="w-8 h-8 rounded-full object-cover shrink-0 bg-gray-100"
                              />
                            ) : (
                              <span className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 text-[12px] font-medium flex items-center justify-center shrink-0">
                                {(row.freelancer || 'F').charAt(0).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-medium text-gray-900 truncate">
                                {row.freelancer}
                              </p>
                              <p className="text-[11.5px] text-gray-500 truncate">
                                {row.title}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="text-[14px] font-medium text-gray-900 tabular-nums">
                              ${Number(row.amount || 0).toLocaleString()}
                            </p>
                            <p className="text-[11px] text-gray-400">{row.date}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                          <span className="text-[11.5px] text-gray-500 truncate">{row.milestone}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <StatusPill status={row.status} />
                            {row.kind === 'milestone' && (
                              <button
                                type="button"
                                disabled={busyId === `ms-${row.milestoneId}`}
                                onClick={() => handleApproveMilestone(row.milestoneId)}
                                className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium transition-colors disabled:opacity-50"
                              >
                                Release
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
      </div>

    </div>
  );
}
