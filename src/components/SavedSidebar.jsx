'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, X, Bookmark, MapPin, ShieldCheck, ArrowRight, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';

const DRAWER_TRANSITION = {
  type: 'spring',
  stiffness: 380,
  damping: 36,
  mass: 0.85,
};

export default function SavedSidebar({ isOpen, onClose, user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const isClient = user?.role?.toLowerCase() === 'client';
  const storageKey = isClient ? 'saved_freelancers' : 'saved_projects';

  const loadSaved = async () => {
    setLoading(true);
    try {
      const rawIds = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!rawIds.length) {
        setItems([]);
        setLoading(false);
        return;
      }
      const all = isClient
        ? await api.freelancers.getAll()
        : await api.projects.getAll();
      setItems((all || []).filter((item) => rawIds.includes(item.id)));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadSaved();
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const removeSaved = (id) => {
    const rawIds = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const nextIds = rawIds.filter((x) => x !== id);
    localStorage.setItem(storageKey, JSON.stringify(nextIds));
    setItems((prev) => prev.filter((item) => item.id !== id));
    window.dispatchEvent(new Event('saved-items-updated'));
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[70] overflow-hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={onClose}
            className="absolute inset-0 bg-black/25 backdrop-blur-[2px]"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-8">
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={DRAWER_TRANSITION}
              className="w-screen max-w-[440px] bg-white shadow-2xl flex flex-col h-full overflow-hidden border-l border-gray-100"
            >
              <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-amber-50 flex items-center justify-center text-amber-500">
                    <Star className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <h2 className="text-base font-medium text-gray-900">
                      {isClient ? 'Saved Talent' : 'Saved Projects'}
                    </h2>
                    <p className="text-[11px] text-gray-400 font-medium">
                      Bookmarked items for quick access
                    </p>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.92 }}
                  onClick={onClose}
                  className="p-2 text-gray-400 hover:text-gray-800 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#FAFAFB]">
                {loading ? (
                  <div className="space-y-3 p-2" role="status" aria-busy="true">
                    {[1, 2].map((i) => (
                      <div key={i} className="bg-white rounded-2xl p-4 space-y-2.5">
                        <div className="h-3.5 skeleton rounded w-1/3" />
                        <div className="h-4 skeleton rounded w-3/4" />
                        <div className="h-3 skeleton rounded w-1/2" />
                      </div>
                    ))}
                  </div>
                ) : items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-6 py-16">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-500 mb-3">
                      <Bookmark className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-medium text-gray-900 mb-1">
                      Nothing bookmarked yet
                    </h3>
                    <p className="text-xs text-gray-400 font-medium max-w-[240px]">
                      Tap the Save button on any {isClient ? 'freelancer' : 'project'} card to keep it handy here.
                    </p>
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        className="bg-white rounded-2xl p-4 flex flex-col gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-medium text-emerald-600">
                              {isClient ? item.title : item.company}
                            </span>
                            <h4 className="text-sm font-medium text-gray-900 mt-0.5">
                              {isClient ? item.name : item.title}
                            </h4>
                          </div>
                          <button
                            onClick={() => removeSaved(item.id)}
                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
                          <span className="font-medium text-gray-900">
                            {isClient ? item.hourlyRate : `$${item.price}`}
                          </span>
                          <span className="flex items-center gap-1 text-gray-400">
                            <MapPin className="w-3 h-3" /> {item.location}
                          </span>
                          <Link
                            href={isClient ? `/client/find-freelancers` : `/freelancer/find-projects`}
                            onClick={() => {
                              window.dispatchEvent(
                                new CustomEvent('select-saved-item', { detail: item })
                              );
                              onClose();
                            }}
                            className="text-emerald-600 hover:text-emerald-700 font-medium flex items-center gap-1"
                          >
                            Open <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </motion.aside>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
