import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseChatText } from '../../lib/parse';
import { computeStats } from '../../lib/stats';
import { summarize } from '../../lib/summary';
import type { ChatStatsView, DateRange } from '../../lib/types';

const dir = dirname(fileURLToPath(import.meta.url));
const expectedPath = join(dir, 'expected.json');
// `node scripts/make-fixture-chats.mjs` runs this file with UPDATE_EXPECTED=1 to rewrite the `measured` blocks.
const UPDATE = process.env.UPDATE_EXPECTED === '1';
const RANGES: DateRange[] = ['latest-year', 'all-time'];

interface Planted {
  duo?: [string, string];
  ghost?: string | null;
  killer?: string;
  linkDropper?: string;
  mostMentioned?: string;
  mediaHoarder?: string;
  busiestMonth?: string;
  quietestMonth?: string;
}

type Measured = ReturnType<typeof measure>;

const expected = JSON.parse(readFileSync(expectedPath, 'utf8')) as Record<
  string,
  {
    messages: number;
    members: number;
    memberList: string[];
    media: number;
    systemLines: number;
    olderSkipped: number;
    continuationLines: number;
    dateOrder: 'dmy' | 'mdy';
    dateOrderSource: 'detected' | 'assumed';
    planted: Planted;
    measured?: Record<DateRange, Measured>;
  }
>;

// How far ahead each planted winner must be, so the fixtures cannot quietly drift back to marginal wins.
const MIN_MARGIN = { duoExchanges: 20, killer: 25, linkDropper: 10, mostMentioned: 10, mediaHoarder: 15 };

const HEADER =
  /^(?:\d{2}\/\d{2}\/\d{2}, \d{1,2}:\d{2}(?:[ \u202f][AP]M)? - |\[\d{1,2}\/\d{1,2}\/\d{2}, \d{1,2}:\d{2}:\d{2}[ \u202f][AP]M\] )/;

/** The part of computeStats the fixtures plant winners for. Stored in expected.json as measured truth. */
function measure(stats: ChatStatsView) {
  const { awards, duo, months } = stats;
  return {
    rangeLabel: stats.rangeLabel,
    messages: Object.values(stats.messagesBySender).reduce((a, b) => a + b, 0),
    topSender: stats.people[0]?.name ?? null,
    duo: duo && { pair: [duo.a, duo.b].sort(), exchanges: duo.exchanges, sharePct: duo.sharePct },
    ghost: awards.ghost,
    killer: awards.killer,
    linkDropper: awards.linkDropper,
    mostMentioned: awards.mostMentioned,
    mediaHoarder: awards.mediaHoarder,
    busiestMonth: months.busiest,
    quietestMonth: months.quietest,
  };
}

const files = Object.keys(expected);
const measuredNow: Record<string, Record<DateRange, Measured>> = {};

describe.each(files)('%s', (file) => {
  const text = readFileSync(join(dir, file), 'utf8');
  const lines = text.split('\n').filter((l) => l.trim() !== '');
  const exp = expected[file];
  const parsed = parseChatText(text, file);

  it('has no dropped lines: every line is a header or a continuation of one', () => {
    const headers = lines.filter((l) => HEADER.test(l)).length;
    const continuation = lines.length - headers;
    expect(parsed.totalFound).toBe(headers);
    expect(continuation).toBe(exp.continuationLines);
  });

  it('matches the expected report numbers', () => {
    const report = summarize(parsed);
    expect(report).toMatchObject({
      messages: exp.messages,
      members: exp.members,
      media: exp.media,
      systemLines: exp.systemLines,
      olderSkipped: exp.olderSkipped,
      dateOrder: exp.dateOrder,
      dateOrderSource: exp.dateOrderSource,
    });
    const senders = [...new Set(parsed.messages.filter((m) => !m.isSystemMessage).map((m) => m.sender))].sort();
    expect(senders).toEqual(exp.memberList);
  });

  describe.each(RANGES)('%s', (range) => {
    const stats = computeStats(parsed.messages, range);
    const planted = exp.planted;
    measuredNow[file] ??= {} as Record<DateRange, Measured>;
    measuredNow[file][range] = measure(stats);

    it('has the planted duo', () => {
      if (!planted.duo) return;
      expect(stats.duo).not.toBeNull();
      expect([stats.duo!.a, stats.duo!.b].sort()).toEqual([...planted.duo].sort());
      expect(stats.duo!.exchanges).toBeGreaterThanOrEqual(MIN_MARGIN.duoExchanges);
    });

    it('has the planted ghost (or none)', () => {
      if (!('ghost' in planted)) return;
      if (planted.ghost === null) expect(stats.awards.ghost).toBeNull();
      else expect(stats.awards.ghost?.sender).toBe(planted.ghost);
    });

    it('has the planted killer, link dropper, most mentioned and media hoarder', () => {
      const { awards } = stats;
      if (planted.killer) {
        expect(awards.killer?.sender).toBe(planted.killer);
        expect(awards.killer!.count).toBeGreaterThanOrEqual(MIN_MARGIN.killer);
      }
      if (planted.linkDropper) {
        expect(awards.linkDropper?.sender).toBe(planted.linkDropper);
        expect(awards.linkDropper!.count).toBeGreaterThanOrEqual(MIN_MARGIN.linkDropper);
      }
      if (planted.mostMentioned) {
        expect(awards.mostMentioned?.sender).toBe(planted.mostMentioned);
        expect(awards.mostMentioned!.count).toBeGreaterThanOrEqual(MIN_MARGIN.mostMentioned);
      }
      if (planted.mediaHoarder) {
        expect(awards.mediaHoarder?.sender).toBe(planted.mediaHoarder);
        expect(awards.mediaHoarder!.count).toBeGreaterThanOrEqual(MIN_MARGIN.mediaHoarder);
      }
    });

    it('has the planted busiest and quietest month', () => {
      if (planted.busiestMonth) expect(stats.months.busiest?.month).toBe(planted.busiestMonth);
      if (planted.quietestMonth) expect(stats.months.quietest?.month).toBe(planted.quietestMonth);
    });
  });

  it('android chat: the busiest sender differs between Latest year and All time (e2e relies on it)', () => {
    if (file !== 'android-24h-dmy.txt') return;
    const top = (range: DateRange) => computeStats(parsed.messages, range).people[0].name;
    expect(top('latest-year')).not.toBe(top('all-time'));
  });

  it('shows typed media in the media breakdown (iOS chat)', () => {
    if (file !== 'ios-12h-mdy.txt') return;
    const byType = computeStats(parsed.messages, 'latest-year').awards.mediaHoarder!.byType;
    expect(byType.photo).toBeGreaterThan(0);
    expect(byType.sticker).toBeGreaterThan(0);
    expect(byType.voice).toBeGreaterThan(0);
  });

  it('two-person chat has a duo and no ghost or mentions award', () => {
    if (file !== 'two-person.txt') return;
    for (const range of RANGES) {
      const { awards, duo } = computeStats(parsed.messages, range);
      expect(duo).not.toBeNull();
      expect(awards.ghost).toBeNull();
      expect(awards.mostMentioned).toBeNull();
    }
  });

  it.skipIf(UPDATE)('matches the measured values in expected.json (rerun the generator after changing stats)', () => {
    expect(exp.measured).toEqual(JSON.parse(JSON.stringify(measuredNow[file])));
  });
});

it.runIf(UPDATE)('writes the measured values into expected.json', () => {
  const next = JSON.parse(readFileSync(expectedPath, 'utf8'));
  for (const file of files) next[file].measured = JSON.parse(JSON.stringify(measuredNow[file]));
  writeFileSync(expectedPath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
});
