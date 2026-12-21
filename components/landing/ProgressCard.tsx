'use client';

import { nf } from '@/lib/format';

export function ProgressCard({
  pct,
  count,
  onCancel,
}: {
  pct: number;
  count: number;
  onCancel: () => void;
}) {
  const safe = Math.min(100, Math.max(0, Math.round(pct)));
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto flex w-full max-w-[440px] flex-col gap-4 rounded-card border border-line bg-card p-7"
    >
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-elev px-3 py-1 text-xs font-semibold text-mut">
        <span className="h-2 w-2 rounded-full bg-green" />
        On this device
      </span>
      <div className="font-display text-6xl font-bold tracking-tight text-green">{safe}%</div>
      <p className="text-base font-semibold text-ink">
        {count > 0 ? `Reading ${nf(count)} messages…` : 'Opening your chat…'}
      </p>
      <div
        role="progressbar"
        aria-label="Reading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safe}
        className="h-3 w-full overflow-hidden rounded-full bg-elev"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-green to-yellow transition-[width] duration-200"
          style={{ width: `${safe}%` }}
        />
      </div>
      <p className="text-sm text-mut">Reading names, times and emojis on this device.</p>
      <p className="text-sm font-medium text-ink">🔒 Nothing leaves your device</p>
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex min-h-11 w-fit items-center px-3 text-sm font-semibold text-mut underline underline-offset-4 hover:text-ink"
      >
        Cancel
      </button>
    </div>
  );
}
