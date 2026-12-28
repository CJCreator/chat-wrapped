'use client';

import { useMemo, useSyncExternalStore, type CSSProperties } from 'react';
import { CARDS, PersonalCard } from '@/components/cards';
import { CardScopeContext } from '@/components/cards/scope';
import { HEADLINE_MAX, clipGraphemes } from '@/lib/cardText';
import { accentVars } from '@/lib/color';
import { peopleOf } from '@/lib/range';
import { THEMES } from '@/lib/theme';
import type {
  CardFormat, ChatStatsView, CoverOptions, MonthCount, MonthlyActivity, PersonalStats, ThemeName,
} from '@/lib/types';

/**
 * Stress test for the cards: ugly names, big numbers, and sparse data. Not linked from the app.
 * Open /cards-check?scenario=stress|tiny|empty|one|biggroup|longname&format=post|story&theme=dark|neon|pastel
 * Optional: &photo=1 (generated cover photo), &title=Any+name (cover title), &accent=%23rrggbb (accent colour),
 * &headline=Any+text (custom card headline, clipped to the real maximum). &headline=max fills the maximum with wide
 * English letters, &headline=max-hi with Devanagari conjuncts.
 */
const longName = 'Bartholomew Montgomery Smithee'; // 30 characters
const veryLongName = 'Priyadarshini Venkataraghavan'; // 29 characters
const veryLongPartner = 'Venkatalakshmi Subramaniam';
const emojiName = '🔥🔥 Party Squad 🎉🎊';
const rtlName = 'محمد عبد الرحمن العلي';
const maskedPhone = 'Member 1';

/** Widest-case headlines for the clip test; the page clips them to HEADLINE_MAX graphemes. */
const HEADLINE_SAMPLES: Record<string, string> = {
  max: 'W'.repeat(HEADLINE_MAX),
  'max-hi': 'क्षत्रज्ञ श्रीमती द्वारका '.repeat(HEADLINE_MAX),
};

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

/** One count per calendar month from `start` ('YYYY-MM'). Busiest and quietest follow the plan: quietest skips the partial first and last months. */
function monthSeries(start: string, counts: number[]): MonthlyActivity {
  const [year, month] = start.split('-').map(Number);
  const series: MonthCount[] = counts.map((count, i) => {
    const m = month - 1 + i;
    return { month: `${year + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`, count };
  });
  const busiest = series.reduce((best, c) => (c.count > best.count ? c : best));
  const full = series.slice(1, -1);
  const quietest = full.length >= 2 ? full.reduce((low, c) => (c.count < low.count ? c : low)) : null;
  return { counts: series, busiest, quietest: quietest && quietest.count < busiest.count ? quietest : null };
}

/** Personal stats for one sender. Id, share and rank come from the sender counts, so they always agree with the other cards. */
function personalFor(
  senders: Record<string, number>,
  name: string,
  rest: Omit<PersonalStats, 'id' | 'name' | 'messages' | 'sharePct' | 'rank' | 'of'>,
): PersonalStats {
  const names = Object.keys(senders);
  const messages = senders[name];
  const rank = 1 + names.filter((n) => senders[n] > messages || (senders[n] === messages && n < name)).length;
  return {
    id: names.indexOf(name), name, messages, sharePct: Math.round((100 * messages) / sum(Object.values(senders))),
    rank, of: names.length, ...rest,
  };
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
    people: peopleOf(Object.keys(base.messagesBySender), base.messagesBySender),
    awards: { ghost: null, killer: null, mediaHoarder: null, linkDropper: null, mostMentioned: null },
    duo: null,
    months: { counts: [], busiest: null, quietest: null },
    personal: null,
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
    awards: {
      ghost: { sender: longName, ignoredPct: 100, ignored: 12345, chances: 12345 },
      killer: { sender: emojiName, count: 12345 },
      mediaHoarder: { sender: rtlName, count: 54321, byType: { photo: 22000, video: 12345, sticker: 10000, voice: 6000, doc: 3976, other: 0 } },
      linkDropper: { sender: maskedPhone, count: 99999 },
      mostMentioned: { sender: longName, count: 12345 },
    },
    duo: { a: longName, b: rtlName, exchanges: 12345, sharePct: 42 },
    months: monthSeries('2024-07', Array.from({ length: 30 }, (_, i) => 10000 + ((i * 7919) % 80000))),
    personal: personalFor(stressSenders, longName, {
      medianReplySeconds: 3 * 3600 + 59 * 60, chatsStarted: 12345, peakHour: 23,
      favouriteEmoji: { emoji: '🔥', count: 99999 }, topWord: { word: 'internationalization', count: 22100 },
      longestMessageLength: 12345,
    }),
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
    personal: personalFor({ Aarav: 8, Meera: 6 }, 'Aarav', {
      medianReplySeconds: null, chatsStarted: 0, peakHour: null, favouriteEmoji: null, topWord: null, longestMessageLength: null,
    }),
  },
);

const empty = build(
  { groupTitle: 'Just Me', rangeLabel: 'No messages', messagesBySender: {}, weights: Array<number>(24).fill(1) },
  { memberCount: 1 },
);

const one = build(
  { groupTitle: 'Notes to self', rangeLabel: '12 Mar 2026', messagesBySender: { Aarav: 12 }, weights: EVENING_HEAVY.map((_, h) => (h === 9 ? 1 : 0)) },
  { activeDays: 1, busiestDayOfWeek: 4, longestStreakDays: 1, months: monthSeries('2026-03', [12]) },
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
    awards: {
      ghost: null,
      killer: { sender: 'Friend 3', count: 21 },
      mediaHoarder: null,
      linkDropper: { sender: 'Friend 2', count: 3 },
      mostMentioned: null,
    },
    duo: { a: 'Friend 1', b: 'Friend 2', exchanges: 9, sharePct: 31 },
    months: monthSeries('2025-12', [30, 41, 38, 22, 35, 19, 44, 51, 28, 33, 40, 36, 17]),
    personal: personalFor(bigGroupSenders, 'Friend 40', {
      medianReplySeconds: null, chatsStarted: 0, peakHour: 21, favouriteEmoji: null, topWord: null, longestMessageLength: 12,
    }),
  },
);

const longSenders: Record<string, number> = { [veryLongName]: 9800, [veryLongPartner]: 7400, Aarav: 2100 };

const longname = build(
  {
    groupTitle: 'Priyadarshini Venkataraghavan Family Group 2026 Reunion Crew',
    rangeLabel: '1 Dec 2025 – 20 Dec 2026',
    messagesBySender: longSenders,
    weights: EVENING_HEAVY,
  },
  {
    activeDays: 341,
    busiestDayOfWeek: 6,
    longestStreakDays: 88,
    conversationStarters: { [veryLongName]: 412, [veryLongPartner]: 230 },
    medianReplyTimeSeconds: { [veryLongName]: 95, [veryLongPartner]: 2 * 3600 + 5 * 60 },
    topEmojis: [{ emoji: '😂', count: 4300 }, { emoji: '🙏', count: 2100 }, { emoji: '❤️', count: 1900 }],
    topWords: [{ word: 'venkataraghavan', count: 640 }, { word: 'scene', count: 410 }, { word: 'chal', count: 380 }],
    laughScores: { [veryLongName]: 3100, [veryLongPartner]: 1200 },
    longestMessage: { sender: veryLongName, length: 2210, text: 'Reminder for everyone about the reunion plan, the venue, the cabs and the food.' },
    longestSilence: { durationHours: 61, endedBy: veryLongPartner, timestamp: new Date('2026-08-11T07:30:00') },
    mediaCount: { [veryLongName]: 1500 },
    linkCount: { [veryLongName]: 90 },
    personality: 'early-birds',
    doubleTextChampion: { sender: veryLongName, run: 14 },
    replyCounts: { [veryLongName]: 5200, [veryLongPartner]: 4100, Aarav: 900 },
    awards: {
      ghost: { sender: veryLongName, ignoredPct: 64, ignored: 1280, chances: 2000 },
      killer: { sender: veryLongName, count: 88 },
      mediaHoarder: { sender: veryLongName, count: 1500, byType: { photo: 610, video: 240, sticker: 380, voice: 170, doc: 100, other: 0 } },
      linkDropper: { sender: veryLongName, count: 140 },
      mostMentioned: { sender: veryLongName, count: 75 },
    },
    duo: { a: veryLongName, b: veryLongPartner, exchanges: 2100, sharePct: 78 },
    months: monthSeries('2025-12', [120, 1800, 2100, 1700, 1500, 900, 1600, 2400, 2000, 1300, 1100, 1900, 340]),
    personal: personalFor(longSenders, veryLongName, {
      medianReplySeconds: 95, chatsStarted: 412, peakHour: 9, favouriteEmoji: { emoji: '😂', count: 2400 },
      topWord: { word: 'venkataraghavan', count: 640 }, longestMessageLength: 2210,
    }),
  },
);

const DATA = { stress, tiny, empty, one, biggroup, longname };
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

/** A 540x540 diagonal gradient in the theme's own colours, as a data: URL like the real cover photo. */
function gradientPhoto(theme: ThemeName): string {
  const canvas = document.createElement('canvas');
  canvas.width = 540;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const gradient = ctx.createLinearGradient(0, 0, 540, 540);
  gradient.addColorStop(0, THEMES[theme].a2);
  gradient.addColorStop(0.5, THEMES[theme].a1);
  gradient.addColorStop(1, THEMES[theme].a3);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 540, 540);
  return canvas.toDataURL('image/jpeg', 0.88);
}

const choices =<T extends string>(key: string, options: T[], value: T) => (
  <div className="flex gap-1">
    {options.map((o) => (
      <button key={o} onClick={() => setParam(key, o)} className={`rounded-full px-3 py-1 text-sm ${o === value ? 'bg-[var(--color-accent)] text-black' : 'bg-[var(--color-raised)]'}`}>{o}</button>
    ))}
  </div>
);

export default function CardsCheck() {
  const search = useSyncExternalStore(subscribe, getSearch, getServerSearch);
  const { scenario, format, theme, photo, title, accent, headline } = useMemo(() => {
    const params = new URLSearchParams(search);
    const accentParam = params.get('accent');
    const headlineParam = params.get('headline') ?? '';
    return {
      scenario: pick(SCENARIOS, params.get('scenario'), 'stress'),
      format: pick(FORMATS, params.get('format'), 'post'),
      theme: pick(THEME_NAMES, params.get('theme'), 'dark'),
      photo: params.get('photo') === '1',
      title: params.get('title') ?? '',
      accent: accentParam && /^#[0-9a-f]{6}$/i.test(accentParam) ? accentParam : null,
      headline: clipGraphemes(HEADLINE_SAMPLES[headlineParam] ?? headlineParam, HEADLINE_MAX),
    };
  }, [search]);
  const photoUrl = useMemo(() => (photo ? gradientPhoto(theme) : null), [photo, theme]);
  const cover = useMemo<CoverOptions>(() => ({ title, photo: photoUrl, accent }), [title, photoUrl, accent]);
  const accentStyle = accent ? accentVars(accent, theme).vars : {};
  return (
    <main className="min-h-screen p-6" data-theme={theme} style={{ background: THEMES[theme].bg, ...accentStyle } as CSSProperties}>
      <div className="mb-6 flex flex-wrap gap-4">
        {choices('scenario', SCENARIOS, scenario)}
        {choices('format', FORMATS, format)}
        {choices('theme', THEME_NAMES, theme)}
      </div>
      <CardScopeContext.Provider value={{ kind: 'live', headline: headline || undefined }}>
        <div className="flex flex-wrap gap-6">
          {CARDS.map((Card, i) => <Card key={i} stats={DATA[scenario]} nameOf={(n) => n} format={format} cover={cover} />)}
          <PersonalCard stats={DATA[scenario]} nameOf={(n) => n} format={format} cover={cover} />
        </div>
      </CardScopeContext.Provider>
    </main>
  );
}
