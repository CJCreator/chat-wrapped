import type { ChatFileErrorCode } from './errors';

export interface ChatMessage {
  id: string;
  timestamp: Date;
  sender: string;
  content: string;
  isSystemMessage: boolean;
  isMediaOmitted: boolean;
  containsLink: boolean;
}

export interface ChatStats {
  totalMessages: number;
  messagesBySender: Record<string, number>;
  busiestHour: number;
  busiestDayOfWeek: number; // 0 = Sunday
  longestStreakDays: number;
  /** First message after a gap of 6 h or more, per sender. The chat's very first message is not counted. */
  conversationStarters: Record<string, number>;
  /** Senders with fewer than 3 qualifying replies (gaps of 2 min to 12 h) are left out. */
  medianReplyTimeSeconds: Record<string, number>;
  topEmojis: { emoji: string; count: number }[];
  /** Up to 10 entries; cards show 3. */
  topWords: { word: string; count: number }[];
  laughScores: Record<string, number>;
  /** Never a media or placeholder line. `length` is in graphemes. */
  longestMessage: { sender: string; text: string; length: number } | null;
  /** null when the longest gap is under 1 hour. */
  longestSilence: { durationHours: number; endedBy: string; timestamp: Date } | null;
  mediaCount: Record<string, number>;
  linkCount: Record<string, number>;
}

/** Chat "personality" badge for card 1. */
export type ChatPersonality = 'night-owls' | 'early-birds' | 'media-lovers' | 'revivers' | 'all-rounders';

/** Extra fields the cards need beyond the agreed ChatStats. Agent B returns this. */
export interface ChatStatsView extends ChatStats {
  hourlyCounts: number[]; // length 24
  activeDays: number;
  memberCount: number;
  groupTitle: string;
  rangeLabel: string; // e.g. "Jan 1 – Dec 21, 2026"
  /** 7 rows (0 = Sunday) × 24 hours. Column sums equal hourlyCounts. */
  weekHourCounts: number[][];
  /** null when the range has fewer than 200 messages. */
  personality: ChatPersonality | null;
  /** Longest back-to-back run by one sender (gaps ≤ 6 h). null with < 2 senders or run < 3. */
  doubleTextChampion: { sender: string; run: number } | null;
  /** Replies per sender: a message whose previous message is from someone else, sent ≤ 12 h later. null with < 2 senders. */
  replyCounts: Record<string, number> | null;
}

/** Progress from the text parser. count = dated messages found so far. */
export interface ParseProgress { pct: number; count: number }
/** Result of parsing one export. groupTitle is read from ALL lines, before the 100,000 cap. */
export interface ParsedChat { messages: ChatMessage[]; groupTitle: string; totalFound: number }

export type CardFormat = 'post' | 'story';
export type ThemeName = 'dark' | 'neon' | 'pastel';
export type AnonymizeMode = 'off' | 'first' | 'initials' | 'mask';
export type DateRange = 'latest-year' | 'all-time';

export interface CardProps {
  stats: ChatStatsView;
  nameOf: (sender: string) => string;
  format?: CardFormat;
}

export type WorkerIn =
  | { type: 'parse'; requestId: number; file: File; range: DateRange; anonymizeMode: AnonymizeMode }
  | { type: 'range'; requestId: number; range: DateRange }
  | { type: 'anonymize'; requestId: number; mode: AnonymizeMode }
  | { type: 'cancel' };

export type WorkerOut =
  | { type: 'progress'; requestId: number; pct: number; count: number }
  | { type: 'done'; requestId: number; messages: number; stats: ChatStatsView }
  | { type: 'error'; requestId: number; message: string; code: ChatFileErrorCode };
