'use client';
import { SkeletonRegion, TableSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { getHeaders } from '@/lib/api';
import { ArrowUpRight, Search, ShieldCheck, RefreshCw, ExternalLink, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import StatusBadge from '@/components/workflow/StatusBadge';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export function useAdminOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: getHeaders(),
        cache: 'no-store',
      });
      if (res.status === 401) {
        setAuthRequired(true);
        setData(null);
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || 'Failed to load admin overview');
      }
      const json = await res.json();
      setAuthRequired(false);
      setData(json);
    } catch (err) {
      setError(err.message || 'Unable to load platform overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return { data, loading, authRequired, error, reload: load };
}

export function AdminAuthPrompt() {
  return (
    <div className="bg-white border border-gray-200/80 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
        </div>
        <div>
          <h2 className="text-[16px] font-medium text-gray-900">Sign in to inspect live database records</h2>
          <p className="text-[13px] text-gray-500 mt-0.5">
            Sign in with any account (or Admin role on the login screen) to query live users, projects, proposals, contracts, and payments. All route shortcuts remain accessible below.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2.5 shrink-0">
        <Link
          href="/login"
          className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors"
        >
          Sign In
        </Link>
        <Link
          href="/register"
          className="px-4 py-2 rounded-full border border-gray-200/80 hover:bg-[#F5F7F8] text-gray-700 text-[13px] font-medium transition-colors"
        >
          Register
        </Link>
      </div>
    </div>
  );
}

function ActionButton({ children, onClick, tone = 'neutral' }) {
  const tones = {
    neutral: 'border-gray-200/80 text-gray-700 hover:bg-[#F5F7F8]',
    good: 'border-emerald-200 text-emerald-700 hover:bg-emerald-50',
    danger: 'border-red-200 text-red-700 hover:bg-red-50',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 rounded-lg border text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

// Confirmation dialog for one admin action; a reason is required for the serious ones.
function ActionDialog({ pending, onClose, onDone }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!pending) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (pending.needsNote && !note.trim()) {
      toast.error('Please give a reason');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ target: pending.target, id: pending.id, action: pending.action, note }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.detail || 'Action failed');
      toast.success(body.message || 'Done');
      setNote('');
      onDone();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={busy ? undefined : onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 shadow-xl"
      >
        <div>
          <h3 className="text-[16px] font-medium text-gray-900">{pending.title}</h3>
          <p className="text-[13px] text-gray-500 mt-1">{pending.description}</p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-[12px] font-medium text-gray-600">
            Reason{pending.needsNote ? '' : ' (optional)'}
          </span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Shared with the people affected and kept in the activity log"
            className="w-full rounded-xl border border-gray-200 p-3 text-[13px] outline-none focus:border-emerald-600"
          />
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 rounded-xl border border-gray-200 text-[13px] font-medium text-gray-700 hover:bg-[#F5F7F8] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className={`px-4 py-2 rounded-xl text-[13px] font-medium text-white flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
              pending.danger ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {pending.confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AdminSectionView({ section }) {
  const { data, loading, authRequired, error, reload } = useAdminOverview();
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(null);
  const ask = (opts) => setPending(opts);

  const { title, emptyText, columns, rows } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = (...vals) => !q || vals.some((v) => String(v || '').toLowerCase().includes(q));

    if (!data) {
      return { title: 'Records', emptyText: 'No records found.', columns: [], rows: [] };
    }

    switch (section) {
      case 'users':
      case 'clients':
      case 'freelancers': {
        const list = (data.users || []).filter((u) => {
          const r = String(u.role || '').toLowerCase();
          if (section === 'clients' && r !== 'client') return false;
          if (section === 'freelancers' && r !== 'freelancer') return false;
          return matches(u.name, u.email, u.role, u.title, u.company_name, u.location);
        });
        return {
          title: section === 'clients' ? 'Registered Clients' : section === 'freelancers' ? 'Registered Freelancers' : 'All Marketplace Users',
          emptyText: 'No matching users found.',
          columns: ['ID', 'Name & Email', 'Role', 'Headline / Company', 'Status', 'Joined', 'Actions'],
          rows: list.map((u) => ({
            key: `u-${u.id}`,
            cells: [
              `#${u.id}`,
              <div key="info">
                <p className="font-medium text-gray-900">{u.name}</p>
                <p className="text-[12px] text-gray-500">{u.email}</p>
              </div>,
              <StatusBadge key="role" status={String(u.role || '').toLowerCase()} label={u.role} />,
              u.company_name || u.title || '—',
              <div key="st" className="flex flex-wrap gap-1">
                <StatusBadge status={u.is_active ? 'active' : 'cancelled'} label={u.is_active ? 'Active' : 'Suspended'} />
                {u.is_verified && <StatusBadge status="completed" label="Verified" />}
              </div>,
              formatDate(u.created_at),
              String(u.role || '').toLowerCase() === 'admin' ? (
                '—'
              ) : (
                <div key="act" className="flex flex-wrap gap-1.5">
                  {u.is_active ? (
                    <ActionButton
                      tone="danger"
                      onClick={() =>
                        ask({ target: 'user', id: u.id, action: 'suspend', danger: true, needsNote: true, confirmLabel: 'Suspend',
                          title: `Suspend ${u.name}?`, description: 'They will be signed out and cannot sign in until reactivated.' })
                      }
                    >
                      Suspend
                    </ActionButton>
                  ) : (
                    <ActionButton
                      tone="good"
                      onClick={() =>
                        ask({ target: 'user', id: u.id, action: 'reactivate', confirmLabel: 'Reactivate',
                          title: `Reactivate ${u.name}?`, description: 'They will be able to sign in again.' })
                      }
                    >
                      Reactivate
                    </ActionButton>
                  )}
                  <ActionButton
                    onClick={() =>
                      ask({ target: 'user', id: u.id, action: u.is_verified ? 'unverify' : 'verify', confirmLabel: u.is_verified ? 'Remove' : 'Verify',
                        title: u.is_verified ? `Remove verification from ${u.name}?` : `Verify ${u.name}?`,
                        description: u.is_verified ? 'The verified badge will be removed from their account.' : 'Their account will show as verified.' })
                    }
                  >
                    {u.is_verified ? 'Unverify' : 'Verify'}
                  </ActionButton>
                </div>
              ),
            ],
          })),
        };
      }

      case 'projects': {
        const list = (data.projects || []).filter((p) =>
          matches(p.title, p.category, p.client_name, p.status)
        );
        return {
          title: 'All Marketplace Projects',
          emptyText: 'No projects found.',
          columns: ['ID', 'Title & Category', 'Client', 'Budget', 'Proposals', 'Status', 'Created', 'Open', 'Actions'],
          rows: list.map((p) => ({
            key: `pj-${p.id}`,
            cells: [
              `#${p.id}`,
              <div key="t">
                <p className="font-medium text-gray-900">{p.title}</p>
                <p className="text-[12px] text-gray-500">{p.category}</p>
              </div>,
              p.client_name || `Client #${p.client_id}`,
              `₹${Number(p.budget || 0).toLocaleString()} (${p.budget_type || 'fixed'})`,
              p.proposal_count || 0,
              <StatusBadge key="st" status={p.status} />,
              formatDate(p.created_at),
              <Link key="lnk" href={`/projects/${p.id}`} className="inline-flex items-center gap-1 text-emerald-600 font-medium hover:underline">
                Listing <ExternalLink className="w-3 h-3" />
              </Link>,
              p.status === 'open' ? (
                <ActionButton
                  key="act"
                  tone="danger"
                  onClick={() =>
                    ask({ target: 'project', id: p.id, action: 'close', danger: true, needsNote: true, confirmLabel: 'Close project',
                      title: `Close "${p.title}"?`, description: 'The project stops accepting proposals and the client is notified.' })
                  }
                >
                  Close
                </ActionButton>
              ) : p.status === 'cancelled' ? (
                <ActionButton
                  key="act"
                  tone="good"
                  onClick={() =>
                    ask({ target: 'project', id: p.id, action: 'reopen', confirmLabel: 'Reopen',
                      title: `Reopen "${p.title}"?`, description: 'The project will accept proposals again.' })
                  }
                >
                  Reopen
                </ActionButton>
              ) : (
                '—'
              ),
            ],
          })),
        };
      }

      case 'proposals': {
        const list = (data.proposals || []).filter((pr) =>
          matches(pr.project_title, pr.freelancer_name, pr.client_name, pr.status)
        );
        return {
          title: 'All Proposals & Shortlists',
          emptyText: 'No proposals submitted yet.',
          columns: ['ID', 'Project', 'Freelancer', 'Client', 'Proposed Bid', 'Shortlisted', 'Status', 'Discussion', 'Actions'],
          rows: list.map((pr) => ({
            key: `pr-${pr.id}`,
            cells: [
              `#${pr.id}`,
              pr.project_title || `Project #${pr.project_id}`,
              pr.freelancer_name || `Freelancer #${pr.freelancer_id}`,
              pr.client_name || 'Client',
              `₹${Number(pr.proposed_price || 0).toLocaleString()}`,
              pr.is_shortlisted ? 'Yes' : 'No',
              <StatusBadge key="st" status={pr.status} />,
              <Link
                key="disc"
                href={`/client/messages?project_id=${pr.project_id}&proposal_id=${pr.id}`}
                className="inline-flex items-center gap-1 text-emerald-600 font-medium hover:underline"
              >
                Open <ArrowUpRight className="w-3 h-3" />
              </Link>,
              ['pending', 'shortlisted'].includes(pr.status) ? (
                <ActionButton
                  key="act"
                  tone="danger"
                  onClick={() =>
                    ask({ target: 'proposal', id: pr.id, action: 'reject', danger: true, needsNote: true, confirmLabel: 'Remove proposal',
                      title: `Remove proposal #${pr.id}?`, description: `The proposal by ${pr.freelancer_name || 'the freelancer'} is marked rejected and they are notified.` })
                  }
                >
                  Remove
                </ActionButton>
              ) : (
                '—'
              ),
            ],
          })),
        };
      }

      case 'contracts': {
        const list = (data.contracts || []).filter((c) =>
          matches(c.project_title, c.client_name, c.freelancer_name, c.status)
        );
        return {
          title: 'Contracts & Active Workspaces',
          emptyText: 'No contracts created yet.',
          columns: ['ID', 'Project', 'Client', 'Freelancer', 'Agreed Price', 'Version', 'Milestones', 'Status', 'Inspect', 'Actions'],
          rows: list.map((c) => ({
            key: `ct-${c.id}`,
            cells: [
              `#${c.id}`,
              c.project_title || `Project #${c.project_id}`,
              c.client_name || 'Client',
              c.freelancer_name || 'Freelancer',
              `${c.currency || 'INR'} ${Number(c.agreed_price || 0).toLocaleString()}`,
              `v${c.latest_version_number || 1}`,
              c.milestone_count || 0,
              <StatusBadge key="st" status={c.status} />,
              <div key="links" className="flex items-center gap-2">
                <Link href={`/client/contracts/${c.id}`} className="text-emerald-600 font-medium hover:underline">
                  Client View
                </Link>
                <span className="text-gray-300">|</span>
                <Link href={`/freelancer/contracts/${c.id}`} className="text-gray-700 font-medium hover:underline">
                  Freelancer View
                </Link>
              </div>,
              ['completed', 'cancelled'].includes(c.status) ? (
                '—'
              ) : (
                <ActionButton
                  key="act"
                  tone="danger"
                  onClick={() =>
                    ask({ target: 'contract', id: c.id, action: 'cancel', danger: true, needsNote: true, confirmLabel: 'Cancel contract',
                      title: `Cancel contract #${c.id}?`, description: 'Both the client and the freelancer are notified. This cannot be undone here.' })
                  }
                >
                  Cancel
                </ActionButton>
              ),
            ],
          })),
        };
      }

      case 'transactions':
      case 'disputes': {
        const list = (data.payments || []).filter((pay) => {
          if (section === 'disputes' && pay.confirmation_status !== 'disputed') return false;
          return matches(pay.project_title, pay.milestone_title, pay.payment_reference, pay.confirmation_status);
        });
        return {
          title: section === 'disputes' ? 'Disputed Payments & Resolutions' : 'External Payment Ledger',
          emptyText: section === 'disputes' ? 'No disputed payment records found.' : 'No payment records recorded yet.',
          columns: ['ID', 'Reference', 'Project', 'Milestone', 'Method', 'Amount', 'Confirmation', 'Date', 'Resolve'],
          rows: list.map((pay) => ({
            key: `pay-${pay.id}`,
            cells: [
              `#${pay.id}`,
              <span key="ref" className="font-mono font-medium text-gray-900">{pay.payment_reference || '—'}</span>,
              pay.project_title || 'Contract',
              pay.milestone_title || '—',
              <span key="m" className="uppercase text-[11px] text-gray-500">{pay.payment_method || 'manual'}</span>,
              <div key="amt">
                <p>{`${pay.currency || 'INR'} ${Number(pay.amount || 0).toLocaleString()}`}</p>
                {pay.platform_fee != null && (
                  <p className="text-[11.5px] text-gray-500">
                    Fee {Number(pay.platform_fee).toLocaleString()} · Freelancer {Number(pay.freelancer_amount || 0).toLocaleString()}
                    {pay.split_status === 'pending_vendor' ? ' (held)' : ''}
                  </p>
                )}
              </div>,
              <div key="st">
                <StatusBadge status={pay.confirmation_status || pay.status} />
                {pay.confirmation_status === 'disputed' && pay.confirmation_note && (
                  <p className="text-[11.5px] text-gray-500 mt-1 max-w-[220px] line-clamp-2" title={pay.confirmation_note}>
                    {pay.confirmation_note}
                  </p>
                )}
              </div>,
              formatDate(pay.payment_date || pay.created_at),
              pay.confirmation_status === 'disputed' ? (
                <div key="act" className="flex flex-wrap gap-1.5">
                  <ActionButton
                    tone="good"
                    onClick={() =>
                      ask({ target: 'payment', id: pay.id, action: 'confirm', needsNote: true, confirmLabel: 'Confirm payment',
                        title: `Confirm payment ${pay.payment_reference || `#${pay.id}`} was made?`,
                        description: 'The payment is recorded as completed and the milestone payment status is updated. Both parties are notified.' })
                    }
                  >
                    Confirm paid
                  </ActionButton>
                  <ActionButton
                    tone="danger"
                    onClick={() =>
                      ask({ target: 'payment', id: pay.id, action: 'reject', danger: true, needsNote: true, confirmLabel: 'Reject record',
                        title: `Reject payment ${pay.payment_reference || `#${pay.id}`}?`,
                        description: 'The record is marked as not paid, so the client must record a valid payment. Both parties are notified.' })
                    }
                  >
                    Reject
                  </ActionButton>
                </div>
              ) : (
                '—'
              ),
            ],
          })),
        };
      }

      case 'reports': {
        const list = (data.reports || []).filter((r) =>
          matches(r.project_title, r.reporter_name, r.reason, r.details)
        );
        return {
          title: 'Project & Moderation Reports',
          emptyText: 'No user reports have been submitted.',
          columns: ['ID', 'Project', 'Reporter', 'Reason', 'Details', 'Date', 'Actions'],
          rows: list.map((r) => ({
            key: `rep-${r.id}`,
            cells: [
              `#${r.id}`,
              r.project_title || `Project #${r.project_id}`,
              r.reporter_name || `User #${r.reporter_id}`,
              r.reason,
              r.details || '—',
              formatDate(r.created_at),
              <div key="act" className="flex flex-wrap gap-1.5">
                <ActionButton
                  tone="danger"
                  onClick={() =>
                    ask({ target: 'report', id: r.id, action: 'takedown', danger: true, needsNote: true, confirmLabel: 'Take down',
                      title: `Take down "${r.project_title || `Project #${r.project_id}`}"?`,
                      description: 'The project is closed, all reports on it are cleared, and the client is notified.' })
                  }
                >
                  Take down
                </ActionButton>
                <ActionButton
                  onClick={() =>
                    ask({ target: 'report', id: r.id, action: 'dismiss', confirmLabel: 'Dismiss',
                      title: 'Dismiss this report?', description: 'The report is removed and the project stays as it is.' })
                  }
                >
                  Dismiss
                </ActionButton>
              </div>,
            ],
          })),
        };
      }

      case 'blockchain': {
        const list = (data.auditVersions || []).filter((v) =>
          matches(v.project_title, v.status, v.change_request_note, v.contract_id)
        );
        return {
          title: 'Immutable Contract Version Audit Trail',
          emptyText: 'No contract versions generated yet.',
          columns: ['Version ID', 'Contract', 'Project', 'Version', 'Price', 'Locked', 'Status', 'Created'],
          rows: list.map((v) => ({
            key: `cv-${v.id}`,
            cells: [
              `#${v.id}`,
              `Contract #${v.contract_id}`,
              v.project_title,
              `v${v.version_number}`,
              `${v.currency || 'INR'} ${Number(v.total_price || 0).toLocaleString()}`,
              v.is_locked ? 'Locked' : 'Draft/Open',
              <StatusBadge key="st" status={v.status} />,
              formatDate(v.created_at),
            ],
          })),
        };
      }

      default: {
        const list = (data.activityLogs || []).filter((al) =>
          matches(al.event_type, al.title, al.description, al.actor_name)
        );
        return {
          title: 'Recent Platform Activity Stream',
          emptyText: 'No activity events logged yet.',
          columns: ['ID', 'Event Type', 'Summary', 'Actor', 'Project / Contract', 'Timestamp'],
          rows: list.map((al) => ({
            key: `al-${al.id}`,
            cells: [
              `#${al.id}`,
              <StatusBadge key="et" status="active" label={(al.event_type || '').replace(/_/g, ' ')} />,
              <div key="desc">
                <p className="font-medium text-gray-900">{al.title}</p>
                {al.description && <p className="text-[12px] text-gray-500 line-clamp-1">{al.description}</p>}
              </div>,
              al.actor_name || 'System',
              [al.project_id ? `Project #${al.project_id}` : null, al.contract_id ? `Contract #${al.contract_id}` : null]
                .filter(Boolean)
                .join(' · ') || '—',
              formatDate(al.created_at),
            ],
          })),
        };
      }
    }
  }, [data, section, search]);

  return (
    <div className="space-y-6 pb-8">
      <ActionDialog
        key={pending ? `${pending.target}-${pending.id}-${pending.action}` : 'none'}
        pending={pending}
        onClose={() => setPending(null)}
        onDone={() => {
          setPending(null);
          reload();
        }}
      />
      {/* Sub-navigation quick links across all admin sections */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { href: '/admin', label: 'Hub Overview', id: 'overview' },
            { href: '/admin/users', label: 'Users', id: 'users' },
            { href: '/admin/clients', label: 'Clients', id: 'clients' },
            { href: '/admin/freelancers', label: 'Freelancers', id: 'freelancers' },
            { href: '/admin/projects', label: 'Projects', id: 'projects' },
            { href: '/admin/proposals', label: 'Proposals', id: 'proposals' },
            { href: '/admin/contracts', label: 'Contracts', id: 'contracts' },
            { href: '/admin/transactions', label: 'Transactions', id: 'transactions' },
            { href: '/admin/analytics', label: 'Analytics', id: 'analytics' },
            { href: '/admin/reports', label: 'Reports', id: 'reports' },
            { href: '/admin/disputes', label: 'Disputes', id: 'disputes' },
            { href: '/admin/blockchain', label: 'Audit Trail', id: 'blockchain' },
            { href: '/admin/settings', label: 'Settings', id: 'settings' },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium border transition-colors ${
                section === item.id
                  ? 'bg-[#1C1B20] text-white border-[#1C1B20]'
                  : 'bg-white text-gray-700 border-gray-200/80 hover:bg-[#F5F7F8]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <button
          type="button"
          onClick={reload}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-gray-200/80 bg-white hover:bg-[#F5F7F8] text-[12px] font-medium text-gray-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {authRequired ? (
        <AdminAuthPrompt />
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-sm text-red-700">{error}</div>
      ) : (
        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-[17px] font-medium text-gray-900">{title}</h2>
              <p className="text-[12.5px] text-gray-500 mt-0.5">{rows.length} record(s) displayed</p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter records..."
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#F5F7F8] focus:bg-white border border-transparent focus:border-emerald-500 text-xs font-medium outline-none transition-all"
              />
            </div>
          </div>

          {loading ? (
            <SkeletonRegion label="Loading records"><TableSkeleton bare rows={6} cols={5} /></SkeletonRegion>
          ) : rows.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-center text-[13px] text-gray-500">
              {emptyText}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-gray-200/80 text-[12px] font-medium text-gray-500">
                    {columns.map((c) => (
                      <th key={c} className="py-3 pr-4 font-medium">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200/70 text-[13px]">
                  {rows.map((r) => (
                    <tr key={r.key} className="hover:bg-[#FAFBFB] transition-colors">
                      {r.cells.map((cell, i) => (
                        <td key={i} className="py-3.5 pr-4 text-gray-700 align-middle">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
