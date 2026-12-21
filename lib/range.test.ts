import { describe, expect, it } from 'vitest';
import { inRange, inRangeSorted, peopleOf, rosterOf } from './range';
import { computeStats } from './stats';
import type { ChatMessage } from './types';

const msg = (sender: string, y: number, mo: number, d: number, system = false): ChatMessage => ({
  id: `${sender}-${y}-${mo}-${d}`,
  timestamp: new Date(y, mo - 1, d, 12, 0),
  sender,
  content: 'hi',
  isSystemMessage: system,
  isMediaOmitted: false,
  containsLink: false,
  mediaType: null,
  mentions: [],
});

describe('rosterOf', () => {
  it('follows file order even when timestamps go backwards', () => {
    const file = [msg('Zed', 2026, 3, 9), msg('Amy', 2026, 3, 1), msg('Zed', 2026, 3, 2), msg('Bo', 2026, 2, 1)];
    expect(rosterOf(file)).toEqual(['Zed', 'Amy', 'Bo']);
  });
  it('skips system lines', () => {
    expect(rosterOf([msg('', 2026, 1, 1, true), msg('Amy', 2026, 1, 2)])).toEqual(['Amy']);
  });
});

describe('peopleOf', () => {
  it('sorts by message count, then name, and keeps roster ids', () => {
    const people = peopleOf(['Zed', 'Amy', 'Bo', 'Cy'], { Zed: 3, Amy: 3, Bo: 5, Cy: 0 });
    expect(people).toEqual([
      { id: 2, name: 'Bo', messages: 5 },
      { id: 1, name: 'Amy', messages: 3 },
      { id: 0, name: 'Zed', messages: 3 },
    ]);
  });
  it('keeps the same ids across latest-year and all-time', () => {
    const file = [msg('Old', 2024, 1, 1), msg('Amy', 2026, 3, 1), msg('Amy', 2026, 3, 2), msg('Bo', 2026, 3, 3)];
    const roster = rosterOf(file);
    const latest = peopleOf(roster, computeStats(file, 'latest-year').messagesBySender);
    const all = peopleOf(roster, computeStats(file, 'all-time').messagesBySender);
    expect(latest.map((p) => p.name)).toEqual(['Amy', 'Bo']);
    expect(all.map((p) => p.name)).toEqual(['Amy', 'Bo', 'Old']);
    for (const p of latest) expect(all.find((a) => a.name === p.name)?.id).toBe(p.id);
  });
});

describe('inRange', () => {
  it('drops system lines and applies the 365-day window', () => {
    const file = [msg('A', 2025, 3, 1), msg('A', 2026, 3, 1), msg('', 2026, 3, 2, true), msg('B', 2026, 3, 5)];
    expect(inRange(file, 'all-time')).toHaveLength(3);
    expect(inRange(file, 'latest-year').map((m) => m.sender)).toEqual(['A', 'B']);
  });
  it('inRangeSorted orders by time without touching the input', () => {
    const file = [msg('B', 2026, 3, 5), msg('A', 2026, 3, 1)];
    expect(inRangeSorted(file, 'all-time').map((m) => m.sender)).toEqual(['A', 'B']);
    expect(file[0].sender).toBe('B');
  });
});
