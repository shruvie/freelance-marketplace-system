'use client';

import { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, Paperclip, Plus, SendHorizontal, X } from 'lucide-react';
import toast from 'react-hot-toast';

const ACCEPT = '.png,.jpg,.jpeg,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip';
const MAX_FILE_MB = 10;

const MENU_ITEM_CLS =
  'w-full flex items-center gap-3 px-4 py-3 text-[14px] text-gray-900 hover:bg-[#F5F7F8] transition-colors cursor-pointer';

/**
 * `onSend({ text, file })` resolves to true once the message is saved; otherwise the draft is kept.
 * Files and terms belong to a project, so the + menu only shows when `onProposeTerms` is given.
 */
export default function ChatComposer({ recipientName, onProposeTerms, onSend }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);
  const textRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e) => {
      if (!menuRef.current?.contains(e.target)) setMenuOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleFileChange = (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    if (picked.size > MAX_FILE_MB * 1024 * 1024) {
      toast.error(`Files can be up to ${MAX_FILE_MB} MB`);
      return;
    }
    setFile(picked);
    textRef.current?.focus();
  };

  const canSend = Boolean(text.trim() || file) && !(Boolean(file) && sending);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSend) return;
    const trimmed = text.trim();
    const attachedFile = file;

    if (!attachedFile) {
      // Clear immediately for optimistic instant text sending; restore only on failure
      setText('');
      textRef.current?.focus();
      const sent = await onSend({ text: trimmed, file: null });
      if (!sent) {
        setText((prev) => prev || trimmed);
      }
      return;
    }

    setSending(true);
    const sent = await onSend({ text: trimmed, file: attachedFile });
    if (sent) {
      setText('');
      setFile(null);
    }
    setSending(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      {file && (
        <div className="inline-flex max-w-full items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12.5px] text-gray-700">
          <Paperclip className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{file.name}</span>
          <button
            type="button"
            onClick={() => setFile(null)}
            disabled={sending}
            aria-label="Remove attachment"
            className="p-1 rounded-full hover:bg-gray-200 cursor-pointer disabled:opacity-40"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 p-1 rounded-full bg-white border border-gray-300 focus-within:border-emerald-600 transition-colors">
        {onProposeTerms && (
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Add to conversation"
              aria-expanded={menuOpen}
              className="w-10 h-10 rounded-full bg-gray-200 hover:bg-gray-300 text-gray-900 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className={`w-5 h-5 transition-transform ${menuOpen ? 'rotate-45' : ''}`} />
            </button>

            {menuOpen && (
              <div className="absolute left-0 bottom-full mb-3 w-52 py-1.5 rounded-2xl bg-white border border-gray-200 shadow-lg z-20 divide-y divide-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className={MENU_ITEM_CLS}
                >
                  <Paperclip className="w-4 h-4" /> Attach file
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onProposeTerms();
                  }}
                  className={MENU_ITEM_CLS}
                >
                  <FileText className="w-4 h-4" /> Propose terms
                </button>
              </div>
            )}
          </div>
        )}

        <input ref={fileInputRef} type="file" accept={ACCEPT} onChange={handleFileChange} className="hidden" />

        <input
          ref={textRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          readOnly={Boolean(file) && sending}
          placeholder={`Message ${recipientName || 'participant'}`}
          aria-label="Message"
          className="flex-1 min-w-0 px-3 py-2 text-[14px] text-gray-900 placeholder-gray-500 bg-transparent outline-none"
        />

        <button
          type="submit"
          disabled={!canSend}
          aria-label={sending ? 'Sending' : 'Send message'}
          className="w-10 h-10 shrink-0 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default"
        >
          {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <SendHorizontal className="w-5 h-5" />}
        </button>
      </div>
    </form>
  );
}
