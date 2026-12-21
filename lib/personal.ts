import { HOUR_MS, inRangeSorted, peopleOf, rosterOf } from './range';
import type { ChatMessage, DateRange, PersonalStats } from './types';
import { createWordTally, forEachEmoji } from './words';

const SIX_HOURS = 6 * HOUR_MS;
const MIN_REPLY = 2 * 60_000;
const MAX_REPLY = 12 * HOUR_MS;
const MIN_REPLIES_FOR_MEDIAN = 3;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/** Numbers for one roster member in one range. Reads the text only to count; never returns any of it. */
export function personalStats(messages: ChatMessage[], range: DateRange, id: number): PersonalStats | null {
  const roster = rosterOf(messages);
  if (!Number.isInteger(id) || id < 0 || id >= roster.length) return null;
  const name = roster[id];

  const msgs = inRangeSorted(messages, range);
  const counts: Record<string, number> = {};
  const hours = new Array<number>(24).fill(0);
  const replyGaps: number[] = [];
  const emojiCounts = new Map<string, number>();
  const words = createWordTally();
  const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let own = 0;
  let chatsStarted = 0;
  let longestLength: number | null = null;

  let prevSender = '';
  let prevTime = 0;
  for (let i = 0; i < msgs.length; i++) {
    const m = msgs[i];
    counts[m.sender] = (counts[m.sender] ?? 0) + 1;
    const t = m.timestamp.getTime();
    if (m.sender === name) {
      own++;
      hours[m.timestamp.getHours()]++;
      if (i > 0) {
        const gap = t - prevTime;
        if (gap >= SIX_HOURS) chatsStarted++;
        if (prevSender !== name && gap >= MIN_REPLY && gap <= MAX_REPLY) replyGaps.push(gap / 1000);
      }
      if (!m.isMediaOmitted) {
        // Code units are never fewer than graphemes, so a shorter string cannot win: skip counting it.
        if (longestLength === null || m.content.length > longestLength) {
          let length = 0;
          for (const _ of graphemes.segment(m.content)) length++;
          if (longestLength === null || length > longestLength) longestLength = length;
        }
        forEachEmoji(m.content, (emoji) => emojiCounts.set(emoji, (emojiCounts.get(emoji) ?? 0) + 1));
        words.add(m.content);
      }
    }
    prevSender = m.sender;
    prevTime = t;
  }

  const people = peopleOf(roster, counts);
  const index = people.findIndex((p) => p.id === id);
  const base = { id, name, of: people.length };
  if (own === 0) {
    return {
      ...base, messages: 0, sharePct: 0, rank: 0, medianReplySeconds: null, chatsStarted: 0,
      peakHour: null, favouriteEmoji: null, topWord: null, longestMessageLength: null,
    };
  }

  let peakHour = 0;
  hours.forEach((n, h) => {
    if (n > hours[peakHour]) peakHour = h;
  });
  let favouriteEmoji: PersonalStats['favouriteEmoji'] = null;
  for (const [emoji, count] of emojiCounts) {
    if (!favouriteEmoji || count > favouriteEmoji.count || (count === favouriteEmoji.count && emoji < favouriteEmoji.emoji)) {
      favouriteEmoji = { emoji, count };
    }
  }

  return {
    ...base,
    messages: own,
    sharePct: Math.round((100 * own) / msgs.length),
    rank: index + 1,
    medianReplySeconds: replyGaps.length >= MIN_REPLIES_FOR_MEDIAN ? median(replyGaps) : null,
    chatsStarted,
    peakHour,
    favouriteEmoji,
    topWord: words.top(1)[0] ?? null,
    longestMessageLength: longestLength,
  };
}
