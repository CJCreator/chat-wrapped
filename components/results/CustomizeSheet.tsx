'use client';

import { useId, useRef } from 'react';
import { LanguageToggle } from '@/components/LanguageToggle';
import { button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/Dialog';
import { useT } from '@/lib/i18n/I18nProvider';
import { CustomizePanel, type CustomizeProps } from './CustomizePanel';

/** The customize panel on small screens: up from the bottom on phones, in from the side on tablets. */
export function CustomizeSheet({ open, onClose, ...panel }: CustomizeProps & { open: boolean; onClose(): void }) {
  const { t } = useT();
  const titleId = useId();
  const doneRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      focusRef={doneRef}
      aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none translate-y-full overflow-y-auto overscroll-contain rounded-t-panel border-t border-line bg-surface p-0 text-ink shadow-pop transition-[translate,display,overlay] transition-discrete duration-300 ease-glide open:translate-y-0 starting:open:translate-y-full backdrop:bg-black/60 motion-reduce:transition-none sm:inset-y-0 sm:left-auto sm:right-0 sm:h-dvh sm:max-h-none sm:w-[26rem] sm:translate-x-full sm:translate-y-0 sm:rounded-none sm:border-l sm:border-t-0 sm:open:translate-x-0 sm:starting:open:translate-x-full sm:starting:open:translate-y-0"
    >
      <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
        <CustomizePanel
          {...panel}
          titleId={titleId}
          action={
            <button ref={doneRef} type="button" onClick={onClose} className={button('primary')}>
              {t('customize.done')}
            </button>
          }
        />
        <LanguageToggle className="mt-4 border-t border-line pt-4 sm:hidden" />
      </div>
    </Dialog>
  );
}
