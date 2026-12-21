// Speed gate for 100,000 messages. Plain `npm test` skips it.
//   $env:PERF='1'; npx vitest run lib/perf.test.ts                       prints the median of 3 runs per stage
//   $env:PERF='1'; $env:PERF_ASSERT='1'; npx vitest run lib/perf.test.ts  also fails when a stage is over its budget
import { describe, expect, it } from 'vitest';
import { applyAnonymization } from './anonymize';
import { computeAwards } from './awards';
import { duoOfTheYear } from './duo';
import { monthlyActivity } from './months';
import { parseChatText } from './parse';
import { personalStats } from './personal';
import { inRangeSorted, peopleOf, rosterOf } from './range';
import { computeStats } from './stats';
import type { AnonymizeMode, ChatMessage } from './types';
import { createWordTally } from './words';

const COUNT = 100_000;
const DAYS = 400;
const RUNS = 3;
const MODES: AnonymizeMode[] = ['off', 'first', 'initials', 'mask'];

const FIRST_NAMES = [
  'Aarav', 'Meera', 'Rohan', 'Isha', 'Kabir', 'Diya', 'Vihaan', 'Anaya', 'Arjun', 'Sara', 'Kiara', 'Reyansh', 'Myra', 'Vivaan',
  'Aditi', 'Neha', 'Vikram', 'Pooja', 'Rahul', 'Sneha',
];
const PHONES = Array.from({ length: 10 }, (_, i) => `+91 98765 ${String(i + 1).padStart(5, '0')}`);
const SENDERS = [
  ...FIRST_NAMES.map((n, i) => (i < 9 ? `${n} Sharma` : n)),
  'Priyadarshini Venkataraghavan',
  ...PHONES,
  ...Array.from({ length: 9 }, (_, i) => `Friend ${i + 1}`),
];
const WORDS = [
  'bhai', 'scene', 'chal', 'kal', 'plan', 'movie', 'dinner', 'exam', 'notes', 'trip', 'goa', 'cricket', 'match', 'late', 'office',
  'party', 'birthday', 'cake', 'traffic', 'metro', 'chai', 'pizza', 'weekend', 'bro', 'seriously', 'hahaha', 'lol', 'lmao',
];
const EMOJI = ['😂', '🔥', '🙏', '💀', '😭', '❤️', '🎉', '👍'];
const MEDIA = ['<Media omitted>', 'IMG-20260101-WA0001.jpg (file attached)', 'STK-20260101-WA0002.webp (file attached)', 'PTT-20260101-WA0003.opus (file attached)'];
const FSI = '⁨';
const PDI = '⁩';
const pad = (n: number) => String(n).padStart(2, '0');

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/** Android, day-first, 24h. 250 messages a day from 08:00 to 23:00, so every night is a long silence. */
function buildChatText(): string {
  const rand = seeded(7);
  const lines: string[] = [];
  const perDay = COUNT / DAYS;
  for (let i = 0; i < COUNT; i++) {
    const day = new Date(2025, 0, 1 + Math.floor(i / perDay));
    const minute = 480 + Math.floor(((i % perDay) * 900) / perDay);
    const stamp = `${pad(day.getDate())}/${pad(day.getMonth() + 1)}/${String(day.getFullYear() % 100)}, ${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
    // A few senders talk far more than the rest, as in a real group.
    const sender = SENDERS[Math.floor(rand() ** 2 * SENDERS.length)];
    const roll = rand();
    let text: string;
    if (roll < 0.05) text = MEDIA[Math.floor(rand() * MEDIA.length)];
    else if (roll < 0.08) text = `check this https://example.com/p/${i} ${WORDS[Math.floor(rand() * WORDS.length)]}`;
    else if (roll < 0.1) {
      const target = SENDERS[Math.floor(rand() * SENDERS.length)];
      text = rand() < 0.5 ? `@${FSI}${target}${PDI} kya scene hai` : `@${(919876500001 + Math.floor(rand() * 10)).toString()} call me`;
    } else {
      const n = 3 + Math.floor(rand() * 10);
      const parts: string[] = [];
      for (let w = 0; w < n; w++) parts.push(WORDS[Math.floor(rand() * WORDS.length)]);
      if (rand() < 0.3) parts.push(EMOJI[Math.floor(rand() * EMOJI.length)]);
      text = parts.join(' ');
    }
    lines.push(`${stamp} - ${sender}: ${text}`);
  }
  return lines.join('\n');
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function timed<T>(fn: () => T): { ms: number; value: T } {
  const start = performance.now();
  const value = fn();
  return { ms: performance.now() - start, value };
}

function measure<T>(fn: () => T): { ms: number; value: T } {
  const runs = Array.from({ length: RUNS }, () => timed(fn));
  return { ms: median(runs.map((r) => r.ms)), value: runs[0].value };
}

describe.runIf(process.env.PERF === '1')('100,000 message speed', () => {
  it('prints the median of 3 runs per stage', { timeout: 300_000 }, () => {
    const text = buildChatText();
    const parse = measure(() => parseChatText(text, 'WhatsApp Chat with Perf Group.txt'));
    const messages: ChatMessage[] = parse.value.messages;
    expect(messages).toHaveLength(COUNT);

    const msgs = inRangeSorted(messages, 'latest-year');
    const stats = measure(() => computeStats(messages, 'latest-year'));
    const awards = measure(() => computeAwards(msgs, stats.value.messagesBySender));
    const duo = measure(() => duoOfTheYear(msgs));
    const months = measure(() => monthlyActivity(msgs));
    const people = measure(() => peopleOf(rosterOf(messages), stats.value.messagesBySender));
    const tally = measure(() => {
      const t = createWordTally();
      for (const m of messages) t.add(m.content);
      return t.top(10);
    });
    const personal = measure(() => personalStats(messages, 'latest-year', stats.value.people[0]?.id ?? 0));
    const anonymize = MODES.map((mode) => ({ mode, ...measure(() => applyAnonymization(stats.value, mode)) }));
    const total = measure(() => applyAnonymization(computeStats(parseChatText(text, 'chat.txt').messages, 'latest-year'), 'first'));

    const rows: [string, number, number][] = [
      ['parseChatText 100,000 lines', parse.ms, 1000],
      ['computeStats(latest-year)', stats.ms, 700],
      ['  computeAwards', awards.ms, 120],
      ['  duoOfTheYear', duo.ms, 40],
      ['  monthlyActivity', months.ms, 30],
      ['  peopleOf(rosterOf())', people.ms, 20],
      ['word tally, all messages', tally.ms, 250],
      // Runs only when a member is picked, outside the first-load total; the top sender is the worst case.
      ['personalStats, top sender', personal.ms, 250],
      ...anonymize.map(({ mode, ms }): [string, number, number] => [`applyAnonymization(${mode})`, ms, 50]),
      ['parse + stats + anonymize, total', total.ms, 2000],
    ];
    console.log(
      ['stage'.padEnd(36) + 'ms'.padStart(8) + 'budget'.padStart(8), ...rows.map(([name, ms, budget]) => name.padEnd(36) + ms.toFixed(0).padStart(8) + String(budget).padStart(8))].join('\n'),
    );

    if (process.env.PERF_ASSERT === '1') {
      for (const [name, ms, budget] of rows) expect(ms, name).toBeLessThanOrEqual(budget);
    }
  });
});
