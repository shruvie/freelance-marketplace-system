'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, Briefcase, Clock, CheckCircle, XCircle, Loader2, ArrowUpRight, MessageSquare, FileText, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';

export default function FreelancerApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');

  useEffect(() => {
    async function loadApplications() {
      setLoading(true);
      try {
        const me = await api.auth.me().catch(() => null);
        const data = await api.proposals.getAll(me?.id || null);
        setApplications(data || []);
      } catch (err) {
        console.error('Failed to fetch applications:', err);
        setApplications([]);
      } finally {
        setLoading(false);
      }
    }
    loadApplications();
  }, []);

  const filteredApps = applications.filter((app) => {
    const matchesSearch =
      (app.projectTitle && app.projectTitle.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (app.clientName && app.clientName.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = filterStatus === 'All' ? true : app.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'Accepted':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
      case 'Shortlisted':
        return 'bg-blue-50 text-blue-700 border-blue-200/80';
      case 'Rejected':
        return 'bg-red-50 text-red-700 border-red-200/80';
      case 'In Review':
        return 'bg-amber-50 text-amber-700 border-amber-200/80';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Accepted':
        return <CheckCircle className="w-3.5 h-3.5 mr-1" />;
      case 'Shortlisted':
        return <Sparkles className="w-3.5 h-3.5 mr-1" />;
      case 'Rejected':
        return <XCircle className="w-3.5 h-3.5 mr-1" />;
      case 'In Review':
        return <Clock className="w-3.5 h-3.5 mr-1" />;
      default:
        return null;
    }
  };

  return (
    <div className="max-w-5xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-medium text-gray-900 tracking-tight">My Applications</h1>
          <p className="text-sm text-gray-500 mt-1 font-medium">
            Track live status of your submitted project proposals
          </p>
        </div>
        <Link
          href="/freelancer/find-projects"
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors"
        >
          Find More Projects
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200/80 overflow-hidden">
        {/* Toolbar */}
        <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row gap-4 items-center justify-between bg-[#FAFAFB]">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search applications..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200/80 rounded-xl text-sm font-medium focus:outline-none focus:border-emerald-500 transition-all"
            />
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-white border border-gray-200/80 rounded-xl px-4 py-2 text-sm font-medium focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="In Review">In Review</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>

        {/* Applications List */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm font-medium text-gray-500">Loading submitted proposals...</p>
          </div>
        ) : filteredApps.length === 0 ? (
          <div className="p-12 text-center">
            <Briefcase className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-medium text-gray-900 mb-1">No applications yet</h3>
            <p className="text-sm text-gray-500 mb-4 font-medium">
              Browse open projects and submit your first proposal!
            </p>
            <Link
              href="/freelancer/find-projects"
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors inline-block"
            >
              Browse Open Projects
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredApps.map((app) => (
              <motion.div
                key={app.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-6 hover:bg-[#FAFAFB] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Link
                      href={`/projects/${app.projectId}`}
                      className="font-medium text-emerald-700 hover:underline text-base inline-flex items-center gap-1"
                    >
                      {app.projectTitle}
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(
                        app.status
                      )}`}
                    >
                      {getStatusIcon(app.status)}
                      {app.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-gray-500">
                    <span>
                      Client: <span className="text-gray-700">{app.clientName}</span>
                    </span>
                    <span>Applied: {app.appliedDate}</span>
                    <span>Delivery: {app.delivery || '1 to 2 weeks'}</span>
                  </div>
                  {app.coverLetter && (
                    <p className="text-xs text-gray-500 italic line-clamp-1 mt-1">
                      &ldquo;{app.coverLetter}&rdquo;
                    </p>
                  )}
                  {app.status === 'Shortlisted' && !app.contractId && (
                    <p className="text-[11px] font-medium text-blue-700 bg-blue-50/70 border border-blue-200/70 inline-block px-2.5 py-1 rounded-lg mt-1">
                      Shortlisted — pre-contract discussion open (not hired yet until mutual contract acceptance)
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5 border-t md:border-t-0 pt-3 md:pt-0 shrink-0">
                  <div className="text-right mr-2">
                    <div className="text-base font-medium text-gray-900">${app.bidAmount}</div>
                    <div className="text-xs text-gray-400 font-medium">{app.type || 'Fixed'} Price</div>
                  </div>
                  {(app.isShortlisted || app.status === 'Shortlisted' || app.offerId || app.contractId) && (
                    <Link
                      href={`/freelancer/projects/${app.projectId}/discussion?proposal_id=${app.id}`}
                      className="inline-flex items-center gap-1 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-medium transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Discussion
                    </Link>
                  )}
                  {app.offerId && (
                    <Link
                      href={`/freelancer/projects/${app.projectId}/offers?offer_id=${app.offerId}&proposal_id=${app.id}`}
                      className="inline-flex items-center gap-1 px-3.5 py-2 border border-gray-200 hover:bg-gray-50 text-gray-800 rounded-xl text-xs font-medium transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" /> Offer
                    </Link>
                  )}
                  {app.contractId && (
                    <Link
                      href={
                        app.contractStatus === 'pending_acceptance' || app.contractStatus === 'revision_requested'
                          ? `/freelancer/contracts/${app.contractId}/review`
                          : `/freelancer/contracts/${app.contractId}`
                      }
                      className="inline-flex items-center gap-1 px-3.5 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-xs font-medium transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {app.contractStatus === 'pending_acceptance' ? 'Review Contract' : 'Contract'}
                    </Link>
                  )}
                  <Link
                    href={`/projects/${app.projectId}`}
                    className="px-3.5 py-2 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 rounded-xl text-xs font-medium transition-colors"
                  >
                    View Project
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
