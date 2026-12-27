'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { WrapOptions } from '@/types/chat';
import { useT } from '@/lib/i18n/I18nProvider';
import { useBackButton } from '@/lib/useBackButton';
import { Controls } from './Controls';

interface CustomizeSheetProps {
  open: boolean;
  options: WrapOptions;
  disabled: boolean;
  onChange(next: WrapOptions): void;
  onReset(): void;
  onClose(): void;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';

/** The mobile Customize bottom sheet: a native modal dialog, so focus is trapped and the page behind is inert. */
export function CustomizeSheet({ open, options, disabled, onChange, onReset, onClose }: CustomizeSheetProps) {
  const { t } = useT();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const [resetDone, setResetDone] = useState(false);
  useBackButton(open, onClose);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const page = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    doneRef.current?.focus();
    const wide = window.matchMedia('(min-width: 640px)');
    const onWide = () => wide.matches && closeRef.current();
    wide.addEventListener('change', onWide);
    return () => {
      wide.removeEventListener('change', onWide);
      setResetDone(false);
      document.body.style.overflow = page;
      if (dialog.open) dialog.close();
      opener?.focus();
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => open && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-card p-0 text-ink backdrop:bg-bg/70 sm:hidden"
    >
      {open && (
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id={titleId} className="min-w-0 font-display text-xl">{t('customize.sheetTitle')}</h2>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onReset();
                  setResetDone(true);
                }}
                className={`min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-elev disabled:opacity-50 ${focusRing}`}
              >
                {t('customize.reset')}
              </button>
              <button
                ref={doneRef}
                type="button"
                onClick={onClose}
                className={`min-h-11 rounded-xl bg-green px-5 text-sm font-bold text-bg ${focusRing}`}
              >
                {t('customize.done')}
              </button>
            </div>
          </div>
          <p role="status" className="mb-3 text-sm font-semibold text-green empty:hidden">
            {resetDone ? t('results.resetDone') : null}
          </p>
          <Controls options={options} onChange={onChange} disabled={disabled} className="flex-col" />
        </div>
      )}
    </dialog>
  );
}
