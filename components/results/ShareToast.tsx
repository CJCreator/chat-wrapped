'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Copy, X } from 'lucide-react';
import { button, field } from '@/components/ui/button';
import { useT } from '@/lib/i18n/I18nProvider';
import { buildCaption, whatsAppUrl } from '@/lib/shareLoop';
import { NoticeLine, type Notice } from './Snackbar';

/**
 * It floats, except in short windows, where it would cover everything and sits at the end of the page instead.
 * On wide screens it opens on the left, over the cards: they scroll out from under it, the customize panel cannot.
 * `notice` is what the page message would say. This box covers its place, so it shows it instead.
 */
export function ShareToast({ open, notice, onClose }: { open: boolean; notice: Notice | null; onClose(): void }) {
  const { t, lang } = useT();
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLParagraphElement>(null);
  const headingId = useId();

  useEffect(() => {
    if (!open) return;
    return () => setStatus('idle');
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
          className="mx-4 mb-28 rounded-panel border border-line bg-surface p-4 shadow-pop transition duration-300 ease-glide motion-safe:starting:translate-y-4 motion-safe:starting:opacity-0 sm:mb-6 sm:w-96 tall:fixed tall:inset-x-4 tall:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] tall:z-toast tall:m-0 tall:sm:bottom-6 tall:sm:left-auto tall:sm:right-6 tall:lg:left-6 tall:lg:right-auto"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 pt-2">
              <div role="status" className="text-sm font-semibold not-empty:mb-2">{notice && <NoticeLine notice={notice} />}</div>
              <p ref={headingRef} id={headingId} tabIndex={-1} className="font-semibold text-balance outline-none">
                {t('share.title')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('share.close')}
              className={`${button('ghost', 'icon')} -mr-2 -mt-1`}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <textarea
            ref={areaRef}
            readOnly
            rows={3}
            value={caption}
            aria-label={t('share.captionLabel')}
            className={`${field} mt-2 resize-none py-2.5 text-sm!`}
          />
          <p aria-hidden="true" className="mt-1 min-h-5 text-xs text-muted">{message}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={copy}
              className={`${button('outline')} flex-1`}
            >
              <Copy size={16} aria-hidden="true" />
              {t('share.copy')}
            </button>
            <a
              href={whatsAppUrl(caption)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${button('primary')} flex-1`}
            >
              {t('share.whatsapp')}
            </a>
          </div>
        </div>
      )}
    </>
  );
}
