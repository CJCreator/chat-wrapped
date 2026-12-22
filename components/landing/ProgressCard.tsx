'use client';

import { useT } from '@/lib/i18n/I18nProvider';
import type { ProgressPhase } from '@/lib/types';

export function ProgressCard({
  pct,
  count,
  phase,
  onCancel,
}: {
  pct: number;
  count: number;
  phase: ProgressPhase;
  onCancel: () => void;
}) {
  const { t } = useT();
  const crunching = phase === 'crunching';
  const safe = crunching ? 100 : Math.min(100, Math.max(0, Math.round(pct)));
  return (
    <div
      data-progress-phase={phase}
      className="mx-auto flex w-full max-w-[440px] flex-col gap-4 rounded-card border border-line bg-card p-7"
    >
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-elev px-3 py-1 text-xs font-semibold text-mut">
        <span className="h-2 w-2 rounded-full bg-green" />
        {t('progress.badge')}
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {t(crunching ? 'progress.liveCrunching' : 'progress.liveReading')}
      </span>
      <div className="font-display text-6xl font-bold tracking-tight text-green">{safe}%</div>
      <p className="min-h-6 text-base font-semibold text-ink">
        {crunching ? t('progress.crunching') : count > 0 ? t('progress.reading', { count }) : t('progress.opening')}
      </p>
      <div
        role="progressbar"
        aria-label={t('progress.barLabel')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safe}
        className="h-3 w-full overflow-hidden rounded-full bg-elev"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-green to-yellow transition-[width] duration-200 motion-reduce:transition-none"
          style={{ width: `${safe}%` }}
        />
      </div>
      <p className="text-sm text-mut">{t('progress.sub')}</p>
      <p className="text-sm font-medium text-ink">{t('progress.private')}</p>
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex min-h-11 w-fit items-center px-3 text-sm font-semibold text-mut underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
      >
        {t('progress.cancel')}
      </button>
    </div>
  );
}
