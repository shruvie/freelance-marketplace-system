'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarBlankIcon,
  DotsThreeIcon,
  CaretDownIcon,
  CaretUpIcon,
} from '@phosphor-icons/react';

const DEFAULT_STATUS_STYLES = {
  completed: 'bg-emerald-50 text-emerald-700',
  complete: 'bg-emerald-50 text-emerald-700',
  accepted: 'bg-emerald-50 text-emerald-700',
  active: 'bg-emerald-50 text-emerald-700',
  paid: 'bg-emerald-50 text-emerald-700',
  shortlisted: 'bg-sky-50 text-sky-600',
  ongoing: 'bg-orange-50 text-orange-500',
  in_review: 'bg-orange-50 text-orange-500',
  'in review': 'bg-orange-50 text-orange-500',
  pending: 'bg-orange-50 text-orange-500',
  pending_acceptance: 'bg-orange-50 text-orange-500',
  'pending review': 'bg-orange-50 text-orange-500',
  pending_response: 'bg-orange-50 text-orange-500',
  'pending response': 'bg-orange-50 text-orange-500',
  revision_requested: 'bg-amber-50 text-amber-700',
  'revision req.': 'bg-amber-50 text-amber-700',
  draft_review: 'bg-gray-100 text-gray-700',
  rejected: 'bg-red-50 text-red-600',
  declined: 'bg-red-50 text-red-600',
  cancelled: 'bg-red-50 text-red-600',
};

const ACTION_TONES = {
  blue: 'bg-blue-50/80 hover:bg-blue-100/80 text-blue-700',
  emerald: 'bg-emerald-50/80 hover:bg-emerald-100/80 text-emerald-700',
  amber: 'bg-amber-50/80 hover:bg-amber-100/80 text-amber-700',
  red: 'bg-red-50/80 hover:bg-red-100/80 text-red-600',
  neutral: 'bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700',
};

export function formatListDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function toYmd(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function FloatingListTable({
  counterpartyHeader = 'Client',
  rows = [],
  statusOptions = [],
  loading = false,
  emptyState = null,
}) {
  const router = useRouter();
  const [sortBy, setSortBy] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [selectedIds, setSelectedIds] = useState([]);
  const [openRowMenuId, setOpenRowMenuId] = useState(null);
  const [openColFilter, setOpenColFilter] = useState(null); // null | 'date' | 'amount' | 'status'

  // Per-column dropdown filters
  const [datePreset, setDatePreset] = useState('all'); // 'all' | 'today' | '7d' | '30d' | 'exact'
  const [exactDate, setExactDate] = useState('');
  const [amountPreset, setAmountPreset] = useState('all'); // 'all' | 'lt500' | '500to2000' | 'gt2000' | 'custom'
  const [minAmt, setMinAmt] = useState('');
  const [maxAmt, setMaxAmt] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');

  useEffect(() => {
    const onDown = (e) => {
      if (openRowMenuId !== null && !e.target.closest?.('[data-row-menu]')) {
        setOpenRowMenuId(null);
      }
      if (openColFilter !== null && !e.target.closest?.('[data-col-filter]')) {
        setOpenColFilter(null);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpenRowMenuId(null);
        setOpenColFilter(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openRowMenuId, openColFilter]);

  const toggleSelect = (e, id) => {
    e.stopPropagation();
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allStatuses = useMemo(() => {
    const set = new Set();
    for (const s of statusOptions) {
      if (s) set.add(s);
    }
    for (const r of rows) {
      if (r.statusLabel) set.add(r.statusLabel);
    }
    return Array.from(set);
  }, [rows, statusOptions]);

  const hasDateFilter = datePreset !== 'all';
  const hasAmountFilter = amountPreset !== 'all';
  const hasStatusFilter = selectedStatus !== 'all';
  const hasAnyFilter = hasDateFilter || hasAmountFilter || hasStatusFilter;

  const resetAllFilters = () => {
    setDatePreset('all');
    setExactDate('');
    setAmountPreset('all');
    setMinAmt('');
    setMaxAmt('');
    setSelectedStatus('all');
    setOpenColFilter(null);
  };

  const filteredAndSortedRows = useMemo(() => {
    const now = new Date();
    const todayYmd = now.toISOString().slice(0, 10);

    const filtered = rows.filter((row) => {
      // Date filter
      if (datePreset !== 'all') {
        const ymd = toYmd(row.sortDate);
        if (!ymd) return false;
        if (datePreset === 'today' && ymd !== todayYmd) return false;
        if (datePreset === 'exact' && exactDate && ymd !== exactDate) return false;
        if (datePreset === '7d') {
          const diffDays = (now.getTime() - new Date(row.sortDate).getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays > 7 || diffDays < -1) return false;
        }
        if (datePreset === '30d') {
          const diffDays = (now.getTime() - new Date(row.sortDate).getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays > 30 || diffDays < -1) return false;
        }
      }

      // Amount filter
      const amt = Number(row.amount || 0);
      if (amountPreset === 'lt500' && amt >= 500) return false;
      if (amountPreset === '500to2000' && (amt < 500 || amt > 2000)) return false;
      if (amountPreset === 'gt2000' && amt <= 2000) return false;
      if (amountPreset === 'custom') {
        if (minAmt !== '' && amt < Number(minAmt)) return false;
        if (maxAmt !== '' && amt > Number(maxAmt)) return false;
      }

      // Status filter
      if (selectedStatus !== 'all') {
        if (String(row.statusLabel || '').toLowerCase() !== String(selectedStatus).toLowerCase()) {
          return false;
        }
      }

      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      if (sortBy === 'amount') {
        return (Number(a.amount || 0) - Number(b.amount || 0)) * mult;
      }
      if (sortBy === 'status') {
        return String(a.statusLabel || '').localeCompare(String(b.statusLabel || '')) * mult;
      }
      const da = a.sortDate ? new Date(a.sortDate).getTime() : 0;
      const db = b.sortDate ? new Date(b.sortDate).getTime() : 0;
      return (da - db) * mult;
    });

    return filtered;
  }, [rows, datePreset, exactDate, amountPreset, minAmt, maxAmt, selectedStatus, sortBy, sortDir]);

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-[68px] rounded-2xl bg-[#F5F7F8] border border-gray-200/70 animate-pulse" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return emptyState;
  }

  const renderCaret = (col, isActiveFilter) => {
    const active = openColFilter === col || isActiveFilter;
    if (sortBy === col && sortDir === 'asc') {
      return <CaretUpIcon weight="fill" className={`w-3 h-3 ${active ? 'text-emerald-600' : 'text-gray-500'}`} />;
    }
    return <CaretDownIcon weight="fill" className={`w-3 h-3 ${active ? 'text-emerald-600' : 'text-gray-400'}`} />;
  };

  return (
    <div className="overflow-visible">
      {/* Transparent Column Header Row — NO arrows on Project / Client, dropdown filter menus on Date / Amount / Status */}
      <div className="hidden md:grid md:grid-cols-[28px_minmax(190px,1.5fr)_minmax(150px,1.15fr)_140px_110px_142px_48px] items-center gap-4 px-5 pb-3 text-[12px] font-medium text-gray-500 select-none">
        <span />
        <span className="text-left">Project</span>
        <span className="text-left">{counterpartyHeader}</span>

        {/* Date Dropdown Filter (with date selector) */}
        <div className="relative" data-col-filter>
          <button
            type="button"
            onClick={() => setOpenColFilter((c) => (c === 'date' ? null : 'date'))}
            className={`inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              hasDateFilter || openColFilter === 'date' ? 'text-emerald-700 font-semibold' : 'hover:text-gray-900'
            }`}
          >
            Date {renderCaret('date', hasDateFilter)}
          </button>

          {openColFilter === 'date' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 top-full mt-2 w-60 rounded-2xl bg-white shadow-xl border border-gray-100 p-3 z-50 space-y-2.5 text-left"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-gray-400 uppercase tracking-wider px-1">
                <span>Filter by Date</span>
                {hasDateFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setDatePreset('all');
                      setExactDate('');
                    }}
                    className="text-emerald-600 hover:underline normal-case cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'all', label: 'All dates' },
                  { id: 'today', label: 'Today' },
                  { id: '7d', label: 'Last 7 days' },
                  { id: '30d', label: 'Last 30 days' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDatePreset(opt.id);
                      if (opt.id !== 'exact') setExactDate('');
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[12px] font-medium transition-colors cursor-pointer ${
                      datePreset === opt.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="pt-1 border-t border-gray-100 space-y-1">
                <label className="block text-[11px] font-medium text-gray-500 px-0.5">
                  Pick exact date
                </label>
                <input
                  type="date"
                  value={exactDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setExactDate(val);
                    setDatePreset(val ? 'exact' : 'all');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[12px] text-gray-800 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-1 border-t border-gray-100 flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSortBy('date');
                    setSortDir('desc');
                    setOpenColFilter(null);
                  }}
                  className={`flex-1 py-1.5 rounded-xl text-[11.5px] font-medium cursor-pointer ${
                    sortBy === 'date' && sortDir === 'desc'
                      ? 'bg-gray-900 text-white'
                      : 'bg-[#F5F7F8] text-gray-700 hover:bg-gray-200/70'
                  }`}
                >
                  Newest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortBy('date');
                    setSortDir('asc');
                    setOpenColFilter(null);
                  }}
                  className={`flex-1 py-1.5 rounded-xl text-[11.5px] font-medium cursor-pointer ${
                    sortBy === 'date' && sortDir === 'asc'
                      ? 'bg-gray-900 text-white'
                      : 'bg-[#F5F7F8] text-gray-700 hover:bg-gray-200/70'
                  }`}
                >
                  Oldest
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Amount Dropdown Filter */}
        <div className="relative" data-col-filter>
          <button
            type="button"
            onClick={() => setOpenColFilter((c) => (c === 'amount' ? null : 'amount'))}
            className={`inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              hasAmountFilter || openColFilter === 'amount' ? 'text-emerald-700 font-semibold' : 'hover:text-gray-900'
            }`}
          >
            Amount {renderCaret('amount', hasAmountFilter)}
          </button>

          {openColFilter === 'amount' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 top-full mt-2 w-56 rounded-2xl bg-white shadow-xl border border-gray-100 p-3 z-50 space-y-2.5 text-left"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-gray-400 uppercase tracking-wider px-1">
                <span>Filter by Amount</span>
                {hasAmountFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmountPreset('all');
                      setMinAmt('');
                      setMaxAmt('');
                    }}
                    className="text-emerald-600 hover:underline normal-case cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="space-y-1">
                {[
                  { id: 'all', label: 'Any amount' },
                  { id: 'lt500', label: 'Under $500' },
                  { id: '500to2000', label: '$500 – $2,000' },
                  { id: 'gt2000', label: 'Over $2,000' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAmountPreset(opt.id);
                      setMinAmt('');
                      setMaxAmt('');
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-[12px] font-medium transition-colors cursor-pointer ${
                      amountPreset === opt.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="pt-1 border-t border-gray-100 grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  placeholder="Min $"
                  value={minAmt}
                  onChange={(e) => {
                    setMinAmt(e.target.value);
                    setAmountPreset(e.target.value || maxAmt ? 'custom' : 'all');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[12px] text-gray-800 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  placeholder="Max $"
                  value={maxAmt}
                  onChange={(e) => {
                    setMaxAmt(e.target.value);
                    setAmountPreset(minAmt || e.target.value ? 'custom' : 'all');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[12px] text-gray-800 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-1 border-t border-gray-100 flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSortBy('amount');
                    setSortDir('desc');
                    setOpenColFilter(null);
                  }}
                  className={`flex-1 py-1.5 rounded-xl text-[11.5px] font-medium cursor-pointer ${
                    sortBy === 'amount' && sortDir === 'desc'
                      ? 'bg-gray-900 text-white'
                      : 'bg-[#F5F7F8] text-gray-700 hover:bg-gray-200/70'
                  }`}
                >
                  Highest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortBy('amount');
                    setSortDir('asc');
                    setOpenColFilter(null);
                  }}
                  className={`flex-1 py-1.5 rounded-xl text-[11.5px] font-medium cursor-pointer ${
                    sortBy === 'amount' && sortDir === 'asc'
                      ? 'bg-gray-900 text-white'
                      : 'bg-[#F5F7F8] text-gray-700 hover:bg-gray-200/70'
                  }`}
                >
                  Lowest
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Status Dropdown Filter */}
        <div className="relative flex md:justify-center" data-col-filter>
          <button
            type="button"
            onClick={() => setOpenColFilter((c) => (c === 'status' ? null : 'status'))}
            className={`inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              hasStatusFilter || openColFilter === 'status' ? 'text-emerald-700 font-semibold' : 'hover:text-gray-900'
            }`}
          >
            Status {renderCaret('status', hasStatusFilter)}
          </button>

          {openColFilter === 'status' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full mt-2 w-48 rounded-2xl bg-white shadow-xl border border-gray-100 p-2 z-50 space-y-1 text-left"
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedStatus('all');
                  setOpenColFilter(null);
                }}
                className={`w-full text-left px-3 py-1.5 rounded-xl text-[12px] font-medium cursor-pointer ${
                  selectedStatus === 'all'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700'
                }`}
              >
                All Statuses
              </button>
              {allStatuses.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setSelectedStatus(st);
                    setOpenColFilter(null);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-xl text-[12px] font-medium capitalize cursor-pointer ${
                    String(selectedStatus).toLowerCase() === String(st).toLowerCase()
                      ? 'bg-emerald-600 text-white'
                      : 'hover:bg-[#F5F7F8] text-gray-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end text-gray-400">
          {(hasAnyFilter || selectedIds.length > 0) && (
            <button
              type="button"
              onClick={() => {
                resetAllFilters();
                setSelectedIds([]);
              }}
              className="text-[11px] font-medium text-emerald-600 hover:underline cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Floating White Card Rows — NO colored container background */}
      {filteredAndSortedRows.length === 0 ? (
        <div className="rounded-2xl border border-gray-200/80 bg-white p-10 text-center space-y-2.5">
          <p className="text-[14.5px] font-medium text-gray-900">No matching items</p>
          <p className="text-[12.5px] text-gray-500">
            Adjust or clear your column filters to view all items.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-1 px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAndSortedRows.map((row) => {
            const isSelected = selectedIds.includes(row.id);
            const isMenuOpen = openRowMenuId === row.id;
            const statusKey = String(row.statusKey || row.statusLabel || '').toLowerCase();
            const statusClass =
              row.statusClass || DEFAULT_STATUS_STYLES[statusKey] || 'bg-gray-100 text-gray-700';

            return (
              <div
                key={row.id}
                onClick={() => row.href && router.push(row.href)}
                className={`relative bg-white rounded-2xl px-4 sm:px-5 py-3.5 transition-all cursor-pointer border ${
                  isMenuOpen ? 'z-30' : 'z-0'
                } ${
                  isSelected
                    ? 'border-emerald-300 shadow-sm'
                    : 'border-gray-200/80 hover:border-gray-300 hover:shadow-[0_6px_18px_rgba(15,23,42,0.05)]'
                }`}
              >
                <div className="flex flex-col md:grid md:grid-cols-[28px_minmax(190px,1.5fr)_minmax(150px,1.15fr)_140px_110px_142px_48px] md:items-center gap-3 md:gap-4">
                  {/* Selection Checkbox */}
                  <div className="hidden md:flex items-center">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onClick={(e) => toggleSelect(e, row.id)}
                      onChange={() => {}}
                      aria-label={`Select ${row.projectTitle}`}
                      className="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </div>

                  {/* Project Title */}
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-gray-900 truncate">{row.projectTitle}</p>
                    {row.projectSub && (
                      <p className="text-[11.5px] text-gray-400 truncate mt-0.5">{row.projectSub}</p>
                    )}
                  </div>

                  {/* Counterparty Avatar + Name */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    {row.counterpartyAvatar ? (
                      <img
                        src={row.counterpartyAvatar}
                        alt={row.counterpartyName}
                        className="w-9 h-9 rounded-full object-cover shrink-0 bg-gray-100"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 text-[13px] font-medium flex items-center justify-center shrink-0">
                        {(row.counterpartyName || 'U').charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-gray-800 truncate">
                        {row.counterpartyName}
                      </p>
                      {row.counterpartySub && (
                        <p className="text-[11px] text-gray-400 truncate">{row.counterpartySub}</p>
                      )}
                    </div>
                  </div>

                  {/* Date with blue calendar icon */}
                  <div className="flex items-center gap-2 text-[13px] text-gray-700 whitespace-nowrap">
                    <CalendarBlankIcon weight="fill" className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>{row.dateLabel || formatListDate(row.sortDate)}</span>
                  </div>

                  {/* Amount */}
                  <div className="text-[13.5px] font-medium text-gray-900 tabular-nums whitespace-nowrap">
                    {row.amountLabel || `$${Number(row.amount || 0).toLocaleString()}`}
                  </div>

                  {/* Status Pastel Pill */}
                  <div className="flex md:justify-center">
                    <span
                      className={`inline-flex items-center justify-center min-w-[116px] px-3.5 py-1.5 rounded-xl text-[12px] font-medium capitalize ${statusClass}`}
                    >
                      {row.statusLabel}
                    </span>
                  </div>

                  {/* Right ... Action Menu (no star icon) */}
                  <div className="flex items-center justify-end shrink-0" data-row-menu>
                    {Array.isArray(row.actions) && row.actions.length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenRowMenuId((prev) => (prev === row.id ? null : row.id));
                          }}
                          aria-label="Open row actions"
                          aria-expanded={isMenuOpen}
                          className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                            isMenuOpen
                              ? 'bg-blue-50 text-blue-600'
                              : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
                          }`}
                        >
                          <DotsThreeIcon weight="bold" className="w-5 h-5" />
                        </button>

                        {isMenuOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 top-full mt-2 w-48 rounded-2xl bg-white shadow-xl border border-gray-100 p-2 z-40 space-y-1.5"
                          >
                            {row.actions.map((act) => {
                              const Icon = act.icon;
                              const toneCls = ACTION_TONES[act.tone] || ACTION_TONES.neutral;
                              return (
                                <button
                                  key={act.label}
                                  type="button"
                                  onClick={() => {
                                    setOpenRowMenuId(null);
                                    if (act.onClick) act.onClick();
                                    else if (act.href) router.push(act.href);
                                  }}
                                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[12.5px] font-medium transition-colors cursor-pointer ${toneCls}`}
                                >
                                  {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                                  <span className="truncate">{act.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
