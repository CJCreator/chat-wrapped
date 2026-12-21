import { describe, expect, it } from 'vitest';
import { AWARD_TITLES, DUO_CAPTIONS, pickLine, ROASTS, type AwardKey } from './roasts';

const KEYS = Object.keys(AWARD_TITLES) as AwardKey[];

describe('roasts', () => {
  it('has a title for every award', () => {
    expect(KEYS).toEqual(['ghost', 'killer', 'media', 'links', 'mentions']);
    expect(AWARD_TITLES.ghost).toBe('The Ghost 👻');
  });

  it('has at least 3 lines per award', () => {
    for (const key of KEYS) expect(ROASTS[key].length).toBeGreaterThanOrEqual(3);
    expect(DUO_CAPTIONS.pair).toHaveLength(3);
  });

  it('never uses a pronoun, so every line fits "Member 3"', () => {
    const lines = [...KEYS.flatMap((key) => ROASTS[key]), ...DUO_CAPTIONS.pair];
    for (const line of lines) expect(line).not.toMatch(/\b(?:you|he|she|they)\b/i);
  });
});

describe('pickLine', () => {
  const lines = ['a', 'b', 'c'];
  it('is stable for the same seed', () => expect(pickLine(lines, 7)).toBe(pickLine(lines, 7)));
  it('uses seed mod length', () => {
    expect(pickLine(lines, 0)).toBe('a');
    expect(pickLine(lines, 4)).toBe('b');
    expect(pickLine(lines, 5)).toBe('c');
  });
  it('copes with negative seeds', () => expect(pickLine(lines, -1)).toBe('c'));
});
