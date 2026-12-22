'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useT } from '@/lib/i18n/I18nProvider';
import { buildCaption, whatsAppUrl } from '@/lib/shareLoop';

const BUTTON =
  'inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';

export function ShareToast({ open, onClose }: { open: boolean; onClose(): void }) {
  const { t, lang } = useT();
  const [entered, setEntered] = useState(false);
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLParagraphElement>(null);
  const headingId = useId();

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => {
      cancelAnimationFrame(frame);
      setEntered(false);
      setStatus('idle');
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    headingRef.current?.focus();
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, [open]);

  useEffect(() => {
    if (status === 'manual') {
      areaRef.current?.focus();
      areaRef.current?.select();
    }
  }, [status]);

  const caption = buildCaption(lang);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
  };

  const message = status === 'copied' ? t('share.copied') : status === 'manual' ? t('share.copyHint') : '';

  return (
    <>
      <p role="status" className="sr-only">{message}</p>
      {open && (
        <div
          data-share-toast
          role="region"
          aria-labelledby={headingId}
          onKeyDown={onKeyDown}
          className={`fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 rounded-2xl border border-line bg-card p-4 shadow-xl sm:bottom-6 sm:left-auto sm:right-6 sm:w-[380px] motion-safe:transition motion-safe:duration-200 ${
            entered ? '' : 'motion-safe:translate-y-2 motion-safe:opacity-0'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p ref={headingRef} id={headingId} tabIndex={-1} className="text-base font-bold text-ink outline-none">
              {t('share.title')}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('share.close')}
              className={`${BUTTON} -mr-2 -mt-2 w-11 shrink-0 px-0 text-lg text-mut hover:text-ink`}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <textarea
            ref={areaRef}
            readOnly
            rows={3}
            value={caption}
            aria-label={t('share.captionLabel')}
            className="mt-2 w-full resize-none rounded-xl border border-line bg-bg p-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
          />
          <p aria-hidden="true" className="mt-1 min-h-5 text-xs text-mut">{message}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={copy}
              className={`${BUTTON} flex-1 border border-line text-ink hover:bg-elev`}
            >
              {t('share.copy')}
            </button>
            <a
              href={whatsAppUrl(caption)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${BUTTON} flex-1 bg-green font-bold text-bg hover:brightness-110`}
            >
              {t('share.whatsapp')}
            </a>
          </div>
        </div>
      )}
    </>
  );
}
