'use client';

import { useState, useSyncExternalStore } from 'react';
import { TriangleAlert } from 'lucide-react';
import { field } from '@/components/ui/button';
import type { Key } from '@/lib/i18n';
import { useT } from '@/lib/i18n/I18nProvider';
import { inAppBrowserName, openInBrowserUrl, THIS_APP } from './isInAppBrowser';

const OPEN_KEY: Record<NonNullable<ReturnType<typeof openInBrowserUrl>>['label'], Key> = {
  'Open in Chrome': 'landing.openChrome',
  'Open in Safari': 'landing.openSafari',
};
const ACTION = 'inline-flex min-h-11 min-w-11 cursor-pointer items-center font-semibold underline underline-offset-4';

const subscribe = () => () => {};
const inAppNow = () => inAppBrowserName(navigator.userAgent) ?? '';

/** Shown inside WhatsApp's or Instagram's own browser, where saving images often fails. */
export function InAppBanner() {
  const { t } = useT();
  const inApp = useSyncExternalStore(subscribe, inAppNow, () => '');
  const [copyFailed, setCopyFailed] = useState(false);
  const [closed, setClosed] = useState(false);
  if (!inApp || closed) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  };
  const openLink = openInBrowserUrl(window.location.href, navigator.userAgent);

  return (
    <div role="alert" className="bg-warn-soft text-sm text-warn-ink">
      <div className="mx-auto flex max-w-page items-start gap-3 px-5 pb-1 pt-3 md:px-8">
        <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-pretty">{t('landing.bannerText', { app: inApp === THIS_APP ? t('landing.thisApp') : inApp })}</p>
          <div className="flex flex-wrap items-center gap-x-5">
            {openLink && <a href={openLink.url} className={ACTION}>{t(OPEN_KEY[openLink.label])}</a>}
            <button type="button" onClick={copyLink} className={ACTION}>{t('landing.copyLink')}</button>
            <button type="button" onClick={() => setClosed(true)} className={ACTION}>{t('landing.dismiss')}</button>
          </div>
          {copyFailed && (
            <input
              readOnly
              aria-label={t('landing.pageLink')}
              value={window.location.href}
              onFocus={(e) => e.currentTarget.select()}
              className={`${field} mb-3`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
