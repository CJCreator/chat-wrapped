'use client';

import { ChevronDown } from 'lucide-react';
import { useT } from '@/lib/i18n/I18nProvider';
import { MAX_MESSAGES } from '@/lib/limits';

const ITEMS = [
  { q: 'faq.q1', a: 'faq.a1' },
  { q: 'faq.q2', a: 'faq.a2' },
  { q: 'faq.q3', a: 'faq.a3' },
  { q: 'faq.q4', a: 'faq.a4' },
  { q: 'faq.q5', a: 'faq.a5' },
  { q: 'faq.q6', a: 'faq.a6' },
] as const;

export function Faq() {
  const { t } = useT();
  const vars = { max: MAX_MESSAGES };
  return (
    <section
      data-faq
      aria-labelledby="faq-title"
      className="mx-auto w-full max-w-[720px] px-5 py-12 [content-visibility:auto] [contain-intrinsic-size:auto_640px]"
    >
      <h2 id="faq-title" className="mb-6 font-display text-2xl font-bold text-ink">
        {t('faq.title')}
      </h2>
      <div className="flex flex-col gap-3">
        {ITEMS.map((item) => (
          <details key={item.q} className="group rounded-card bg-card">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-card px-5 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green [&::-webkit-details-marker]:hidden">
              <h3 className="text-base font-bold text-ink">{t(item.q, vars)}</h3>
              <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-mut transition-transform group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <p className="px-5 pb-5 text-sm leading-relaxed text-mut">{t(item.a, vars)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
