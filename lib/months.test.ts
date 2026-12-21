import { describe, expect, it } from 'vitest';
import { monthlyActivity } from './months';
import type { ChatMessage } from './types';

function at(date: Date, i: number): ChatMessage {
  return {
    id: String(i), timestamp: date, sender: 'Asha', content: 'x',
    isSystemMessage: false, isMediaOmitted: false, containsLink: false, mediaType: null, mentions: [],
  };
}

/** [year, monthIndex0, count] → that many messages on the 10th of the month. */
function series(spec: [number, number, number][]): ChatMessage[] {
  let i = 0;
  return spec.flatMap(([y, m, n]) => Array.from({ length: n }, () => at(new Date(y, m, 10, 12, 0), i++)));
}

describe('monthlyActivity', () => {
  it('returns an empty series for no messages', () => {
    expect(monthlyActivity([])).toEqual({ counts: [], busiest: null, quietest: null });
  });

  it('zero-fills months between the first and last', () => {
    const r = monthlyActivity(series([[2026, 0, 2], [2026, 3, 1]]));
    expect(r.counts).toEqual([
      { month: '2026-01', count: 2 }, { month: '2026-02', count: 0 },
      { month: '2026-03', count: 0 }, { month: '2026-04', count: 1 },
    ]);
  });

  it('crosses year boundaries', () => {
    const r = monthlyActivity(series([[2025, 10, 1], [2026, 1, 1]]));
    expect(r.counts.map((c) => c.month)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });

  it('takes the quietest only among full months', () => {
    // 13 months: the first and last are tiny (partial) but must not be the quietest.
    const spec: [number, number, number][] = [[2025, 11, 1]];
    for (let m = 0; m < 11; m++) spec.push([2026, m, 10 + m]);
    spec.push([2026, 11, 1]);
    const r = monthlyActivity(series(spec));
    expect(r.counts).toHaveLength(13);
    expect(r.quietest).toEqual({ month: '2026-01', count: 10 });
    expect(r.busiest).toEqual({ month: '2026-11', count: 20 });
  });

  it('gives no quietest for fewer than 3 months', () => {
    expect(monthlyActivity(series([[2026, 0, 5]])).quietest).toBeNull();
    expect(monthlyActivity(series([[2026, 0, 5], [2026, 1, 2]])).quietest).toBeNull();
    expect(monthlyActivity(series([[2026, 0, 5], [2026, 1, 2]])).busiest).toEqual({ month: '2026-01', count: 5 });
  });

  it('gives no quietest when it equals the busiest', () => {
    const r = monthlyActivity(series([[2026, 0, 3], [2026, 1, 3], [2026, 2, 3]]));
    expect(r.quietest).toBeNull();
    expect(r.busiest).toEqual({ month: '2026-01', count: 3 });
  });

  it('reports a silent middle month as the quietest', () => {
    const r = monthlyActivity(series([[2026, 0, 4], [2026, 2, 6]]));
    expect(r.quietest).toEqual({ month: '2026-02', count: 0 });
  });

  it('uses local time at the month boundary', () => {
    const msgs = [
      at(new Date(2026, 0, 31, 23, 59), 0),
      at(new Date(2026, 1, 1, 0, 1), 1),
    ];
    expect(monthlyActivity(msgs).counts).toEqual([
      { month: '2026-01', count: 1 }, { month: '2026-02', count: 1 },
    ]);
  });

  it('breaks ties by the earliest month', () => {
    const r = monthlyActivity(series([[2026, 0, 1], [2026, 1, 9], [2026, 2, 4], [2026, 3, 4], [2026, 4, 9], [2026, 5, 1]]));
    expect(r.busiest).toEqual({ month: '2026-02', count: 9 });
    expect(r.quietest).toEqual({ month: '2026-03', count: 4 });
  });
});
