'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { Flag, CheckCircle2, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ClientMilestonesPage() {
  const [user, setUser] = useState(null);
  const [milestones, setMilestones] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [form, setForm] = useState({ contractId: '', title: '', description: '', amount: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.auth.me();
      setUser(me);
      const ws = await api.clients.getWorkspace(me.id);
      setMilestones(ws?.milestones || []);
      setContracts(ws?.contracts || []);
      if (ws?.contracts?.length && !form.contractId) {
        setForm(prev => ({ ...prev, contractId: String(ws.contracts[0].id) }));
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load milestones');
    } finally {
      setLoading(false);
    }
  }, [form.contractId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!user?.id || !form.contractId) return;
    setBusyId('create');
    try {
      await api.clients.createMilestone({
        contract_id: parseInt(form.contractId, 10),
        client_id: user.id,
        title: form.title,
        description: form.description,
        amount: parseFloat(form.amount),
      });
      toast.success('Milestone added');
      setForm(prev => ({ ...prev, title: '', description: '', amount: '' }));
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to add milestone');
    } finally {
      setBusyId(null);
    }
  };

  const handleRelease = async (milestoneId) => {
    if (!user?.id) return;
    setBusyId(milestoneId);
    try {
      await api.clients.approveMilestone(milestoneId, user.id);
      toast.success('Milestone released & paid!');
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to approve milestone');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200/80 rounded-2xl p-6">
        <h1 className="text-[20px] font-medium text-gray-900">Milestones & Escrow</h1>
        <p className="text-[13.5px] text-gray-500 mt-0.5">
          Track deliverables across every active contract and release verified payouts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
            ))
          ) : milestones.length === 0 ? (
            <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center mx-auto">
                <Flag className="w-5 h-5 text-gray-500" />
              </div>
              <p className="text-[15px] font-medium text-gray-900">No milestones created yet</p>
              <p className="text-[13px] text-gray-500">
                Milestones are provisioned when proposals are accepted or added to an active contract.
              </p>
            </div>
          ) : (
            milestones.map((m, idx) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                className="bg-white border border-gray-200/80 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-[15.5px] font-medium text-gray-900">{m.title}</h2>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-medium capitalize ${
                      m.status === 'paid'
                        ? 'bg-emerald-50 border-emerald-200/70 text-emerald-700'
                        : 'bg-amber-50 border-amber-200/70 text-amber-700'
                    }`}>
                      {m.status}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-emerald-700 font-medium">
                    {m.projectTitle} · {m.freelancerName}
                  </p>
                  <p className="text-[13px] text-gray-600">{m.description}</p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-[17px] font-medium text-gray-900">${m.amount.toLocaleString()}</span>
                  {m.status !== 'paid' ? (
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() => handleRelease(m.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Release Payout
                    </button>
                  ) : (
                    <span className="text-[12px] text-gray-400">
                      {m.approvedAt ? `Paid ${new Date(m.approvedAt).toLocaleDateString()}` : 'Completed'}
                    </span>
                  )}
                </div>
              </motion.div>
            ))
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-gray-200/80 rounded-2xl p-6 h-fit space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" />
            <h2 className="text-[16px] font-medium text-gray-900">Add Contract Milestone</h2>
          </div>

          {contracts.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[12.5px] text-gray-600">
              No contracts available yet. Accept a freelancer proposal to add milestones.
            </div>
          ) : (
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className="block text-[12.5px] font-medium text-gray-700 mb-1">Contract</label>
                <select
                  value={form.contractId}
                  onChange={(e) => setForm(prev => ({ ...prev, contractId: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-900"
                >
                  {contracts.map((c) => (
                    <option key={c.id} value={c.id}>{c.projectTitle} — {c.freelancerName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Architecture Review"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-900"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-gray-700 mb-1">Amount (USD)</label>
                <input
                  type="number"
                  min="10"
                  step="10"
                  required
                  value={form.amount}
                  onChange={(e) => setForm(prev => ({ ...prev, amount: e.target.value }))}
                  placeholder="500"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-900"
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Deliverable details..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] text-gray-900 resize-none"
                />
              </div>
              <button
                type="submit"
                disabled={busyId === 'create'}
                className="w-full py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors"
              >
                {busyId === 'create' ? 'Saving...' : 'Create Milestone'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
