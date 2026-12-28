'use client';

import { button } from '@/components/ui/button';
import { useT } from '@/lib/i18n/I18nProvider';

/** First Tab stop on every screen. Hidden until it has focus. */
export function SkipLink() {
  const { t } = useT();
  return (
    <a href="#main" className={`${button('primary')} z-toast fixed! left-4 top-2 -translate-y-20 focus:translate-y-0`}>
      {t('common.skipToContent')}
    </a>
  );
}
