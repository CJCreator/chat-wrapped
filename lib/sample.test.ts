import { describe, expect, it } from 'vitest';
import { sampleStats as s, samplePersonal } from './sample';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('sampleStats', () => {
  it('lists exactly memberCount senders and they add up to the total', () => {
    expect(Object.keys(s.messagesBySender)).toHaveLength(s.memberCount);
    expect(sum(Object.values(s.messagesBySender))).toBe(s.totalMessages);
  });

  it('keeps the week grid in step with the hourly counts', () => {
    for (let h = 0; h < 24; h++) expect(sum(s.weekHourCounts.map((row) => row[h]))).toBe(s.hourlyCounts[h]);
  });

  it('has unique people ids covering all 14 members', () => {
    expect(s.people).toHaveLength(14);
    expect(new Set(s.people.map((p) => p.id)).size).toBe(14);
    expect(s.people.map((p) => p.name)).toEqual(Object.keys(s.messagesBySender));
    expect(s.people.map((p) => p.messages)).toEqual(Object.values(s.messagesBySender));
  });

  it('keeps awards consistent with the counts', () => {
    const hoarder = s.awards.mediaHoarder;
    expect(hoarder?.count).toBe(s.mediaCount[hoarder?.sender ?? '']);
    expect(sum(Object.values(hoarder?.byType ?? {}))).toBe(hoarder?.count);
    expect(s.awards.linkDropper?.count).toBeGreaterThanOrEqual(s.linkCount[s.awards.linkDropper?.sender ?? ''] ?? 0);
    expect(s.awards.ghost).toEqual({ sender: 'Vihaan', ignoredPct: 41, ignored: 380, chances: 927 });
    expect(Math.round((100 * 380) / 927)).toBe(41);
  });

  it('has 12 months that add up, with Oct busiest and Jun the quietest full month', () => {
    expect(s.months.counts).toHaveLength(12);
    expect(sum(s.months.counts.map((m) => m.count))).toBe(s.totalMessages);
    expect(s.months.busiest?.month).toBe('2026-10');
    expect(s.months.quietest?.month).toBe('2026-06');
    const fullMonths = s.months.counts.slice(1, -1);
    expect(Math.min(...fullMonths.map((m) => m.count))).toBe(s.months.quietest?.count);
  });

  it('has the Aarav and Meera duo and no personal card by default', () => {
    expect(s.duo).toEqual({ a: 'Aarav', b: 'Meera', exchanges: 1840, sharePct: 23 });
    expect(s.personal).toBeNull();
  });
});

describe('samplePersonal', () => {
  it('builds a card from the sample numbers', () => {
    const p = samplePersonal(0);
    expect(p).toMatchObject({ id: 0, name: 'Aarav', messages: 9820, rank: 1, of: 14, longestMessageLength: 1204 });
    expect(p?.sharePct).toBe(Math.round((9820 / s.totalMessages) * 100));
  });
  it('works for the smallest member', () => expect(samplePersonal(13)).toMatchObject({ name: 'Myra', rank: 14 }));
  it('returns null for an unknown id', () => {
    expect(samplePersonal(14)).toBeNull();
    expect(samplePersonal(-1)).toBeNull();
  });
});
