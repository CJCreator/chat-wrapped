'use client';

import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { field } from '@/components/ui/button';
import { Segmented } from '@/components/ui/Segmented';
import { useT } from '@/lib/i18n/I18nProvider';
import { THEMES } from '@/lib/theme';
import type { ThemeName } from '@/lib/types';
import type { WrapOptions } from '@/types/chat';

/** A tiny card in the theme's own colours, so the choice is seen and not just read. */
function Swatch({ theme }: { theme: ThemeName }) {
  const { card, line, a1, a2, a3 } = THEMES[theme];
  return (
    <svg viewBox="0 0 16 20" aria-hidden="true" className="h-5 w-4 shrink-0">
      <rect x="0.5" y="0.5" width="15" height="19" rx="3.5" fill={card} stroke={line} />
      <path d="M4 6h8" stroke={a1} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M4 10.5h6" stroke={a2} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M4 15h3" stroke={a3} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

const Shape = ({ height }: { height: number }) => (
  <svg viewBox="0 0 16 20" aria-hidden="true" className="h-5 w-4 shrink-0">
    <rect x="3" y={10 - height / 2} width="10" height={height} rx="2" fill="none" stroke="currentColor" strokeWidth="1.75" />
  </svg>
);

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span aria-hidden="true" className="eyebrow">{label}</span>
      {children}
    </div>
  );
}

interface ControlsProps {
  options: WrapOptions;
  onChange: (next: WrapOptions) => void;
  disabled: boolean;
}

/** The four card settings: theme, format, date range and "Hide names". */
export function Controls({ options, onChange, disabled }: ControlsProps) {
  const { t } = useT();
  const namesId = useId();
  const set = <K extends keyof WrapOptions>(key: K, value: WrapOptions[K]) => onChange({ ...options, [key]: value });
  return (
    <div className="flex flex-col gap-4">
      <Row label={t('results.theme')}>
        <Segmented
          label={t('results.theme')}
          value={options.cardTheme}
          disabled={disabled}
          onChange={(v) => set('cardTheme', v)}
          options={[
            { value: 'dark', label: t('results.dark'), icon: <Swatch theme="dark" /> },
            { value: 'neon', label: t('results.neon'), icon: <Swatch theme="neon" /> },
            { value: 'pastel', label: t('results.pastel'), icon: <Swatch theme="pastel" /> },
          ]}
        />
      </Row>
      <Row label={t('results.format')}>
        <Segmented
          label={t('results.format')}
          value={options.cardFormat}
          disabled={disabled}
          onChange={(v) => set('cardFormat', v)}
          options={[
            { value: 'post', label: t('results.formatPost'), icon: <Shape height={12.5} /> },
            { value: 'story', label: t('results.formatStory'), icon: <Shape height={17.5} /> },
          ]}
        />
      </Row>
      <Row label={t('results.dateRange')}>
        <Segmented
          label={t('results.dateRange')}
          value={options.dateRange}
          disabled={disabled}
          onChange={(v) => set('dateRange', v)}
          options={[
            { value: 'latest-year', label: t('results.latestYear') },
            { value: 'all-time', label: t('results.allTime') },
          ]}
        />
      </Row>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={namesId} className="eyebrow">{t('results.hideNames')}</label>
        <div className="relative">
          <select
            id={namesId}
            aria-describedby={`${namesId}-hint`}
            value={options.anonymizeMode}
            disabled={disabled}
            onChange={(e) => set('anonymizeMode', e.target.value as WrapOptions['anonymizeMode'])}
            className={`${field} cursor-pointer appearance-none pr-10 text-sm! font-semibold`}
          >
            <option value="off">{t('results.namesOff')}</option>
            <option value="first">{t('results.namesFirst')}</option>
            <option value="initials">{t('results.namesInitials')}</option>
            <option value="mask">{t('results.namesMask')}</option>
          </select>
          <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 my-auto text-muted" />
        </div>
        <p id={`${namesId}-hint`} className="text-xs text-muted">{t('customize.hideNamesHint')}</p>
      </div>
    </div>
  );
}
