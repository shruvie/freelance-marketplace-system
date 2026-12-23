'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X, Plus, ChevronDown, Search, MapPin, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { SKILL_KEYWORDS } from '@/lib/talentKeywords';
import { minYearsForLevel } from '@/lib/suitability';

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
const DURATIONS = ['Less than 1 month', '1 to 3 months', '3 to 6 months', '6+ months'];
const MAX_WORDS = 1000;
const TOTAL_STEPS = 4;

const INPUT =
  'w-full h-9 px-3 bg-white border border-gray-300 rounded-md text-[13px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 transition';

const countWords = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function StepHeader({ step, title, sub }) {
  return (
    <div className="mb-5">
      <h2 className="flex items-baseline gap-2.5 text-[18px] font-medium text-gray-900">
        <span className="text-[13px] font-medium text-gray-400 tabular-nums">
          {step}/{TOTAL_STEPS}
        </span>
        {title}
      </h2>
      <p className="text-[13px] text-gray-500 mt-1">{sub}</p>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <label className="text-[13px] font-medium text-gray-800">{label}</label>
        {hint && <span className="text-[11.5px] text-gray-400">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function SelectInput({ value, onChange, options }) {
  return (
    <div className="relative">
      <select value={value} onChange={onChange} className={`${INPUT} appearance-none pr-10 cursor-pointer`}>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
      <ChevronDown className="w-4 h-4 text-gray-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
}

function MoneyInput({ value, onChange, placeholder, suffix, min }) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-gray-500 pointer-events-none">$</span>
      <input
        type="number"
        min={min}
        required
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`${INPUT} pl-6 pr-12`}
      />
      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[12.5px] text-gray-400 pointer-events-none">{suffix}</span>
    </div>
  );
}

export default function NewProjectPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [skillInput, setSkillInput] = useState('');
  const [form, setForm] = useState({
    title: '',
    location: '',
    category: 'AI / ML Engineering',
    skills: [],
    mandatorySkills: [],
    description: '',
    hiringMultiple: false,
    estimatedDuration: '1 to 3 months',
    experienceLevel: 'Intermediate',
    budgetType: 'fixed',
    budget: '',
    hourlyMin: '',
    hourlyMax: '',
    showClientDetails: true,
  });

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    (async () => {
      try {
        const me = await api.auth.me();
        setUser(me);
        const ws = await api.clients.getWorkspace(me.id).catch(() => null);
        setWorkspace(ws);
      } catch (_) {
        // AuthGuard handles signed-out users
      }
    })();
  }, []);

  const skillSuggestions = useMemo(() => {
    const q = skillInput.trim().toLowerCase();
    if (!q) return [];
    return SKILL_KEYWORDS.filter((s) => s.toLowerCase().includes(q) && !form.skills.includes(s)).slice(0, 6);
  }, [skillInput, form.skills]);

  const addSkill = (raw) => {
    const cleaned = (raw ?? skillInput).trim();
    if (!cleaned) return;
    if (!form.skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      // New skills start as mandatory; the client can click one to make it optional.
      set({ skills: [...form.skills, cleaned], mandatorySkills: [...form.mandatorySkills, cleaned] });
    }
    setSkillInput('');
  };
  const removeSkill = (skill) =>
    set({
      skills: form.skills.filter((s) => s !== skill),
      mandatorySkills: form.mandatorySkills.filter((s) => s !== skill),
    });
  const toggleMandatory = (skill) =>
    set({
      mandatorySkills: form.mandatorySkills.includes(skill)
        ? form.mandatorySkills.filter((s) => s !== skill)
        : [...form.mandatorySkills, skill],
    });

  const words = countWords(form.description);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?.id) {
      toast.error('Please wait for session verification');
      return;
    }
    if (form.skills.length === 0) {
      toast.error('Add at least one job skill');
      return;
    }
    if (words > MAX_WORDS) {
      toast.error(`Description is limited to ${MAX_WORDS} words`);
      return;
    }

    // Location and multi-hire have no DB columns yet, so they travel inside the description.
    const extras = [];
    if (form.location.trim()) extras.push(`Location: ${form.location.trim()}`);
    if (form.hiringMultiple) extras.push('Hiring multiple candidates');
    const description = extras.length
      ? `${form.description.trim()}\n\n${extras.join('\n')}`
      : form.description.trim();

    setSubmitting(true);
    try {
      await api.projects.create({
        client_id: user.id,
        title: form.title,
        category: form.category,
        description,
        budget_type: form.budgetType,
        budget:
          form.budgetType === 'fixed'
            ? parseFloat(form.budget)
            : parseFloat(form.hourlyMax || form.hourlyMin || 50),
        hourly_min: form.budgetType === 'hourly' && form.hourlyMin ? parseFloat(form.hourlyMin) : null,
        hourly_max: form.budgetType === 'hourly' && form.hourlyMax ? parseFloat(form.hourlyMax) : null,
        experience_level: form.experienceLevel,
        estimated_duration: form.estimatedDuration,
        skills: form.skills,
        mandatory_skills: form.mandatorySkills,
        is_company_confidential: !form.showClientDetails,
      });
      toast.success('Project posted!');
      router.push('/client/projects');
    } catch (err) {
      toast.error(err.message || 'Failed to post project');
    } finally {
      setSubmitting(false);
    }
  };

  const profile = workspace?.profile || {};
  const stats = workspace?.stats || {};
  const memberSince = profile.memberSince
    ? new Date(profile.memberSince).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : '—';
  const clientName = profile.companyName || profile.name || user?.name || 'Client';

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 pb-10">
      {/* Left: steps */}
      <div className="lg:col-span-8 space-y-12">
        {/* 1 */}
        <section>
          <StepHeader
            step={1}
            title="Let's start with a strong title"
            sub="A clear title helps your job post stand out to the right applicants."
          />
          <div className="space-y-5 max-w-md">
            <Field label="Write a title for your job post">
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => set({ title: e.target.value })}
                placeholder="e.g. Build a RAG chatbot for our support docs"
                className={INPUT}
              />
            </Field>

            <Field label="Where the job takes place">
              <div className="relative">
                <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => set({ location: e.target.value })}
                  placeholder="Remote, or a city like Bangalore, India"
                  className={`${INPUT} pl-9`}
                />
              </div>
              <div className="flex gap-2 mt-2">
                {['Remote', 'Hybrid', 'On-site'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => set({ location: opt })}
                    className={`h-7 px-3 rounded-md border text-[12px] font-medium transition ${
                      form.location === opt
                        ? 'border-gray-900 bg-gray-900 text-white'
                        : 'border-gray-300 text-gray-600 hover:border-gray-400'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Category">
              <SelectInput
                value={form.category}
                onChange={(e) => set({ category: e.target.value })}
                options={CATEGORIES}
              />
            </Field>

            <Field label="Job skills" hint={form.skills.length ? `${form.skills.length} added` : null}>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="Search a skill and press Enter"
                  className={`${INPUT} pl-9`}
                />
                {skillSuggestions.length > 0 && (
                  <ul className="absolute z-10 mt-1.5 w-full bg-white border border-gray-200 rounded-md shadow-lg py-1">
                    {skillSuggestions.map((s) => (
                      <li key={s}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            addSkill(s);
                          }}
                          className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                        >
                          <Plus className="w-3.5 h-3.5 text-gray-400" />
                          {s}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {form.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {form.skills.map((skill) => {
                    const mandatory = form.mandatorySkills.includes(skill);
                    return (
                    <span
                      key={skill}
                      className={`inline-flex items-center gap-1 pl-1.5 pr-1.5 h-7 rounded text-[12.5px] font-medium ${
                        mandatory ? 'bg-emerald-50 text-emerald-800' : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleMandatory(skill)}
                        aria-pressed={mandatory}
                        title={mandatory ? 'Mandatory: click to make optional' : 'Click to mark as mandatory'}
                        className="inline-flex items-center gap-1 pl-1"
                      >
                        {mandatory && <Check className="w-3 h-3 text-emerald-600" strokeWidth={3} />}
                        {skill}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSkill(skill)}
                        aria-label={`Remove ${skill}`}
                        className="w-4 h-4 rounded flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-200"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                    );
                  })}
                </div>
              )}
              {form.skills.length > 0 && (
                <p className="mt-2 text-[12px] text-gray-500">
                  Skills are mandatory by default; click one to make it optional. Only freelancers who list every mandatory skill can apply
                  {form.mandatorySkills.length ? ` (${form.mandatorySkills.length} mandatory)` : ''}.
                </p>
              )}
            </Field>
          </div>
        </section>

        {/* 2 */}
        <section>
          <StepHeader
            step={2}
            title="What are the main details of your job?"
            sub="A good description helps the right freelancers understand the work."
          />
          <div className="space-y-4">
            <Field label="Job description" hint={`${words}/${MAX_WORDS} words`}>
              <textarea
                rows={8}
                required
                value={form.description}
                onChange={(e) => set({ description: e.target.value })}
                placeholder="Write a short description of the job: what needs to be built, key deliverables and how you'll judge it done."
                className={`${INPUT} h-auto py-3 resize-y leading-relaxed ${words > MAX_WORDS ? 'border-red-400' : ''}`}
              />
            </Field>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.hiringMultiple}
                onChange={(e) => set({ hiringMultiple: e.target.checked })}
                className="peer sr-only"
              />
              <span className="w-5 h-5 rounded-md border border-gray-300 bg-white flex items-center justify-center peer-checked:bg-emerald-600 peer-checked:border-emerald-600 peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-600/15 transition">
                {form.hiringMultiple && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
              </span>
              <span className="text-[13.5px] font-medium text-gray-800">Hiring multiple candidates</span>
            </label>
          </div>
        </section>

        {/* 3 */}
        <section>
          <StepHeader
            step={3}
            title="Next, estimate the timeline and scope of your job"
            sub="This helps us recommend the right freelancers for what you need."
          />
          <div className="space-y-5 max-w-md">
            <Field label="Timeline">
              <SelectInput
                value={form.estimatedDuration}
                onChange={(e) => set({ estimatedDuration: e.target.value })}
                options={DURATIONS}
              />
            </Field>
            <Field label="Experience level">
              <div className="grid grid-cols-3 gap-2">
                {EXPERIENCE_LEVELS.map((lvl) => {
                  const active = form.experienceLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => set({ experienceLevel: lvl })}
                      className={`h-9 rounded-md border text-[13px] font-medium transition ${
                        active
                          ? 'border-emerald-600 ring-1 ring-emerald-600 text-emerald-700'
                          : 'border-gray-300 text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[12px] text-gray-500">
                {minYearsForLevel(form.experienceLevel) > 0
                  ? `Freelancers need ${minYearsForLevel(form.experienceLevel)}+ years of experience on their profile to apply.`
                  : 'Open to freelancers at any experience level.'}
              </p>
            </Field>
          </div>
        </section>

        {/* 4 */}
        <section>
          <StepHeader
            step={4}
            title="Finally, what's the project's price?"
            sub="Set a budget so freelancers know what to expect."
          />
          <div className="space-y-5 max-w-md">
            <div className="inline-grid grid-cols-2 p-1 bg-gray-100 rounded-md">
              {[
                { value: 'fixed', label: 'Fixed price' },
                { value: 'hourly', label: 'Hourly rate' },
              ].map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => set({ budgetType: value })}
                  className={`h-8 px-4 rounded text-[12.5px] font-medium transition ${
                    form.budgetType === value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {form.budgetType === 'fixed' ? (
              <Field label="Fixed price">
                <MoneyInput
                  min="50"
                  value={form.budget}
                  onChange={(e) => set({ budget: e.target.value })}
                  placeholder="3,500"
                  suffix="INR"
                />
              </Field>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Minimum rate">
                  <MoneyInput
                    min="10"
                    value={form.hourlyMin}
                    onChange={(e) => set({ hourlyMin: e.target.value })}
                    placeholder="45"
                    suffix="/hr"
                  />
                </Field>
                <Field label="Maximum rate">
                  <MoneyInput
                    min="15"
                    value={form.hourlyMax}
                    onChange={(e) => set({ hourlyMax: e.target.value })}
                    placeholder="90"
                    suffix="/hr"
                  />
                </Field>
              </div>
            )}
          </div>
        </section>

        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/client/projects"
            className="h-10 px-5 inline-flex items-center rounded-md border border-gray-300 text-[13.5px] font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="h-10 w-full max-w-sm rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[13.5px] font-medium transition-colors disabled:opacity-60"
          >
            {submitting ? 'Posting…' : 'Post project'}
          </button>
        </div>
      </div>

      {/* Right: client details */}
      <aside className="lg:col-span-4 lg:sticky lg:top-[92px] self-start">
        <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-[0_1px_3px_rgba(16,24,40,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-[15px] font-medium text-gray-900">Client details</h3>
              <p className="text-[12.5px] text-gray-500 mt-0.5">Showing these helps freelancers trust you.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.showClientDetails}
              aria-label="Show client details on the job post"
              onClick={() => set({ showClientDetails: !form.showClientDetails })}
              className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
                form.showClientDetails ? 'bg-emerald-600' : 'bg-gray-300'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  form.showClientDetails ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-100">
            <p className="text-[11.5px] text-gray-400 mb-3">
              {form.showClientDetails
                ? 'This info shows on the job description page.'
                : 'Your company name will be hidden; freelancers see your display name only.'}
            </p>

            <p className="text-[13px] font-medium text-gray-900">About the client</p>
            <p className="text-[12.5px] text-gray-500 mb-4">
              {form.showClientDetails ? clientName : 'Confidential client'}
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[13px] font-medium text-gray-900 truncate">{profile.location || '—'}</p>
                <p className="text-[11.5px] text-gray-400">Member since {memberSince}</p>
              </div>
              <div>
                <p className="text-[13px] font-medium text-gray-900">
                  ₹{Number(stats.totalSpent || 0).toLocaleString()} total spent
                </p>
                <p className="text-[11.5px] text-gray-400">
                  {stats.totalProjects || 0} {stats.totalProjects === 1 ? 'job' : 'jobs'} posted
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </form>
  );
}
