'use client';

import { useState } from 'react';
import { CARDS } from '@/components/cards';
import { downloadAll } from '@/lib/export';
import type { WrapOptions } from '@/types/chat';
import type { ChatStatsView } from '@/lib/types';
import { CardBlock } from './CardBlock';

interface ResultsViewProps {
  stats: ChatStatsView;
  options: WrapOptions;
  onOptionsChange: (next: WrapOptions) => void;
  onBack: () => void;
}

const CARD_TITLES = ['Overview', 'Chatterbox', 'Night owl', 'Vibe check', 'Always on call', 'Hall of fame'];
const identity = (sender: string) => sender;

const DATE_RANGES: { value: WrapOptions['dateRange']; label: string }[] = [
  { value: 'latest-year', label: 'Latest year' },
  { value: 'all-time', label: 'All time' },
];
const THEMES: { value: WrapOptions['cardTheme']; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'neon', label: 'Neon' },
  { value: 'pastel', label: 'Pastel' },
];
const FORMATS: { value: WrapOptions['cardFormat']; label: string }[] = [
  { value: 'post', label: 'Post' },
  { value: 'story', label: 'Story' },
];
const ANONYMIZE: { value: WrapOptions['anonymizeMode']; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'first', label: 'First name' },
  { value: 'initials', label: 'Initials' },
  { value: 'mask', label: 'Full mask' },
];

function Segmented<T extends string>({ label, value, items, onChange }: {
  label: string; value: T; items: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-mut">{label}</span>
      <div role="group" aria-label={label} className="flex rounded-xl border border-line bg-bg p-0.5">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={item.value === value}
            onClick={() => onChange(item.value)}
            className={`h-9 rounded-[10px] px-3 text-sm font-semibold transition ${
              item.value === value ? 'bg-green text-bg' : 'text-mut hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ResultsView({ stats, options, onOptionsChange, onBack }: ResultsViewProps) {
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof WrapOptions>(key: K, value: WrapOptions[K]) => onOptionsChange({ ...options, [key]: value });

  const handleDownloadAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await downloadAll(options.cardFormat);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-bg pb-16 text-ink">
      <div className="sticky top-0 z-20 border-b border-line bg-card">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end gap-x-6 gap-y-3 px-4 py-3 sm:px-8">
          <button type="button" onClick={onBack} className="h-9 self-center text-sm font-semibold text-mut hover:text-ink">
            &larr; Start over
          </button>
          <Segmented label="Date range" value={options.dateRange} items={DATE_RANGES} onChange={(v) => set('dateRange', v)} />
          <Segmented label="Theme" value={options.cardTheme} items={THEMES} onChange={(v) => set('cardTheme', v)} />
          <Segmented label="Format" value={options.cardFormat} items={FORMATS} onChange={(v) => set('cardFormat', v)} />
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-mut">Hide names</span>
            <select
              value={options.anonymizeMode}
              onChange={(e) => set('anonymizeMode', e.target.value as WrapOptions['anonymizeMode'])}
              className="h-10 rounded-xl border border-line bg-bg px-3 text-sm font-semibold text-ink"
            >
              {ANONYMIZE.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={handleDownloadAll}
            className="h-10 rounded-xl bg-green px-4 text-sm font-bold text-bg transition hover:brightness-110 disabled:opacity-50 lg:ml-auto"
          >
            {busy ? 'Working...' : 'Download all 6 cards (.zip)'}
          </button>
        </div>
        {options.dateRange === 'all-time' && (
          <p className="mx-auto max-w-[1240px] px-4 pb-2 text-xs text-mut sm:px-8">All time uses the newest 100,000 messages.</p>
        )}
      </div>

      <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
        <header className="py-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-4xl leading-tight tracking-tight">{stats.groupTitle}</h1>
            <span className="rounded-full bg-elev px-3 py-1 text-xs font-semibold text-green">Parsed locally</span>
          </div>
          <p className="mt-2 text-sm text-mut">{stats.rangeLabel}</p>
        </header>

        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-8 sm:overflow-visible sm:px-0 sm:pb-0 [&>*]:snap-start">
          {CARDS.map((Card, i) => (
            <CardBlock
              key={i}
              title={CARD_TITLES[i]}
              filename={`wrapped-${i + 1}-${options.cardFormat}.png`}
              theme={options.cardTheme}
              format={options.cardFormat}
              busy={busy}
              onBusyChange={setBusy}
            >
              <Card stats={stats} nameOf={identity} format={options.cardFormat} />
            </CardBlock>
          ))}
        </div>
      </div>
    </main>
  );
}
