'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  ShieldCheck,
  Bell,
  Lock,
  Save,
  Loader2,
  Plus,
  X,
  ArrowLeft,
  Check,
  FileText,
} from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

export default function SettingsPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [activeTab, setActiveTab] = useState('account'); // 'account' | 'privacy'
  const [skillInput, setSkillInput] = useState('');

  const [form, setForm] = useState({
    name: '',
    title: '',
    bio: '',
    location: '',
    hourly_rate: '',
    experience_years: '',
    availability: 'Available',
    expected_hours: '20-30 hrs/week',
    portfolio_url: '',
    github_url: '',
    linkedin_url: '',
    skills: [],
    client_type: 'Individual',
    company_name: '',
    is_company_public: true,
    industry: '',
    website: '',
    company_description: '',
    communication_pref: 'Email & In-App Alerts',
  });

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const me = await api.auth.me();
        if (!active || !me) return;
        setUser(me);
        const p = me.profile || {};
        setForm({
          name: me.full_name || me.name || '',
          title: p.title || '',
          bio: p.bio || '',
          location: p.location || '',
          hourly_rate: p.hourly_rate != null ? String(p.hourly_rate) : '',
          experience_years: p.experience_years != null ? String(p.experience_years) : '',
          availability: p.availability || 'Available',
          expected_hours: p.expected_hours || '20-30 hrs/week',
          portfolio_url: p.portfolio_url || '',
          github_url: p.github_url || '',
          linkedin_url: p.linkedin_url || '',
          skills: Array.isArray(p.skills) ? p.skills : [],
          client_type: p.client_type || 'Individual',
          company_name: p.company_name || '',
          is_company_public: p.is_company_public !== false,
          industry: p.industry || '',
          website: p.website || '',
          company_description: p.company_description || '',
          communication_pref: p.communication_pref || 'Email & In-App Alerts',
        });
      } catch (err) {
        console.error('Failed to load settings:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const isClient = user?.role?.toLowerCase() === 'client';
  const backHref = isClient ? '/client/find-freelancers' : '/freelancer/find-projects';

  const handleAddSkill = (e) => {
    e.preventDefault();
    const s = skillInput.trim();
    if (!s) return;
    if (!form.skills.includes(s)) {
      setForm((prev) => ({ ...prev, skills: [...prev.skills, s] }));
    }
    setSkillInput('');
  };

  const handleRemoveSkill = (skill) => {
    setForm((prev) => ({
      ...prev,
      skills: prev.skills.filter((item) => item !== skill),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user?.id || saving) return;

    setSaving(true);
    setSavedBanner(false);
    try {
      const payload = isClient
        ? {
            name: form.name,
            location: form.location,
            client_type: form.client_type,
            company_name: form.client_type === 'Individual' ? null : form.company_name,
            is_company_public: form.is_company_public,
            industry: form.industry,
            website: form.website,
            company_description: form.company_description,
            communication_pref: form.communication_pref,
          }
        : {
            name: form.name,
            title: form.title,
            bio: form.bio,
            location: form.location,
            hourly_rate: form.hourly_rate,
            experience_years: form.experience_years,
            availability: form.availability,
            expected_hours: form.expected_hours,
            portfolio_url: form.portfolio_url,
            github_url: form.github_url,
            linkedin_url: form.linkedin_url,
            skills: form.skills,
            communication_pref: form.communication_pref,
          };

      await api.users.updateSettings(user.id, payload);
      setSavedBanner(true);
      toast.success('Settings saved to your profile!');
      setTimeout(() => setSavedBanner(false), 3000);
    } catch (err) {
      toast.error(err.message || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-20 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-sm font-medium text-gray-500">Loading your settings...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-12 space-y-6">
      {/* Header (client routes show the title in the top navbar) */}
      {!isClient && (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-emerald-600 transition-colors mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Workspace
          </Link>
          <h1 className="text-2xl sm:text-3xl font-medium text-gray-900 tracking-tight">
            Account Settings
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1">
            Manage your public profile details, visibility preferences, and alerts
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {!isClient && (
            <Link
              href="/freelancer/applications"
              className="px-4 py-2.5 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-800 rounded-xl text-xs font-medium transition-colors inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-600" />
              My Applications
            </Link>
          )}
          <Link
            href={`/${isClient ? 'client' : 'freelancer'}/profile`}
            className="px-4 py-2.5 bg-white border border-gray-200/80 hover:border-gray-300 text-gray-700 rounded-xl text-xs font-medium transition-colors"
          >
            View Profile
          </Link>
        </div>
      </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Card */}
        <div className="lg:col-span-3 bg-white border border-gray-200/80 rounded-2xl p-3 space-y-1">
          {[
            { id: 'account', label: 'Account & Profile', icon: User },
            { id: 'privacy', label: 'Privacy & Alerts', icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-gray-600 hover:bg-[#F5F7F8]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {tab.label}
              </button>
            );
          })}
          {isClient && (
            <Link
              href="/client/profile"
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2.5 text-gray-600 hover:bg-[#F5F7F8] transition-colors"
            >
              <User className="w-4 h-4 shrink-0" />
              View Profile
            </Link>
          )}
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-9">
          <form
            onSubmit={handleSave}
            className="bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <AnimatePresence mode="wait">
              {activeTab === 'account' ? (
                <motion.div
                  key="account-tab"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between border-b border-gray-100 pb-4">
                    <div>
                      <h2 className="text-base font-medium text-gray-900">
                        Account & Public Profile
                      </h2>
                      <p className="text-xs text-gray-400 font-medium mt-0.5">
                        Signed in as {user?.email}
                      </p>
                    </div>
                    {user?.is_verified && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" /> Verified
                      </span>
                    )}
                  </div>

                  {/* Common Name & Location */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1.5">
                        Display Name
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1.5">
                        Location
                      </label>
                      <input
                        type="text"
                        value={form.location}
                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                        placeholder="e.g. Bengaluru, India or Remote"
                        className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                      />
                    </div>
                  </div>

                  {isClient ? (
                    /* Client Fields */
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Client Type
                          </label>
                          <select
                            value={form.client_type}
                            onChange={(e) => setForm({ ...form, client_type: e.target.value })}
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          >
                            {[
                              'Individual',
                              'Startup',
                              'Small Business',
                              'Company/Organization',
                              'Agency',
                            ].map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>

                        {form.client_type !== 'Individual' && (
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1.5">
                              Company Name
                            </label>
                            <input
                              type="text"
                              value={form.company_name}
                              onChange={(e) =>
                                setForm({ ...form, company_name: e.target.value })
                              }
                              placeholder="e.g. Acme Ventures"
                              className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Industry
                          </label>
                          <input
                            type="text"
                            value={form.industry}
                            onChange={(e) => setForm({ ...form, industry: e.target.value })}
                            placeholder="e.g. Artificial Intelligence"
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Website
                          </label>
                          <input
                            type="text"
                            value={form.website}
                            onChange={(e) => setForm({ ...form, website: e.target.value })}
                            placeholder="https://example.com"
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1.5">
                          About / Company Description
                        </label>
                        <textarea
                          rows={4}
                          value={form.company_description}
                          onChange={(e) =>
                            setForm({ ...form, company_description: e.target.value })
                          }
                          className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl p-3.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all leading-relaxed"
                        />
                      </div>
                    </>
                  ) : (
                    /* Freelancer Fields */
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Professional Title
                          </label>
                          <input
                            type="text"
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            placeholder="e.g. UI Designer / Full-Stack Engineer"
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Hourly Rate ($/hr)
                          </label>
                          <input
                            type="number"
                            value={form.hourly_rate}
                            onChange={(e) => setForm({ ...form, hourly_rate: e.target.value })}
                            placeholder="50"
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Years of Experience
                          </label>
                          <input
                            type="number"
                            value={form.experience_years}
                            onChange={(e) =>
                              setForm({ ...form, experience_years: e.target.value })
                            }
                            placeholder="3"
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Availability
                          </label>
                          <select
                            value={form.availability}
                            onChange={(e) => setForm({ ...form, availability: e.target.value })}
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          >
                            <option value="Available">Available</option>
                            <option value="Full-time">Full-time</option>
                            <option value="Part-time">Part-time</option>
                            <option value="As needed">As needed</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Weekly Capacity
                          </label>
                          <select
                            value={form.expected_hours}
                            onChange={(e) => setForm({ ...form, expected_hours: e.target.value })}
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          >
                            <option value="10-20 hrs/week">10-20 hrs/week</option>
                            <option value="20-30 hrs/week">20-30 hrs/week</option>
                            <option value="30+ hrs/week">30+ hrs/week</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1.5">
                          Bio Summary
                        </label>
                        <textarea
                          rows={4}
                          value={form.bio}
                          onChange={(e) => setForm({ ...form, bio: e.target.value })}
                          placeholder="Highlight your expertise, core deliverables, and tools..."
                          className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl p-3.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all leading-relaxed"
                        />
                      </div>

                      {/* Skills Tag Editor */}
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-2">
                          Skills
                        </label>
                        <div className="flex flex-wrap gap-2 mb-3">
                          {form.skills.map((skill) => (
                            <span
                              key={skill}
                              className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-medium rounded-full"
                            >
                              {skill}
                              <button
                                type="button"
                                onClick={() => handleRemoveSkill(skill)}
                                className="hover:text-emerald-950 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={skillInput}
                            onChange={(e) => setSkillInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddSkill(e);
                              }
                            }}
                            placeholder="Add a skill (e.g. Figma, Next.js)..."
                            className="flex-1 bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2 text-xs font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                          <button
                            type="button"
                            onClick={handleAddSkill}
                            className="px-4 py-2 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add
                          </button>
                        </div>
                      </div>

                      {/* External URLs */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            Portfolio URL
                          </label>
                          <input
                            type="text"
                            value={form.portfolio_url}
                            onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })}
                            placeholder="https://..."
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            GitHub URL
                          </label>
                          <input
                            type="text"
                            value={form.github_url}
                            onChange={(e) => setForm({ ...form, github_url: e.target.value })}
                            placeholder="https://github.com/..."
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1.5">
                            LinkedIn URL
                          </label>
                          <input
                            type="text"
                            value={form.linkedin_url}
                            onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
                            placeholder="https://linkedin.com/in/..."
                            className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="privacy-tab"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="space-y-6"
                >
                  <div className="border-b border-gray-100 pb-4">
                    <h2 className="text-base font-medium text-gray-900">
                      Privacy & Notification Preferences
                    </h2>
                    <p className="text-xs text-gray-400 font-medium mt-0.5">
                      Control company visibility and how platform updates reach you
                    </p>
                  </div>

                  {isClient && form.client_type !== 'Individual' && (
                    <label className="flex items-start gap-3 p-4 bg-[#F5F7F8] rounded-2xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!form.is_company_public}
                        onChange={(e) =>
                          setForm({ ...form, is_company_public: !e.target.checked })
                        }
                        className="mt-0.5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-gray-900 block">
                          Keep company name confidential on public job listings
                        </span>
                        <span className="text-xs text-gray-500 mt-0.5 block">
                          Your company name remains stored safely in private verification records and will never be exposed in public APIs or job cards.
                        </span>
                      </div>
                    </label>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                      Preferred Communication & Alert Channel
                    </label>
                    <select
                      value={form.communication_pref}
                      onChange={(e) =>
                        setForm({ ...form, communication_pref: e.target.value })
                      }
                      className="w-full bg-[#F5F7F8] focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-gray-900 outline-none border border-transparent focus:border-emerald-500 transition-all"
                    >
                      <option value="Email & In-App Alerts">Email & In-App Alerts</option>
                      <option value="In-App Only">In-App Only</option>
                      <option value="Important Updates Only">Important Updates Only</option>
                    </select>
                  </div>

                  <div className="p-4 bg-[#F5F7F8] rounded-2xl flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Bell className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-gray-900">
                          Manage Live Notifications
                        </p>
                        <p className="text-[11px] text-gray-500">
                          Review proposal responses, escrow milestones, and invites.
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/${isClient ? 'client' : 'freelancer'}/notifications`}
                      className="px-3.5 py-2 bg-white border border-gray-200/80 rounded-xl text-xs font-medium text-gray-700 hover:text-emerald-700 shrink-0"
                    >
                      Open Inbox
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Save Footer */}
            <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
              {savedBanner ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <Check className="w-4 h-4" /> Changes saved to database
                </span>
              ) : (
                <span className="text-xs text-gray-400 font-medium">
                  All updates persist to your PostgreSQL profile
                </span>
              )}

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" /> Save Changes
                  </>
                )}
              </motion.button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
