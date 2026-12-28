'use client';

import { useT } from '@/lib/i18n/I18nProvider';
import { Section } from './Section';

const STEPS = [
  { title: 'how.s1Title', body: 'how.s1Body' },
  { title: 'how.s2Title', body: 'how.s2Body' },
  { title: 'how.s3Title', body: 'how.s3Body' },
] as const;

export function HowItWorks() {
  const { t } = useT();
  return (
    <Section id="how-it-works" title={t('how.title')} data-how-it-works>
      <ol className="grid gap-8 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex gap-4 md:flex-col md:gap-3">
            <span aria-hidden="true" className="font-display text-heading font-bold tabular-nums text-accent-ink">{i + 1}</span>
            <div>
              <h3 className="text-base font-semibold">{t(step.title)}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted text-pretty">{t(step.body)}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
