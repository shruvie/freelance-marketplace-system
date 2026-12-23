'use client';
import { SkeletonRegion, DashboardSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import StatusBadge from '@/components/workflow/StatusBadge';
import {
  BriefcaseIcon,
  TrayIcon,
  HandshakeIcon,
  WalletIcon,
  PlusIcon,
  ArrowUpRightIcon,
  CalendarBlankIcon,
  UserIcon,
  ShieldCheckIcon,
} from '@phosphor-icons/react';

const RECENT_APP_STYLE = {
  accepted: { label: 'Accepted', cls: 'bg-emerald-50 text-emerald-700' },
  shortlisted: { label: 'Shortlisted', cls: 'bg-sky-50 text-sky-700' },
  in_review: { label: 'In review', cls: 'bg-amber-50 text-amber-700' },
  'in review': { label: 'In review', cls: 'bg-amber-50 text-amber-700' },
  pending: { label: 'Pending', cls: 'bg-amber-50 text-amber-700' },
  rejected: { label: 'Declined', cls: 'bg-red-50 text-red-600' },
};

const formatRecentDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const getMonthKey = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

const PAGE_KEY = 'freelancer:dashboard';

export default function FreelancerDashboard() {
  const [cached] = useState(() => readPageCache(PAGE_KEY));
  const [applications, setApplications] = useState(cached?.applications ?? []);
  const [contracts, setContracts] = useState(cached?.contracts ?? []);
  const [payments, setPayments] = useState(cached?.payments ?? []);
  const [hoveredBarKey, setHoveredBarKey] = useState(null);
  const [chartMode, setChartMode] = useState('monthly'); // 'monthly' | 'project'
  const [loading, setLoading] = useState(!cached);
  const router = useRouter();

  const loadDashboardData = useCallback(async (quiet = false) => {
    if (!quiet && !readPageCache(PAGE_KEY)) setLoading(true);
    try {
      const me = await api.auth.me().catch(() => null);
      const [propList, contractList] = await Promise.all([
        api.proposals.getAll(me?.id || null).catch(() => []),
        api.contracts.listMine().catch(() => []),
      ]);
      const validContracts = Array.isArray(contractList) ? contractList : [];
      const validApplications = Array.isArray(propList) ? propList : [];
      setApplications(validApplications);
      setContracts(validContracts);

      const workspaces = await Promise.all(
        validContracts.map((c) => api.contracts.getWorkspace(c.id).catch(() => null))
      );
      const collectedPayments = [];
      for (const ws of workspaces) {
        if (!ws?.contract) continue;
        const contractPayments = Array.isArray(ws.payments) ? ws.payments : [];
        if (contractPayments.length > 0) {
          for (const p of contractPayments) {
            collectedPayments.push({
              ...p,
              projectTitle: ws.contract.projectTitle,
              contractId: ws.contract.id,
            });
          }
        } else if (Number(ws.contract.confirmedValue || 0) > 0) {
          collectedPayments.push({
            id: `legacy-${ws.contract.id}`,
            contractId: ws.contract.id,
            projectTitle: ws.contract.projectTitle,
            amount: Number(ws.contract.confirmedValue || 0),
            confirmationStatus: 'confirmed',
            paymentDate: ws.contract.activatedAt || ws.contract.startDate || ws.contract.createdAt,
            createdAt: ws.contract.createdAt,
          });
        }
      }
      setPayments(collectedPayments);
      writePageCache(PAGE_KEY, {
        applications: validApplications,
        contracts: validContracts,
        payments: collectedPayments,
      });
    } catch (err) {
      console.error('Freelancer dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData(false);
    const onUpdated = () => loadDashboardData(true);
    window.addEventListener('freelancer-workspace-updated', onUpdated);
    return () => window.removeEventListener('freelancer-workspace-updated', onUpdated);
  }, [loadDashboardData]);

  const activeContractsCount = contracts.filter((c) => c.status === 'active').length;
  const shortlistedCount = applications.filter(
    (a) => a.isShortlisted || (a.status || '').toLowerCase() === 'shortlisted'
  ).length;
  const confirmedTotal = contracts.reduce((acc, c) => acc + Number(c.confirmedValue || 0), 0);
  const contractedTotal = contracts.reduce((acc, c) => acc + Number(c.agreedPrice || 0), 0);
  const pendingReviewContracts = contracts.filter(
    (c) => (c.status === 'pending_acceptance' || c.status === 'revision_requested') && !c.freelancerAccepted
  );

  // Build 6-month bar series from real payment records
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const buckets = [];
    const byKey = new Map();

    for (let offset = 5; offset >= 0; offset--) {
      const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
      const key = getMonthKey(dt);
      const item = {
        key,
        label: dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
        fullLabel: dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
        confirmed: 0,
        pending: 0,
        txCount: 0,
      };
      buckets.push(item);
      byKey.set(key, item);
    }

    for (const p of payments) {
      const rawDate = p.paymentDate || p.createdAt;
      const dt = rawDate ? new Date(rawDate) : now;
      if (isNaN(dt.getTime())) continue;
      const key = getMonthKey(dt);
      const target = byKey.get(key) || buckets[buckets.length - 1];
      if (!target) continue;
      const amt = Number(p.amount || 0);
      if (p.confirmationStatus === 'confirmed' || p.status === 'paid') {
        target.confirmed += amt;
        target.txCount += 1;
      } else if (p.confirmationStatus === 'pending_confirmation') {
        target.pending += amt;
        target.txCount += 1;
      }
    }

    return buckets;
  }, [payments]);

  // Build per-contract/project series for optional breakdown tab
  const projectSeries = useMemo(() => {
    if (contracts.length === 0) return [];
    return contracts.slice(0, 6).map((c) => {
      const title = c.projectTitle || `Contract #${c.id}`;
      const shortLabel = title.length > 14 ? `${title.slice(0, 12)}…` : title;
      const confirmed = Number(c.confirmedValue || 0);
      const remaining = Math.max(0, Number(c.agreedPrice || 0) - confirmed);
      return {
        key: `proj-${c.id}`,
        label: shortLabel,
        fullLabel: title,
        confirmed,
        pending: remaining,
        txCount: c.milestoneCount || 0,
        txUnit: 'milestones',
      };
    });
  }, [contracts]);

  const activeBars = chartMode === 'project' && projectSeries.length > 0 ? projectSeries : monthlySeries;
  const maxChartVal = useMemo(() => {
    const peak = Math.max(
      100,
      ...activeBars.map((b) => Math.max(b.confirmed, b.pending, b.confirmed + b.pending))
    );
    const magnitude = Math.pow(10, Math.floor(Math.log10(peak)));
    const normalized = peak / magnitude;
    const niceFactor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return niceFactor * magnitude;
  }, [activeBars]);

  const yTicks = [maxChartVal, Math.round(maxChartVal * 0.66), Math.round(maxChartVal * 0.33), 0];

  if (loading) {
    return (
      <SkeletonRegion label="Loading dashboard"><DashboardSkeleton /></SkeletonRegion>
    );
  }

  return (
    <div className="space-y-6">
      {pendingReviewContracts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-900">
            <ShieldCheckIcon weight="fill" className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>{pendingReviewContracts.length} contract draft(s) require your review or acceptance: </strong>
              {pendingReviewContracts
                .map((c) => `${c.projectTitle} (v${c.latestVersionNumber})`)
                .join(', ')}
            </span>
          </div>
          <Link
            href={`/freelancer/contracts/${pendingReviewContracts[0].id}/review`}
            className="px-4 py-1.5 rounded-full bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium shrink-0"
          >
            Review Contract Draft
          </Link>
        </div>
      )}

      {/* 4 KPI Cards — Confirmed Earnings rendered in dark obsidian + emerald gradient */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Proposals Sent', value: applications.length, href: '/freelancer/applications', Icon: TrayIcon, color: 'text-blue-500' },
          { label: 'Shortlisted', value: shortlistedCount, href: '/freelancer/projects', Icon: BriefcaseIcon, color: 'text-violet-500' },
          { label: 'Active Contracts', value: activeContractsCount, href: '/freelancer/contracts', Icon: HandshakeIcon, color: 'text-orange-500' },
        ].map(({ label, value, href, Icon, color }) => (
          <button
            key={label}
            type="button"
            onClick={() => router.push(href)}
            className="text-left bg-white border border-gray-200/80 hover:border-gray-300 rounded-2xl p-5 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-2.5 mb-5">
              <Icon weight="fill" className={`w-6 h-6 shrink-0 ${color}`} aria-hidden="true" />
              <span className="text-[14px] font-medium text-gray-900">{label}</span>
            </div>
            <div className="flex items-end justify-between gap-2">
              <p className="text-[26px] font-semibold text-gray-900 leading-none tabular-nums">{value}</p>
              <span className="w-8 h-8 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-gray-600 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 flex items-center justify-center transition-colors shrink-0">
                <ArrowUpRightIcon weight="bold" className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
          </button>
        ))}

        {/* Confirmed Earnings — Black Card with Emerald Gradient */}
        <button
          type="button"
          onClick={() => router.push('/freelancer/earnings')}
          className="relative overflow-hidden text-left rounded-2xl p-5 border-0 transition-all cursor-pointer group"
          style={{
            background:
              'linear-gradient(135deg, #070908 0%, #0C1A14 48%, #064E3B 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -right-8 w-40 h-40 rounded-full bg-emerald-400/25 blur-2xl group-hover:bg-emerald-400/35 transition-colors"
          />

          <div className="relative z-10 flex items-center gap-2.5 mb-5">
            <WalletIcon weight="fill" className="w-6 h-6 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="text-[14px] font-medium text-white">Confirmed Earnings</span>
          </div>

          <div className="relative z-10 flex items-end justify-between gap-2">
            <p className="text-[26px] font-semibold text-white leading-none tabular-nums tracking-tight">
              ₹{confirmedTotal.toLocaleString()}
            </p>
            <span className="w-8 h-8 rounded-full bg-white/15 text-white group-hover:bg-emerald-400 group-hover:text-black flex items-center justify-center transition-colors shrink-0">
              <ArrowUpRightIcon weight="bold" className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Big Earnings Bar Graph Card + Recent Proposals */}
        <div className="lg:col-span-8 space-y-6">
          {/* Big Card: Earnings Bar Graph */}
          <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-[17px] font-medium text-gray-900">Earnings Analytics</h2>
                <p className="text-[12.5px] text-gray-500 mt-0.5">
                  {chartMode === 'monthly'
                    ? 'Monthly payouts across confirmed receipts and pending transfers'
                    : 'Confirmed vs remaining contracted value across your engagements'}
                </p>
              </div>

              <div className="flex items-center shrink-0">
                <div className="inline-flex items-center p-1 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] font-medium">
                  <button
                    type="button"
                    onClick={() => setChartMode('monthly')}
                    className={`px-3 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                      chartMode === 'monthly'
                        ? 'bg-[#1C1B20] text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    6 Months
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('project')}
                    className={`px-3 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                      chartMode === 'project'
                        ? 'bg-[#1C1B20] text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    By Contract
                  </button>
                </div>
              </div>
            </div>

            {/* Chart Area */}
            {chartMode === 'project' && projectSeries.length === 0 ? (
              <div className="h-[230px] rounded-xl bg-[#F5F7F8] border border-gray-200/80 flex flex-col items-center justify-center text-center px-6 space-y-2">
                <p className="text-[14px] font-medium text-gray-900">No contracts yet</p>
                <p className="text-[12.5px] text-gray-500 max-w-md">
                  Once you and a client accept a contract draft, per-contract earnings and remaining milestone value appear here.
                </p>
              </div>
            ) : (
            <div className="relative pt-2">
              <div className="flex gap-3 sm:gap-4 items-stretch h-[230px]">
                {/* Y-axis labels */}
                <div className="flex flex-col justify-between text-[11px] font-medium text-gray-400 tabular-nums pb-7 select-none w-12 text-right shrink-0">
                  {yTicks.map((tick, idx) => (
                    <span key={idx}>₹{tick.toLocaleString()}</span>
                  ))}
                </div>

                {/* Plot grid + bars */}
                <div className="relative flex-1 flex flex-col">
                  {/* Horizontal Gridlines */}
                  <div className="relative flex-1 flex flex-col justify-between border-b border-gray-200">
                    {yTicks.slice(0, -1).map((_, idx) => (
                      <div key={idx} className="w-full border-t border-dashed border-gray-100" />
                    ))}

                    {/* Bars overlay */}
                    <div className="absolute inset-0 flex items-end justify-around gap-2 sm:gap-4 px-2 sm:px-4">
                      {activeBars.map((item, idx) => {
                        const totalForBar = item.confirmed + item.pending;
                        const confirmedPct = maxChartVal > 0 ? Math.min(100, (item.confirmed / maxChartVal) * 100) : 0;
                        const pendingPct = maxChartVal > 0 ? Math.min(100 - confirmedPct, (item.pending / maxChartVal) * 100) : 0;
                        const barHeightPct = totalForBar > 0 ? Math.max(4, confirmedPct + pendingPct) : 2;
                        const hasValue = totalForBar > 0;
                        const isHovered = hoveredBarKey === item.key;
                        const tooltipAlign =
                          idx === 0
                            ? 'left-0'
                            : idx === activeBars.length - 1
                              ? 'right-0'
                              : 'left-1/2 -translate-x-1/2';

                        return (
                          <div
                            key={item.key}
                            onMouseEnter={() => setHoveredBarKey(item.key)}
                            onMouseLeave={() => setHoveredBarKey(null)}
                            className="relative flex-1 max-w-[68px] h-full flex flex-col justify-end items-center group cursor-pointer"
                          >
                            {/* Interactive Hover Tooltip anchored directly above the bar top */}
                            {isHovered && (
                              <div
                                style={{ bottom: `calc(${Math.min(78, barHeightPct)}% + 8px)` }}
                                className={`absolute ${tooltipAlign} z-20 px-3 py-2 rounded-xl bg-[#1C1B20] text-white text-[11.5px] shadow-lg whitespace-nowrap pointer-events-none`}
                              >
                                <p className="font-medium text-white mb-0.5">{item.fullLabel}</p>
                                <p className="text-emerald-300 tabular-nums">
                                  Confirmed: ₹{item.confirmed.toLocaleString()}
                                </p>
                                {item.pending > 0 && (
                                  <p className="text-amber-300 tabular-nums">
                                    {chartMode === 'project' ? 'Remaining' : 'Pending'}: ₹{item.pending.toLocaleString()}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Stacked / Rounded Bar Column */}
                            <div className="w-full max-w-[38px] h-full flex flex-col justify-end items-center">
                              {hasValue ? (
                                <motion.div
                                  initial={{ height: 0, opacity: 0.5 }}
                                  animate={{ height: `${barHeightPct}%`, opacity: 1 }}
                                  transition={{ duration: 0.45, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                                  className="w-full rounded-t-xl overflow-hidden flex flex-col justify-end bg-[#F5F7F8] ring-1 ring-inset ring-black/5 group-hover:brightness-105 transition-all"
                                >
                                  {item.pending > 0 && (
                                    <div
                                      style={{
                                        height: `${(pendingPct / Math.max(1, confirmedPct + pendingPct)) * 100}%`,
                                      }}
                                      className="w-full bg-amber-300/90"
                                    />
                                  )}
                                  {item.confirmed > 0 && (
                                    <div
                                      style={{
                                        height: `${(confirmedPct / Math.max(1, confirmedPct + pendingPct)) * 100}%`,
                                      }}
                                      className="w-full bg-gradient-to-t from-emerald-700 via-emerald-500 to-emerald-400"
                                    />
                                  )}
                                </motion.div>
                              ) : (
                                <div className="w-full h-[4px] rounded-t-md bg-gray-200/80 group-hover:bg-gray-300 transition-colors" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* X-axis Labels */}
                  <div className="flex items-center justify-around gap-2 sm:gap-4 px-2 sm:px-4 pt-2.5">
                    {activeBars.map((item) => (
                      <span
                        key={`${item.key}-lbl`}
                        className="flex-1 max-w-[68px] text-center text-[11.5px] font-medium text-gray-500 truncate"
                      >
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            )}

            {/* Bottom Chart Legend & Quick Stats */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100 text-[12px] text-gray-500">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-medium text-gray-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-t from-emerald-600 to-emerald-400 inline-block" />
                  Confirmed Paid
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-gray-600">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-300 inline-block" />
                  {chartMode === 'project' ? 'Remaining Contract Value' : 'Pending Confirmation'}
                </span>
              </div>
              <span className="text-[12px] text-gray-400">
                {payments.length} transfer record{payments.length === 1 ? '' : 's'} tracked across {contracts.length} contract{contracts.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Recent Proposals Table Card */}
          <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="text-[17px] font-medium text-gray-900">Recent proposals &amp; discussions</h2>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => router.push('/freelancer/find-projects')}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium transition-colors cursor-pointer"
                >
                  <PlusIcon weight="bold" className="w-3.5 h-3.5" />
                  Browse Work
                </button>
                <Link
                  href="/freelancer/applications"
                  className="ml-1 text-[13px] font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
                >
                  Manage all <ArrowUpRightIcon weight="bold" className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {applications.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center space-y-2">
                <p className="text-[14px] font-medium text-gray-900">No proposals submitted yet</p>
                <p className="text-[12.5px] text-gray-500">
                  Explore open projects and submit a tailored proposal to start client discussions.
                </p>
                <Link
                  href="/freelancer/find-projects"
                  className="inline-flex items-center gap-1.5 mt-1 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium"
                >
                  Find Work
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[580px]">
                  <thead>
                    <tr className="border-b border-gray-100 text-[12px] font-medium text-gray-400">
                      <th className="pb-3 pr-4 font-medium w-12">#</th>
                      <th className="pb-3 pr-4 font-medium">Project</th>
                      <th className="pb-3 pr-4 font-medium">Client</th>
                      <th className="pb-3 pr-4 font-medium">Bid</th>
                      <th className="pb-3 pr-4 font-medium">Applied</th>
                      <th className="pb-3 font-medium text-right w-32">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-[13.5px]">
                    {applications.slice(0, 6).map((app, idx) => {
                      const rawStatus = (app.status || 'in_review').toLowerCase();
                      const st = RECENT_APP_STYLE[rawStatus] || {
                        label: app.status || 'In review',
                        cls: 'bg-gray-100 text-gray-700',
                      };
                      const canOpenDiscussion = Boolean(
                        app.isShortlisted || rawStatus === 'shortlisted' || app.offerId || app.contractId
                      );
                      const targetHref = app.contractId
                        ? `/freelancer/contracts/${app.contractId}`
                        : canOpenDiscussion
                          ? `/freelancer/messages?project_id=${app.projectId}${app.clientId ? `&partner_id=${app.clientId}` : ''}&proposal_id=${app.id}`
                          : `/projects/${app.projectId}`;

                      return (
                        <tr
                          key={app.id}
                          onClick={() => router.push(targetHref)}
                          className="hover:bg-[#FAFBFB] cursor-pointer transition-colors"
                        >
                          <td className="py-3.5 pr-4 text-[13px] text-gray-500 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="py-3.5 pr-4 max-w-[220px]">
                            <span className="block font-medium text-gray-800 truncate">
                              {app.projectTitle}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 text-[11.5px] font-medium flex items-center justify-center shrink-0">
                                {app.clientName ? app.clientName.charAt(0).toUpperCase() : <UserIcon className="w-3.5 h-3.5" />}
                              </span>
                              <span className="text-[13px] font-medium text-gray-900 truncate">
                                {app.clientName || 'Client'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 pr-4 font-medium text-gray-900 tabular-nums whitespace-nowrap">
                            ₹{Number(app.bidAmount || 0).toLocaleString()}
                          </td>
                          <td className="py-3.5 pr-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-[12.5px] text-gray-600">
                              <CalendarBlankIcon weight="fill" className="w-4 h-4 text-blue-500 shrink-0" />
                              {app.appliedDate || formatRecentDate(app.createdAt)}
                            </span>
                          </td>
                          <td className="py-3.5 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center justify-center min-w-[96px] px-3 py-1 rounded-xl text-[12px] font-medium ${st.cls}`}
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

        {/* Right 4 cols: Contracts & Payouts Sidebar Panel */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-[16px] font-medium text-gray-900">Contracts &amp; Payouts</h2>
              <Link
                href="/freelancer/contracts"
                className="text-[12.5px] font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
              >
                All contracts <ArrowUpRightIcon weight="bold" className="w-3.5 h-3.5" />
              </Link>
            </div>
            <p className="text-[12px] text-gray-500 mb-4">
              ₹{confirmedTotal.toLocaleString()} confirmed · ${Math.max(0, contractedTotal - confirmedTotal).toLocaleString()} remaining
            </p>

            {contracts.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center text-[12.5px] text-gray-500">
                No contracts yet. Accepted agreements and payment tracking records appear here.
              </div>
            ) : (
              <div className="space-y-3">
                {contracts.slice(0, 5).map((c) => {
                  const needsReview =
                    (c.status === 'pending_acceptance' || c.status === 'revision_requested') &&
                    !c.freelancerAccepted;
                  const clientName = c.client?.name || 'Client';

                  return (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-xl border border-gray-200/80 hover:border-gray-300 transition-colors space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {c.client?.avatar ? (
                            <img
                              src={c.client.avatar}
                              alt={clientName}
                              className="w-8 h-8 rounded-full object-cover shrink-0 bg-gray-100"
                            />
                          ) : (
                            <span className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 text-[12px] font-medium flex items-center justify-center shrink-0">
                              {clientName.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium text-gray-900 truncate">
                              {c.projectTitle}
                            </p>
                            <p className="text-[11.5px] text-gray-500 truncate">
                              {clientName} · v{c.latestVersionNumber}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-[14px] font-medium text-gray-900 tabular-nums">
                            ₹{Number(c.agreedPrice || 0).toLocaleString()}
                          </p>
                          <p className="text-[11px] text-gray-400">
                            Paid ₹{Number(c.confirmedValue || 0).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                        <StatusBadge status={c.status} />
                        <Link
                          href={
                            needsReview
                              ? `/freelancer/contracts/${c.id}/review`
                              : `/freelancer/contracts/${c.id}`
                          }
                          className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                            needsReview
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-800'
                          }`}
                        >
                          {needsReview ? 'Review Draft' : 'Workspace'}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 mt-4 pt-4 border-t border-gray-100">
              <Link
                href="/freelancer/milestones"
                className="text-center py-2 rounded-full bg-[#F5F7F8] hover:bg-gray-200/70 text-[12px] font-medium text-gray-700 transition-colors"
              >
                Milestones
              </Link>
              <Link
                href="/freelancer/earnings"
                className="text-center py-2 rounded-full bg-[#F5F7F8] hover:bg-gray-200/70 text-[12px] font-medium text-gray-700 transition-colors"
              >
                Payment Ledger
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
