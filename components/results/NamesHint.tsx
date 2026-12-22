'use client';

import { useState } from 'react';
import type { AnonymizeMode } from '@/lib/types';
import { useT } from '@/lib/i18n/I18nProvider';

interface NamesHintProps {
  mode: AnonymizeMode;
  disabled: boolean;
  onUseFirstNames(): void;
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';
const action = `inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold disabled:opacity-50 ${focusRing}`;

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
        <div data-names-hint className="flex flex-wrap items-center gap-x-3 text-sm text-mut">
          <p className="min-w-0">{t('customize.namesHint')}</p>
          <div className="flex flex-wrap">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setApplied(true);
                onUseFirstNames();
              }}
              className={`${action} text-green underline underline-offset-4`}
            >
              {t('customize.useFirstNames')}
            </button>
            <button
              type="button"
              onClick={() => {
                dismissedThisVisit = true;
                setDismissed(true);
              }}
              className={`${action} text-mut hover:text-ink`}
            >
              {t('customize.notNow')}
            </button>
          </div>
        </div>
      )}
      <div role="status" className="text-sm font-semibold text-green empty:hidden">
        {applied && mode === 'first' ? t('customize.namesApplied') : null}
      </div>
    </>
  );
}
