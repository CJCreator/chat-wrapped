'use client';

import { useId, useState } from 'react';
import { Pencil } from 'lucide-react';
import { clipGraphemes, HEADLINE_MAX } from '@/lib/cardText';
import { useT } from '@/lib/i18n/I18nProvider';

interface EditHeadlineProps {
  title: string;
  value: string;
  disabled: boolean;
  onChange: (text: string | null) => void;
}

/**
 * "Edit text" button plus its panel. The panel takes a full row of the flex-wrap parent,
 * so it sits under the buttons. It is kept in memory only, never saved.
 */
export function EditHeadline({ title, value, disabled, onChange }: EditHeadlineProps) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const hintId = useId();

  return (
    <div className="contents">
      <button
        type="button"
        aria-label={t('cardActions.editName', { title })}
        aria-expanded={open}
        aria-controls={panelId}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold text-ink transition motion-reduce:transition-none hover:bg-elev focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50 aria-expanded:border-green"
      >
        <Pencil aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span aria-hidden="true">{t('cardActions.editText')}</span>
      </button>
      <div id={panelId} className={`order-last basis-full flex-col gap-2 ${open ? 'flex' : 'hidden'}`}>
        <label className="text-sm font-semibold text-ink">
          {t('cardActions.headlineField')}
          <input
            type="text"
            dir="auto"
            value={value}
            disabled={disabled}
            aria-describedby={hintId}
            onChange={(e) => onChange(clipGraphemes(e.target.value, HEADLINE_MAX) || null)}
            className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-card px-3 text-base font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id={hintId} className="min-w-0 flex-1 text-xs text-mut">{t('cardActions.headlineHint', { max: HEADLINE_MAX })}</p>
          <button
            type="button"
            disabled={disabled || !value}
            onClick={() => onChange(null)}
            className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink transition motion-reduce:transition-none hover:bg-elev focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50"
          >
            {t('cardActions.resetHeadline')}
          </button>
        </div>
      </div>
    </div>
  );
}
