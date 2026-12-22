'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { BadgeCheck, Briefcase, Camera, ExternalLink, FolderGit2, Globe, ImagePlus, Loader2, MapPin, Pencil, Star, Trash2 } from 'lucide-react';
import FilterCombobox from '@/components/FilterCombobox';
import { api } from '@/lib/api';
import { PROFESSION_OPTIONS, SERVICE_OPTIONS, SKILL_OPTIONS } from '@/lib/profileOptions';
import {
  AddButton,
  BTN_OUTLINE,
  BTN_PRIMARY,
  EDIT_INPUT,
  EditActions,
  ExperienceModal,
  Field,
  IconAction,
  PenButton,
  ProjectGalleryViewer,
  ProjectModal,
  TagEditor,
  formatMonth,
} from '@/components/profile/ProfileEditors';

// Shared layout for freelancer profiles: the freelancer's own view
// (/freelancer/profile) and the public view (/freelancers/[id]).
// `freelancer` is the shape returned by api.freelancers.getPublicProfile.
// `actions` renders the header buttons for visitors. When `onSave` is given
// (the owner's page), "Edit profile" reveals a pen / "+ Add" on each section;
// each section is then edited and saved on its own.

const formatLongDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null;

const formatShortDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';

const normalizeUrl = (u) => {
  const v = String(u || '').trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
};

// Grainy black-to-lime banner, drawn in CSS (used when no banner image is set).
const BANNER_STYLE = {
  backgroundColor: '#0B1A06',
  backgroundImage: [
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.35'/%3E%3C/svg%3E\")",
    'radial-gradient(120% 140% at 78% 40%, #8BEA1A 0%, #5FC81A 28%, #2C6E10 55%, rgba(11,26,6,0) 80%)',
    'linear-gradient(100deg, #07110A 0%, #0F2A0B 35%, #3E9A14 70%, #7FDD22 100%)',
  ].join(', '),
  backgroundBlendMode: 'soft-light, normal, normal',
};

// Soft tile used when a project has no image.
const TILE_TINTS = [
  'from-rose-100 via-pink-50 to-violet-100',
  'from-amber-50 via-yellow-50 to-orange-100',
  'from-slate-100 via-gray-50 to-sky-100',
  'from-emerald-50 via-teal-50 to-lime-100',
];

const AVAILABILITY_OPTIONS = ['Available', 'Full-time', 'Part-time', 'As needed'];

// Onboarding stores now / part / full; the profile editor uses the labels above.
const AVAILABILITY_ALIASES = { now: 'Available', available: 'Available', full: 'Full-time', part: 'Part-time' };
const normalizeAvailability = (v) => {
  const key = String(v || '').trim().toLowerCase();
  return AVAILABILITY_ALIASES[key] || AVAILABILITY_OPTIONS.find((o) => o.toLowerCase() === key) || null;
};
const AVAILABILITY_TAGS = {
  Available: 'Available now',
  'Full-time': 'Available full-time',
  'Part-time': 'Available part-time',
  'As needed': 'Available as needed',
};
const HOURS_OPTIONS = ['10-20 hrs/week', '20-30 hrs/week', '30+ hrs/week'];

function ProjectThumb({ title, category, imageUrl, index }) {
  if (imageUrl) {
    return <img src={imageUrl} alt={title} className="w-full aspect-[16/10] object-cover rounded-lg bg-[#F5F7F8]" />;
  }
  return (
    <div
      className={`w-full aspect-[16/10] rounded-lg bg-gradient-to-br ${TILE_TINTS[index % TILE_TINTS.length]} p-5 flex flex-col justify-between overflow-hidden`}
      aria-hidden="true"
    >
      <span className="text-[10.5px] font-medium uppercase tracking-wider text-gray-500 truncate">{category || 'Project'}</span>
      <span className="text-[22px] leading-tight font-semibold text-gray-800 line-clamp-3">{title}</span>
    </div>
  );
}

function Stars({ rating }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-[18px] h-[18px] ${i <= Math.round(rating) ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'}`}
        />
      ))}
    </span>
  );
}

function SmallChip({ children }) {
  return <span className="px-2.5 py-0.5 rounded-full bg-[#F2F3F4] text-[12px] text-gray-800">{children}</span>;
}

function SectionBlock({ title, right = null, children, last = false }) {
  return (
    <section className={`py-8 pr-0 lg:pr-8 ${last ? '' : 'border-b border-gray-200'}`}>
      <div className="flex items-center justify-between gap-3 mb-5 min-h-8">
        <h2 className="text-[17px] font-medium text-gray-900">{title}</h2>
        {right && <div className="flex items-center gap-3">{right}</div>}
      </div>
      {children}
    </section>
  );
}

// Transparent upload control laid over the banner / photo in edit mode.
function UploadOverlay({ label, busy, onClick, round = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={label}
      title={label}
      className={`absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/40 transition-colors cursor-pointer group ${
        round ? 'rounded-full' : 'rounded-[20px]'
      }`}
    >
      <span className="w-11 h-11 rounded-full bg-white/25 backdrop-blur-sm border border-white/60 flex items-center justify-center text-white group-hover:scale-105 transition-transform">
        {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : round ? <Camera className="w-5 h-5" /> : <ImagePlus className="w-5 h-5" />}
      </span>
    </button>
  );
}

export default function FreelancerProfileView({ freelancer, actions = null, isOwner = false, onSave = null }) {
  const [tab, setTab] = useState('client');
  const [editMode, setEditMode] = useState(false);
  const [section, setSection] = useState(null); // which section is open for editing
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(null); // 'avatar' | 'banner'
  const [modal, setModal] = useState(null); // { type: 'experience' | 'project', index }
  const avatarInput = useRef(null);
  const bannerInput = useRef(null);

  const f = freelancer || {};
  const canEdit = typeof onSave === 'function';
  const editing = canEdit && editMode;
  const history = Array.isArray(f.workHistory) ? f.workHistory : [];
  // Client projects come only from marketplace contracts; without any, show Past Projects.
  const hasClient = history.length > 0;
  const activeTab = hasClient ? tab : 'past';
  const skills = Array.isArray(f.skills) ? f.skills : [];
  const services = Array.isArray(f.services) ? f.services : [];
  const experience = Array.isArray(f.workExperience) ? f.workExperience : [];
  const pastProjects = Array.isArray(f.pastProjects) ? f.pastProjects : [];
  const links = [
    { label: f.portfolioLabel || 'Portfolio website', url: f.portfolioUrl, icon: Globe },
    { label: 'GitHub', url: f.githubUrl, icon: FolderGit2 },
    { label: 'LinkedIn', url: f.linkedinUrl, icon: Briefcase },
  ].filter((l) => l.url);
  const initial = (f.name || 'F').charAt(0).toUpperCase();
  const portfolioName = f.portfolioLabel || 'Portfolio';
  const availabilityTag = AVAILABILITY_TAGS[normalizeAvailability(f.availability)] || null;

  // ---------- editing helpers ----------
  const open = (name, values) => {
    setSection(name);
    setDraft(values);
  };
  const close = () => {
    setSection(null);
    setDraft(null);
  };
  const setField = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  const save = async (payload, { successMessage = 'Profile updated', keepOpen = false } = {}) => {
    setSaving(true);
    try {
      await onSave(payload);
      if (!keepOpen) close();
      toast.success(successMessage);
      return true;
    } catch (err) {
      toast.error(err?.message || 'Could not save your profile');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const toggleEditMode = () => {
    close();
    setModal(null);
    setEditMode((v) => !v);
  };

  const uploadImage = async (kind, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(kind);
    try {
      const url = await api.users.uploadProfileMedia(kind, file);
      await save(
        kind === 'avatar' ? { profile_image: url } : { banner_image: url },
        { successMessage: kind === 'avatar' ? 'Profile photo updated' : 'Banner updated', keepOpen: true }
      );
    } catch (err) {
      toast.error(err.message || 'Image upload failed');
    } finally {
      setUploading(null);
    }
  };

  const saveHeader = () => {
    if (!draft.name.trim()) return toast.error('Name cannot be empty');
    save({ name: draft.name.trim(), title: draft.title.trim(), location: draft.location.trim() });
  };

  const saveRate = () => {
    const rate = draft.hourly_rate.trim();
    if (rate && (isNaN(Number(rate)) || Number(rate) < 0)) return toast.error('Hourly rate must be a positive number');
    save({ hourly_rate: rate, availability: draft.availability, expected_hours: draft.expected_hours });
  };

  const saveLinks = () =>
    save({
      portfolio_url: normalizeUrl(draft.portfolio_url),
      portfolio_label: draft.portfolio_label.trim().slice(0, 60),
      github_url: normalizeUrl(draft.github_url),
      linkedin_url: normalizeUrl(draft.linkedin_url),
    });

  // List sections (experience, projects) save the whole list.
  const saveListItem = async (key, list, item, index) => {
    const next = index == null ? [...list, item] : list.map((x, i) => (i === index ? item : x));
    const ok = await save({ [key]: next }, { keepOpen: true });
    if (ok) setModal(null);
  };

  const deleteListItem = (key, list, index, label) => {
    if (!window.confirm(`Remove "${label}" from your profile?`)) return;
    save({ [key]: list.filter((_, i) => i !== index) }, { successMessage: 'Removed', keepOpen: true });
  };

  // ---------- header buttons ----------
  const headerActions = canEdit ? (
    <>
      <button type="button" onClick={toggleEditMode} className={editMode ? BTN_PRIMARY : BTN_OUTLINE}>
        {editMode ? 'Done editing' : 'Edit profile'}
      </button>
      {!editMode && f.id != null && (
        <Link href={`/freelancers/${f.id}`} className={BTN_PRIMARY}>
          Public view
        </Link>
      )}
    </>
  ) : (
    actions
  );

  const stats = [
    { key: 'rate', value: f.hourlyRate ? `$${f.hourlyRate}/hr` : 'Negotiable', label: 'Hourly rate' },
    { key: 'jobs', value: String(f.completedProjectsCount || 0), label: 'Jobs completed' },
    {
      key: 'rating',
      value: f.reviewCount > 0 && f.rating != null ? `${f.rating} ★` : 'New',
      label: f.reviewCount > 0 ? `${f.reviewCount} review${f.reviewCount === 1 ? '' : 's'}` : 'Client rating',
    },
  ];

  const linkFields = [
    { key: 'portfolio_url', label: 'Portfolio website', placeholder: 'yourportfolio.com' },
    { key: 'portfolio_label', label: 'Portfolio link name', placeholder: 'e.g. My design portfolio', text: true },
    { key: 'github_url', label: 'GitHub', placeholder: 'github.com/username' },
    { key: 'linkedin_url', label: 'LinkedIn', placeholder: 'linkedin.com/in/username' },
  ];

  const showServices = services.length > 0 || editing;
  const showLinks = links.length > 0 || editing;
  const showExperience = experience.length > 0 || editing;

  return (
    <div className="pb-10">
      {/* ---------- Header: banner card + black "About" card ---------- */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <div className="relative">
          <div className="relative h-[110px] sm:h-[140px] rounded-[20px] overflow-hidden" style={f.banner ? undefined : BANNER_STYLE}>
            {f.banner && <img src={f.banner} alt="" className="w-full h-full object-cover" />}
            {editing && (
              <>
                <input ref={bannerInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={(e) => uploadImage('banner', e)} />
                <UploadOverlay label="Change banner" busy={uploading === 'banner'} onClick={() => bannerInput.current?.click()} />
              </>
            )}
          </div>

          <div className="absolute left-1/2 -translate-x-1/2 sm:translate-x-0 sm:left-8 top-[55px] sm:top-[70px] w-[110px] sm:w-[150px] flex flex-col items-center gap-2">
          <div className="relative w-[110px] h-[110px] sm:w-[150px] sm:h-[150px] rounded-full overflow-hidden bg-[#EEF1F2] ring-4 ring-white">
            {f.avatar ? (
              <img src={f.avatar} alt={f.name || 'Freelancer'} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[48px] font-medium text-emerald-700 bg-emerald-50">
                {initial}
              </div>
            )}
            {editing && (
              <>
                <input ref={avatarInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={(e) => uploadImage('avatar', e)} />
                <UploadOverlay round label="Change profile photo" busy={uploading === 'avatar'} onClick={() => avatarInput.current?.click()} />
              </>
            )}
          </div>
          {f.portfolioUrl && (
            <a
              href={f.portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={portfolioName}
              className="flex items-center justify-center gap-1.5 max-w-[190px] text-[14px] font-medium text-emerald-700 hover:text-emerald-800 hover:underline underline-offset-2"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span className="truncate">{portfolioName}</span>
            </a>
          )}
          </div>

          {/* Details sit right under the banner, beside the photo */}
          <div
            className={`${f.portfolioUrl ? 'pt-[92px] sm:min-h-[110px]' : 'pt-[64px] sm:min-h-[84px]'} sm:pt-3 sm:pl-[206px] flex flex-col md:flex-row md:items-start justify-between gap-4`}
          >
            {section === 'header' ? (
              <div className="space-y-2.5 w-full max-w-md">
                <input
                  value={draft.name}
                  onChange={setField('name')}
                  aria-label="Full name"
                  placeholder="Full name"
                  className={`${EDIT_INPUT} text-[18px] font-semibold`}
                />
                <FilterCombobox
                  value={draft.title}
                  onChange={(v) => setDraft((d) => ({ ...d, title: v }))}
                  options={PROFESSION_OPTIONS}
                  placeholder="Specialization, e.g. UI Designer"
                  ariaLabel="Specialization"
                  inputClassName={`${EDIT_INPUT} pl-3`}
                />
                <input value={draft.location} onChange={setField('location')} aria-label="Location" placeholder="City, country" className={EDIT_INPUT} />
                <EditActions onCancel={close} onSave={saveHeader} saving={saving} />
              </div>
            ) : (
              <div className="flex items-start gap-3 min-w-0">
                <div className="space-y-1 text-center sm:text-left min-w-0">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <h1 className="text-[24px] sm:text-[28px] font-semibold text-gray-900 tracking-tight truncate leading-tight">
                      {f.name || 'Freelancer'}
                    </h1>
                    {f.isVerified && <BadgeCheck className="w-6 h-6 shrink-0 text-white fill-sky-500" aria-label="Verified" />}
                    {availabilityTag && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-700 text-[12px] font-medium whitespace-nowrap shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-violet-500" aria-hidden="true" />
                        {availabilityTag}
                      </span>
                    )}
                  </div>
                  <p className="text-[15px] font-medium text-gray-400">{f.title || 'Independent Specialist'}</p>
                  {f.location && (
                    <p className="flex items-center justify-center sm:justify-start gap-1.5 text-[15px] text-gray-400">
                      <MapPin className="w-4 h-4 text-gray-400 fill-gray-300" />
                      {f.location}
                    </p>
                  )}
                </div>
                {editing && (
                  <PenButton
                    label="Edit name, specialization and location"
                    onClick={() => open('header', { name: f.name || '', title: f.title || '', location: f.location || '' })}
                  />
                )}
              </div>
            )}
            {headerActions && section !== 'header' && (
              <div className="flex flex-wrap items-center justify-center sm:justify-start md:justify-end gap-3 shrink-0 md:pt-1">
                {headerActions}
              </div>
            )}
          </div>
        </div>

        <aside className="relative bg-black text-white rounded-[20px] p-7 sm:p-8 flex flex-col xl:self-stretch xl:min-h-[260px]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[19px] font-medium">About the freelancer</h2>
                {f.isVerified && <BadgeCheck className="w-4 h-4 text-black fill-emerald-500" aria-label="Verified" />}
              </div>
              {f.memberSinceDate && (
                <p className="text-[13.5px] text-white/80 mt-1">Member since {formatLongDate(f.memberSinceDate)}</p>
              )}
            </div>
            {editing && section !== 'rate' && (
              <PenButton
                dark
                label="Edit hourly rate and availability"
                onClick={() =>
                  open('rate', {
                    hourly_rate: f.hourlyRate != null ? String(f.hourlyRate) : '',
                    availability: normalizeAvailability(f.availability) || 'Available',
                    expected_hours: f.expectedHours || '20-30 hrs/week',
                  })
                }
              />
            )}
          </div>

          {section === 'rate' ? (
            <div className="mt-6 space-y-3">
              <label className="block">
                <span className="block text-[12px] text-white/70 mb-1">Hourly rate (USD)</span>
                <span className="flex items-center gap-1.5 text-[20px] font-medium">
                  $
                  <input
                    value={draft.hourly_rate}
                    onChange={setField('hourly_rate')}
                    inputMode="decimal"
                    placeholder="50"
                    className="w-24 rounded-md bg-white/10 border border-emerald-500 px-2 py-0.5 text-[18px] text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'availability', label: 'Availability', options: AVAILABILITY_OPTIONS },
                  { key: 'expected_hours', label: 'Weekly capacity', options: HOURS_OPTIONS },
                ].map(({ key, label, options }) => (
                  <label key={key} className="block">
                    <span className="block text-[12px] text-white/70 mb-1">{label}</span>
                    <select
                      value={draft[key]}
                      onChange={setField(key)}
                      className="w-full rounded-md bg-white/10 border border-emerald-500 px-2 py-1.5 text-[13px] text-white outline-none focus:ring-2 focus:ring-emerald-500/40 [&>option]:text-gray-900"
                    >
                      {options.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={close} disabled={saving} className="px-4 py-1.5 rounded-md border border-white/30 text-[13px] text-white hover:bg-white/10 cursor-pointer">
                  Cancel
                </button>
                <button type="button" onClick={saveRate} disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-[13px] font-medium text-white cursor-pointer disabled:opacity-60">
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save
                </button>
              </div>
            </div>
          ) : (
            <dl className="grid grid-cols-2 gap-x-8 gap-y-7 mt-8 xl:mt-auto xl:pt-8">
              {stats.map((s) => (
                <div key={s.key} className="min-w-0">
                  <dd className="text-[21px] font-medium truncate">{s.value}</dd>
                  <dt className="text-[13px] text-white/75 mt-1">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </aside>
      </div>

      <div className="border-t border-gray-200 mt-8" />

      {/* ---------- Body: details column + projects ---------- */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="lg:border-r border-gray-200">
          {(f.bio || editing) && (
            <SectionBlock
              title="About"
              right={editing && section !== 'about' && <PenButton label="Edit about" onClick={() => open('about', { bio: f.bio || '' })} />}
            >
              {section === 'about' ? (
                <div className="space-y-3">
                  <textarea
                    value={draft.bio}
                    onChange={setField('bio')}
                    rows={5}
                    aria-label="About you"
                    placeholder="Tell clients what you do and what you're great at."
                    className={`${EDIT_INPUT} resize-y leading-relaxed`}
                  />
                  <EditActions onCancel={close} onSave={() => save({ bio: draft.bio.trim() })} saving={saving} />
                </div>
              ) : f.bio ? (
                <p className="text-[14px] text-gray-600 leading-relaxed whitespace-pre-line">{f.bio}</p>
              ) : (
                <p className="text-[13px] text-gray-400">Add a short introduction for clients.</p>
              )}
            </SectionBlock>
          )}

          <SectionBlock
            title="Skills"
            right={
              editing &&
              section !== 'skills' && (
                <>
                  <AddButton onClick={() => open('skills', { skills: [...skills] })} />
                  <PenButton label="Edit skills" onClick={() => open('skills', { skills: [...skills] })} />
                </>
              )
            }
          >
            {section === 'skills' ? (
              <div className="space-y-3">
                <TagEditor
                  values={draft.skills}
                  onChange={(v) => setDraft((d) => ({ ...d, skills: v }))}
                  options={SKILL_OPTIONS}
                  placeholder="Search skills"
                />
                <EditActions onCancel={close} onSave={() => save({ skills: draft.skills })} saving={saving} />
              </div>
            ) : skills.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {skills.map((s) => (
                  <span key={s} className="px-4 py-1 rounded-full bg-[#F2F3F4] text-[14.5px] text-gray-900">
                    {s}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-gray-400">No skills listed yet.</p>
            )}
          </SectionBlock>

          {showExperience && (
            <SectionBlock
              title="Experience"
              right={editing && <AddButton onClick={() => setModal({ type: 'experience', index: null })} />}
            >
              {experience.length > 0 ? (
                <ol>
                  {experience.map((x, i) => (
                    <li key={x.id || i} className="relative pl-8 pb-7 last:pb-0 group">
                      {i < experience.length - 1 && (
                        <span className="absolute left-[6px] top-5 bottom-0 border-l border-dashed border-gray-300" aria-hidden="true" />
                      )}
                      <span className="absolute left-0 top-1.5 w-3.5 h-3.5 rounded-full bg-emerald-600" aria-hidden="true" />
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[16px] text-gray-900">{x.role}</p>
                          <p className="text-[14px] text-gray-500 mt-1">
                            {[x.company, x.employmentType].filter(Boolean).join(' · ')}
                          </p>
                          <p className="text-[12.5px] text-gray-500 mt-3">
                            {formatMonth(x.start)} - {x.current ? 'Present' : formatMonth(x.end)}
                            {x.location ? ` · ${x.location}` : ''}
                          </p>
                          {x.description && (
                            <p className="text-[13px] text-gray-600 mt-2 leading-relaxed whitespace-pre-line">{x.description}</p>
                          )}
                        </div>
                        {editing && (
                          <div className="flex gap-1.5 shrink-0">
                            <IconAction label={`Edit ${x.role}`} onClick={() => setModal({ type: 'experience', index: i })}>
                              <Pencil className="w-3.5 h-3.5" />
                            </IconAction>
                            <IconAction label={`Remove ${x.role}`} danger onClick={() => deleteListItem('work_experience', experience, i, x.role)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </IconAction>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[13px] text-gray-400">Add jobs you&apos;ve held, like UI Designer at a company.</p>
              )}
            </SectionBlock>
          )}

          {showServices && (
            <SectionBlock
              title="Services"
              last={!showLinks}
              right={
                editing &&
                section !== 'services' && (
                  <>
                    <AddButton onClick={() => open('services', { services: [...services] })} />
                    <PenButton label="Edit services" onClick={() => open('services', { services: [...services] })} />
                  </>
                )
              }
            >
              {section === 'services' ? (
                <div className="space-y-3">
                  <TagEditor
                    values={draft.services}
                    onChange={(v) => setDraft((d) => ({ ...d, services: v }))}
                    options={SERVICE_OPTIONS}
                    placeholder="Search services"
                    max={20}
                  />
                  <EditActions onCancel={close} onSave={() => save({ services_offered: draft.services })} saving={saving} />
                </div>
              ) : services.length > 0 ? (
                <div className="flex flex-wrap gap-2.5">
                  {services.map((s) => (
                    <span key={s} className="px-4 py-1 rounded-full bg-emerald-50 text-[14px] text-emerald-800">
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-gray-400">List the services clients can hire you for.</p>
              )}
            </SectionBlock>
          )}

          {showLinks && (
            <SectionBlock
              title="Links"
              last
              right={
                editing &&
                section !== 'links' && (
                  <PenButton
                    label="Edit links"
                    onClick={() =>
                      open('links', {
                        portfolio_url: f.portfolioUrl || '',
                        portfolio_label: f.portfolioLabel || '',
                        github_url: f.githubUrl || '',
                        linkedin_url: f.linkedinUrl || '',
                      })
                    }
                  />
                )
              }
            >
              {section === 'links' ? (
                <div className="space-y-3">
                  {linkFields.map(({ key, label, placeholder, text }) => (
                    <Field key={key} label={label}>
                      <input
                        value={draft[key]}
                        onChange={setField(key)}
                        inputMode={text ? 'text' : 'url'}
                        maxLength={text ? 60 : undefined}
                        placeholder={placeholder}
                        className={EDIT_INPUT}
                      />
                    </Field>
                  ))}
                  <EditActions onCancel={close} onSave={saveLinks} saving={saving} />
                </div>
              ) : links.length > 0 ? (
                <ul className="space-y-3">
                  {links.map(({ label, url, icon: Icon }) => (
                    <li key={label}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2.5 text-[14px] text-gray-700 hover:text-emerald-700"
                      >
                        <Icon className="w-4 h-4 text-emerald-600" />
                        {label}
                        <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-gray-400">Add your portfolio, GitHub or LinkedIn.</p>
              )}
            </SectionBlock>
          )}
        </div>

        <div className="lg:pl-12 pt-8">
          <div className="flex items-center justify-between gap-4 mb-8">
            <div role="tablist" aria-label="Projects" className="flex items-center gap-10 sm:gap-24">
              {[
                ...(hasClient ? [{ id: 'client', label: 'Client Projects' }] : []),
                { id: 'past', label: 'Past Projects' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.id}
                  onClick={() => setTab(t.id)}
                  className={`pb-2 text-[17px] font-medium border-b-[3px] transition-colors cursor-pointer ${
                    activeTab === t.id ? 'text-gray-900 border-emerald-600' : 'text-gray-500 border-transparent hover:text-gray-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {editing && activeTab === 'past' && (
              <AddButton label="Add project" onClick={() => setModal({ type: 'project', index: null })} />
            )}
          </div>

          {activeTab === 'client' ? (
            history.length > 0 ? (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-10">
                {history.map((item, i) => (
                  <li key={item.contractId} className="min-w-0">
                    <ProjectThumb title={item.title} category={item.category} imageUrl={item.imageUrl} index={i} />
                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-[20px] font-semibold text-gray-900 leading-snug min-w-0 line-clamp-2">{item.title}</h3>
                        {item.date && <span className="text-[12px] text-gray-500 pt-1 shrink-0">{formatShortDate(item.date)}</span>}
                      </div>
                      {item.status === 'completed' ? (
                        item.rating != null ? (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Stars rating={item.rating} />
                            {item.review && (
                              <span className="text-[12px] italic text-gray-700 truncate">&ldquo;{item.review}&rdquo;</span>
                            )}
                          </div>
                        ) : (
                          <p className="text-[12px] text-gray-500">Completed · No review yet</p>
                        )
                      ) : (
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[12px] font-medium">
                          In progress
                        </span>
                      )}
                      {item.skills.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {item.skills.slice(0, 4).map((s) => (
                            <SmallChip key={s}>{s}</SmallChip>
                          ))}
                        </div>
                      )}
                      <Link
                        href={`/projects/${item.projectId}`}
                        className="inline-block text-[12px] font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
                      >
                        View Project
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="py-16 text-center space-y-2">
                <p className="text-[14px] font-medium text-gray-800">No client projects yet</p>
                <p className="text-[13px] text-gray-500">
                  {isOwner
                    ? 'Projects you complete on the marketplace will appear here with client reviews.'
                    : 'Completed marketplace projects and client reviews will appear here.'}
                </p>
              </div>
            )
          ) : pastProjects.length > 0 ? (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-10">
              {pastProjects.map((p, i) => (
                <li key={p.id || i} className="min-w-0">
                  <div className="relative">
                    {p.imageUrl ? (
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'gallery', index: i })}
                        aria-label={`View photos of ${p.title}`}
                        className="block w-full cursor-zoom-in"
                      >
                        <ProjectThumb title={p.title} category={p.client || p.role} imageUrl={p.imageUrl} index={i} />
                      </button>
                    ) : (
                      <ProjectThumb title={p.title} category={p.client || p.role} imageUrl={p.imageUrl} index={i} />
                    )}
                    {p.images?.length > 1 && (
                      <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/55 text-white text-[11.5px] font-medium pointer-events-none">
                        {p.images.length} photos
                      </span>
                    )}
                    {editing && (
                      <div className="absolute top-2.5 right-2.5 flex gap-1.5">
                        <IconAction label={`Edit ${p.title}`} onClick={() => setModal({ type: 'project', index: i })}>
                          <Pencil className="w-3.5 h-3.5" />
                        </IconAction>
                        <IconAction label={`Remove ${p.title}`} danger onClick={() => deleteListItem('past_projects', pastProjects, i, p.title)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </IconAction>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[20px] font-semibold text-gray-900 leading-snug min-w-0 line-clamp-2">{p.title}</h3>
                      {p.date && <span className="text-[12px] text-gray-500 pt-1 shrink-0">{formatMonth(p.date)}</span>}
                    </div>
                    {(p.role || p.client) && (
                      <p className="text-[12.5px] text-gray-500">{[p.role, p.client && `for ${p.client}`].filter(Boolean).join(' ')}</p>
                    )}
                    {p.description && <p className="text-[13px] text-gray-700 leading-relaxed line-clamp-2">{p.description}</p>}
                    {p.skills?.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {p.skills.slice(0, 4).map((s) => (
                          <SmallChip key={s}>{s}</SmallChip>
                        ))}
                      </div>
                    )}
                    {p.link && (
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
                      >
                        View Project <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="py-16 text-center space-y-3">
              <p className="text-[14px] font-medium text-gray-800">No past projects added</p>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditMode(true);
                    setModal({ type: 'project', index: null });
                  }}
                  className={BTN_PRIMARY}
                >
                  Add your first project
                </button>
              ) : (
                <p className="text-[13px] text-gray-500">This freelancer has not added outside work yet.</p>
              )}
            </div>
          )}
        </div>
      </div>

      {modal?.type === 'experience' && (
        <ExperienceModal
          initial={modal.index != null ? experience[modal.index] : null}
          onClose={() => setModal(null)}
          onSave={(item) => saveListItem('work_experience', experience, item, modal.index)}
        />
      )}
      {modal?.type === 'project' && (
        <ProjectModal
          initial={modal.index != null ? pastProjects[modal.index] : null}
          onClose={() => setModal(null)}
          onSave={(item) => saveListItem('past_projects', pastProjects, item, modal.index)}
        />
      )}
      {modal?.type === 'gallery' && pastProjects[modal.index] && (
        <ProjectGalleryViewer project={pastProjects[modal.index]} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
