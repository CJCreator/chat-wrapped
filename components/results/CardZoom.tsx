'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/Dialog';
import { renderCard } from '@/lib/export';
import { useT } from '@/lib/i18n/I18nProvider';
import type { CardFormat } from '@/lib/types';

interface CardZoomProps {
  title: string;
  cacheKey: string;
  getCard: () => HTMLElement | null;
  format: CardFormat;
  disabled: boolean;
  children: ReactNode;
}

/**
 * Tap a card to see the exact PNG that would be exported, full screen. The button lies over the card instead of
 * around it, so screen readers can read the card's own headings and numbers.
 */
export function CardZoom({ title, cacheKey, getCard, format, disabled, children }: CardZoomProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const { t } = useT();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const card = getCard();
    if (!card) return;
    let objectUrl = '';
    let cancelled = false;
    renderCard(card, cacheKey).then(
      (blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      },
      () => { if (!cancelled) setFailed(true); },
    );
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl('');
      setFailed(false);
    };
  }, [open, cacheKey, getCard]);

  return (
    <>
      {children}
      <button
        type="button"
        aria-label={t('results.zoomOpen', { title })}
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="absolute inset-0 w-full cursor-zoom-in rounded-card disabled:cursor-default"
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        focusRef={closeRef}
        aria-label={t('results.zoomDialog')}
        className="m-auto max-h-dvh w-[min(100%,28rem)] max-w-none overflow-y-auto overscroll-contain bg-transparent p-4 text-ink transition-[opacity,scale,display,overlay] transition-discrete duration-200 ease-glide not-open:scale-95 not-open:opacity-0 starting:open:scale-95 starting:open:opacity-0 backdrop:bg-black/80 motion-reduce:transition-none"
      >
        <button ref={closeRef} type="button" onClick={() => setOpen(false)} className={`${button('secondary')} mb-3 ml-auto flex`}>
          <X size={18} aria-hidden="true" />
          {t('results.zoomClose')}
        </button>
        {/* The box has the picture's shape from the start, so nothing jumps when it arrives. */}
        <div className={`flex w-full items-center justify-center overflow-hidden rounded-panel bg-surface ${format === 'story' ? 'aspect-[1080/1920]' : 'aspect-[4/5]'}`}>
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={t('results.zoomAlt', { title })} className="size-full" />
          ) : (
            open && (
              <p role="status" className="p-6 text-center text-sm text-muted">
                {t(failed ? 'results.exportFailed' : 'results.zoomPreparing')}
              </p>
            )
          )}
        </div>
      </Dialog>
    </>
  );
}
