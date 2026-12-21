import { describe, expect, it } from 'vitest';
import { crown, isNightHour, nf, silence, truncate } from './format';

describe('truncate', () => {
  it('leaves short text alone', () => expect(truncate('hello', 5)).toBe('hello'));
  it('cuts plain text and adds an ellipsis', () => expect(truncate('hello world', 5)).toBe('hello…'));
  it('never splits an emoji at the cut', () => expect(truncate('ab😂cd', 3)).toBe('ab😂…'));
  it('keeps a ZWJ family emoji whole', () => {
    const family = '👨‍👩‍👧‍👦';
    expect(truncate(`a${family}b`, 2)).toBe(`a${family}…`);
    expect(truncate(`${family}${family}`, 1)).toBe(`${family}…`);
  });
});

describe('silence', () => {
  it('handles small values', () => {
    expect(silence(0.99)).toBe('1 hr');
    expect(silence(1)).toBe('1 hr');
  });
  it('rounds hours before splitting', () => {
    expect(silence(23.6)).toBe('1 day');
    expect(silence(47.6)).toBe('2 days');
    expect(silence(30)).toBe('1 day 6 hrs');
  });
});

describe('crown', () => {
  it('returns null for an empty record', () => expect(crown({})).toBeNull());
  it('returns null when everyone is on zero', () => expect(crown({ a: 0, b: 0 })).toBeNull());
  it('picks the highest', () => expect(crown({ a: 1, b: 5, c: 3 })).toEqual(['b', 5]));
  it('breaks ties alphabetically', () => expect(crown({ zed: 4, amy: 4 })).toEqual(['amy', 4]));
  it('respects min', () => {
    expect(crown({ a: 2 }, { min: 3 })).toBeNull();
    expect(crown({ a: 3 }, { min: 3 })).toEqual(['a', 3]);
  });
  it('finds the lowest, ignoring min', () => {
    expect(crown({ a: 0, b: 5 }, { lowest: true, min: 3 })).toEqual(['a', 0]);
    expect(crown({ zed: 2, amy: 2, bo: 9 }, { lowest: true })).toEqual(['amy', 2]);
  });
});

describe('isNightHour', () => {
  it('flags 7 PM to 3:59 AM', () => {
    for (const h of [0, 3, 19, 23]) expect(isNightHour(h)).toBe(true);
    for (const h of [4, 18]) expect(isNightHour(h)).toBe(false);
  });
});

describe('nf', () => {
  it('uses Indian digit grouping', () => expect(nf(100000)).toBe('1,00,000'));
});
