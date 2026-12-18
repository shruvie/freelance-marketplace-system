'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Lock, Building2, Clock, Briefcase, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

const CATEGORIES = [
  'Full-Stack Web',
  'AI / ML Engineering',
  'UI/UX Design',
  'Mobile Development',
  'Data Engineering',
  'DevOps & Cloud',
  'Security & FinTech',
];

const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Expert'];
const DURATIONS = [
  'Less than 1 month',
  '1 to 3 months',
  '3 to 5 months',
  '3 to 6 months',
  '6+ months',
];

export default function PostProjectModal({ open, onClose, user, onCreated }) {
  const [submitting, setSubmitting] = useState(false);
  const [skillInput, setSkillInput] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'AI / ML Engineering',
    budgetType: 'fixed',
    budget: '',
    hourlyMin: '',
    hourlyMax: '',
    experienceLevel: 'Intermediate',
    estimatedDuration: '1 to 3 months',
    skills: ['Python', 'FastAPI'],
    description: '',
    isCompanyConfidential: false,
  });

  const addSkill = (e) => {
    if (e) e.preventDefault();
    const cleaned = skillInput.trim();
    if (!cleaned) return;
    if (!form.skills.includes(cleaned)) {
      setForm(prev => ({ ...prev, skills: [...prev.skills, cleaned] }));
    }
    setSkillInput('');
  };

  const removeSkill = (skill) => {
    setForm(prev => ({ ...prev, skills: prev.skills.filter(s => s !== skill) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?.id) {
      toast.error('Please wait for session verification');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.projects.create({
        client_id: user.id,
        title: form.title,
        category: form.category,
        description: form.description,
        budget_type: form.budgetType,
        budget: form.budgetType === 'fixed' ? parseFloat(form.budget) : parseFloat(form.hourlyMax || form.hourlyMin || 50),
        hourly_min: form.budgetType === 'hourly' && form.hourlyMin ? parseFloat(form.hourlyMin) : null,
        hourly_max: form.budgetType === 'hourly' && form.hourlyMax ? parseFloat(form.hourlyMax) : null,
        experience_level: form.experienceLevel,
        estimated_duration: form.estimatedDuration,
        skills: form.skills,
        is_company_confidential: form.isCompanyConfidential,
      });

      toast.success('Project published live to marketplace!');
      setForm({
        title: '',
        category: 'AI / ML Engineering',
        budgetType: 'fixed',
        budget: '',
        hourlyMin: '',
        hourlyMax: '',
        experienceLevel: 'Intermediate',
        estimatedDuration: '1 to 3 months',
        skills: ['Python', 'FastAPI'],
        description: '',
        isCompanyConfidential: false,
      });
      if (onCreated) onCreated(created);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Failed to publish project');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/25 backdrop-blur-[2px] z-50"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 right-0 h-full w-full max-w-xl bg-white border-l border-gray-200/80 z-50 flex flex-col"
          >
            <div className="px-6 py-5 border-b border-gray-200/80 flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-medium text-gray-900">Publish New Project</h2>
                <p className="text-[13px] text-gray-500 mt-0.5">
                  Visible immediately to verified freelancers and Marketplace AI.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full border border-gray-200/80 flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-[#F5F7F8] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">Project Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Autonomous Multi-Agent Customer Support Pipeline"
                  className="w-full px-4 py-2.5 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[13px] font-medium text-gray-700 mb-1.5">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-4 py-2.5 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[14px] text-gray-900 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-gray-700 mb-1.5">Experience Level</label>
                  <select
                    value={form.experienceLevel}
                    onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
                    className="w-full px-4 py-2.5 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[14px] text-gray-900 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                  >
                    {EXPERIENCE_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>{lvl}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">Budget Structure</label>
                <div className="grid grid-cols-2 gap-2.5 mb-3">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, budgetType: 'fixed' })}
                    className={`py-2.5 px-4 rounded-xl border text-[13px] font-medium transition-colors flex items-center justify-center gap-2 ${
                      form.budgetType === 'fixed'
                        ? 'border-emerald-600 bg-emerald-50/60 text-emerald-700'
                        : 'border-gray-200/80 bg-[#F5F7F8] text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    Fixed Price
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, budgetType: 'hourly' })}
                    className={`py-2.5 px-4 rounded-xl border text-[13px] font-medium transition-colors flex items-center justify-center gap-2 ${
                      form.budgetType === 'hourly'
                        ? 'border-emerald-600 bg-emerald-50/60 text-emerald-700'
                        : 'border-gray-200/80 bg-[#F5F7F8] text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Hourly Rate Range
                  </button>
                </div>

                {form.budgetType === 'fixed' ? (
                  <input
                    type="number"
                    min="50"
                    step="10"
                    required
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                    placeholder="Fixed budget in USD (e.g., 3500)"
                    className="w-full px-4 py-2.5 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      min="10"
                      required
                      value={form.hourlyMin}
                      onChange={(e) => setForm({ ...form, hourlyMin: e.target.value })}
                      placeholder="Min $/hr (e.g., 45)"
                      className="w-full px-4 py-2.5 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                    />
                    <input
                      type="number"
                      min="15"
                      required
                      value={form.hourlyMax}
                      onChange={(e) => setForm({ ...form, hourlyMax: e.target.value })}
                      placeholder="Max $/hr (e.g., 90)"
                      className="w-full px-4 py-2.5 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">Estimated Duration</label>
                <select
                  value={form.estimatedDuration}
                  onChange={(e) => setForm({ ...form, estimatedDuration: e.target.value })}
                  className="w-full px-4 py-2.5 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[14px] text-gray-900 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                >
                  {DURATIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">Required Skills</label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSkill();
                      }
                    }}
                    placeholder="Add skill (press Enter)..."
                    className="flex-1 px-4 py-2 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[13px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={addSkill}
                    className="px-3.5 py-2 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[13px] font-medium text-gray-700 hover:bg-gray-100 transition-colors"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {form.skills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50/70 border border-emerald-200/60 text-emerald-700 text-[12px] font-medium"
                    >
                      {skill}
                      <button type="button" onClick={() => removeSkill(skill)} className="hover:text-emerald-950">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">Scope & Deliverables</label>
                <textarea
                  rows={5}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe technical architecture, key deliverables, timeline expectations, and acceptance criteria..."
                  className="w-full px-4 py-3 bg-[#F5F7F8] border border-gray-200/80 rounded-xl text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors resize-none"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  {form.isCompanyConfidential ? (
                    <Lock className="w-4 h-4 text-gray-700 mt-0.5 shrink-0" />
                  ) : (
                    <Building2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <p className="text-[13px] font-medium text-gray-900">Confidential Company Identity</p>
                    <p className="text-[12px] text-gray-500 mt-0.5">
                      Hide company name on public listings for this project and show your public display name only.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setForm(prev => ({ ...prev, isCompanyConfidential: !prev.isCompanyConfidential }))}
                  className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
                    form.isCompanyConfidential ? 'bg-emerald-600' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                      form.isCompanyConfidential ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-3 border-t border-gray-200/80 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-full border border-gray-200/80 text-[13px] font-medium text-gray-600 hover:bg-[#F5F7F8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {submitting ? 'Publishing...' : 'Publish Live Project'}
                </button>
              </div>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
