'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { renderCard } from '@/lib/export';
import { useT } from '@/lib/i18n/I18nProvider';
import { useBackButton } from '@/lib/useBackButton';

interface CardZoomProps {
  n: number;
  title: string;
  cacheKey: string;
  getCard: () => HTMLElement | null;
  disabled: boolean;
  children: ReactNode;
}

/** Tap a card to see the exact PNG that would be exported, full screen. */
export function CardZoom({ n, title, cacheKey, getCard, disabled, children }: CardZoomProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const { t } = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  useBackButton(open, () => setOpen(false));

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
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl('');
      setFailed(false);
    };
  }, [open, cacheKey, getCard]);

  return (
    <>
      <button
        type="button"
        aria-label={t('results.zoomOpen', { title })}
        aria-describedby={`card-${n}`}
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="block w-full cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:cursor-default"
      >
        {children}
      </button>
      {open && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('results.zoomDialog')}
          className="fixed inset-0 z-50 flex flex-col items-center gap-4 overflow-y-auto bg-bg/95 p-4"
        >
          <div className="flex w-full max-w-md justify-end">
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-11 rounded-xl border border-line bg-card px-5 text-sm font-semibold text-ink hover:bg-elev focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
            >
              {t('results.zoomClose')}
            </button>
          </div>
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={t('results.zoomAlt', { title })} className="h-auto w-full max-w-md rounded-2xl" />
          ) : (
            <p role="status" className="text-sm text-mut">
              {failed ? t('results.exportFailed') : t('results.zoomPreparing')}
            </p>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
