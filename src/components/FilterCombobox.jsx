'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';

/**
 * Text input with a suggestion dropdown. Typing filters live (value is free text);
 * picking a suggestion fills the input with it.
 *
 * options: [{ label: string, tag?: string }]
 * onPick (optional): called with the label when a suggestion is chosen.
 * inputClassName (optional): replaces the default input styling.
 */
export default function FilterCombobox({
  value,
  onChange,
  options,
  placeholder,
  icon: Icon,
  maxResults = 8,
  onPick,
  inputClassName,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const listId = useId();

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return options.slice(0, maxResults);
    const starts = [];
    const contains = [];
    for (const opt of options) {
      const l = opt.label.toLowerCase();
      if (l === q) continue;
      if (l.startsWith(q)) starts.push(opt);
      else if (l.includes(q)) contains.push(opt);
    }
    return [...starts, ...contains].slice(0, maxResults);
  }, [value, options, maxResults]);

  useEffect(() => {
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const pick = (opt) => {
    onChange(opt.label);
    setOpen(false);
    onPick?.(opt.label);
  };

  const onKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && matches[active]) {
        e.preventDefault();
        pick(matches[active]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      {Icon && <Icon className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />}
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        className={
          inputClassName
            ? `${inputClassName} ${Icon ? 'pl-10' : ''} pr-9`
            : `w-full bg-[#F5F7F8] hover:bg-gray-100/90 focus:bg-white rounded-xl ${Icon ? 'pl-10' : 'pl-4'} pr-9 py-2.5 text-sm font-medium text-gray-800 placeholder-gray-400 outline-none ring-1 ring-transparent focus:ring-emerald-500 transition-all`
        }
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            setOpen(false);
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-200/70"
          aria-label="Clear"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}

      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1.5 w-full max-h-64 overflow-y-auto bg-white border border-gray-200/80 rounded-xl shadow-lg py-1"
        >
          {matches.map((opt, i) => (
            <li
              key={`${opt.tag || ''}-${opt.label}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(opt);
              }}
              onMouseEnter={() => setActive(i)}
              className={`px-3.5 py-2 text-[13px] flex items-center justify-between gap-2 cursor-pointer ${
                i === active ? 'bg-emerald-50 text-emerald-800' : 'text-gray-700'
              }`}
            >
              <span className="truncate">{opt.label}</span>
              {opt.tag && <span className="text-[10.5px] text-gray-400 shrink-0">{opt.tag}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
