'use client';

import { useCallback, useEffect, useState, type RefObject } from 'react';
import { useT } from '@/lib/i18n/I18nProvider';

interface CardDotsProps {
  scrollerRef: RefObject<HTMLElement | null>;
  titles: string[];
}

const VISIBLE = 0.6;
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';
const arrow = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-elev disabled:opacity-40 ${focusRing}`;

const slotsOf = (scroller: HTMLElement | null) =>
  scroller ? Array.from(scroller.querySelectorAll<HTMLElement>('[data-card-slot]')) : [];

/** Mobile-only position dots with Previous/Next buttons. The dots are visual; the buttons are the controls. */
export function CardDots({ scrollerRef, titles }: CardDotsProps) {
  const { t } = useT();
  const [current, setCurrent] = useState(0);
  const total = titles.length;
  const order = titles.join('|');

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const slots = slotsOf(scroller);
    const ratios = new Map<Element, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) ratios.set(entry.target, entry.intersectionRatio);
        let best = -1;
        let bestRatio = 0;
        slots.forEach((slot, i) => {
          const ratio = ratios.get(slot) ?? 0;
          if (ratio >= VISIBLE && ratio > bestRatio) {
            best = i;
            bestRatio = ratio;
          }
        });
        if (best >= 0) setCurrent(best);
      },
      { root: scroller, threshold: [VISIBLE, 0.8, 1] },
    );
    slots.forEach((slot) => observer.observe(slot));
    return () => observer.disconnect();
  }, [scrollerRef, order]);

  const go = useCallback(
    (step: -1 | 1) => {
      const target = slotsOf(scrollerRef.current)[current + step];
      if (!target) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ inline: 'start', block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    },
    [scrollerRef, current],
  );

  const position = Math.min(current, Math.max(total - 1, 0));

  return (
    <div data-card-dots className="flex h-11 items-center justify-between gap-2 sm:hidden">
      <button type="button" aria-label={t('customize.prevCard')} disabled={position <= 0} onClick={() => go(-1)} className={arrow}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <div className="flex min-w-0 flex-col items-center justify-center gap-1">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {titles.map((title, i) => (
            <span
              key={title}
              data-card-dot
              data-current={i === position || undefined}
              className={`h-2 rounded-full ${i === position ? 'w-5 bg-green' : 'w-2 bg-line'}`}
            />
          ))}
        </div>
        <span aria-live="off" className="text-xs text-mut">
          {t('customize.dotsPosition', { pos: position + 1, total })}
        </span>
      </div>
      <button type="button" aria-label={t('customize.nextCard')} disabled={position >= total - 1} onClick={() => go(1)} className={arrow}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>
    </div>
  );
}
