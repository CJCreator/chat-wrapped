'use client';

import { useT } from '@/lib/i18n/I18nProvider';
import type { WrapOptions } from '@/types/chat';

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
            className={`min-h-11 min-w-0 flex-1 rounded-[10px] px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50 motion-reduce:transition-none ${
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
  const { t } = useT();
  const set = <K extends keyof WrapOptions>(key: K, value: WrapOptions[K]) => onChange({ ...options, [key]: value });
  const dateRanges: { value: WrapOptions['dateRange']; label: string }[] = [
    { value: 'latest-year', label: t('results.latestYear') },
    { value: 'all-time', label: t('results.allTime') },
  ];
  const themes: { value: WrapOptions['cardTheme']; label: string }[] = [
    { value: 'dark', label: t('results.dark') },
    { value: 'neon', label: t('results.neon') },
    { value: 'pastel', label: t('results.pastel') },
  ];
  const formats: { value: WrapOptions['cardFormat']; label: string }[] = [
    { value: 'post', label: t('results.formatPost') },
    { value: 'story', label: t('results.formatStory') },
  ];
  const anonymize: { value: WrapOptions['anonymizeMode']; label: string }[] = [
    { value: 'off', label: t('results.namesOff') },
    { value: 'first', label: t('results.namesFirst') },
    { value: 'initials', label: t('results.namesInitials') },
    { value: 'mask', label: t('results.namesMask') },
  ];
  return (
    <div className={`flex gap-x-6 gap-y-4 ${className}`}>
      <Segmented label={t('results.dateRange')} value={options.dateRange} items={dateRanges} disabled={disabled} onChange={(v) => set('dateRange', v)} />
      <Segmented label={t('results.theme')} value={options.cardTheme} items={themes} disabled={disabled} onChange={(v) => set('cardTheme', v)} />
      <Segmented label={t('results.format')} value={options.cardFormat} items={formats} disabled={disabled} onChange={(v) => set('cardFormat', v)} />
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-mut">{t('results.hideNames')}</span>
        <select
          value={options.anonymizeMode}
          disabled={disabled}
          onChange={(e) => set('anonymizeMode', e.target.value as WrapOptions['anonymizeMode'])}
          className="min-h-11 rounded-xl border border-line bg-bg px-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50"
        >
          {anonymize.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
    </div>
  );
}
