'use client';

import { textLink } from '@/components/ui/button';
import { useT } from '@/lib/i18n/I18nProvider';

export function VerifyNote() {
  const { t } = useT();
  return (
    <div data-verify-note className="flex flex-wrap items-center justify-between gap-x-6 text-[0.8125rem] text-muted">
      <p className="max-w-[65ch] text-pretty">{t('common.verifyNote')}</p>
      <a href="https://github.com/CJCreator/chat-wrapped" target="_blank" rel="noopener noreferrer" className={textLink}>
        {t('common.sourceCode')}
      </a>
    </div>
  );
}
