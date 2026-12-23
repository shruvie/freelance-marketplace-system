'use client';
import { SkeletonRegion, TableSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { readPageCache, writePageCache } from '@/lib/pageCache';
import EmptyProjectsState from '@/components/EmptyProjectsState';
import UnderlineTabs from '@/components/UnderlineTabs';
import {
  Plus,
  Search,
  Lock,
  Star,
  MoreHorizontal,
  Calendar,
  Inbox,
  CheckCircle2,
  RotateCcw,
  Archive,
  Briefcase,
  ExternalLink,
  Copy,
  Trash2,
  Tag,
  MessageSquare,
} from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_FILTERS = ['all', 'open', 'in_progress', 'completed', 'cancelled'];

const STATUS_STYLE = {
  open: { label: 'Open', cls: 'bg-sky-50 text-sky-600' },
  in_progress: { label: 'In progress', cls: 'bg-amber-50 text-amber-600' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-red-50 text-red-600' },
};

const STAR_KEY = 'starred_projects';
const PAGE_KEY = 'client:projects';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatBudget = (p) =>
  p.budgetType === 'hourly' && p.hourlyMin && p.hourlyMax
    ? `₹${p.hourlyMin}–₹${p.hourlyMax}/hr`
    : `₹${Number(p.budget || 0).toLocaleString()}`;

function StatusPill({ status }) {
  const s = STATUS_STYLE[status] || { label: status, cls: 'bg-gray-100 text-gray-700' };
  return (
    <span className={`inline-flex items-center justify-center min-w-[110px] h-8 px-4 rounded-full text-[12.5px] font-medium ${s.cls}`}>
      {s.label}
    </span>
  );
}

function Checkbox({ checked, indeterminate, onChange, label }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate);
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
      className="w-4 h-4 rounded border-gray-300 accent-emerald-600 cursor-pointer"
    />
  );
}

export default function ClientProjectsPage() {
  const router = useRouter();
  const [cached] = useState(() => readPageCache(PAGE_KEY));
  const [user, setUser] = useState(cached?.user ?? null);
  const [projects, setProjects] = useState(cached?.workspace?.projects || []);
  const [contracts, setContracts] = useState(cached?.workspace?.contracts || []);
  const [proposals, setProposals] = useState(cached?.workspace?.proposals || []);
  const [loading, setLoading] = useState(!cached);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('id');
  const [sortDir, setSortDir] = useState('desc');
  const [busyId, setBusyId] = useState(null);
  const [selected, setSelected] = useState([]);
  const [starred, setStarred] = useState([]);
  const [menu, setMenu] = useState(null); // { id, top, left }

  const loadProjects = useCallback(async () => {
    if (!readPageCache(PAGE_KEY)) setLoading(true);
    try {
      const me = await api.auth.me();
      setUser(me);
      const ws = await api.clients.getWorkspace(me.id);
      const list = ws?.projects || [];
      setProjects(list);
      setContracts(ws?.contracts || []);
      setProposals(ws?.proposals || []);
      writePageCache(PAGE_KEY, { user: me, workspace: ws });
      try {
        const ids = JSON.parse(localStorage.getItem(STAR_KEY) || '[]');
        if (Array.isArray(ids)) setStarred(ids);
      } catch (_) {}
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load projects', { id: 'load-projects-err' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
    const onWorkspaceUpdated = () => loadProjects();
    window.addEventListener('client-workspace-updated', onWorkspaceUpdated);
    return () => window.removeEventListener('client-workspace-updated', onWorkspaceUpdated);
  }, [loadProjects]);

  // Close the action menu on outside click / scroll / resize
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('mousedown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menu]);

  const toggleStar = (id) => {
    setStarred((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(STAR_KEY, JSON.stringify(next));
      return next;
    });
  };

  const changeStatus = async (projectId, nextStatus, { quiet = false } = {}) => {
    if (!user?.id) return;
    setBusyId(projectId);
    try {
      await api.clients.updateProjectStatus(projectId, user.id, nextStatus);
      if (!quiet) toast.success(`Project marked as ${STATUS_STYLE[nextStatus]?.label.toLowerCase() || nextStatus}`);
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
      throw err;
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (projectId, nextStatus) => {
    try {
      await changeStatus(projectId, nextStatus);
      await loadProjects();
    } catch (_) {}
  };

  const archiveSelected = async () => {
    const ids = selected.filter((id) => projects.find((p) => p.id === id && p.status !== 'cancelled'));
    if (ids.length === 0) return;
    let done = 0;
    for (const id of ids) {
      try {
        await changeStatus(id, 'cancelled', { quiet: true });
        done += 1;
      } catch (_) {}
    }
    if (done) toast.success(`Archived ${done} project${done === 1 ? '' : 's'}`);
    setSelected([]);
    await loadProjects();
  };

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'id' || col === 'createdAt' ? 'desc' : 'asc');
    }
  };

  const filtered = projects
    .filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          String(p.id).includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      const mult = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'id') return (Number(a.id) - Number(b.id)) * mult;
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '') * mult;
      if (sortBy === 'category') return (a.category || '').localeCompare(b.category || '') * mult;
      if (sortBy === 'createdAt') return (new Date(a.createdAt || 0) - new Date(b.createdAt || 0)) * mult;
      if (sortBy === 'status') return (a.status || '').localeCompare(b.status || '') * mult;
      return 0;
    });

  const visibleIds = filtered.map((p) => p.id);
  const selectedVisible = selected.filter((id) => visibleIds.includes(id));
  const allChecked = visibleIds.length > 0 && selectedVisible.length === visibleIds.length;

  const openMenu = (e, id) => {
    e.stopPropagation();
    if (menu?.id === id) {
      setMenu(null);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const MENU_H = 260;
    const openUp = r.bottom + MENU_H > window.innerHeight - 8;
    setMenu({ id, left: r.right - 208, top: openUp ? r.top - MENU_H - 4 : r.bottom + 4 });
  };

  const menuProject = menu ? projects.find((p) => p.id === menu.id) : null;

  return (
    <div className="space-y-5">
      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <UnderlineTabs
          layoutId="projects-status-tab"
          value={statusFilter}
          onChange={setStatusFilter}
          tabs={STATUS_FILTERS.map((st) => ({
            value: st,
            label: st === 'all' ? `All (${projects.length})` : STATUS_STYLE[st].label,
          }))}
        />

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72 md:flex-none">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, category or ID"
              className="w-full h-9 pl-9 pr-3 rounded-md bg-white border border-gray-300 text-[13px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 transition"
            />
          </div>
          <button
            type="button"
            onClick={() => router.push('/client/projects/new')}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Post New Project</span>
            <span className="sm:hidden">Post</span>
          </button>
        </div>
      </div>

      {loading ? (
        <SkeletonRegion label="Loading projects"><TableSkeleton rows={5} cols={5} /></SkeletonRegion>
      ) : projects.length === 0 ? (
        <div className="bg-white border border-gray-200/80 rounded-lg px-6">
          <EmptyProjectsState onPost={() => router.push('/client/projects/new')} />
        </div>
      ) : (
        <div className="space-y-3">
          {/* Bulk action strip when rows selected */}
          {selectedVisible.length > 0 && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/60">
              <span className="text-[13px] font-medium text-gray-800">
                {selectedVisible.length} project{selectedVisible.length === 1 ? '' : 's'} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  className="h-8 px-3 rounded-full text-[12.5px] font-medium text-gray-600 hover:bg-white transition-colors"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={archiveSelected}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-red-200 bg-white text-[12.5px] font-medium text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Archive selected
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[920px] space-y-2.5">
              {/* Floating Header Row */}
              <div className="grid grid-cols-[36px_96px_minmax(210px,1.4fr)_minmax(180px,1.2fr)_145px_145px_84px] items-center gap-3 px-5 py-2 text-[12px] font-medium text-gray-500">
                <div className="flex items-center">
                  <Checkbox
                    label="Select all projects"
                    checked={allChecked}
                    indeterminate={selectedVisible.length > 0 && !allChecked}
                    onChange={() =>
                      setSelected(allChecked ? selected.filter((id) => !visibleIds.includes(id)) : [...new Set([...selected, ...visibleIds])])
                    }
                  />
                </div>

                {[
                  { key: 'id', label: 'Project Id' },
                  { key: 'title', label: 'Project' },
                  { key: 'category', label: 'Scope & Budget' },
                  { key: 'createdAt', label: 'Date' },
                  { key: 'status', label: 'Status' },
                ].map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSort(key)}
                    className={`inline-flex items-center gap-1 text-left transition-colors hover:text-gray-900 ${
                      sortBy === key ? 'text-gray-900' : 'text-gray-500'
                    }`}
                  >
                    <span>{label}</span>
                    <span
                      className={`text-[9px] leading-none transition-transform ${
                        sortBy === key && sortDir === 'asc' ? 'rotate-180 text-emerald-600' : 'text-gray-400'
                      }`}
                    >
                      ▼
                    </span>
                  </button>
                ))}

                <div className="flex items-center justify-end pr-1">
                  <button
                    type="button"
                    onClick={archiveSelected}
                    disabled={selectedVisible.length === 0}
                    title={selectedVisible.length > 0 ? 'Archive selected projects' : 'Select projects to archive'}
                    aria-label="Archive selected projects"
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      selectedVisible.length > 0
                        ? 'text-red-500 hover:bg-red-50 cursor-pointer'
                        : 'text-gray-300 cursor-not-allowed'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {filtered.length === 0 && (
                <div className="rounded-2xl bg-white border border-gray-200/80 py-14 text-center">
                  <p className="text-[14px] font-medium text-gray-900">No projects match your filter</p>
                  <p className="text-[12.5px] text-gray-500 mt-1">Try another status tab or search term.</p>
                </div>
              )}

              {/* Floating Rounded Project Rows */}
              {filtered.map((p) => {
                const isStarred = starred.includes(p.id);
                const isChecked = selected.includes(p.id);
                // Only a selected (hired) freelancer is shown — the most recent one if several.
                const latest = (rows) =>
                  rows.reduce((best, r) => (!best || Number(r.id) > Number(best.id) ? r : best), null);
                const freelancer =
                  latest(contracts.filter((c) => c.projectId === p.id)) ||
                  latest(proposals.filter((prop) => prop.projectId === p.id && prop.status === 'accepted'));

                return (
                  <div
                    key={p.id}
                    onClick={() => router.push(`/client/projects/${p.id}`)}
                    className={`grid grid-cols-[36px_96px_minmax(210px,1.4fr)_minmax(180px,1.2fr)_145px_145px_84px] items-center gap-3 px-5 py-3.5 rounded-2xl border cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-emerald-50/20 border-emerald-200/80 hover:border-emerald-300'
                        : 'bg-white border-gray-200/80 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center">
                      <Checkbox
                        label={`Select ${p.title}`}
                        checked={isChecked}
                        onChange={() =>
                          setSelected((prev) => (prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]))
                        }
                      />
                    </div>

                    <div className="text-[13px] font-medium text-gray-900 whitespace-nowrap tabular-nums">
                      #{p.id}
                    </div>

                    <div className="flex items-center gap-3 min-w-0">
                      {freelancer?.freelancerAvatar ? (
                        <img
                          src={freelancer.freelancerAvatar}
                          alt={freelancer.freelancerName}
                          className="w-9 h-9 rounded-full object-cover shrink-0 bg-gray-100"
                        />
                      ) : (
                        <span className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          {p.client?.companyVisibility === 'confidential' ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <Briefcase className="w-4 h-4" />
                          )}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-gray-900 truncate">{p.title}</p>
                        <p className="text-[11.5px] text-gray-400 truncate">
                          {freelancer?.freelancerName
                            ? `Hired: ${freelancer.freelancerName}`
                            : 'In review'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Tag className="w-3 h-3" />
                      </span>
                      <span className="text-[13px] text-gray-800 truncate">
                        {p.category} · <span className="font-medium text-gray-900">{formatBudget(p)}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <Calendar className="w-4 h-4 text-blue-500 shrink-0" />
                      <span className="text-[13px] text-gray-800">{formatDate(p.createdAt)}</span>
                    </div>

                    <div>
                      <StatusPill status={p.status} />
                    </div>

                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleStar(p.id);
                        }}
                        aria-label={isStarred ? 'Unstar project' : 'Star project'}
                        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F5F7F8] transition-colors"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            isStarred ? 'fill-amber-400 text-amber-400' : 'text-gray-300 hover:text-amber-400'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => openMenu(e, p.id)}
                        aria-label="Project actions"
                        aria-haspopup="menu"
                        aria-expanded={menu?.id === p.id}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                          menu?.id === p.id
                            ? 'bg-indigo-50 text-indigo-600'
                            : 'text-indigo-500 hover:bg-indigo-50'
                        }`}
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Action menu (fixed so the scroll container never clips it) */}
      {menu && menuProject && (
        <div
          role="menu"
          onMouseDown={(e) => e.stopPropagation()}
          style={{ top: menu.top, left: Math.max(8, menu.left) }}
          className="fixed z-[70] w-52 bg-white border border-gray-200 rounded-md shadow-lg py-1"
        >
          {[
            {
              label: 'View details',
              Icon: ExternalLink,
              onClick: () => router.push(`/client/projects/${menuProject.id}`),
            },
            {
              label: `View proposals (${menuProject.proposalCount})`,
              Icon: Inbox,
              onClick: () => router.push(`/client/proposals?project_id=${menuProject.id}`),
            },
            {
              label: 'Discussion & Offers',
              Icon: MessageSquare,
              onClick: () => router.push(`/client/messages?project_id=${menuProject.id}`),
            },
            {
              label: starred.includes(menuProject.id) ? 'Remove star' : 'Star project',
              Icon: Star,
              onClick: () => toggleStar(menuProject.id),
            },
            {
              label: 'Copy project ID',
              Icon: Copy,
              onClick: () => {
                navigator.clipboard?.writeText(String(menuProject.id));
                toast.success('Project ID copied');
              },
            },
            menuProject.status !== 'completed' && {
              label: 'Mark as completed',
              Icon: CheckCircle2,
              onClick: () => handleStatusChange(menuProject.id, 'completed'),
            },
            menuProject.status !== 'open' && {
              label: 'Reopen project',
              Icon: RotateCcw,
              onClick: () => handleStatusChange(menuProject.id, 'open'),
            },
            menuProject.status !== 'cancelled' && {
              label: 'Archive project',
              Icon: Archive,
              danger: true,
              onClick: () => handleStatusChange(menuProject.id, 'cancelled'),
            },
          ]
            .filter(Boolean)
            .map(({ label, Icon, onClick, danger }) => (
              <button
                key={label}
                type="button"
                role="menuitem"
                disabled={busyId === menuProject.id}
                onClick={() => {
                  setMenu(null);
                  onClick();
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] text-left disabled:opacity-50 ${
                  danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
