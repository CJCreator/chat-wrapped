'use client';

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { Info } from 'lucide-react';
import { useT } from '@/lib/i18n/I18nProvider';
import { MAX_MESSAGES } from '@/lib/limits';
import { StepIllustration } from './StepIllustration';

type Platform = 'ios' | 'android';

const PLATFORMS: readonly Platform[] = ['ios', 'android'];
const STEPS = [1, 2, 3] as const;

const subscribe = () => () => {};
const thisPhone = (): Platform => (/Android/i.test(navigator.userAgent) ? 'android' : 'ios');

function Emphasis({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}
    </>
  );
}

export function ExportGuide({ id = 'export-guide', headingLevel = 2 }: { id?: string; headingLevel?: 2 | 3 }) {
  const { t } = useT();
  const uid = useId();
  const detected = useSyncExternalStore(subscribe, thisPhone, (): Platform => 'ios');
  const [picked, setTab] = useState<Platform | null>(null);
  const tab = picked ?? detected;
  const tabRefs = useRef<Record<Platform, HTMLButtonElement | null>>({ ios: null, android: null });
  const Heading = `h${headingLevel}` as const;
  const tabId = (p: Platform) => `${uid}-tab-${p}`;
  const panelId = `${uid}-panel`;

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = PLATFORMS.indexOf(tab);
    let next: number;
    if (e.key === 'ArrowRight') next = (index + 1) % PLATFORMS.length;
    else if (e.key === 'ArrowLeft') next = (index + PLATFORMS.length - 1) % PLATFORMS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = PLATFORMS.length - 1;
    else return;
    e.preventDefault();
    setTab(PLATFORMS[next]);
    tabRefs.current[PLATFORMS[next]]?.focus();
  };

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="mx-auto w-full max-w-[640px] scroll-mt-4 px-4 py-10 [content-visibility:auto] [contain-intrinsic-size:auto_640px]"
    >
      <Heading id={`${id}-title`} tabIndex={-1} className="font-display outline-none text-2xl font-bold tracking-tight text-ink">
        {t('guide.title')}
      </Heading>

      <div role="tablist" aria-label={t('guide.tabsLabel')} className="mt-5 flex gap-1 rounded-xl bg-elev p-1">
        {PLATFORMS.map((p) => (
          <button
            key={p}
            ref={(el) => {
              tabRefs.current[p] = el;
            }}
            id={tabId(p)}
            type="button"
            role="tab"
            aria-selected={tab === p}
            aria-controls={panelId}
            tabIndex={tab === p ? 0 : -1}
            onClick={() => setTab(p)}
            onKeyDown={onKeyDown}
            className={`min-h-11 flex-1 rounded-[10px] px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
              tab === p ? 'bg-green text-bg' : 'text-mut hover:text-ink'
            }`}
          >
            {t(p === 'ios' ? 'guide.tabIos' : 'guide.tabAndroid')}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)}>
        <ol className="mt-5 flex flex-col gap-3">
          {STEPS.map((n) => {
            const title = t(`guide.${tab}Step${n}Title`);
            const last = n === 3;
            return (
              <li
                key={`${tab}-${n}`}
                data-guide-step=""
                {...(last ? { 'data-without-media': '' } : {})}
                className={`flex items-center gap-4 rounded-[18px] bg-elev p-4 ${last ? 'border-2 border-green' : 'border-2 border-transparent'}`}
              >
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-green font-display font-bold text-bg"
                >
                  {n}
                </span>
                <div className="min-w-0 flex-1">
                  {last && (
                    <span className="mb-1 inline-block rounded-full bg-green px-2.5 py-0.5 text-xs font-bold text-bg">
                      {t('guide.pickThis')}
                    </span>
                  )}
                  <div className="font-semibold text-ink">
                    <Emphasis text={title} />
                  </div>
                  <div className="text-sm text-mut">{t(`guide.${tab}Step${n}Hint`)}</div>
                </div>
                <StepIllustration
                  platform={tab}
                  step={n}
                  label={t('guide.illustrationLabel', { step: title.replaceAll('**', '') })}
                />
              </li>
            );
          })}
        </ol>
      </div>

      <p className="mt-5 flex items-start gap-3 rounded-[18px] border border-yellow/30 bg-yellow/10 p-4 text-sm text-yellow">
        <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span>{t('guide.note', { max: MAX_MESSAGES })}</span>
      </p>
    </section>
  );
}
