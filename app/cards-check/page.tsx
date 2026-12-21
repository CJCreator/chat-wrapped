'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { CARDS } from '@/components/cards';
import { THEMES } from '@/lib/theme';
import type { CardFormat, ChatStatsView, ThemeName } from '@/lib/types';

/**
 * Stress test for the six cards: ugly names, big numbers, and sparse data. Not linked from the app.
 * Open /cards-check?scenario=stress|tiny|empty|one|biggroup&format=post|story&theme=dark|neon|pastel
 */
const longName = 'Bartholomew Montgomery Smithee'; // 30 characters
const emojiName = '🔥🔥 Party Squad 🎉🎊';
const rtlName = 'محمد عبد الرحمن العلي';
const maskedPhone = 'Member 1';

const EVENING_HEAVY = [3, 2, 1, 1, 1, 2, 4, 7, 10, 12, 13, 15, 18, 16, 14, 15, 17, 20, 24, 30, 38, 46, 52, 60];

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Spreads `total` over 24 hours by weight. The counts add up to exactly `total`. */
function hourly(total: number, weights: number[]): number[] {
  const weightSum = sum(weights);
  const counts = weights.map((w) => Math.floor((total * w) / weightSum));
  counts[weights.indexOf(Math.max(...weights))] += total - sum(counts);
  return counts;
}

/** Splits each hour's count over 7 weekdays so every column adds up to that hour's count. */
function weekGrid(hourlyCounts: number[]): number[][] {
  return Array.from({ length: 7 }, (_, day) =>
    hourlyCounts.map((n) => Math.floor(n / 7) + (day < n % 7 ? 1 : 0)));
}

function build(
  base: Pick<ChatStatsView, 'groupTitle' | 'rangeLabel' | 'messagesBySender'> & { weights: number[] },
  rest: Partial<ChatStatsView>,
): ChatStatsView {
  const total = sum(Object.values(base.messagesBySender));
  const hourlyCounts = hourly(total, base.weights);
  return {
    groupTitle: base.groupTitle,
    rangeLabel: base.rangeLabel,
    memberCount: Object.keys(base.messagesBySender).length,
    activeDays: 0,
    totalMessages: total,
    messagesBySender: base.messagesBySender,
    busiestHour: hourlyCounts.indexOf(Math.max(...hourlyCounts)),
    busiestDayOfWeek: 0,
    longestStreakDays: 0,
    hourlyCounts,
    weekHourCounts: weekGrid(hourlyCounts),
    conversationStarters: {},
    medianReplyTimeSeconds: {},
    topEmojis: [],
    topWords: [],
    laughScores: {},
    longestMessage: null,
    longestSilence: null,
    mediaCount: {},
    linkCount: {},
    personality: null,
    doubleTextChampion: null,
    replyCounts: null,
    ...rest,
  };
}

const stressSenders: Record<string, number> = {
  [longName]: 22000, [emojiName]: 18000, [rtlName]: 14000, [maskedPhone]: 11000, Aarav: 9000, Meera: 7000,
  Rohan: 5500, Isha: 4500, Kabir: 3500, Diya: 2500, Vikram: 1800, Neha: 1200,
};

const stress = build(
  { groupTitle: 'The Extremely Long Group Name That Never Ends 2026 Edition 🎓🎉', rangeLabel: 'All time (newest 1,00,000 messages)', messagesBySender: stressSenders, weights: EVENING_HEAVY },
  {
    activeDays: 12345,
    busiestDayOfWeek: 3,
    longestStreakDays: 365,
    conversationStarters: { [longName]: 12345, [maskedPhone]: 40, [rtlName]: 12345, Aarav: 900 },
    medianReplyTimeSeconds: { [rtlName]: 3 * 3600 + 59 * 60, [emojiName]: 7 * 3600, [longName]: 45, Aarav: 190 },
    topEmojis: [
      { emoji: '😂', count: 12345 }, { emoji: '💀', count: 21000 }, { emoji: '😭', count: 18000 },
      { emoji: '🔥', count: 11000 }, { emoji: '🙏', count: 9400 },
    ].sort((a, b) => b.count - a.count),
    topWords: [{ word: 'internationalization', count: 22100 }, { word: 'scene', count: 14300 }, { word: 'chal', count: 11900 }],
    laughScores: { [emojiName]: 12345, Aarav: 960, [longName]: 40000 },
    longestMessage: {
      sender: longName,
      length: 12345,
      text: 'Okay so hear me out, the plan for Goa is simple. We leave Friday night, split the cabs, and nobody — I repeat nobody — mentions the exam until Monday. Rohan books the villa, Isha handles the playlist, supercalifragilisticexpialidocious_and_a_very_long_link_without_spaces_www.example.com/path/to/something',
    },
    longestSilence: { durationHours: 100 * 24 + 23, endedBy: rtlName, timestamp: new Date('2026-05-14T10:20:00') },
    mediaCount: { Aarav: 4100, [longName]: 12345 },
    linkCount: { Aarav: 1200 },
    personality: 'night-owls',
    doubleTextChampion: { sender: longName, run: 12345 },
    replyCounts: Object.fromEntries(Object.entries(stressSenders).map(([name, n]) => [name, Math.round(n * 0.6)])),
  },
);

const tiny = build(
  { groupTitle: 'Weekend plans', rangeLabel: '12 Mar 2026', messagesBySender: { Aarav: 8, Meera: 6 }, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 6, 4, 0] },
  {
    activeDays: 1,
    busiestDayOfWeek: 4,
    longestStreakDays: 1,
    topEmojis: [{ emoji: '😂', count: 2 }],
    longestMessage: { sender: 'Aarav', length: 31, text: 'Dinner at 8 near the old bridge' },
  },
);

const empty = build(
  { groupTitle: 'Just Me', rangeLabel: 'No messages', messagesBySender: {}, weights: Array<number>(24).fill(1) },
  { memberCount: 1 },
);

const one = build(
  { groupTitle: 'Notes to self', rangeLabel: '12 Mar 2026', messagesBySender: { Aarav: 12 }, weights: EVENING_HEAVY.map((_, h) => (h === 9 ? 1 : 0)) },
  { activeDays: 1, busiestDayOfWeek: 4, longestStreakDays: 1 },
);

const bigGroupSenders: Record<string, number> = Object.fromEntries(
  Array.from({ length: 40 }, (_, i) => [`Friend ${i + 1}`, Math.max(1, 12 - Math.floor(i / 2))]),
);

const biggroup = build(
  { groupTitle: 'Batch of 2019 reunion', rangeLabel: '1 Jan – 20 Dec 2026', messagesBySender: bigGroupSenders, weights: EVENING_HEAVY },
  {
    activeDays: 41,
    busiestDayOfWeek: 6,
    longestStreakDays: 4,
    conversationStarters: { 'Friend 1': 6, 'Friend 2': 4, 'Friend 3': 2 },
    medianReplyTimeSeconds: { 'Friend 1': 420, 'Friend 2': 1500, 'Friend 3': 5400 },
    topEmojis: [{ emoji: '😂', count: 31 }, { emoji: '🎉', count: 12 }, { emoji: '❤️', count: 9 }],
    topWords: [{ word: 'reunion', count: 22 }, { word: 'saturday', count: 14 }, { word: 'venue', count: 11 }],
    laughScores: { 'Friend 1': 9, 'Friend 2': 5, 'Friend 3': 3 },
    longestMessage: { sender: 'Friend 2', length: 58, text: 'Venue is booked for Saturday, please confirm by Thursday.' },
    longestSilence: { durationHours: 52, endedBy: 'Friend 5', timestamp: new Date('2026-06-03T09:10:00') },
    mediaCount: { 'Friend 1': 7 },
    linkCount: { 'Friend 2': 3 },
    doubleTextChampion: { sender: 'Friend 1', run: 4 },
    replyCounts: Object.fromEntries(Object.entries(bigGroupSenders).map(([name, n]) => [name, Math.floor(n / 2)])),
  },
);

const DATA = { stress, tiny, empty, one, biggroup };
type Scenario = keyof typeof DATA;
const SCENARIOS = Object.keys(DATA) as Scenario[];
const FORMATS: CardFormat[] = ['post', 'story'];
const THEME_NAMES: ThemeName[] = ['dark', 'neon', 'pastel'];

const pick = <T extends string>(options: T[], value: string | null, fallback: T): T =>
  options.find((o) => o === value) ?? fallback;

/** The page address is the source of truth, so the static export needs no server. */
const listeners = new Set<() => void>();
const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  window.addEventListener('popstate', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('popstate', onChange);
  };
};
const getSearch = () => window.location.search;
const getServerSearch = () => '';

function setParam(key: string, value: string) {
  const params = new URLSearchParams(window.location.search);
  params.set(key, value);
  window.history.replaceState(null, '', `?${params.toString()}`);
  listeners.forEach((l) => l());
}

const choices = <T extends string>(key: string, options: T[], value: T) => (
  <div className="flex gap-1">
    {options.map((o) => (
      <button key={o} onClick={() => setParam(key, o)} className={`rounded-full px-3 py-1 text-sm ${o === value ? 'bg-[var(--color-green)] text-black' : 'bg-[var(--color-elev)]'}`}>{o}</button>
    ))}
  </div>
);

export default function CardsCheck() {
  const search = useSyncExternalStore(subscribe, getSearch, getServerSearch);
  const { scenario, format, theme } = useMemo(() => {
    const params = new URLSearchParams(search);
    return {
      scenario: pick(SCENARIOS, params.get('scenario'), 'stress'),
      format: pick(FORMATS, params.get('format'), 'post'),
      theme: pick(THEME_NAMES, params.get('theme'), 'dark'),
    };
  }, [search]);
  return (
    <main className="min-h-screen p-6" data-theme={theme} style={{ background: THEMES[theme].bg }}>
      <div className="mb-6 flex flex-wrap gap-4">
        {choices('scenario', SCENARIOS, scenario)}
        {choices('format', FORMATS, format)}
        {choices('theme', THEME_NAMES, theme)}
      </div>
      <div className="flex flex-wrap gap-6">
        {CARDS.map((Card, i) => <Card key={i} stats={DATA[scenario]} nameOf={(n) => n} format={format} />)}
      </div>
    </main>
  );
}
