'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import { CloudOff, Lock, Upload, UserX, WifiOff } from 'lucide-react';
import { ErrorHelp } from '@/components/ErrorHelp';
import { InstallButton } from '@/components/InstallButton';
import { LanguageToggle } from '@/components/LanguageToggle';
import { VerifyNote } from '@/components/VerifyNote';
import { isChatFile } from '@/lib/acceptFile';
import type { Key } from '@/lib/i18n';
import { useT } from '@/lib/i18n/I18nProvider';
import { MAX_MESSAGES } from '@/lib/limits';
import { CardStack } from './CardStack';
import { ExportGuide } from './ExportGuide';
import { Faq } from './Faq';
import { HowItWorks } from './HowItWorks';
import { inAppBrowserName, openInBrowserUrl, THIS_APP } from './isInAppBrowser';

const OPEN_KEY: Record<NonNullable<ReturnType<typeof openInBrowserUrl>>['label'], Key> = {
  'Open in Chrome': 'landing.openChrome',
  'Open in Safari': 'landing.openSafari',
};
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';
const TRUST: { key: Key; Icon: typeof CloudOff }[] = [
  { key: 'landing.trustNoUploads', Icon: CloudOff },
  { key: 'landing.trustNoAccounts', Icon: UserX },
  { key: 'landing.trustOffline', Icon: WifiOff },
];

const subscribe = () => () => {};
const inAppNow = () => inAppBrowserName(navigator.userAgent) ?? '';

export function LandingHero({ onFile, onSample }: { onFile: (file: File) => void; onSample: () => void }) {
  const { t } = useT();
  const inApp = useSyncExternalStore(subscribe, inAppNow, () => '');
  const [copyFailed, setCopyFailed] = useState(false);
  const [bannerClosed, setBannerClosed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [wrongType, setWrongType] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  };

  const openLink = inApp ? openInBrowserUrl(window.location.href, navigator.userAgent) : null;
  const actionClass = `inline-flex min-h-11 min-w-11 items-center justify-center px-2 font-semibold underline underline-offset-4 ${FOCUS}`;

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (!isChatFile(file)) {
      setWrongType(true);
      return;
    }
    setWrongType(false);
    onFile(file);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex items-center justify-center gap-2 bg-green/10 px-4 py-2 text-center text-sm font-semibold text-green">
        <Lock size={14} aria-hidden="true" />
        {t('landing.privacy')}
      </div>

      {inApp && !bannerClosed && (
        <div role="alert" className="flex flex-col gap-1 bg-yellow/10 px-4 py-2.5 text-sm text-yellow">
          <span>{t('landing.bannerText', { app: inApp === THIS_APP ? t('landing.thisApp') : inApp })}</span>
          <div className="flex flex-wrap items-center">
            <button type="button" onClick={copyLink} className={actionClass}>
              {t('landing.copyLink')}
            </button>
            {openLink && (
              <a href={openLink.url} className={actionClass}>
                {t(OPEN_KEY[openLink.label])}
              </a>
            )}
            <button type="button" onClick={() => setBannerClosed(true)} className={actionClass}>
              {t('landing.dismiss')}
            </button>
          </div>
          {copyFailed && (
            <input
              readOnly
              aria-label={t('landing.pageLink')}
              value={window.location.href}
              onFocus={(e) => e.currentTarget.select()}
              className={`w-full rounded-lg bg-bg/60 px-3 py-2 text-ink ${FOCUS}`}
            />
          )}
        </div>
      )}

      <header>
        <nav className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between gap-2 px-5 md:px-10 lg:h-16">
          <span className="font-display text-lg font-bold tracking-tight text-ink">{t('landing.brand')}</span>
          <div className="flex items-center gap-2">
            <InstallButton />
            <LanguageToggle />
          </div>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-[1200px] gap-8 px-5 pb-12 pt-4 md:px-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-12 lg:pt-8">
          <div className="flex min-w-0 flex-col items-center text-center lg:items-start lg:text-left">
            <h1 className="font-display text-[36px] font-bold leading-[1.05] tracking-[-0.03em] text-ink lg:text-[64px] lg:leading-[1.02]">
              {t('landing.headlineStart')} <span className="text-green">{t('landing.headlineEnd')}</span>
            </h1>
            <p data-hero-subline className="mt-3 max-w-[620px] text-[15px] leading-snug text-mut lg:text-lg">
              {t('landing.subline')}
            </p>

            <div
              data-dropzone
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                accept(e.dataTransfer.files[0]);
              }}
              className={`mt-5 flex w-full flex-col items-center gap-3 rounded-card border-2 border-dashed border-green p-4 lg:p-6 ${
                dragging ? 'bg-elev' : 'bg-card'
              }`}
            >
              <Upload size={28} className="hidden text-green sm:block" aria-hidden="true" />
              <div className="font-display text-lg font-bold text-ink lg:text-2xl">
                <span data-drop-copy="pointer" className="pointer-coarse:hidden">
                  {t('landing.dropPointer')}
                </span>
                <span data-drop-copy="touch" className="hidden pointer-coarse:inline">
                  {t('landing.dropTouch')}
                </span>
              </div>
              <div className="text-[13px] text-mut">{t('landing.accept', { max: MAX_MESSAGES })}</div>
              <input
                ref={inputRef}
                type="file"
                accept=".txt,.zip"
                className="hidden"
                data-testid="chat-file-input"
                onChange={(e) => {
                  accept(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <div className="flex w-full flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className={`inline-flex min-h-12 items-center justify-center rounded-[14px] bg-green px-7 font-semibold text-bg shadow-[0_0_32px_-4px] shadow-green/50 ${FOCUS}`}
                >
                  {t('landing.chooseFile')}
                </button>
                <button
                  type="button"
                  onClick={onSample}
                  className={`inline-flex min-h-12 items-center justify-center rounded-[14px] border border-purple bg-purple/15 px-7 font-semibold text-purple-300 ${FOCUS}`}
                >
                  {t('landing.trySample')}
                </button>
              </div>
              {wrongType && <ErrorHelp code="wrong-type" onSample={onSample} />}
            </div>

            <ul data-trust-row className="mt-3 flex flex-wrap justify-center gap-2 text-xs font-semibold text-mut lg:justify-start">
              {TRUST.map(({ key, Icon }) => (
                <li key={key} className="inline-flex items-center gap-1.5 rounded-full bg-elev px-3 py-1.5">
                  <Icon size={14} aria-hidden="true" />
                  {t(key)}
                </li>
              ))}
            </ul>

            <a
              href="#export-guide"
              onClick={() => document.getElementById('export-guide-title')?.focus({ preventScroll: true })}
              className={`mt-1 inline-flex min-h-11 min-w-11 items-center text-sm font-semibold text-green underline underline-offset-4 ${FOCUS}`}
            >
              {t('landing.guideLink')}
            </a>
          </div>

          <CardStack />
        </section>

        <HowItWorks />
        <ExportGuide />
        <Faq />
      </main>

      <footer className="flex flex-col items-center gap-3 px-5 py-6 text-center text-xs text-mut">
        <VerifyNote />
        <p>{t('landing.footer')}</p>
      </footer>
    </div>
  );
}
