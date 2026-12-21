import { describe, expect, it } from 'vitest';
import { cardHasContent, crown, initialsOf, isNightHour, MEDIA_LABELS, monthLabel, nf, silence, truncate } from './format';
import { sampleStats } from './sample';
import type { ChatStatsView } from './types';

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

describe('monthLabel', () => {
  it('shortens a month key', () => {
    expect(monthLabel('2026-03')).toBe('Mar');
    expect(monthLabel('2026-12', true)).toBe('Dec 2026');
  });
});

describe('initialsOf', () => {
  it('takes up to two initials', () => {
    expect(initialsOf('Rohan Kumar Singh')).toBe('RK');
    expect(initialsOf('rohan')).toBe('R');
  });
  it('turns Member 3 into M3', () => expect(initialsOf('Member 3')).toBe('M3'));
  it('keeps an emoji whole', () => expect(initialsOf('🔥🔥 Party')).toBe('🔥P'));
  it('never returns an empty string', () => expect(initialsOf('  ')).toBe('?'));
});

describe('MEDIA_LABELS', () => {
  it('has a singular and a plural for every type', () => {
    expect(Object.keys(MEDIA_LABELS).sort()).toEqual(['doc', 'other', 'photo', 'sticker', 'video', 'voice']);
    expect(MEDIA_LABELS.voice).toEqual(['voice note', 'voice notes']);
  });
});

describe('cardHasContent', () => {
  const empty = {
    ...sampleStats,
    awards: { ghost: null, killer: null, mediaHoarder: null, linkDropper: null, mostMentioned: null },
    duo: null,
    months: { counts: [], busiest: null, quietest: null },
    personal: null,
  } satisfies ChatStatsView;

  it('always shows cards 1 to 6', () => {
    for (let n = 1; n <= 6; n++) expect(cardHasContent(n, empty)).toBe(true);
  });
  it('hides 7 to 10 when there is no data', () => {
    for (let n = 7; n <= 10; n++) expect(cardHasContent(n, empty)).toBe(false);
  });
  it('shows 7 to 9 for the sample, and 10 only with a member who posted', () => {
    for (let n = 7; n <= 9; n++) expect(cardHasContent(n, sampleStats)).toBe(true);
    expect(cardHasContent(10, sampleStats)).toBe(false);
    const person = { ...sampleStats.people[0], sharePct: 1, rank: 1, of: 14, medianReplySeconds: null, chatsStarted: 0, peakHour: null, favouriteEmoji: null, topWord: null, longestMessageLength: null };
    expect(cardHasContent(10, { ...sampleStats, personal: { ...person, name: 'A', messages: 5 } })).toBe(true);
    expect(cardHasContent(10, { ...sampleStats, personal: { ...person, name: 'A', messages: 0 } })).toBe(false);
  });
});
