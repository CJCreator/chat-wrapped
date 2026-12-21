import type { ChatStatsView } from './types';

const HOURLY = [3, 2, 1, 1, 1, 2, 4, 7, 10, 12, 13, 15, 18, 16, 14, 15, 17, 20, 24, 30, 38, 46, 52, 60].map((n) => n * 40);

/** Splits each hour's total across the 7 days (0 = Sunday); Fridays and Saturdays run hottest late at night. The remainder lands on Saturday, so column sums equal HOURLY. */
const WEEK_HOURS = (() => {
  const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  HOURLY.forEach((total, h) => {
    const weekend = h >= 22 ? 3 : h >= 20 ? 2 : 1;
    const weights = [1, 1, 1, 1, 1, weekend, weekend];
    const sum = weights.reduce((a, b) => a + b, 0);
    let left = total;
    weights.forEach((w, d) => {
      grid[d][h] = Math.floor((total * w) / sum);
      left -= grid[d][h];
    });
    grid[6][h] += left;
  });
  return grid;
})();

/** Preview data for "Try with sample group chat" — matches the Figma comps. No parsing involved. */
export const sampleStats: ChatStatsView = {
  groupTitle: 'College Squad 2026',
  rangeLabel: 'Jan 1 – Dec 21, 2026',
  memberCount: 14,
  activeDays: 318,
  totalMessages: 42810,
  messagesBySender: { Aarav: 9820, Meera: 7410, Rohan: 6190, Isha: 4870, Kabir: 3560, Diya: 3100, Vihaan: 2800, Anaya: 2200, Arjun: 1500, Sara: 1360 },
  busiestHour: HOURLY.indexOf(Math.max(...HOURLY)),
  busiestDayOfWeek: 6,
  longestStreakDays: 47,
  hourlyCounts: HOURLY,
  weekHourCounts: WEEK_HOURS,
  personality: 'night-owls',
  doubleTextChampion: { sender: 'Rohan', run: 23 },
  replyCounts: { Aarav: 2100, Meera: 1650, Rohan: 1400, Isha: 1200, Kabir: 700 },
  conversationStarters: { Meera: 412, Aarav: 301, Kabir: 188, Isha: 120 },
  medianReplyTimeSeconds: { Isha: 72, Aarav: 95, Meera: 140, Rohan: 210, Kabir: 480 },
  topEmojis: [
    { emoji: '😂', count: 3200 }, { emoji: '💀', count: 2100 }, { emoji: '😭', count: 1800 },
    { emoji: '🔥', count: 1100 }, { emoji: '🙏', count: 940 },
  ],
  topWords: [{ word: 'bhai', count: 2210 }, { word: 'scene', count: 1430 }, { word: 'chal', count: 1190 }],
  laughScores: { Rohan: 1284, Aarav: 960, Meera: 702 },
  longestMessage: {
    sender: 'Aarav',
    length: 1204,
    text: 'Okay so hear me out, the plan for Goa is simple. We leave Friday night, split the cabs, and nobody — I repeat nobody — mentions the exam until Monday. Rohan books the villa, Isha handles the playlist…',
  },
  longestSilence: { durationHours: 9 * 24 + 4, endedBy: 'Kabir', timestamp: new Date('2026-05-14T10:20:00') },
  mediaCount: { Aarav: 410, Meera: 380 },
  linkCount: { Aarav: 120, Kabir: 95 },
};
