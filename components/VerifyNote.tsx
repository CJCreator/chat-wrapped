'use client';

import { useT } from '@/lib/i18n/I18nProvider';

export function VerifyNote() {
  const { t } = useT();
  return (
    <div data-verify-note className="flex flex-col items-center gap-1 text-xs text-mut">
      <p>{t('common.verifyNote')}</p>
      <a
        href="https://github.com/CJCreator/chat-wrapped"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 font-semibold text-green underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green"
      >
        {t('common.sourceCode')}
      </a>
    </div>
  );
}
