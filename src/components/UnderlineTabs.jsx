'use client';

import { motion } from 'framer-motion';

/**
 * Text tabs with an animated green underline under the active one.
 * tabs: [{ value, label }]
 */
export default function UnderlineTabs({ tabs, value, onChange, layoutId = 'underline-tabs', className = '' }) {
  return (
    <div
      role="tablist"
      className={`flex items-center gap-6 overflow-x-auto overflow-y-hidden no-scrollbar [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={`relative shrink-0 pt-1 pb-2.5 text-[14px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              active ? 'text-gray-900' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {tab.label}
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-emerald-500"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
