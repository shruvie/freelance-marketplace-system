'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CaretDownIcon, MagnifyingGlassIcon } from '@phosphor-icons/react';
import { getCountries, findCountryByName, flagSrc } from '@/lib/countries';

function Flag({ code }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={flagSrc(code)} alt="" width={22} height={15} className="w-[22px] h-[15px] rounded-[2px] object-cover shrink-0 ring-1 ring-black/5" />
  );
}

/** Searchable country picker: flag and name only, India first. Value is the country name. */
export default function CountrySelect({ value, onChange, placeholder = 'Select a country' }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const listRef = useRef(null);

  const countries = getCountries();
  const selected = findCountryByName(value);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? countries.filter(c => c.name.toLowerCase().includes(q)) : countries;
  }, [countries, search]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const openList = () => {
    setSearch('');
    setActive(Math.max(0, countries.findIndex(c => c.code === selected?.code)));
    setOpen(true);
  };

  const choose = (country) => {
    onChange(country.name);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (filtered[active]) choose(filtered[active]); }
    else if (e.key === 'Escape') { setOpen(false); }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openList())}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="w-full flex items-center gap-2.5 sm:text-sm border border-gray-200 rounded-md py-2.5 px-3 bg-white text-left focus:outline-none focus:border-[#34C759]"
      >
        {selected ? (
          <>
            <Flag code={selected.code} />
            <span className="flex-1 truncate text-gray-900">{selected.name}</span>
          </>
        ) : (
          <span className="flex-1 text-gray-400">{placeholder}</span>
        )}
        <CaretDownIcon className={`h-4 w-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100">
            <MagnifyingGlassIcon className="h-4 w-4 text-gray-400" />
            <input
              autoFocus
              value={search}
              onChange={(e) => { setSearch(e.target.value); setActive(0); }}
              onKeyDown={onKeyDown}
              placeholder="Search countries"
              className="flex-1 text-sm outline-none text-gray-900 placeholder-gray-400"
            />
          </div>
          <ul ref={listRef} role="listbox" className="max-h-60 overflow-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-gray-500">No country found</li>
            ) : filtered.map((c, i) => (
              <li
                key={c.code}
                role="option"
                aria-selected={selected?.code === c.code}
                onMouseDown={(e) => { e.preventDefault(); choose(c); }}
                onMouseEnter={() => setActive(i)}
                className={`flex items-center gap-2.5 px-3 py-2 text-sm cursor-pointer ${
                  i === active ? 'bg-green-50' : ''
                } ${selected?.code === c.code ? 'font-medium text-gray-900' : 'text-gray-700'}`}
              >
                <Flag code={c.code} />
                <span className="truncate">{c.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
