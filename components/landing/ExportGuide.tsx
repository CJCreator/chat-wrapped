'use client';

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { Info } from 'lucide-react';
import { SEGMENT_TRACK, SegmentThumb, segmentItem } from '@/components/ui/Segmented';
import { useT } from '@/lib/i18n/I18nProvider';
import { MAX_MESSAGES } from '@/lib/limits';
import { Section } from './Section';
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

export function ExportGuide() {
  const { t } = useT();
  const uid = useId();
  const detected = useSyncExternalStore(subscribe, thisPhone, (): Platform => 'ios');
  const [picked, setTab] = useState<Platform | null>(null);
  const tab = picked ?? detected;
  const tabRefs = useRef<Record<Platform, HTMLButtonElement | null>>({ ios: null, android: null });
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
    <Section id="export-guide" title={t('guide.title')}>
      <div role="tablist" aria-label={t('guide.tabsLabel')} className={`${SEGMENT_TRACK} max-w-sm`}>
        <SegmentThumb index={PLATFORMS.indexOf(tab)} count={PLATFORMS.length} />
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
            className={segmentItem(tab === p)}
          >
            {t(p === 'ios' ? 'guide.tabIos' : 'guide.tabAndroid')}
          </button>
        ))}
      </div>

      {/* The steps react to their own width: a list when narrow, three columns when there is room. */}
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)} className="@container mt-4">
        <ol className="grid gap-3 @2xl:grid-cols-3 @2xl:gap-4">
          {STEPS.map((n) => {
            const title = t(`guide.${tab}Step${n}Title`);
            const last = n === 3;
            return (
              <li
                key={`${tab}-${n}`}
                data-guide-step=""
                {...(last ? { 'data-without-media': '' } : {})}
                className={`flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-panel border bg-surface p-4 @2xl:flex-col-reverse @2xl:flex-nowrap @2xl:items-start @2xl:justify-end @2xl:gap-5 @2xl:p-5 ${
                  last ? 'border-accent-ink' : 'border-line'
                }`}
              >
                <div className="min-w-0 flex-1 basis-36 @2xl:flex-none">
                  <p className="eyebrow flex min-h-6 items-center gap-2 tabular-nums">
                    <span aria-hidden="true">{n} / {STEPS.length}</span>
                    {last && (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent-ink">{t('guide.pickThis')}</span>
                    )}
                  </p>
                  <p className="mt-1 font-semibold"><Emphasis text={title} /></p>
                  <p className="mt-1 text-sm leading-relaxed text-muted text-pretty">{t(`guide.${tab}Step${n}Hint`)}</p>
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

      <p className="mt-4 flex max-w-[65ch] items-start gap-2 text-sm text-muted text-pretty">
        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        {t('guide.note', { max: MAX_MESSAGES })}
      </p>
    </Section>
  );
}
