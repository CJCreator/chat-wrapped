'use client';

import { useT } from '@/lib/i18n/I18nProvider';
import type { Lang } from '@/lib/settings';

export function LanguageToggle({ className = '' }: { className?: string }) {
  const { t, lang, setLang } = useT();
  const options: { value: Lang; label: string; name: string; htmlLang: string }[] = [
    { value: 'en', label: t('common.langEn'), name: t('common.langEnName'), htmlLang: 'en' },
    { value: 'hi', label: t('common.langHi'), name: t('common.langHiName'), htmlLang: 'hi' },
  ];
  return (
    <div
      data-language-toggle
      role="group"
      aria-label={t('common.language')}
      className={`inline-flex rounded-xl border border-line bg-bg p-0.5 ${className}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          lang={option.htmlLang}
          aria-label={option.name}
          aria-pressed={option.value === lang}
          onClick={() => setLang(option.value)}
          className={`min-h-11 min-w-11 rounded-[10px] px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green motion-reduce:transition-none ${
            option.value === lang ? 'bg-green text-bg' : 'text-mut hover:text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
