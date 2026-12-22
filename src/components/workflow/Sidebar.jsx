'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

/**
 * Right-hand sidebar with a scrolling body and an optional bar pinned to the bottom.
 * Set `dismissible={false}` while a form is open, so a stray click or Esc does not discard it.
 */
export default function Sidebar({
  title,
  onClose,
  headerAction = null,
  footer,
  dismissible = true,
  widthClass = 'max-w-[420px]',
  children,
}) {
  const closeRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  useEffect(() => {
    if (!dismissible) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dismissible, onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        onClick={dismissible ? onClose : undefined}
        className="absolute inset-0 bg-black/30"
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className={`absolute inset-y-0 right-0 w-full ${widthClass} bg-white flex flex-col shadow-xl`}
      >
        <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3.5 border-b border-gray-100">
          <h2 className="text-[18px] font-medium text-gray-900 truncate">{title}</h2>
          <div className="flex items-center gap-2 shrink-0">
            {headerAction}
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              className="p-2 -mr-2 rounded-full text-gray-500 hover:bg-[#F5F7F8] hover:text-gray-900 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-6 pt-2 pb-6 space-y-6">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-gray-200 bg-white space-y-3">{footer}</div>}
      </motion.aside>
    </div>,
    document.body
  );
}
