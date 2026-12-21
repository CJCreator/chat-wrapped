import type { ChatMessage, ChatPersonality, ChatStatsView, DateRange } from "./types";
import { englishStopwords, hinglishStopwords } from "./stopwords";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const SIX_HOURS = 6 * HOUR_MS;
const MIN_REPLY = 2 * 60_000;
const MAX_REPLY = 12 * HOUR_MS;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LAUGH_WORDS = /\b(?:(?:ha){2,}h?|haha+|lol|lmao|rofl)\b/gi;
const LAUGH_EMOJI = /[😂🤣😭💀]/gu;
const LINK = /(?:https?:\/\/|www\.)\S+/gi;
// A grapheme is an emoji when it looks pictographic (or is a flag or keycap) AND is shown as an emoji.
// This keeps flags, keycaps and ZWJ sequences whole, and ignores plain-text symbols such as (c), (R) and TM.
const EMOJI_SHAPE = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|\u20E3/u;
const EMOJI_SHOWN = /\p{Emoji_Presentation}|\uFE0F|\p{Regional_Indicator}|\u20E3/u;
const MIN_REPLIES_FOR_MEDIAN = 3;
const MIN_FOR_PERSONALITY = 200;

/** Calendar-day index in local time, so streaks and active days follow the reader's clock. */
const dayIndex = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);

/** Latest year = 365 calendar days ending on the last message's day, local time. Matches `rangeLabel`. */
function inRange(messages: ChatMessage[], dateRange: DateRange): ChatMessage[] {
  const real = messages.filter((m) => !m.isSystemMessage);
  if (dateRange === "all-time" || real.length === 0) return real;
  const last = real.reduce((max, m) => (m.timestamp > max ? m.timestamp : max), real[0].timestamp);
  const cutoff = new Date(last.getFullYear(), last.getMonth(), last.getDate() - 364).getTime();
  return real.filter((m) => m.timestamp.getTime() >= cutoff);
}

function rangeLabel(msgs: ChatMessage[]): string {
  if (msgs.length === 0) return "";
  let first = msgs[0].timestamp;
  let last = first;
  for (const m of msgs) {
    if (m.timestamp < first) first = m.timestamp;
    if (m.timestamp > last) last = m.timestamp;
  }
  const md = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  const startYear = first.getFullYear() === last.getFullYear() ? "" : `, ${first.getFullYear()}`;
  return `${md(first)}${startYear} – ${md(last)}, ${last.getFullYear()}`;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

function top(counts: Map<string, number>, n = 5): [string, number][] {
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
}

function bump(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

function argMax(values: number[]): number {
  let best = 0;
  values.forEach((v, i) => {
    if (v > values[best]) best = i;
  });
  return best;
}

export function computeStats(messages: ChatMessage[], dateRange: DateRange): ChatStatsView {
  const msgs = inRange(messages, dateRange).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  const senders = [...new Set(msgs.map((m) => m.sender))];
  const zeros = () => Object.fromEntries(senders.map((s) => [s, 0])) as Record<string, number>;

  const messagesBySender = zeros();
  const conversationStarters = zeros();
  const laughScores = zeros();
  const mediaCount = zeros();
  const linkCount = zeros();
  const hourlyCounts = new Array<number>(24).fill(0);
  const weekdayCounts = new Array<number>(7).fill(0);
  const weekHourCounts = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const days = new Set<number>();
  const replyGaps: Record<string, number[]> = Object.fromEntries(senders.map((s) => [s, []]));
  const emojiCounts = new Map<string, number>();
  const wordCounts = new Map<string, number>();
  const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const countGraphemes = (text: string) => {
    let n = 0;
    for (const _ of graphemes.segment(text)) n++;
    return n;
  };

  const replyCounts = zeros();
  let starterTotal = 0;
  let mediaTotal = 0;
  let nightTotal = 0;
  let morningTotal = 0;
  let runSender = "";
  let runLength = 0;
  let champion: { sender: string; run: number } | null = null;

  let longestMessage: ChatStatsView["longestMessage"] = null;
  let longestSilence: ChatStatsView["longestSilence"] = null;
  let maxGap = -1;

  msgs.forEach((m, i) => {
    const prev = i > 0 ? msgs[i - 1] : null;
    const t = m.timestamp.getTime();
    const gap = prev ? t - prev.timestamp.getTime() : 0;

    messagesBySender[m.sender]++;
    hourlyCounts[m.timestamp.getHours()]++;
    weekdayCounts[m.timestamp.getDay()]++;
    weekHourCounts[m.timestamp.getDay()][m.timestamp.getHours()]++;
    days.add(dayIndex(m.timestamp));

    const hour = m.timestamp.getHours();
    if (hour >= 22 || hour <= 3) nightTotal++;
    if (hour >= 5 && hour <= 9) morningTotal++;

    if (prev && gap >= SIX_HOURS) {
      conversationStarters[m.sender]++;
      starterTotal++;
    }
    if (prev && prev.sender !== m.sender) {
      if (gap <= MAX_REPLY) replyCounts[m.sender]++;
      if (gap >= MIN_REPLY && gap <= MAX_REPLY) replyGaps[m.sender].push(gap / 1000);
    }

    if (prev && prev.sender === m.sender && gap <= SIX_HOURS) runLength++;
    else {
      runSender = m.sender;
      runLength = 1;
    }
    if (runLength > (champion?.run ?? 0)) champion = { sender: runSender, run: runLength };

    if (prev && gap > maxGap) {
      maxGap = gap;
      longestSilence = { durationHours: gap / HOUR_MS, endedBy: m.sender, timestamp: new Date(t) };
    }

    if (m.containsLink) linkCount[m.sender]++;
    if (m.isMediaOmitted) {
      mediaCount[m.sender]++;
      mediaTotal++;
      return;
    }

    // Code units are never fewer than graphemes, so a shorter string cannot win: skip counting it.
    if (!longestMessage || m.content.length > longestMessage.length) {
      const length = countGraphemes(m.content);
      if (!longestMessage || length > longestMessage.length) longestMessage = { sender: m.sender, text: m.content, length };
    }

    laughScores[m.sender] += (m.content.match(LAUGH_WORDS)?.length ?? 0) + (m.content.match(LAUGH_EMOJI)?.length ?? 0);

    for (const { segment } of graphemes.segment(m.content)) {
      if (EMOJI_SHAPE.test(segment) && EMOJI_SHOWN.test(segment)) bump(emojiCounts, segment);
    }

    for (const raw of m.content.replace(LINK, " ").toLowerCase().split(/[^\p{L}\p{M}]+/u)) {
      if (raw.length < 3 || englishStopwords.has(raw) || hinglishStopwords.has(raw)) continue;
      bump(wordCounts, raw);
    }
  });

  let streak = 0;
  let longest = 0;
  let prevDay = Number.NaN;
  for (const d of [...days].sort((a, b) => a - b)) {
    streak = d === prevDay + 1 ? streak + 1 : 1;
    longest = Math.max(longest, streak);
    prevDay = d;
  }

  const total = msgs.length;
  let personality: ChatPersonality | null = null;
  if (total >= MIN_FOR_PERSONALITY) {
    if (nightTotal / total >= 0.3) personality = "night-owls";
    else if (morningTotal / total >= 0.3) personality = "early-birds";
    else if (mediaTotal / total >= 0.2) personality = "media-lovers";
    else if (starterTotal / days.size >= 0.6) personality = "revivers";
    else personality = "all-rounders";
  }
  const manySenders = senders.length >= 2;
  const silence = longestSilence as ChatStatsView["longestSilence"];
  const topRun = champion as { sender: string; run: number } | null;

  return {
    totalMessages: msgs.length,
    messagesBySender,
    busiestHour: argMax(hourlyCounts),
    hourlyCounts,
    busiestDayOfWeek: argMax(weekdayCounts),
    activeDays: days.size,
    longestStreakDays: longest,
    memberCount: senders.length,
    conversationStarters,
    medianReplyTimeSeconds: Object.fromEntries(
      senders.filter((s) => replyGaps[s].length >= MIN_REPLIES_FOR_MEDIAN).map((s) => [s, median(replyGaps[s])]),
    ),
    topEmojis: top(emojiCounts).map(([emoji, count]) => ({ emoji, count })),
    topWords: top(wordCounts, 10).map(([word, count]) => ({ word, count })),
    laughScores,
    longestMessage,
    longestSilence: silence && silence.durationHours >= 1 ? silence : null,
    mediaCount,
    linkCount,
    groupTitle: "",
    rangeLabel: rangeLabel(msgs),
    weekHourCounts,
    personality,
    doubleTextChampion: manySenders && topRun && topRun.run >= 3 ? topRun : null,
    replyCounts: manySenders ? replyCounts : null,
  };
}
