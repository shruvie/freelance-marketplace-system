'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import PostProjectModal from '@/components/PostProjectModal';
import EmptyProjectsState from '@/components/EmptyProjectsState';
import {
  Briefcase,
  Plus,
  ArrowUpRight,
  Lock,
  Handshake,
  Wallet,
  DotsThree,
  Tray,
  ArrowsClockwise,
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

// Fixed status → colour mapping, so a status keeps its colour whichever statuses are present.
const STATUS_SLICES = {
  contracts: [
    { key: 'active', label: 'Active', color: '#257de0' },
    { key: 'completed', label: 'Completed', color: '#00b894' },
    { key: 'cancelled', label: 'Cancelled', color: '#f47230' },
  ],
  deliverables: [
    { key: 'pending', label: 'Pending', color: '#f47230' },
    { key: 'submitted', label: 'Submitted', color: '#257de0' },
    { key: 'paid', label: 'Paid', color: '#00b894' },
  ],
};
const OTHER_SLICE_COLOR = '#9ca3af';

function buildStatusSlices(items, kind) {
  const defs = STATUS_SLICES[kind];
  const counts = {};
  const amounts = {};
  items.forEach((item) => {
    const raw = (item.status || '').toLowerCase();
    const key = defs.some(d => d.key === raw) ? raw : 'other';
    counts[key] = (counts[key] || 0) + 1;
    amounts[key] = (amounts[key] || 0) + Number(item.amount ?? item.agreedAmount ?? 0);
  });
  return [...defs, { key: 'other', label: 'Other', color: OTHER_SLICE_COLOR }]
    .filter(d => counts[d.key])
    .map(d => ({ ...d, value: counts[d.key], amount: amounts[d.key] }));
}

function StatusDonut({ slices, unit, emptyText }) {
  const [hovered, setHovered] = useState(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return (
      <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[12.5px] text-gray-600">
        {emptyText}
      </div>
    );
  }

  const size = 180;
  const radius = 68;
  const stroke = 22;
  const circumference = 2 * Math.PI * radius;
  const gap = slices.length > 1 ? 3 : 0;
  const active = slices.find(s => s.key === hovered);
  const segments = slices.map((s, i) => ({
    ...s,
    length: (s.value / total) * circumference,
    offset: slices.slice(0, i).reduce((sum, prev) => sum + (prev.value / total) * circumference, 0),
  }));

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          role="img"
          aria-label={slices.map(s => `${s.label}: ${s.value}`).join(', ')}
        >
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#F5F7F8" strokeWidth={stroke} />
          {segments.map((s) => {
            const dash = Math.max(s.length - gap, 0.5);
            return (
              <circle
                key={s.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={s.color}
                strokeWidth={hovered === s.key ? stroke + 4 : stroke}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={-s.offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                opacity={hovered && hovered !== s.key ? 0.35 : 1}
                style={{ transition: 'opacity 150ms, stroke-width 150ms', cursor: 'pointer' }}
                onMouseEnter={() => setHovered(s.key)}
                onMouseLeave={() => setHovered(null)}
              >
                <title>{`${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[26px] font-medium text-gray-900 leading-none">{active ? active.value : total}</span>
          <span className="text-[11.5px] text-gray-500 mt-1">
            {active ? active.label : `${unit}${total === 1 ? '' : 's'}`}
          </span>
          {active && (
            <span className="text-[11px] text-gray-500">${Number(active.amount || 0).toLocaleString()}</span>
          )}
        </div>
      </div>

      <ul className="w-full space-y-1.5">
        {slices.map((s) => (
          <li
            key={s.key}
            onMouseEnter={() => setHovered(s.key)}
            onMouseLeave={() => setHovered(null)}
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors ${
              hovered === s.key ? 'bg-[#F5F7F8]' : ''
            }`}
          >
            <span className="flex items-center gap-2 text-gray-700">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
            <span className="text-gray-900 font-medium">
              {s.value}
              <span className="text-gray-500 font-normal"> · {Math.round((s.value / total) * 100)}% · ${Number(s.amount || 0).toLocaleString()}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ClientDashboard() {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const [chartView, setChartView] = useState('contracts');
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const userData = await api.auth.me();
      setUser(userData);
      const ws = await api.clients.getWorkspace(userData.id);
      setWorkspace(ws);
    } catch (err) {
      console.error('Client dashboard load error:', err);
      toast.error(err.message || 'Unable to load client workspace');
    } finally {
      setLoading(false);
      setRefreshing(false);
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


  const contractSlices = buildStatusSlices(contracts, 'contracts');
  const deliverableSlices = buildStatusSlices(milestones, 'deliverables');
  const unpaidMilestones = milestones.filter(m => m.status !== 'paid');
  const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString() : '');
  const billingRows = [
    ...unpaidMilestones.map(m => ({
      key: `ms-${m.id}`,
      kind: 'milestone',
      milestoneId: m.id,
      title: m.projectTitle,
      milestone: m.title,
      freelancer: m.freelancerName,
      amount: m.amount,
      status: m.status,
      date: m.deadline ? `Due ${formatDate(m.deadline)}` : '',
    })),
    ...payments.map(pay => ({
      key: `pay-${pay.id}`,
      kind: 'payment',
      title: pay.projectTitle,
      milestone: pay.milestoneTitle,
      freelancer: pay.freelancerName,
      amount: pay.amount,
      status: pay.status,
      date: formatDate(pay.createdAt),
    })),
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
          ))}
        </div>
        <div className="h-96 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4 Real KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Posted Projects', value: stats.totalProjects, href: '/client/projects', Icon: Briefcase, color: 'text-blue-500' },
          { label: 'Proposals Received', value: stats.totalProposals, href: '/client/proposals', Icon: Tray, color: 'text-violet-500' },
          { label: 'Active Contracts', value: stats.activeContracts, href: '/client/contracts', Icon: Handshake, color: 'text-orange-500' },
          { label: 'Total Spend', value: `$${Number(stats.totalSpent || 0).toLocaleString()}`, href: '/client/payments', Icon: Wallet, color: 'text-emerald-500' },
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
              <DotsThree weight="bold" className="w-5 h-5 text-gray-400" aria-hidden="true" />
            </div>
            <p className="text-[26px] font-semibold text-gray-900 leading-none">{value}</p>
          </button>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 8 cols: My Projects + Payments & Billing */}
            <div className="lg:col-span-8 space-y-6">
              {/* My Projects with proposal counts */}
              <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-[16px] font-medium text-gray-900">My Projects</h2>
                    <p className="text-[12.5px] text-gray-500">
                      {projects.length} project{projects.length === 1 ? '' : 's'} · {stats.totalProposals} proposal{stats.totalProposals === 1 ? '' : 's'} received
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadData(true)}
                      disabled={refreshing}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-200/80 bg-white hover:bg-[#F5F7F8] text-[12px] font-medium text-gray-600 transition-colors"
                    >
                      <ArrowsClockwise weight="bold" className={`w-3 h-3 ${refreshing ? 'animate-spin text-emerald-600' : 'text-gray-400'}`} />
                      Refresh
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPostModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium transition-colors"
                    >
                      <Plus weight="bold" className="w-3.5 h-3.5" />
                      Post Project
                    </button>
                    <Link href="/client/projects" className="ml-1 text-[13px] font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1">
                      Manage all <ArrowUpRight weight="bold" className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {projects.length === 0 ? (
                  <EmptyProjectsState compact onPost={() => setIsPostModalOpen(true)} />
                ) : (
                  <div className="space-y-3">
                    {projects.slice(0, 6).map((proj) => {
                      const count = Number(proj.proposalCount || 0);
                      const pendingCount = proposals.filter(p => p.projectId === proj.id && p.status === 'pending').length;
                      return (
                        <div key={proj.id} className="p-4 rounded-xl bg-white border border-gray-200/80 hover:border-gray-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[14.5px] font-medium text-gray-900">{proj.title}</span>
                              <StatusPill status={proj.status} />
                              {proj.client?.companyVisibility === 'confidential' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[11px] text-gray-600">
                                  <Lock weight="bold" className="w-3 h-3" /> Confidential
                                </span>
                              )}
                            </div>
                            <p className="text-[12.5px] text-gray-500">
                              {proj.category} · {proj.posted || 'Recently posted'} ·{' '}
                              {proj.budgetType === 'hourly' && proj.hourlyMin && proj.hourlyMax
                                ? `$${proj.hourlyMin}–$${proj.hourlyMax}/hr`
                                : `$${Number(proj.budget || 0).toLocaleString()}`}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => router.push('/client/proposals')}
                            className="shrink-0 flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 hover:border-gray-300 transition-colors text-left"
                            title="View proposals"
                          >
                            <Tray weight="duotone" className="w-5 h-5 text-emerald-600" />
                            <div>
                              <p className="text-[18px] font-medium text-gray-900 leading-none">{count}</p>
                              <p className="text-[11.5px] text-gray-500 mt-1">
                                proposal{count === 1 ? '' : 's'}
                                {pendingCount > 0 && <span className="text-emerald-700"> · {pendingCount} new</span>}
                              </p>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Payments & Billing */}
              <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-[16px] font-medium text-gray-900">Payments & Billing</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push('/client/payments')}
                    className="text-[13px] font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
                  >
                    Full ledger <ArrowUpRight weight="bold" className="w-3.5 h-3.5" />
                  </button>
                </div>

                {billingRows.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center text-[12.5px] text-gray-600">
                    No billing activity yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-200/80 text-[12px] font-medium text-gray-500">
                          <th className="py-3 pr-4 font-medium">Project</th>
                          <th className="py-3 pr-4 font-medium">Milestone</th>
                          <th className="py-3 pr-4 font-medium">Freelancer</th>
                          <th className="py-3 pr-4 font-medium text-right">Amount</th>
                          <th className="py-3 pr-4 font-medium">Status</th>
                          <th className="py-3 pr-4 font-medium">Date</th>
                          <th className="py-3 font-medium"><span className="sr-only">Action</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200/70 text-[13px]">
                        {billingRows.map((row) => (
                          <tr key={row.key}>
                            <td className="py-3 pr-4 font-medium text-gray-900">{row.title}</td>
                            <td className="py-3 pr-4 text-gray-700">{row.milestone}</td>
                            <td className="py-3 pr-4 text-gray-700">{row.freelancer}</td>
                            <td className="py-3 pr-4 text-right font-medium text-gray-900 tabular-nums">${Number(row.amount || 0).toLocaleString()}</td>
                            <td className="py-3 pr-4"><StatusPill status={row.status} /></td>
                            <td className="py-3 pr-4 text-gray-500 whitespace-nowrap">{row.date || '—'}</td>
                            <td className="py-3 text-right">
                              {row.kind === 'milestone' && (
                                <button
                                  type="button"
                                  disabled={busyId === `ms-${row.milestoneId}`}
                                  onClick={() => handleApproveMilestone(row.milestoneId)}
                                  className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-medium transition-colors disabled:opacity-50"
                                >
                                  Release
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 cols: Contracts & Deliverables chart */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-[15px] font-medium text-gray-900">Contracts & Deliverables</h2>
                  <Link href="/client/milestones" className="text-[12.5px] font-medium text-emerald-600 hover:text-emerald-700">
                    Open all
                  </Link>
                </div>
                <p className="text-[12px] text-gray-500 mb-4">
                  {chartView === 'contracts' ? 'Contracts by status' : 'Milestone deliverables by status'}
                </p>

                <div className="flex p-1 rounded-full bg-[#F5F7F8] border border-gray-200/80 mb-4">
                  {[
                    { id: 'contracts', label: `Contracts (${contracts.length})` },
                    { id: 'deliverables', label: `Deliverables (${milestones.length})` },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setChartView(opt.id)}
                      className={`flex-1 py-1.5 rounded-full text-[12px] font-medium transition-colors ${
                        chartView === opt.id ? 'bg-white text-gray-900 border border-gray-200/80' : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <StatusDonut
                  key={chartView}
                  slices={chartView === 'contracts' ? contractSlices : deliverableSlices}
                  unit={chartView === 'contracts' ? 'contract' : 'deliverable'}
                  emptyText={
                    chartView === 'contracts'
                      ? 'No contracts yet. Accepting a proposal creates one.'
                      : 'No deliverables yet. Milestones appear once a contract starts.'
                  }
                />
              </div>
            </div>
      </div>

      <PostProjectModal
        open={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        user={user}
        onCreated={() => loadData(true)}
      />
    </div>
  );
}
