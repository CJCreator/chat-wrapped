import { nf } from '@/lib/format';
import { en } from '@/lib/i18n/en';
import { MAX_MESSAGES } from '@/lib/limits';

const fill = (text: string) => text.replace(/\{max\}/g, nf(MAX_MESSAGES));

const PAIRS = [
  [en.faq.q1, en.faq.a1],
  [en.faq.q2, en.faq.a2],
  [en.faq.q3, en.faq.a3],
  [en.faq.q4, en.faq.a4],
  [en.faq.q5, en.faq.a5],
  [en.faq.q6, en.faq.a6],
] as const;

export function FaqJsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: PAIRS.map(([name, text]) => ({
      '@type': 'Question',
      name: fill(name),
      acceptedAnswer: { '@type': 'Answer', text: fill(text) },
    })),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
