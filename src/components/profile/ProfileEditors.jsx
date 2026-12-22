'use client';

import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, ChevronDown, ImagePlus, Loader2, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import FilterCombobox from '@/components/FilterCombobox';
import { api } from '@/lib/api';
import { EMPLOYMENT_TYPES, PROFESSION_OPTIONS, SKILL_OPTIONS } from '@/lib/profileOptions';

// Building blocks for editing the freelancer profile in place.

// Inline section editors: a visible green border marks fields as editable.
export const EDIT_INPUT =
  'w-full rounded-lg bg-white border border-emerald-500/70 hover:border-emerald-500 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 outline-none px-3 py-2 text-[14px] text-gray-900 placeholder:text-gray-400 transition';
// Pop-up forms: soft grey fields with rounded corners.
export const FORM_INPUT =
  'w-full rounded-xl bg-white border border-gray-200 hover:border-gray-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 outline-none px-4 py-2.5 text-[14px] text-gray-900 placeholder:text-gray-400 transition';
export const BTN_OUTLINE =
  'px-5 py-2 rounded-md border border-gray-300 bg-white hover:bg-[#F5F7F8] text-[13.5px] font-medium text-gray-900 transition-colors cursor-pointer disabled:opacity-50';
export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 px-5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-[13.5px] font-medium text-white transition-colors cursor-pointer disabled:opacity-60';

const MAX_PROJECT_IMAGES = 8;
const IMAGE_ACCEPT = 'image/png,image/jpeg,image/gif,image/webp';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const formatMonth = (ym) => {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : '';
};

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

// Pen shown at the top right of a section in edit mode.
export function PenButton({ onClick, label, dark = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
        dark
          ? 'bg-white/10 text-white hover:bg-white/20'
          : 'bg-[#F2F4F5] text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'
      }`}
    >
      <Pencil className="w-3.5 h-3.5" />
    </button>
  );
}

// "+ Add" text action at the top right of a section.
export function AddButton({ onClick, label = 'Add' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-[13.5px] font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
    >
      <Plus className="w-4 h-4" />
      {label}
    </button>
  );
}

export function IconAction({ onClick, label, danger = false, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`w-7 h-7 rounded-full flex items-center justify-center bg-white/90 shadow-sm border border-gray-200/80 cursor-pointer transition-colors ${
        danger ? 'text-gray-500 hover:text-red-600 hover:bg-red-50' : 'text-gray-500 hover:text-emerald-700 hover:bg-emerald-50'
      }`}
    >
      {children}
    </button>
  );
}

export function EditActions({ onCancel, onSave, saving, saveLabel = 'Save' }) {
  return (
    <div className="flex justify-end gap-2.5 pt-1">
      <button type="button" onClick={onCancel} disabled={saving} className={BTN_OUTLINE}>
        Cancel
      </button>
      <button type="button" onClick={onSave} disabled={saving} className={BTN_PRIMARY}>
        {saving && <Loader2 className="w-4 h-4 animate-spin" />}
        {saving ? 'Saving...' : saveLabel}
      </button>
    </div>
  );
}

// Label used by inline section editors.
export function Field({ label, required = false, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[12px] font-medium text-gray-600">
        {label}
        {required && <span className="text-emerald-600"> *</span>}
      </span>
      {children}
    </label>
  );
}

// Label used by pop-up forms ("Job type:" style).
function FormField({ label, required = false, children, as = 'label' }) {
  const Tag = as;
  return (
    <Tag className="block">
      <span className="block text-[13.5px] text-gray-800 mb-2">
        {label}:{required && <span className="text-emerald-600"> *</span>}
      </span>
      {children}
    </Tag>
  );
}

function FormSelect({ value, onChange, children }) {
  return (
    <div className="relative">
      <select value={value} onChange={onChange} className={`${FORM_INPUT} appearance-none pr-10 cursor-pointer`}>
        {children}
      </select>
      <ChevronDown className="w-4 h-4 text-gray-500 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
}

// Single-choice pill toggles; clicking the selected pill clears it.
function PillGroup({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2.5">
      {options.map((opt) => {
        const selected = value === opt;
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(selected ? null : opt)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-[14px] transition-colors cursor-pointer ${
              selected
                ? 'bg-emerald-50 border-emerald-200 text-gray-900'
                : 'bg-white border-gray-200 text-gray-800 hover:border-gray-300 hover:bg-[#F7F8F9]'
            }`}
          >
            {selected && <CheckCircle2 className="w-4 h-4 text-white fill-emerald-500" />}
            {opt}
          </button>
        );
      })}
    </div>
  );
}

// Searchable dropdown + Add button + removable chips (skills, services).
export function TagEditor({ values, onChange, options, placeholder, max = 30, inputClass = EDIT_INPUT }) {
  const [query, setQuery] = useState('');

  const add = (raw) => {
    const v = String(raw ?? query).trim();
    if (!v) return;
    if (values.length >= max) {
      toast.error(`You can add up to ${max}`);
      return;
    }
    if (!values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setQuery('');
  };

  return (
    <div className="space-y-3">
      <div
        className="flex gap-2"
        onKeyDown={(e) => {
          // Enter with no highlighted suggestion adds what was typed
          if (e.key === 'Enter' && !e.defaultPrevented) {
            e.preventDefault();
            add();
          }
        }}
      >
        <div className="flex-1 min-w-0">
          <FilterCombobox
            value={query}
            onChange={setQuery}
            onPick={(label) => add(label)}
            options={options.filter((o) => !values.some((v) => v.toLowerCase() === o.label.toLowerCase()))}
            placeholder={placeholder}
            inputClassName={inputClass}
          />
        </div>
        <button type="button" onClick={() => add()} className={`${BTN_PRIMARY} px-4 shrink-0 rounded-xl`}>
          <Plus className="w-4 h-4" />
          Add
        </button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 pl-3.5 pr-1.5 py-1 rounded-full bg-[#F2F3F4] text-[13.5px] text-gray-900">
              {v}
              <button
                type="button"
                onClick={() => onChange(values.filter((x) => x !== v))}
                aria-label={`Remove ${v}`}
                className="w-5 h-5 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-300/60 hover:text-gray-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// size: 'md' (single column) | 'xl' (wide, children control their own layout)
export function Modal({ title, onClose, children, footer, size = 'md' }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // Runs once per open: Escape closes, page scroll locks, first field gets focus.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && closeRef.current?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.querySelector('input:not([type="file"]):not([type="checkbox"]), textarea, select')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  const wide = size === 'xl';
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative w-full ${wide ? 'max-w-5xl' : 'max-w-xl'} max-h-[92vh] bg-white rounded-2xl shadow-xl flex flex-col overflow-hidden`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <h2 className="text-[17px] font-medium text-gray-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:bg-[#F2F4F5] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {wide ? (
          <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden">{children}</div>
        ) : (
          <div className="px-6 py-5 overflow-y-auto space-y-5">{children}</div>
        )}
        {footer && <div className="px-6 py-4 border-t border-gray-100 shrink-0">{footer}</div>}
      </div>
    </div>
  );
}

const EMPTY_EXPERIENCE = {
  role: '',
  company: '',
  employmentType: 'Full-time',
  location: '',
  start: '',
  end: '',
  current: false,
  description: '',
};

/** Add or edit one professional (non-freelance) work experience entry. */
export function ExperienceModal({ initial, onClose, onSave }) {
  const [d, setD] = useState(() => ({ ...EMPTY_EXPERIENCE, ...(initial || {}), id: initial?.id || newId() }));
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));

  const submit = async () => {
    if (!d.role.trim() || !d.company.trim()) return toast.error('Add your role and the company');
    if (!d.start) return toast.error('Add a start month');
    if (!d.current && !d.end) return toast.error('Add an end month or tick "I currently work here"');
    if (!d.current && d.end < d.start) return toast.error('The end month is before the start month');
    setSaving(true);
    try {
      await onSave({ ...d, role: d.role.trim(), company: d.company.trim(), end: d.current ? null : d.end });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? 'Edit experience' : 'Add experience'}
      onClose={onClose}
      footer={<EditActions onCancel={onClose} onSave={submit} saving={saving} />}
    >
      <FormField label="Your role" required>
        <FilterCombobox
          value={d.role}
          onChange={(v) => setD((x) => ({ ...x, role: v }))}
          options={PROFESSION_OPTIONS}
          placeholder="e.g. UI/UX designer"
          inputClassName={FORM_INPUT}
        />
      </FormField>
      <FormField label="Company" required>
        <input value={d.company} onChange={set('company')} placeholder="Company name" className={FORM_INPUT} />
      </FormField>
      <FormField label="Job type" as="div">
        <PillGroup
          label="Job type"
          options={EMPLOYMENT_TYPES}
          value={d.employmentType}
          onChange={(v) => setD((x) => ({ ...x, employmentType: v }))}
        />
      </FormField>
      <FormField label="Location">
        <input value={d.location || ''} onChange={set('location')} placeholder="City, country or Remote" className={FORM_INPUT} />
      </FormField>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Start month" required>
          <input type="month" value={d.start || ''} onChange={set('start')} className={FORM_INPUT} />
        </FormField>
        <FormField label="End month" required={!d.current}>
          <input
            type="month"
            value={d.current ? '' : d.end || ''}
            onChange={set('end')}
            disabled={d.current}
            className={`${FORM_INPUT} disabled:opacity-50 disabled:bg-[#F7F8F9]`}
          />
        </FormField>
      </div>
      <label className="inline-flex items-center gap-2 text-[13.5px] text-gray-800 cursor-pointer">
        <input
          type="checkbox"
          checked={d.current}
          onChange={(e) => setD((x) => ({ ...x, current: e.target.checked }))}
          className="w-4 h-4 accent-emerald-600"
        />
        I currently work here
      </label>
      <FormField label="Description">
        <textarea
          value={d.description || ''}
          onChange={set('description')}
          rows={3}
          placeholder="What did you work on?"
          className={`${FORM_INPUT} resize-y`}
        />
      </FormField>
    </Modal>
  );
}

const EMPTY_PROJECT = {
  title: '',
  type: null,
  role: '',
  client: '',
  date: '',
  link: '',
  description: '',
  skills: [],
  images: [],
  imageUrl: null,
};

/** Left panel: cover preview + all project photos. */
function ProjectGallery({ images, cover, onAdd, onRemove, onSetCover, uploading }) {
  const fileRef = useRef(null);
  const canAdd = images.length < MAX_PROJECT_IMAGES;

  const pick = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length) onAdd(files);
  };

  return (
    <div className="space-y-4">
      <input ref={fileRef} type="file" accept={IMAGE_ACCEPT} multiple className="hidden" onChange={pick} />

      <div>
        <p className="text-[13.5px] text-gray-800 mb-2">Cover image:</p>
        {cover ? (
          <div className="relative rounded-xl overflow-hidden bg-white">
            <img src={cover} alt="Project cover" className="w-full aspect-[4/3] object-cover" />
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 text-white text-[11.5px] font-medium backdrop-blur-sm">
              <Star className="w-3 h-3 fill-white" /> Cover
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="w-full aspect-[4/3] rounded-xl border-2 border-dashed border-gray-300 hover:border-emerald-500 bg-white flex flex-col items-center justify-center gap-2 text-[13px] text-gray-500 hover:text-emerald-700 cursor-pointer transition-colors"
          >
            {uploading ? <Loader2 className="w-7 h-7 animate-spin" /> : <ImagePlus className="w-7 h-7" />}
            <span className="font-medium">{uploading ? 'Uploading...' : 'Upload project photos'}</span>
            <span className="text-[11.5px] text-gray-400">PNG, JPG, GIF or WebP · up to 5 MB each</span>
          </button>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[13.5px] text-gray-800">Project photos:</p>
          <span className="text-[12px] text-gray-400">
            {images.length}/{MAX_PROJECT_IMAGES}
          </span>
        </div>
        <ul className="grid grid-cols-3 gap-2.5">
          {images.map((url) => {
            const isCover = url === cover;
            return (
              <li key={url} className="relative group">
                <button
                  type="button"
                  onClick={() => onSetCover(url)}
                  title={isCover ? 'Cover image' : 'Set as cover'}
                  className={`block w-full rounded-lg overflow-hidden ring-2 transition cursor-pointer ${
                    isCover ? 'ring-emerald-500' : 'ring-transparent hover:ring-gray-300'
                  }`}
                >
                  <img src={url} alt="" className="w-full aspect-square object-cover" />
                </button>
                {isCover && (
                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-medium pointer-events-none">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(url)}
                  aria-label="Remove photo"
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            );
          })}
          {canAdd && (
            <li>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                aria-label="Add photos"
                className="w-full aspect-square rounded-lg border-2 border-dashed border-gray-300 hover:border-emerald-500 bg-white flex items-center justify-center text-gray-400 hover:text-emerald-700 cursor-pointer transition-colors"
              >
                {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
              </button>
            </li>
          )}
        </ul>
        {images.length > 1 && <p className="text-[11.5px] text-gray-400 mt-2">Click a photo to make it the cover.</p>}
      </div>
    </div>
  );
}

/** Add or edit one self-added past project. */
export function ProjectModal({ initial, onClose, onSave }) {
  const [d, setD] = useState(() => {
    const images = [...(initial?.images || [])];
    if (initial?.imageUrl && !images.includes(initial.imageUrl)) images.unshift(initial.imageUrl);
    return {
      ...EMPTY_PROJECT,
      ...(initial || {}),
      skills: [...(initial?.skills || [])],
      images,
      imageUrl: initial?.imageUrl || images[0] || null,
      id: initial?.id || newId(),
    };
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));

  const addImages = async (files) => {
    const room = MAX_PROJECT_IMAGES - d.images.length;
    if (files.length > room) toast.error(`Only ${room} more photo${room === 1 ? '' : 's'} can be added`);
    setUploading(true);
    try {
      for (const file of files.slice(0, room)) {
        try {
          const url = await api.users.uploadProfileMedia('project', file);
          setD((x) => ({ ...x, images: [...x.images, url], imageUrl: x.imageUrl || url }));
        } catch (err) {
          toast.error(`${file.name}: ${err.message || 'upload failed'}`);
        }
      }
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (url) =>
    setD((x) => {
      const images = x.images.filter((u) => u !== url);
      return { ...x, images, imageUrl: x.imageUrl === url ? images[0] || null : x.imageUrl };
    });

  const submit = async () => {
    if (!d.title.trim()) return toast.error('Add a project title');
    setSaving(true);
    try {
      const link = d.link.trim();
      await onSave({
        ...d,
        title: d.title.trim(),
        link: link && !/^https?:\/\//i.test(link) ? `https://${link}` : link,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      size="xl"
      title={initial ? 'Edit project' : 'Add project'}
      onClose={onClose}
      footer={<EditActions onCancel={onClose} onSave={submit} saving={saving || uploading} saveLabel={initial ? 'Save' : 'Add project'} />}
    >
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:h-[70vh]">
        <aside className="bg-[#F7F8F9] p-6 md:overflow-y-auto border-b md:border-b-0 md:border-r border-gray-100">
          <ProjectGallery
            images={d.images}
            cover={d.imageUrl}
            uploading={uploading}
            onAdd={addImages}
            onRemove={removeImage}
            onSetCover={(url) => setD((x) => ({ ...x, imageUrl: url }))}
          />
        </aside>

        <div className="p-6 md:overflow-y-auto space-y-5">
          <FormField label="Project title" required>
            <input value={d.title} onChange={set('title')} placeholder="e.g. Pet Care Website" className={FORM_INPUT} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Completed">
              <input type="month" value={d.date || ''} onChange={set('date')} className={FORM_INPUT} />
            </FormField>
            <FormField label="Project link">
              <input value={d.link || ''} onChange={set('link')} inputMode="url" placeholder="yourproject.com" className={FORM_INPUT} />
            </FormField>
          </div>
          <FormField label="Description">
            <textarea
              value={d.description || ''}
              onChange={set('description')}
              rows={4}
              placeholder="What was the project and what did you deliver?"
              className={`${FORM_INPUT} resize-y`}
            />
          </FormField>
          <FormField label="Skills used" as="div">
            <TagEditor
              values={d.skills}
              onChange={(skills) => setD((x) => ({ ...x, skills }))}
              options={SKILL_OPTIONS}
              placeholder="Search skills"
              max={12}
              inputClass={FORM_INPUT}
            />
          </FormField>
        </div>
      </div>
    </Modal>
  );
}

/** Read-only viewer for all photos of a project. */
export function ProjectGalleryViewer({ project, onClose }) {
  const images = (project.images?.length ? project.images : [project.imageUrl]).filter(Boolean);
  const [active, setActive] = useState(project.imageUrl && images.includes(project.imageUrl) ? project.imageUrl : images[0]);
  return (
    <Modal size="xl" title={project.title} onClose={onClose}>
      <div className="p-6 space-y-4">
        <img src={active} alt={project.title} className="w-full max-h-[60vh] object-contain rounded-xl bg-[#F7F8F9]" />
        {images.length > 1 && (
          <ul className="flex gap-2.5 overflow-x-auto pb-1">
            {images.map((url) => (
              <li key={url} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setActive(url)}
                  className={`block w-20 h-20 rounded-lg overflow-hidden ring-2 cursor-pointer ${url === active ? 'ring-emerald-500' : 'ring-transparent hover:ring-gray-300'}`}
                >
                  <img src={url} alt="" className="w-full h-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
