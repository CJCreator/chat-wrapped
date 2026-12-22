'use client';

import { useCallback, useLayoutEffect } from 'react';
import { settingsStore, updateSettings, useSettings, type Lang } from '../settings';
import { translate, type Key, type Vars } from './index';

/**
 * Marks the page language and lifts the Hindi pre-paint hide rule. It waits until the rendered
 * language equals the saved one, so Hindi readers never see the English first frame.
 */
export function I18nProvider({ children }: { children: React.ReactNode }) {
  const { lang } = useSettings();

  useLayoutEffect(() => {
    if (settingsStore.get().lang !== lang) return;
    const html = document.documentElement;
    html.lang = lang;
    html.setAttribute('data-lang', lang);
    html.setAttribute('data-i18n-ready', '');
  }, [lang]);

  return <>{children}</>;
}

export function useT() {
  const { lang } = useSettings();
  const t = useCallback((key: Key, vars?: Vars) => translate(lang, key, vars), [lang]);
  const setLang = useCallback((next: Lang) => updateSettings({ lang: next }), []);
  return { t, lang, setLang };
}
