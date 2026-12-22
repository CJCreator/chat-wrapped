'use client';

import { useT } from '@/lib/i18n/I18nProvider';

const STEPS = [
  { title: 'how.s1Title', body: 'how.s1Body' },
  { title: 'how.s2Title', body: 'how.s2Body' },
  { title: 'how.s3Title', body: 'how.s3Body' },
] as const;

export function HowItWorks() {
  const { t } = useT();
  return (
    <section
      data-how-it-works
      aria-labelledby="how-title"
      className="mx-auto w-full max-w-[960px] px-5 py-12 [content-visibility:auto] [contain-intrinsic-size:auto_640px]"
    >
      <h2 id="how-title" className="mb-6 font-display text-2xl font-bold text-ink">
        {t('how.title')}
      </h2>
      <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="rounded-card bg-card p-5">
            <span
              aria-hidden="true"
              className="mb-3 flex size-11 items-center justify-center rounded-full bg-green text-lg font-bold text-bg"
            >
              {i + 1}
            </span>
            <h3 className="text-lg font-bold text-ink">{t(step.title)}</h3>
            <p className="mt-1 text-sm text-mut">{t(step.body)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
