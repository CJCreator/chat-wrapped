'use client';

import { useState } from 'react';
import { CARDS } from '@/components/cards';
import { THEMES } from '@/lib/theme';
import type { CardFormat, ChatStatsView, ThemeName } from '@/lib/types';

/** Stress test for the six cards: ugly names, big numbers, and empty data. Not linked from the app. */
const longName = 'Bartholomew Montgomery Smithee'; // 30 characters
const emojiName = '🔥🔥 Party Squad 🎉🎊';
const rtlName = 'محمد عبد الرحمن العلي';
const phone = '+91 98765 43210';

const stress: ChatStatsView = {
  groupTitle: 'The Extremely Long Group Name That Never Ends 2026 Edition 🎓🎉',
  rangeLabel: 'All time (newest 100,000 messages)',
  memberCount: 123456,
  activeDays: 123456,
  totalMessages: 100000,
  messagesBySender: { [longName]: 40000, [emojiName]: 25000, [rtlName]: 15000, [phone]: 12000, Aarav: 8000 },
  busiestHour: 23,
  busiestDayOfWeek: 3,
  longestStreakDays: 365,
  hourlyCounts: [3, 2, 1, 1, 1, 2, 4, 7, 10, 12, 13, 15, 18, 16, 14, 15, 17, 20, 24, 30, 38, 46, 52, 60].map((n) => n * 400),
  conversationStarters: { [longName]: 123456, [phone]: 40 },
  medianReplyTimeSeconds: { [rtlName]: 3 * 3600 + 59 * 60, [emojiName]: 7 * 3600 },
  topEmojis: [
    { emoji: '😂', count: 123456 }, { emoji: '💀', count: 21000 }, { emoji: '😭', count: 1800 },
    { emoji: '🔥', count: 1100 }, { emoji: '🙏', count: 940 },
  ],
  topWords: [{ word: 'internationalization', count: 2210 }, { word: 'scene', count: 1430 }, { word: 'chal', count: 1190 }],
  laughScores: { [emojiName]: 123456, Aarav: 960 },
  longestMessage: {
    sender: longName,
    length: 123456,
    text: 'Okay so hear me out, the plan for Goa is simple. We leave Friday night, split the cabs, and nobody — I repeat nobody — mentions the exam until Monday. Rohan books the villa, Isha handles the playlist, supercalifragilisticexpialidocious_and_a_very_long_link_without_spaces_www.example.com/path/to/something',
  },
  longestSilence: { durationHours: 100 * 24 + 23, endedBy: rtlName, timestamp: new Date('2026-05-14T10:20:00') },
  mediaCount: { Aarav: 410 },
  linkCount: { Aarav: 120 },
};

const empty: ChatStatsView = {
  groupTitle: 'Just Me',
  rangeLabel: 'No messages',
  memberCount: 1,
  activeDays: 0,
  totalMessages: 0,
  messagesBySender: {},
  busiestHour: 0,
  busiestDayOfWeek: 0,
  longestStreakDays: 0,
  hourlyCounts: Array<number>(24).fill(0),
  conversationStarters: {},
  medianReplyTimeSeconds: {},
  topEmojis: [],
  topWords: [],
  laughScores: {},
  longestMessage: null,
  longestSilence: null,
  mediaCount: {},
  linkCount: {},
};

const oneVoice: ChatStatsView = { ...empty, totalMessages: 12, messagesBySender: { Aarav: 12 }, activeDays: 1, hourlyCounts: Array.from({ length: 24 }, (_, h) => (h === 9 ? 12 : 0)), busiestHour: 9, longestStreakDays: 1 };

const DATA = { stress, empty, 'one person': oneVoice };
type Scenario = keyof typeof DATA;

const choices = <T extends string>(options: T[], value: T, set: (v: T) => void) => (
  <div className="flex gap-1">
    {options.map((o) => (
      <button key={o} onClick={() => set(o)} className={`rounded-full px-3 py-1 text-sm ${o === value ? 'bg-[var(--color-green)] text-black' : 'bg-[var(--color-elev)]'}`}>{o}</button>
    ))}
  </div>
);

export default function CardsCheck() {
  const [format, setFormat] = useState<CardFormat>('post');
  const [theme, setTheme] = useState<ThemeName>('dark');
  const [scenario, setScenario] = useState<Scenario>('stress');
  return (
    <main className="min-h-screen p-6" data-theme={theme} style={{ background: THEMES[theme].bg }}>
      <div className="mb-6 flex flex-wrap gap-4">
        {choices<Scenario>(['stress', 'empty', 'one person'], scenario, setScenario)}
        {choices<CardFormat>(['post', 'story'], format, setFormat)}
        {choices<ThemeName>(['dark', 'neon', 'pastel'], theme, setTheme)}
      </div>
      <div className="flex flex-wrap gap-6">
        {CARDS.map((Card, i) => <Card key={i} stats={DATA[scenario]} nameOf={(n) => n} format={format} />)}
      </div>
    </main>
  );
}
