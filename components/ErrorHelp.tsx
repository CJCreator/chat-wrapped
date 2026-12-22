'use client';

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

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';

export function ErrorHelp({ code, onSample, onRetry }: { code: ChatFileErrorCode; onSample(): void; onRetry?(): void }) {
  const { t } = useT();
  const keys = CODE_KEYS[code];
  return (
    <div data-error-help className="flex min-w-0 flex-col gap-3">
      <p role="alert" className="font-semibold text-ink">
        {t(keys.title)}
      </p>
      <p data-error-fix className="text-mut">
        {t('errors.howToFix')} {t(keys.fix)}
      </p>
      <div className="flex flex-wrap gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-green px-5 text-sm font-semibold text-bg ${FOCUS}`}
          >
            {t('errors.tryAgain')}
          </button>
        )}
        <button
          type="button"
          onClick={onSample}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line px-5 text-sm font-semibold text-ink hover:bg-elev ${FOCUS}`}
        >
          {t('errors.trySample')}
        </button>
      </div>
    </div>
  );
}
