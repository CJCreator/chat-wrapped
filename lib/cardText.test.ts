import { describe, expect, it } from 'vitest';
import { HEADLINE_MAX, clipGraphemes, headlineSize, labelWithHeadline } from './cardText';

const graphemes = (s: string) => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].length;

describe('clipGraphemes', () => {
  it('returns short text unchanged and adds no ellipsis', () => {
    expect(clipGraphemes('Weekend plans', 32)).toBe('Weekend plans');
    expect(clipGraphemes('abcdef', 3)).toBe('abc');
    expect(clipGraphemes('', 5)).toBe('');
  });

  it('never splits an emoji', () => {
    expect(clipGraphemes('😂😂😂😂', 2)).toBe('😂😂');
    expect(clipGraphemes('ab🔥cd', 3)).toBe('ab🔥');
  });

  it('keeps a family emoji whole', () => {
    const family = '👨‍👩‍👧‍👦';
    expect(clipGraphemes(`${family}${family}x`, 1)).toBe(family);
    expect(clipGraphemes(`a${family}`, 2)).toBe(`a${family}`);
  });

  it('counts Devanagari by grapheme, not by code unit', () => {
    const text = 'नमस्ते दोस्तों';
    const clipped = clipGraphemes(text, 4);
    expect(graphemes(clipped)).toBe(4);
    expect(text.startsWith(clipped)).toBe(true);
    expect(clipGraphemes('कि', 1)).toBe('कि');
    expect(clipGraphemes('क्षत्रिय', 1)).toBe('क्ष');
  });

  it('clips to HEADLINE_MAX', () => {
    expect(graphemes(clipGraphemes('x'.repeat(100), HEADLINE_MAX))).toBe(HEADLINE_MAX);
  });
});

describe('headlineSize', () => {
  it('stays between 18 and 30', () => {
    expect(headlineSize('')).toBe(30);
    expect(headlineSize('Hi')).toBe(30);
    expect(headlineSize('x'.repeat(HEADLINE_MAX))).toBe(18);
    expect(headlineSize('x'.repeat(500))).toBe(18);
    for (let n = 0; n <= HEADLINE_MAX; n++) {
      const size = headlineSize('m'.repeat(n));
      expect(size).toBeGreaterThanOrEqual(18);
      expect(size).toBeLessThanOrEqual(30);
    }
  });

  it('never grows as the text gets longer', () => {
    let last = 30;
    for (let n = 1; n <= HEADLINE_MAX; n++) {
      const size = headlineSize('m'.repeat(n));
      expect(size).toBeLessThanOrEqual(last);
      last = size;
    }
  });
});

describe('labelWithHeadline', () => {
  it('leaves the label alone without a headline', () => {
    expect(labelWithHeadline('Overview card.')).toBe('Overview card.');
    expect(labelWithHeadline('Overview card.', '')).toBe('Overview card.');
  });

  it('appends the headline', () => {
    expect(labelWithHeadline('Overview card.', 'Best year')).toBe('Overview card. Headline: "Best year".');
  });
});
