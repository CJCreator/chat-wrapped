'use client';

import { useLayoutEffect, useRef } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useT } from '@/lib/i18n/I18nProvider';

interface ReorderButtonsProps {
  title: string;
  canUp: boolean;
  canDown: boolean;
  disabled: boolean;
  onMove: (dir: -1 | 1) => void;
}

const BUTTON =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-ink transition motion-reduce:transition-none hover:bg-elev focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-40 disabled:hover:bg-transparent';

/** Earlier / later buttons. Focus stays on the pressed button after the card has moved. */
export function ReorderButtons({ title, canUp, canDown, disabled, onMove }: ReorderButtonsProps) {
  const { t } = useT();
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);
  const pressed = useRef<-1 | 1 | null>(null);

  // Moving the block in the DOM drops focus, and a button that has just become disabled
  // cannot hold it, so fall back to the other one.
  useLayoutEffect(() => {
    const dir = pressed.current;
    if (dir === null) return;
    pressed.current = null;
    const preferred = dir === -1 ? upRef.current : downRef.current;
    const other = dir === -1 ? downRef.current : upRef.current;
    const target = preferred && !preferred.disabled ? preferred : other;
    if (!target || target.disabled) return;
    if (document.activeElement !== target) target.focus({ preventScroll: true });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.closest('[data-card-slot]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  });

  const press = (dir: -1 | 1) => {
    pressed.current = dir;
    onMove(dir);
  };

  return (
    <>
      <button
        ref={upRef}
        type="button"
        aria-label={t('cardActions.moveEarlier', { title })}
        disabled={disabled || !canUp}
        onClick={() => press(-1)}
        className={BUTTON}
      >
        <ArrowUp aria-hidden="true" className="h-5 w-5" />
      </button>
      <button
        ref={downRef}
        type="button"
        aria-label={t('cardActions.moveLater', { title })}
        disabled={disabled || !canDown}
        onClick={() => press(1)}
        className={BUTTON}
      >
        <ArrowDown aria-hidden="true" className="h-5 w-5" />
      </button>
    </>
  );
}
