'use client';

import { Segmented } from '@/components/ui/Segmented';
import { useT } from '@/lib/i18n/I18nProvider';

export function LanguageToggle({ className = '' }: { className?: string }) {
  const { t, lang, setLang } = useT();
  return (
    <div data-language-toggle className={className}>
      <Segmented
        label={t('common.language')}
        value={lang}
        onChange={setLang}
        options={[
          { value: 'en', label: t('common.langEn'), name: t('common.langEnName'), lang: 'en' },
          { value: 'hi', label: t('common.langHi'), name: t('common.langHiName'), lang: 'hi' },
        ]}
      />
    </div>
  );
}
