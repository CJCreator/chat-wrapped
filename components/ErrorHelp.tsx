'use client';

import { CircleAlert } from 'lucide-react';
import { button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/I18nProvider';
import type { ChatFileErrorCode } from '@/lib/errors';
import type { Key } from '@/lib/i18n';

const CODE_KEYS: Record<ChatFileErrorCode, { title: Key; fix: Key }> = {
  'wrong-type': { title: 'errors.wrongTypeTitle', fix: 'errors.wrongTypeFix' },
  'not-chat': { title: 'errors.notChatTitle', fix: 'errors.notChatFix' },
  'empty': { title: 'errors.emptyTitle', fix: 'errors.emptyFix' },
  'too-big': { title: 'errors.tooBigTitle', fix: 'errors.tooBigFix' },
  'zip-no-txt': { title: 'errors.zipNoTxtTitle', fix: 'errors.zipNoTxtFix' },
  'zip-damaged': { title: 'errors.zipDamagedTitle', fix: 'errors.zipDamagedFix' },
  'read-failed': { title: 'errors.readFailedTitle', fix: 'errors.readFailedFix' },
  'unknown': { title: 'errors.unknownTitle', fix: 'errors.unknownFix' },
};

/** What went wrong, how to fix it, and a way forward. */
export function ErrorHelp({ code, onSample, onRetry }: { code: ChatFileErrorCode; onSample(): void; onRetry?(): void }) {
  const { t } = useT();
  const keys = CODE_KEYS[code];
  return (
    <div data-error-help className="flex min-w-0 gap-3 rounded-control bg-danger-soft p-4 text-sm">
      <CircleAlert size={20} aria-hidden="true" className="shrink-0 text-danger-ink" />
      <div className="flex min-w-0 flex-col items-start gap-1">
        <p role="alert" className="font-semibold text-danger-ink">{t(keys.title)}</p>
        <p data-error-fix className="text-ink text-pretty">{t('errors.howToFix')} {t(keys.fix)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {onRetry && (
            <button type="button" onClick={onRetry} className={button('primary')}>{t('errors.tryAgain')}</button>
          )}
          <button type="button" onClick={onSample} className={button('outline')}>{t('errors.trySample')}</button>
        </div>
      </div>
    </div>
  );
}
