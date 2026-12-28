'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, RotateCcw, Undo2 } from 'lucide-react';
import { button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/I18nProvider';
import type { WrapOptions } from '@/types/chat';
import type { CoverOptions } from '@/lib/types';
import { Controls } from './Controls';
import { CoverEditor } from './CoverEditor';

export interface CustomizeProps {
  options: WrapOptions;
  onChange(next: WrapOptions): void;
  disabled: boolean;
  onReset(): void;
  /** Set right after a reset, until something else changes. */
  onUndoReset: (() => void) | null;
  cover: CoverOptions;
  onCoverChange(next: CoverOptions): void;
  defaultTitle: string;
  accentAdjusted: boolean;
}

/** Every setting in one place: a column beside the cards on wide screens, a sheet on small ones. */
export function CustomizePanel({
  titleId, action, options, onChange, disabled, onReset, onUndoReset, cover, onCoverChange, defaultTitle, accentAdjusted,
}: CustomizeProps & { titleId: string; action?: ReactNode }) {
  const { t } = useT();
  const coverId = useId();
  const [coverOpen, setCoverOpen] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="min-w-0 font-display text-heading font-bold">{t('customize.sheetTitle')}</h2>
          <div className="flex shrink-0 gap-2">
            {onUndoReset ? (
              <button type="button" disabled={disabled} onClick={onUndoReset} className={`${button('ghost')} px-3 ${action ? '' : '-mr-3'}`}>
                <Undo2 size={16} aria-hidden="true" />
                {t('customize.undo')}
              </button>
            ) : (
              <button type="button" aria-label={t('results.resetLabel')} disabled={disabled} onClick={onReset} className={`${button('ghost')} px-3 ${action ? '' : '-mr-3'}`}>
                <RotateCcw size={16} aria-hidden="true" />
                {t('customize.reset')}
              </button>
            )}
            {action}
          </div>
        </div>
        <p role="status" className="text-sm text-muted">{t(onUndoReset ? 'results.resetDone' : 'customize.panelHint')}</p>
      </div>
      <Controls options={options} onChange={onChange} disabled={disabled} />
      <div className="border-t border-line pt-2">
        <button
          type="button"
          aria-expanded={coverOpen}
          aria-controls={coverId}
          onClick={() => setCoverOpen((open) => !open)}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-control text-left text-sm font-semibold"
        >
          {t('results.editCover')}
          <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-muted transition-transform motion-reduce:transition-none ${coverOpen ? 'rotate-180' : ''}`} />
        </button>
        <div id={coverId} className={coverOpen ? 'pt-2' : 'hidden'}>
          {coverOpen && (
            <CoverEditor
              cover={cover}
              masked={options.anonymizeMode === 'mask'}
              defaultTitle={defaultTitle}
              disabled={disabled}
              adjusted={accentAdjusted}
              onChange={onCoverChange}
            />
          )}
        </div>
      </div>
    </div>
  );
}
