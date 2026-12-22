import { fitSize } from './format';

/** Longest custom card headline, counted in graphemes. */
export const HEADLINE_MAX = 32;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Cuts to `max` graphemes with no ellipsis, so an emoji or a Devanagari conjunct is never split. */
export function clipGraphemes(s: string, max: number): string {
  let out = '';
  let count = 0;
  for (const { segment } of segmenter.segment(s)) {
    if (count === max) break;
    out += segment;
    count += 1;
  }
  return out;
}

/** One-line headline font size in px, between 18 and 30. */
export const headlineSize = (text: string): number => fitSize(text, 344, 30, 18, 0.58);

/** Adds the custom headline to a card's accessible label. */
export const labelWithHeadline = (label: string, headline?: string): string =>
  headline ? `${label} Headline: "${headline}".` : label;
