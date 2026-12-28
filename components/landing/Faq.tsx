'use client';

import { ChevronDown } from 'lucide-react';
import { useT } from '@/lib/i18n/I18nProvider';
import { MAX_MESSAGES } from '@/lib/limits';
import { Section } from './Section';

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
    <Section id="faq" title={t('faq.title')} data-faq>
      <div className="-my-2 divide-y divide-line">
        {ITEMS.map((item) => (
          <details key={item.q} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-control py-3 [&::-webkit-details-marker]:hidden">
              <h3 className="text-base font-semibold text-balance">{t(item.q, vars)}</h3>
              <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <p className="max-w-[65ch] pb-5 text-[0.9375rem] leading-relaxed text-muted text-pretty">{t(item.a, vars)}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
