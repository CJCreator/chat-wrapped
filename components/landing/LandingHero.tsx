'use client';

import { useRef, useState, type DragEvent } from 'react';
import { ArrowDown, CloudOff, FileText, Lock, Upload, UserX, WifiOff } from 'lucide-react';
import { ErrorHelp } from '@/components/ErrorHelp';
import { InstallButton } from '@/components/InstallButton';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Logo } from '@/components/Logo';
import { button, textLink } from '@/components/ui/button';
import { VerifyNote } from '@/components/VerifyNote';
import { isChatFile } from '@/lib/acceptFile';
import type { Key } from '@/lib/i18n';
import { useT } from '@/lib/i18n/I18nProvider';
import { MAX_MESSAGES } from '@/lib/limits';
import { CardStack } from './CardStack';
import { ExportGuide } from './ExportGuide';
import { Faq } from './Faq';
import { HowItWorks } from './HowItWorks';
import { InAppBanner } from './InAppBanner';

const TRUST: { key: Key; Icon: typeof CloudOff }[] = [
  { key: 'landing.trustNoUploads', Icon: CloudOff },
  { key: 'landing.trustNoAccounts', Icon: UserX },
  { key: 'landing.trustOffline', Icon: WifiOff },
];

export function LandingHero({ onFile, onSample }: { onFile: (file: File) => void; onSample: () => void }) {
  const { t } = useT();
  const [dragging, setDragging] = useState(false);
  const [wrongType, setWrongType] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (!isChatFile(file)) {
      setWrongType(true);
      return;
    }
    setWrongType(false);
    onFile(file);
  };

  // The whole page takes the drop. A near miss would otherwise make the browser open the chat file instead.
  const dropTarget = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      accept(e.dataTransfer.files[0]);
    },
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip" {...dropTarget}>
      <InAppBanner />

      <header className="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-3 px-5 md:px-8">
        <Logo name={t('landing.brand')} />
        <div className="flex items-center gap-2">
          <InstallButton />
          <LanguageToggle />
        </div>
      </header>

      <main id="main" className="flex-1">
        <section className="mx-auto grid w-full max-w-page gap-10 px-5 pb-12 pt-2 md:px-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-center lg:gap-16 lg:pb-20 lg:pt-8">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-accent-ink">
              <Lock size={14} aria-hidden="true" className="shrink-0" />
              {t('landing.privacy')}
            </p>
            <h1 className="mt-2 font-display text-display font-bold lg:mt-3">
              {t('landing.headlineStart')} <span className="text-accent-ink">{t('landing.headlineEnd')}</span>
            </h1>
            <p data-hero-subline className="mt-2.5 max-w-[34rem] text-[0.9375rem] leading-normal text-muted text-pretty lg:mt-4 lg:text-lg">
              {t('landing.subline')}
            </p>

            <div
              data-dropzone
              data-dragging={dragging || undefined}
              className="mt-4 max-w-[38rem] rounded-panel border border-line bg-surface p-2 shadow-panel transition data-dragging:border-accent-ink data-dragging:bg-accent-soft motion-safe:data-dragging:scale-[1.015] lg:mt-8"
            >
              <div className="flex flex-col gap-3 rounded-control border border-dashed border-line-strong p-3 pointer-coarse:border-transparent sm:gap-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-ink">
                    <FileText size={22} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-heading font-bold">
                      {dragging ? (
                        t('landing.dropRelease')
                      ) : (
                        <>
                          <span data-drop-copy="pointer" className="pointer-coarse:hidden">{t('landing.dropPointer')}</span>
                          <span data-drop-copy="touch" className="hidden pointer-coarse:inline">{t('landing.dropTouch')}</span>
                        </>
                      )}
                    </p>
                    <p className="text-[0.8125rem] leading-snug text-muted">{t('landing.accept', { max: MAX_MESSAGES })}</p>
                  </div>
                </div>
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
                <div className="grid gap-2 sm:grid-cols-2">
                  <button type="button" onClick={() => inputRef.current?.click()} className={button('primary', 'lg')}>
                    <Upload size={18} aria-hidden="true" />
                    {t('landing.chooseFile')}
                  </button>
                  <button type="button" onClick={onSample} className={button('secondary', 'lg')}>
                    {t('landing.trySample')}
                  </button>
                </div>
                {wrongType && <ErrorHelp code="wrong-type" onSample={onSample} />}
              </div>
            </div>

            <ul data-trust-row className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] font-medium text-muted">
              {TRUST.map(({ key, Icon }) => (
                <li key={key} className="inline-flex items-center gap-1.5">
                  <Icon size={14} aria-hidden="true" className="shrink-0" />
                  {t(key)}
                </li>
              ))}
            </ul>

            <a
              href="#export-guide"
              onClick={() => document.getElementById('export-guide-title')?.focus({ preventScroll: true })}
              className={`mt-1 ${textLink}`}
            >
              {t('landing.guideLink')}
              <ArrowDown size={16} aria-hidden="true" className="shrink-0" />
            </a>
          </div>

          <CardStack />
        </section>

        <HowItWorks />
        <ExportGuide />
        <Faq />
      </main>

      <footer className="mx-auto w-full max-w-page px-5 md:px-8">
        <div className="flex flex-col gap-2 border-t border-line py-8 text-[0.8125rem] text-muted">
          <VerifyNote />
          <p>{t('landing.footer')}</p>
        </div>
      </footer>
    </div>
  );
}
