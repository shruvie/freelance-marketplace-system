'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  ArrowUpRight,
  CheckCircle2,
  FileSignature,
  Flag,
  Loader2,
  Plus,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import ContractViewModal from '@/components/workflow/ContractViewModal';
import { MilestonePaymentModal } from '@/components/workflow/ProjectContractMilestonesView';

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

const money = (v, currency = 'INR') =>
  `${currency === 'INR' ? '₹' : `${currency} `}${Number(v || 0).toLocaleString('en-IN')}`;

const initials = (name) =>
  String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

const inputCls =
  'w-full px-3 py-2 rounded-xl bg-[#F6F7F9] border border-transparent text-[13px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-emerald-500 transition-colors';

function Avatar({ src, name }) {
  return (
    <span className="w-9 h-9 rounded-full bg-gray-100 text-gray-600 text-[12px] font-semibold flex items-center justify-center overflow-hidden shrink-0">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="w-full h-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

function Row({ children }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 border-t border-gray-100 first:border-t-0">
      {children}
    </div>
  );
}

function Empty({ text }) {
  return <p className="text-[12.5px] text-gray-500 py-2">{text}</p>;
}

function PillButton({ onClick, disabled, busy, tone = 'primary', children, title }) {
  const tones = {
    primary: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    dark: 'bg-gray-900 hover:bg-gray-800 text-white',
    ghost: 'bg-[#F6F7F9] hover:bg-gray-200/70 text-gray-700',
  };
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled || busy}
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${tones[tone]}`}
    >
      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      {children}
    </button>
  );
}

/* ─── Create project ─────────────────────────────────────────────────────── */

function CreateProjectCard({ draft, user }) {
  const [form, setForm] = useState(() => ({
    title: draft?.title || '',
    description: draft?.description || '',
    category: CATEGORIES.includes(draft?.category) ? draft.category : CATEGORIES[0],
    budgetType: draft?.budgetType === 'hourly' ? 'hourly' : 'fixed',
    budget: draft?.budget ? String(draft.budget) : '',
    experienceLevel: EXPERIENCE_LEVELS.includes(draft?.experienceLevel) ? draft.experienceLevel : 'Intermediate',
    estimatedDuration: DURATIONS.includes(draft?.estimatedDuration) ? draft.estimatedDuration : '1 to 3 months',
    skills: Array.isArray(draft?.skills) ? draft.skills : [],
  }));
  const [skillInput, setSkillInput] = useState('');
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const addSkill = () => {
    const v = skillInput.trim().replace(/,$/, '');
    if (v && !form.skills.some((s) => s.toLowerCase() === v.toLowerCase())) set({ skills: [...form.skills, v] });
    setSkillInput('');
  };

  const handlePost = async () => {
    if (!user?.id || posting) return;
    if (!form.title.trim()) return toast.error('Add a project title');
    if (form.description.trim().length < 20) return toast.error('Add a little more detail to the description');
    if (!(Number(form.budget) > 0)) return toast.error('Enter a budget');
    if (form.skills.length === 0) return toast.error('Add at least one skill');
    setPosting(true);
    try {
      const created = await api.projects.create({
        client_id: user.id,
        title: form.title.trim(),
        category: form.category,
        description: form.description.trim(),
        budget_type: form.budgetType,
        budget: parseFloat(form.budget),
        hourly_min: null,
        hourly_max: form.budgetType === 'hourly' ? parseFloat(form.budget) : null,
        experience_level: form.experienceLevel,
        estimated_duration: form.estimatedDuration,
        skills: form.skills,
        mandatory_skills: [],
        is_company_confidential: false,
      });
      setPosted(created || { id: null });
      toast.success('Project posted!');
    } catch (err) {
      toast.error(err.message || 'Failed to post project');
    } finally {
      setPosting(false);
    }
  };

  if (posted) {
    return (
      <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50">
        <p className="flex items-center gap-2 text-[13px] font-medium text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          &ldquo;{form.title}&rdquo; is live
        </p>
        <Link
          href={posted.id ? `/client/projects/${posted.id}` : '/client/projects'}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-800 hover:underline"
        >
          View project <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-gray-200/80 p-4 space-y-3.5">
      <div className="flex items-center gap-2 text-[12px] font-medium text-gray-500">
        <Plus className="w-3.5 h-3.5" /> New project draft
      </div>
      <input
        value={form.title}
        onChange={(e) => set({ title: e.target.value })}
        placeholder="Project title"
        className={`${inputCls} text-[14px] font-medium`}
      />
      <textarea
        rows={5}
        value={form.description}
        onChange={(e) => set({ description: e.target.value })}
        placeholder="Describe the work"
        className={`${inputCls} resize-none leading-relaxed`}
      />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <label className="space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[11px] text-gray-500">Budget type</span>
          <div className="flex p-0.5 rounded-xl bg-[#F6F7F9]">
            {['fixed', 'hourly'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => set({ budgetType: t })}
                className={`flex-1 py-1.5 rounded-[10px] text-[12px] font-medium capitalize cursor-pointer transition-colors ${
                  form.budgetType === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </label>
        <label className="space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[11px] text-gray-500">{form.budgetType === 'hourly' ? 'Rate (₹/hr)' : 'Budget (₹)'}</span>
          <input
            type="number"
            min="1"
            value={form.budget}
            onChange={(e) => set({ budget: e.target.value })}
            placeholder="0"
            className={inputCls}
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-gray-500">Experience</span>
          <select
            value={form.experienceLevel}
            onChange={(e) => set({ experienceLevel: e.target.value })}
            className={`${inputCls} cursor-pointer`}
          >
            {EXPERIENCE_LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-gray-500">Duration</span>
          <select
            value={form.estimatedDuration}
            onChange={(e) => set({ estimatedDuration: e.target.value })}
            className={`${inputCls} cursor-pointer`}
          >
            {DURATIONS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-[11px] text-gray-500">Category</span>
        <select
          value={form.category}
          onChange={(e) => set({ category: e.target.value })}
          className={`${inputCls} cursor-pointer`}
        >
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <div className="space-y-1.5">
        <span className="text-[11px] text-gray-500">Skills</span>
        <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-[#F6F7F9]">
          {form.skills.map((sk) => (
            <span
              key={sk}
              className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full bg-white text-[12px] font-medium text-gray-700"
            >
              {sk}
              <button
                type="button"
                aria-label={`Remove ${sk}`}
                onClick={() => set({ skills: form.skills.filter((s) => s !== sk) })}
                className="text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <input
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addSkill();
              }
            }}
            onBlur={addSkill}
            placeholder={form.skills.length ? 'Add more…' : 'Type a skill and press Enter'}
            className="flex-1 min-w-[120px] bg-transparent px-1.5 py-1 text-[12.5px] focus:outline-none"
          />
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 pt-1">
        <Link
          href="/client/projects/new"
          className="px-3.5 py-1.5 rounded-full text-[12px] font-medium text-gray-600 hover:bg-gray-100"
        >
          Open full form
        </Link>
        <PillButton onClick={handlePost} busy={posting}>
          Post project
        </PillButton>
      </div>
    </div>
  );
}

/* ─── Workspace-backed cards ─────────────────────────────────────────────── */

function useClientWorkspace(user) {
  const [ws, setWs] = useState(null);
  const [loading, setLoading] = useState(true);
  const userId = user?.id;
  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await api.clients.getWorkspace(userId, true);
      setWs(data);
    } catch (err) {
      toast.error(err.message || 'Could not load your workspace');
    } finally {
      setLoading(false);
    }
  }, [userId]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { ws, loading, reload };
}

function ProposalsCard({ ws, user, reload, inScope }) {
  const [busyId, setBusyId] = useState(null);
  const rows = (ws?.proposals || [])
    .filter(
      (p) => inScope(p.projectId) && ['pending', 'shortlisted'].includes(String(p.rawStatus || p.status).toLowerCase())
    )
    .sort((a, b) => Number(b.isShortlisted) - Number(a.isShortlisted) || (b.freelancerRating || 0) - (a.freelancerRating || 0))
    .slice(0, 12);

  const toggle = async (p) => {
    setBusyId(p.id);
    try {
      await api.clients.toggleProposalShortlist(p.id, user.id, !p.isShortlisted);
      toast.success(p.isShortlisted ? 'Removed from shortlist' : `${p.freelancerName} shortlisted`);
      await reload();
    } catch (err) {
      toast.error(err.message || 'Could not update shortlist');
    } finally {
      setBusyId(null);
    }
  };

  if (!rows.length) return <Empty text="No proposals are waiting for review." />;
  return (
    <div>
      {rows.map((p) => (
        <Row key={p.id}>
          <div className="flex items-center gap-3 min-w-0">
            <Avatar src={p.freelancerAvatar} name={p.freelancerName} />
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-gray-900 truncate">
                {p.freelancerName}
                {p.freelancerRating ? (
                  <span className="ml-1.5 text-[11.5px] font-normal text-gray-500">★ {p.freelancerRating}</span>
                ) : null}
              </p>
              <p className="text-[11.5px] text-gray-500 truncate">
                {money(p.proposedPrice)} · {p.estimatedDelivery || '—'} · {p.projectTitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <PillButton
              tone={p.isShortlisted ? 'dark' : 'ghost'}
              busy={busyId === p.id}
              onClick={() => toggle(p)}
              title={p.isShortlisted ? 'Remove from shortlist' : 'Add to shortlist'}
            >
              {busyId !== p.id && <Star className={`w-3.5 h-3.5 ${p.isShortlisted ? 'fill-current' : ''}`} />}
              {p.isShortlisted ? 'Shortlisted' : 'Shortlist'}
            </PillButton>
            <Link
              href={`/client/projects/${p.projectId}`}
              className="w-7 h-7 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
              title="Open project to hire"
            >
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </Row>
      ))}
    </div>
  );
}

function ContractsCard({ ws, reload, inScope }) {
  const [openId, setOpenId] = useState(null);
  const rows = (ws?.contracts || []).filter((c) => inScope(c.projectId) && c.status === 'pending_acceptance');
  return (
    <div>
      {rows.length === 0 ? (
        <Empty text="No contracts are waiting for a signature." />
      ) : (
        rows.map((c) => (
          <Row key={c.id}>
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#F6F7F9] flex items-center justify-center text-gray-500 shrink-0">
                <FileSignature className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-gray-900 truncate">{c.projectTitle}</p>
                <p className="text-[11.5px] text-gray-500 truncate">
                  with {c.freelancerName} · {money(c.agreedAmount, c.currency)} · v{c.latestVersionNumber}
                </p>
              </div>
            </div>
            <PillButton onClick={() => setOpenId(c.id)}>Review &amp; sign</PillButton>
          </Row>
        ))
      )}
      <ContractViewModal
        isOpen={Boolean(openId)}
        onClose={() => setOpenId(null)}
        contractId={openId}
        contractHref={
          openId ? `/client/projects/${rows.find((c) => c.id === openId)?.projectId || ''}` : null
        }
        onUpdated={reload}
      />
    </div>
  );
}

function PaymentsCard({ ws, reload, inScope }) {
  const [busyId, setBusyId] = useState(null);
  const [payTarget, setPayTarget] = useState(null);
  const contracts = ws?.contracts || [];
  const byId = Object.fromEntries(contracts.map((c) => [c.id, c]));
  const rows = (ws?.milestones || [])
    .filter((m) => byId[m.contractId]?.status === 'active' && inScope(m.projectId))
    .map((m) => {
      const isReview = m.status === 'submitted';
      const isPay =
        ['approved', 'completed'].includes(m.status) &&
        !['confirmed', 'pending_confirmation'].includes(m.paymentStatus);
      return { ...m, isReview, isPay };
    })
    .filter((m) => m.isReview || m.isPay);

  const approve = async (m) => {
    setBusyId(m.id);
    try {
      await api.milestones.review(m.id, { decision: 'approved' });
      toast.success('Deliverables approved — ready to pay');
      await reload();
    } catch (err) {
      toast.error(err.message || 'Could not approve milestone');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      {rows.length === 0 ? (
        <Empty text="Nothing is waiting for review or payment." />
      ) : (
        rows.map((m) => (
          <Row key={m.id}>
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  m.isPay ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                }`}
              >
                {m.isPay ? <Wallet className="w-4 h-4" /> : <Flag className="w-4 h-4" />}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-gray-900 truncate">{m.title}</p>
                <p className="text-[11.5px] text-gray-500 truncate">
                  {m.projectTitle} · {m.freelancerName} · {m.isPay ? 'Approved, unpaid' : 'Submitted for review'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {m.isReview ? (
                <>
                  <Link
                    href={`/client/projects/${m.projectId}`}
                    className="px-3 py-1.5 rounded-full text-[12px] font-medium text-gray-600 hover:bg-gray-100"
                  >
                    Check work
                  </Link>
                  <PillButton tone="dark" busy={busyId === m.id} onClick={() => approve(m)}>
                    Approve
                  </PillButton>
                </>
              ) : (
                <PillButton onClick={() => setPayTarget(m)}>Pay {money(m.amount, byId[m.contractId]?.currency)}</PillButton>
              )}
            </div>
          </Row>
        ))
      )}
      {payTarget && (
        <MilestonePaymentModal
          milestone={payTarget}
          contract={byId[payTarget.contractId]}
          onClose={() => setPayTarget(null)}
          onPaid={reload}
        />
      )}
    </div>
  );
}

function CompleteCard({ ws, user, reload, inScope }) {
  const [busyId, setBusyId] = useState(null);
  const rows = (ws?.contracts || []).filter((c) => inScope(c.projectId) && c.status === 'active');

  const complete = async (c) => {
    if (!window.confirm(`Mark "${c.projectTitle}" as completed? This closes the contract.`)) return;
    setBusyId(c.id);
    try {
      await api.clients.completeContract(c.id, user.id);
      await api.clients.updateProjectStatus(c.projectId, user.id, 'completed').catch(() => {});
      toast.success('Project completed');
      await reload();
    } catch (err) {
      toast.error(err.message || 'Could not complete project');
    } finally {
      setBusyId(null);
    }
  };

  if (!rows.length) return <Empty text="No active projects to complete." />;
  return (
    <div>
      {rows.map((c) => {
        const allPaid = c.milestoneCount > 0 && c.paidMilestoneCount >= c.milestoneCount;
        return (
          <Row key={c.id}>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-gray-900 truncate">{c.projectTitle}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="w-28 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${c.milestoneCount ? (c.paidMilestoneCount / c.milestoneCount) * 100 : 0}%` }}
                  />
                </div>
                <span className="text-[11.5px] text-gray-500">
                  {c.paidMilestoneCount}/{c.milestoneCount} milestones paid · {c.freelancerName}
                </span>
              </div>
            </div>
            {allPaid ? (
              <PillButton busy={busyId === c.id} onClick={() => complete(c)}>
                Complete project
              </PillButton>
            ) : (
              <Link
                href={`/client/projects/${c.projectId}`}
                className="px-3 py-1.5 rounded-full text-[12px] font-medium text-gray-600 bg-[#F6F7F9] hover:bg-gray-200/70 whitespace-nowrap"
              >
                Pay remaining first
              </Link>
            )}
          </Row>
        );
      })}
    </div>
  );
}

const TITLES = {
  proposals: 'Proposals to review',
  contracts: 'Contracts awaiting signature',
  payments: 'Review & pay',
  complete: 'Active projects',
};

function WorkspaceActionCard({ action, user }) {
  const { ws, loading, reload } = useClientWorkspace(user);
  const ids = Array.isArray(action.projectIds) ? action.projectIds.map(Number) : [];
  const inScope = (pid) => !ids.length || ids.includes(Number(pid));
  const props = { ws, user, reload, inScope };

  return (
    <div className="rounded-2xl border border-gray-200/80 px-4 pt-3 pb-1">
      <p className="text-[12px] font-medium text-gray-500 pb-1">{TITLES[action.type]}</p>
      {loading ? (
        <div className="py-3 space-y-2.5 animate-pulse">
          <div className="h-9 bg-gray-50 rounded-xl" />
          <div className="h-9 bg-gray-50 rounded-xl" />
        </div>
      ) : action.type === 'proposals' ? (
        <ProposalsCard {...props} />
      ) : action.type === 'contracts' ? (
        <ContractsCard {...props} />
      ) : action.type === 'payments' ? (
        <PaymentsCard {...props} />
      ) : (
        <CompleteCard {...props} />
      )}
    </div>
  );
}

export default function ClientAiActionCard({ action, user }) {
  if (!action?.type || !user?.id) return null;
  if (action.type === 'create_project') return <CreateProjectCard draft={action.draft} user={user} />;
  if (TITLES[action.type]) return <WorkspaceActionCard action={action} user={user} />;
  return null;
}
