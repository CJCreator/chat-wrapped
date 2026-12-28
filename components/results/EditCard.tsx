'use client';

import { useId, useLayoutEffect, useRef } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { button, field } from '@/components/ui/button';
import { clipGraphemes, HEADLINE_MAX } from '@/lib/cardText';
import { useT } from '@/lib/i18n/I18nProvider';
import { REDUCED_MOTION } from '@/lib/useMediaQuery';

export interface CardMove { canUp: boolean; canDown: boolean; onMove: (dir: -1 | 1) => void }

interface EditCardProps {
  id: string;
  title: string;
  headline: string;
  onHeadlineChange: (text: string | null) => void;
  move?: CardMove;
  disabled: boolean;
}

/** What the Edit button under a card opens: its headline and its place in the deck. Kept in memory only. */
export function EditCard({ id, title, headline, onHeadlineChange, move, disabled }: EditCardProps) {
  const { t } = useT();
  const hintId = useId();
  return (
    <div id={id} className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-3">
      <div>
        <label className="flex flex-col gap-1.5">
          <span className="eyebrow">{t('cardActions.headlineField')}</span>
          <input
            type="text"
            dir="auto"
            value={headline}
            disabled={disabled}
            aria-describedby={hintId}
            onChange={(e) => onHeadlineChange(clipGraphemes(e.target.value, HEADLINE_MAX) || null)}
            className={field}
          />
        </label>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p id={hintId} className="min-w-0 text-xs text-muted">{t('cardActions.headlineHint', { max: HEADLINE_MAX })}</p>
          <button type="button" disabled={disabled || !headline} onClick={() => onHeadlineChange(null)} className={`${button('ghost')} -mr-1 shrink-0 px-3`}>
            {t('cardActions.resetHeadline')}
          </button>
        </div>
      </div>
      {move && <MoveButtons title={title} move={move} disabled={disabled} />}
    </div>
  );
}

/** Focus stays on the pressed button after the card has moved. */
function MoveButtons({ title, move, disabled }: { title: string; move: CardMove; disabled: boolean }) {
  const { t } = useT();
  const labelId = useId();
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
    const calm = window.matchMedia(REDUCED_MOTION).matches;
    target.closest('[data-card-slot]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  });

  const press = (dir: -1 | 1) => {
    pressed.current = dir;
    move.onMove(dir);
  };

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-1.5">
      <span id={labelId} className="eyebrow">{t('cardActions.position')}</span>
      <div className="grid grid-cols-2 gap-2">
        <button
          ref={upRef}
          type="button"
          aria-label={t('cardActions.moveEarlier', { title })}
          disabled={disabled || !move.canUp}
          onClick={() => press(-1)}
          className={button('outline')}
        >
          <ArrowUp size={16} aria-hidden="true" />
          {t('cardActions.earlier')}
        </button>
        <button
          ref={downRef}
          type="button"
          aria-label={t('cardActions.moveLater', { title })}
          disabled={disabled || !move.canDown}
          onClick={() => press(1)}
          className={button('outline')}
        >
          <ArrowDown size={16} aria-hidden="true" />
          {t('cardActions.later')}
        </button>
      </div>
    </div>
  );
}
