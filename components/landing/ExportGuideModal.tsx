'use client';

import { useEffect, useRef, useState } from 'react';
import { FileText, Info, MoreVertical, Share, Share2, X, type LucideIcon } from 'lucide-react';
import { nf } from '@/lib/format';

type Platform = 'ios' | 'android';

const STEPS: Record<Platform, { title: string; hint: string; Icon: LucideIcon }[]> = {
  ios: [
    { title: 'Open the chat', hint: 'Tap the group or contact name at the top.', Icon: Info },
    { title: 'Tap Export Chat', hint: 'Scroll down in the info screen and tap Export Chat.', Icon: Share },
    { title: 'Choose Without Media', hint: 'Save to Files, or share it straight to this browser.', Icon: FileText },
  ],
  android: [
    { title: 'Open the chat', hint: 'Tap the three dots at the top right.', Icon: MoreVertical },
    { title: 'Tap More, then Export chat', hint: 'Find it under More in the menu.', Icon: Share2 },
    { title: 'Choose Without media', hint: 'Save the file to your phone, then drop it here.', Icon: FileText },
  ],
};

export function ExportGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Platform>('ios');
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-guide-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-[640px] overflow-y-auto rounded-card border border-line bg-card p-6 outline-none sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="export-guide-title" className="font-display text-2xl font-bold tracking-tight text-ink">
            How to export your chat
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-mut hover:text-ink"
          >
            <X size={20} />
          </button>
        </div>

        <div role="tablist" className="mt-5 flex gap-1 rounded-xl bg-elev p-1">
          {(['ios', 'android'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={tab === p}
              onClick={() => setTab(p)}
              className={`min-h-11 flex-1 rounded-[10px] px-4 text-sm font-semibold ${
                tab === p ? 'bg-green text-bg' : 'text-mut hover:text-ink'
              }`}
            >
              {p === 'ios' ? 'iOS' : 'Android'}
            </button>
          ))}
        </div>

        <ol className="mt-5 flex flex-col gap-3">
          {STEPS[tab].map((s, i) => (
            <li key={s.title} className="flex items-center gap-4 rounded-[18px] bg-elev p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green font-display font-bold text-bg">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-ink">{s.title}</div>
                <div className="text-sm text-mut">{s.hint}</div>
              </div>
              <s.Icon size={28} aria-hidden="true" className="shrink-0 text-green" />
            </li>
          ))}
        </ol>

        <div className="mt-5 rounded-[18px] border border-yellow/30 bg-yellow/10 p-4 text-sm text-yellow">
          WhatsApp exports stop at about 40,000 messages without media. We read up to the newest {nf(100000)}.
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 min-h-11 w-full rounded-[14px] bg-green px-6 py-3.5 font-semibold text-bg"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
