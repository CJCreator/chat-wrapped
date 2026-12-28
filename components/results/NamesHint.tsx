'use client';

import { useState } from 'react';
import { EyeOff } from 'lucide-react';
import { button, textLink } from '@/components/ui/button';
import type { AnonymizeMode } from '@/lib/types';
import { useT } from '@/lib/i18n/I18nProvider';

interface NamesHintProps {
  mode: AnonymizeMode;
  disabled: boolean;
  onUseFirstNames(): void;
}

/** Remembered for this visit only, so "Not now" is respected until the page reloads. */
let dismissedThisVisit = false;

/** One non-blocking line suggesting first names while every name is shown in full. */
export function NamesHint({ mode, disabled, onUseFirstNames }: NamesHintProps) {
  const { t } = useT();
  const [dismissed, setDismissed] = useState(dismissedThisVisit);
  const [applied, setApplied] = useState(false);

  return (
    <>
      {mode === 'off' && !dismissed && (
        <div data-names-hint className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-raised py-1 pl-3 pr-1 text-sm">
          <EyeOff size={18} aria-hidden="true" className="hidden shrink-0 text-muted sm:block" />
          <p className="min-w-0 flex-1 basis-56 py-1.5 text-pretty">{t('customize.namesHint')}</p>
          <div className="flex items-center">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setApplied(true);
                onUseFirstNames();
              }}
              className={`${textLink} mr-2`}
            >
              {t('customize.useFirstNames')}
            </button>
            <button
              type="button"
              onClick={() => {
                dismissedThisVisit = true;
                setDismissed(true);
              }}
              className={`${button('ghost')} px-3 hover:bg-raised-hover`}
            >
              {t('customize.notNow')}
            </button>
          </div>
        </div>
      )}
      <div role="status" className="flex min-h-13 items-center rounded-control bg-raised px-3 text-sm font-semibold empty:hidden">
        {applied && mode === 'first' ? t('customize.namesApplied') : null}
      </div>
    </>
  );
}
