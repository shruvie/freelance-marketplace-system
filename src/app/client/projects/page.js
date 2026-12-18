'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import PostProjectModal from '@/components/PostProjectModal';
import EmptyProjectsState from '@/components/EmptyProjectsState';
import {
  Plus,
  Search,
  Lock,
  Building2,
  Clock,
  Briefcase,
  CheckCircle2,
  Archive,
  RotateCcw,
} from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_FILTERS = ['all', 'open', 'in_progress', 'completed', 'cancelled'];

export default function ClientProjectsPage() {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [postOpen, setPostOpen] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.auth.me();
      setUser(me);
      const ws = await api.clients.getWorkspace(me.id);
      setProjects(ws?.projects || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load projects');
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

  const handleStatusChange = async (projectId, nextStatus) => {
    if (!user?.id) return;
    setBusyId(projectId);
    try {
      await api.clients.updateProjectStatus(projectId, user.id, nextStatus);
      toast.success(`Project marked as ${nextStatus.replace('_', ' ')}`);
      await loadProjects();
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = projects.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200/80 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-medium text-gray-900">Your Posted Projects</h1>
          <p className="text-[13.5px] text-gray-500 mt-0.5">
            Create scopes, monitor freelancer proposal volume, and manage hiring lifecycles.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPostOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Post New Project
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium capitalize border transition-colors ${
                statusFilter === st
                  ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700'
                  : 'bg-white border-gray-200/80 text-gray-600 hover:bg-[#F5F7F8]'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter your projects..."
            className="w-full pl-9 pr-4 py-2 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        projects.length === 0 ? (
          <div className="bg-white border border-gray-200/80 rounded-2xl px-6">
            <EmptyProjectsState onPost={() => setPostOpen(true)} />
          </div>
        ) : (
          <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-3">
            <p className="text-[15px] font-medium text-gray-900">No projects match your current filter</p>
            <p className="text-[13px] text-gray-500">Try resetting your status filter or search query.</p>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {filtered.map((p, idx) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
              className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[17px] font-medium text-gray-900">{p.title}</h2>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[11.5px] font-medium capitalize ${
                      p.status === 'open'
                        ? 'bg-emerald-50 border-emerald-200/70 text-emerald-700'
                        : p.status === 'in_progress'
                        ? 'bg-amber-50 border-amber-200/70 text-amber-700'
                        : 'bg-[#F5F7F8] border-gray-200/80 text-gray-700'
                    }`}>
                      {p.status.replace('_', ' ')}
                    </span>
                    {p.client?.companyVisibility === 'confidential' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[11.5px] text-gray-600">
                        <Lock className="w-3 h-3" /> Confidential Listing
                      </span>
                    ) : (
                      p.client?.companyName && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[11.5px] text-gray-600">
                          <Building2 className="w-3 h-3 text-emerald-600" /> {p.client.companyName}
                        </span>
                      )
                    )}
                  </div>

                  <p className="text-[13.5px] text-gray-600 leading-relaxed">{p.description}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F7F8] text-[12px] text-gray-700">
                      <Briefcase className="w-3 h-3 text-gray-500" /> {p.category}
                    </span>
                    {p.experienceLevel && (
                      <span className="px-2.5 py-1 rounded-full bg-[#F5F7F8] text-[12px] text-gray-700">
                        {p.experienceLevel}
                      </span>
                    )}
                    {p.estimatedDuration && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F7F8] text-[12px] text-gray-700">
                        <Clock className="w-3 h-3 text-gray-500" /> {p.estimatedDuration}
                      </span>
                    )}
                    {(p.skills || []).map((skill) => (
                      <span key={skill} className="px-2.5 py-1 rounded-full bg-emerald-50/70 text-emerald-700 text-[12px]">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-between gap-3 shrink-0">
                  <div className="lg:text-right">
                    <p className="text-[18px] font-medium text-gray-900">
                      {p.budgetType === 'hourly' && p.hourlyMin && p.hourlyMax
                        ? `$${p.hourlyMin}–$${p.hourlyMax}/hr`
                        : `$${Number(p.budget || 0).toLocaleString()}`}
                    </p>
                    <p className="text-[12px] text-gray-500">
                      {p.proposalCount} proposal{p.proposalCount === 1 ? '' : 's'} received · {p.posted || 'Recently posted'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/client/proposals?project_id=${p.id}`}
                      className="px-3.5 py-1.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12.5px] font-medium text-gray-800 hover:bg-gray-100 transition-colors"
                    >
                      View Proposals ({p.proposalCount})
                    </Link>
                    {p.status !== 'completed' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleStatusChange(p.id, 'completed')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-[#F5F7F8]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Complete
                      </button>
                    )}
                    {p.status !== 'open' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleStatusChange(p.id, 'open')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-gray-700 hover:bg-[#F5F7F8]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Reopen
                      </button>
                    )}
                    {p.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleStatusChange(p.id, 'cancelled')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-gray-200/80 text-[12.5px] font-medium text-red-600 hover:bg-red-50"
                      >
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <PostProjectModal
        open={postOpen}
        onClose={() => setPostOpen(false)}
        user={user}
        onCreated={loadProjects}
      />
    </div>
  );
}
