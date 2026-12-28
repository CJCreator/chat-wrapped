'use client';

import { Lock, X } from 'lucide-react';
import { ResultsSkeleton } from '@/components/ResultsSkeleton';
import { button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/I18nProvider';
import type { CardFormat, ProgressPhase } from '@/lib/types';

/** Reading the file. It is already the results page in outline, with progress where the title will be. */
export function ProgressScreen({ pct, count, phase, format, onCancel }: {
  pct: number; count: number; phase: ProgressPhase; format: CardFormat; onCancel: () => void;
}) {
  const { t } = useT();
  const crunching = phase === 'crunching';
  const safe = crunching ? 100 : Math.min(100, Math.max(0, Math.round(pct)));
  return (
    <ResultsSkeleton
      format={format}
      active={crunching}
      bar={
        <button type="button" onClick={onCancel} className={`${button('ghost')} px-3`}>
          <X size={18} aria-hidden="true" />
          {t('progress.cancel')}
        </button>
      }
      header={
        <div data-progress-phase={phase} className="max-w-md">
          <h1 className="sr-only">{t('landing.brand')}</h1>
          <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-accent-ink">
            <Lock size={14} aria-hidden="true" className="shrink-0" />
            {t('progress.private')}
          </p>
          <span role="status" className="sr-only">
            {t(crunching ? 'progress.liveCrunching' : 'progress.liveReading')}
          </span>
          <p aria-hidden="true" className="mt-2 font-display text-display font-bold tabular-nums">{safe}%</p>
          <div
            role="progressbar"
            aria-label={t('progress.barLabel')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={safe}
            className="mt-4 h-2 overflow-hidden rounded-full bg-raised forced-colors:border"
          >
            <div
              className="h-full rounded-full bg-accent transition-transform duration-200 motion-reduce:transition-none forced-colors:bg-[Highlight]"
              style={{ transform: `translateX(${safe - 100}%)` }}
            />
          </div>
          <p className="mt-4 font-semibold tabular-nums">
            {crunching ? t('progress.crunching') : count > 0 ? t('progress.reading', { count }) : t('progress.opening')}
          </p>
          <p className="mt-1 text-sm text-muted">{t('progress.sub')}</p>
        </div>
      }
    />
  );
}
