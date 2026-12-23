'use client';

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, FileText, Link2, Loader2, RefreshCw, Send, Upload, X } from 'lucide-react';
import { api } from '@/lib/api';

const INPUT_CLS =
  'w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200/80 text-[13px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 transition';

/** "File (.zip)" → { kind: 'file', ext: '.zip' }; anything else is a link. */
export function parseDeliverableFormat(format) {
  const v = String(format || '').trim();
  if (/^file/i.test(v)) {
    const m = v.match(/\.[a-z0-9]+/i);
    return { kind: 'file', ext: m ? m[0].toLowerCase() : null };
  }
  return { kind: 'link', ext: null };
}

/** Short label for a format column: ".zip" for files, "Link" for links. */
export function formatLabel(format) {
  const { kind, ext } = parseDeliverableFormat(format);
  if (kind === 'file') return ext || 'File';
  const v = String(format || '').trim();
  return !v || v === '—' || /^link$/i.test(v) ? 'Link' : v;
}

const formatSize = (bytes) => {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isValidUrl = (s) => {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

/** One deliverable: a link box for Link deliverables, an upload limited to the extension for File ones. */
function DeliverableInput({ row, value, onChange }) {
  const inputRef = useRef(null);
  const { kind, ext } = parseDeliverableFormat(row.format);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (ext && !file.name.toLowerCase().endsWith(ext)) {
      toast.error(`"${row.name}" needs a ${ext} file`);
      return;
    }
    onChange({ ...value, uploading: true });
    try {
      const uploaded = await api.milestones.uploadDeliverable(file);
      onChange({ file: uploaded, uploading: false });
    } catch (err) {
      toast.error(`${file.name}: ${err.message || 'Upload failed'}`);
      onChange({ ...value, uploading: false });
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12.5px] font-medium text-gray-800 truncate">{row.name}</p>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-gray-200/80 text-[11px] font-medium text-gray-600 shrink-0">
          {kind === 'file' ? <FileText className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
          {kind === 'file' ? ext || 'File' : 'Link'}
        </span>
      </div>

      {kind === 'link' ? (
        <input
          type="url"
          value={value?.url || ''}
          onChange={(e) => onChange({ url: e.target.value })}
          placeholder="https://…"
          className={INPUT_CLS}
        />
      ) : (
        <>
          <input ref={inputRef} type="file" accept={ext || undefined} onChange={pick} className="hidden" />
          {value?.file ? (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-emerald-200 text-[12.5px]">
              <span className="inline-flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate text-gray-800">{value.file.name}</span>
                <span className="text-gray-400 shrink-0">{formatSize(value.file.size)}</span>
              </span>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Replace
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={value?.uploading}
              onClick={() => inputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-gray-300 bg-white hover:border-emerald-500 hover:bg-emerald-50/40 text-[12.5px] font-medium text-gray-600 transition-colors cursor-pointer disabled:cursor-wait"
            >
              {value?.uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Uploading…
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 text-emerald-600" /> Upload {ext || 'file'}
                </>
              )}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Inline form a freelancer uses to submit one milestone: one input per agreed deliverable,
 * matching its format (a link, or a file of the agreed extension).
 */
export default function DeliverableSubmitForm({ milestone, deliverables = [], onSubmitted, onCancel }) {
  const rows = deliverables.length > 0 ? deliverables : [{ name: milestone?.title || 'Deliverable', format: 'Link' }];
  const [values, setValues] = useState(() => rows.map(() => ({})));
  const [busy, setBusy] = useState(false);

  const uploading = values.some((v) => v.uploading);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (uploading) {
      toast.error('Wait for your files to finish uploading');
      return;
    }
    const links = [];
    const attachments = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const v = values[i] || {};
      const { kind } = parseDeliverableFormat(row.format);
      if (kind === 'link') {
        const url = String(v.url || '').trim();
        if (!url) return toast.error(`Add the link for "${row.name}"`);
        if (!isValidUrl(url)) return toast.error(`"${row.name}" needs a full link starting with https://`);
        links.push({ label: row.name, url, deliverable: row.name });
      } else {
        if (!v.file) return toast.error(`Upload the file for "${row.name}"`);
        attachments.push({ ...v.file, deliverable: row.name });
      }
    }

    setBusy(true);
    try {
      await api.milestones.submit(milestone.id, {
        // The server requires a note; it's generated from the deliverables.
        notes: `Submitted ${rows.length} deliverable${rows.length === 1 ? '' : 's'}: ${rows.map((r) => r.name).join(', ')}`,
        links,
        attachments,
      });
      toast.success('Deliverables submitted for client review');
      onSubmitted?.();
    } catch (err) {
      toast.error(err.message || 'Failed to submit deliverables');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/30 p-4 space-y-4"
    >
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-gray-900">Submit deliverables</p>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="p-1 rounded-full text-gray-400 hover:bg-white hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {rows.map((row, i) => (
        <DeliverableInput
          key={`${row.name}-${i}`}
          row={row}
          value={values[i]}
          onChange={(v) => setValues((prev) => prev.map((x, j) => (j === i ? v : x)))}
        />
      ))}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy || uploading}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" /> Submit
        </button>
      </div>
    </form>
  );
}
