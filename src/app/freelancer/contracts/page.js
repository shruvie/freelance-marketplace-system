'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  FileText,
  Loader2,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { api } from '@/lib/api';
import StatusBadge from '@/components/workflow/StatusBadge';
import toast from 'react-hot-toast';

export default function FreelancerContracts() {
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.contracts.listMine();
      setContracts(Array.isArray(list) ? list : []);
    } catch (err) {
      if (err?.message !== 'Not authenticated') {
        toast.error(err.message || 'Failed to load contracts');
      }
      setContracts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-medium text-gray-900 tracking-tight">My Contracts</h1>
          <p className="text-sm text-gray-500 mt-1 font-medium">
            Review contract drafts, submit milestone deliverables, and confirm external payment records
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/freelancer/applications"
            className="px-4 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
          >
            My Applications
          </Link>
          <Link
            href="/freelancer/find-projects"
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors shadow-xs"
          >
            Explore More Jobs
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm font-medium text-gray-500">Loading your contracts...</p>
        </div>
      ) : contracts.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-gray-200/80 text-center space-y-3">
          <FileText className="w-10 h-10 text-gray-300 mx-auto" />
          <h3 className="text-base font-medium text-gray-900">No contracts yet</h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Once you and a client agree on structured terms and generate a contract draft, it will appear here for review, mutual acceptance, and milestone execution.
          </p>
          <Link
            href="/freelancer/applications"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
          >
            Check Applications &amp; Offers
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {contracts.map((c, idx) => {
            const totalMs = c.milestoneCount || 0;
            const doneMs = c.completedMilestoneCount || 0;
            const progress = totalMs > 0 ? Math.round((doneMs / totalMs) * 100) : 0;
            const needsAction =
              c.status === 'pending_acceptance' || c.status === 'revision_requested';

            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={c.status} />
                      <span className="text-xs text-gray-500">Contract #{c.id} · v{c.latestVersionNumber}</span>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900">{c.projectTitle}</h3>
                    <p className="text-xs text-gray-500 font-medium flex flex-wrap items-center gap-3">
                      <span>Client: {c.client?.name || 'Client'}</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {c.startDate
                          ? `Start ${new Date(c.startDate).toLocaleDateString()}`
                          : 'Awaiting mutual activation'}
                      </span>
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-lg font-medium text-gray-900">
                      {c.currency || 'USD'} {Number(c.agreedPrice || 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-500 font-medium">
                      Confirmed paid: {c.currency || 'USD'} {Number(c.confirmedValue || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-gray-500 font-medium mb-1.5">
                    <span>
                      Milestones: {doneMs} of {totalMs} approved/completed
                    </span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 text-xs font-medium">
                  <div className="flex items-center gap-2 text-gray-600">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    {needsAction ? (
                      <span>
                        Client accepted: {c.clientAccepted ? 'Yes' : 'Pending'} · Your acceptance:{' '}
                        {c.freelancerAccepted ? 'Recorded' : 'Required'}
                      </span>
                    ) : (
                      <span>Active contractual workspace &amp; external payment ledger</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/freelancer/projects/${c.projectId}/discussion`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-gray-200 hover:bg-gray-50 rounded-xl text-gray-700"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Discussion
                    </Link>
                    <Link
                      href={`/freelancer/contracts/${c.id}/review`}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-colors ${
                        needsAction && !c.freelancerAccepted
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'border border-gray-200 hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      {needsAction && !c.freelancerAccepted ? 'Review & Accept Contract' : 'View Agreement'}
                    </Link>
                    <Link
                      href={`/freelancer/contracts/${c.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded-xl transition-colors"
                    >
                      Open Workspace <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
