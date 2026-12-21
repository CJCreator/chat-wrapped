'use client';

import type { WrapOptions } from '@/types/chat';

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

function Segmented<T extends string>({ label, value, items, disabled, onChange }: {
  label: string; value: T; items: { value: T; label: string }[]; disabled: boolean; onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-mut">{label}</span>
      <div role="group" aria-label={label} className="flex rounded-xl border border-line bg-bg p-0.5">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            disabled={disabled}
            aria-pressed={item.value === value}
            onClick={() => onChange(item.value)}
            className={`min-h-11 flex-1 rounded-[10px] px-3 text-sm font-semibold transition outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50 ${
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

interface ControlsProps {
  options: WrapOptions;
  onChange: (next: WrapOptions) => void;
  disabled: boolean;
  className?: string;
}

/** The four card settings: date range, theme, format and "Hide names". */
export function Controls({ options, onChange, disabled, className = '' }: ControlsProps) {
  const set = <K extends keyof WrapOptions>(key: K, value: WrapOptions[K]) => onChange({ ...options, [key]: value });
  return (
    <div className={`flex gap-x-6 gap-y-4 ${className}`}>
      <Segmented label="Date range" value={options.dateRange} items={DATE_RANGES} disabled={disabled} onChange={(v) => set('dateRange', v)} />
      <Segmented label="Theme" value={options.cardTheme} items={THEMES} disabled={disabled} onChange={(v) => set('cardTheme', v)} />
      <Segmented label="Format" value={options.cardFormat} items={FORMATS} disabled={disabled} onChange={(v) => set('cardFormat', v)} />
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-mut">Hide names</span>
        <select
          value={options.anonymizeMode}
          disabled={disabled}
          onChange={(e) => set('anonymizeMode', e.target.value as WrapOptions['anonymizeMode'])}
          className="min-h-11 rounded-xl border border-line bg-bg px-3 text-sm font-semibold text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50"
        >
          {ANONYMIZE.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
    </div>
  );
}
