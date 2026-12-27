import type { ChatFileErrorCode } from './errors';

export type MediaType = 'photo' | 'video' | 'sticker' | 'voice' | 'doc' | 'other';
export type DateOrder = 'dmy' | 'mdy';
export type DateOrderSource = 'detected' | 'assumed' | 'chosen' | 'not-needed';

export interface ChatMessage {
  id: string;
  timestamp: Date;
  sender: string;
  content: string;
  isSystemMessage: boolean;
  /** The whole message is a placeholder. False for media sent with a caption: `content` is then the caption and `mediaType` is set. */
  isMediaOmitted: boolean;
  containsLink: boolean;
  /** Kind of media; null for every message that is not a photo, video, sticker, voice note or document (see FEATURE_PLAN 2.6). */
  mediaType: MediaType | null;
  /** Raw @-mentions without "@", in order. One shared frozen empty array when none. Never leaves the worker. */
  mentions: readonly string[];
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
  /** Members with at least 1 message in this range, most messages first, ties alphabetical. */
  people: Person[];
  awards: GroupAwards;
  duo: Duo | null;
  months: MonthlyActivity;
  /** Filled only while a member is picked. */
  personal: PersonalStats | null;
}

/** id = index in the whole-file roster (order of first message). Stable across ranges, modes and re-reads. */
export interface Person { id: number; name: string; messages: number }
export interface GhostAward { sender: string; ignoredPct: number; ignored: number; chances: number }
export interface CountAward { sender: string; count: number }
export interface MediaAward { sender: string; count: number; byType: Record<MediaType, number> }
export interface GroupAwards {
  ghost: GhostAward | null;
  killer: CountAward | null;
  mediaHoarder: MediaAward | null;
  linkDropper: CountAward | null;
  mostMentioned: CountAward | null;
}
export interface Duo { a: string; b: string; exchanges: number; sharePct: number }
export interface MonthCount { month: string /* 'YYYY-MM', local time */; count: number }
export interface MonthlyActivity { counts: MonthCount[]; busiest: MonthCount | null; quietest: MonthCount | null }
export interface PersonalStats {
  id: number;
  name: string;
  messages: number;
  sharePct: number;
  rank: number;
  of: number;
  medianReplySeconds: number | null;
  chatsStarted: number;
  peakHour: number | null;
  favouriteEmoji: { emoji: string; count: number } | null;
  topWord: { word: string; count: number } | null;
  longestMessageLength: number | null; // graphemes; never the text
}

/** Progress from the text parser. count = dated messages found so far. */
export interface ParseProgress { pct: number; count: number }
export interface ParseOptions { dateOrder?: DateOrder }
/** Result of parsing one export. groupTitle is read from ALL lines, before the 100,000 cap. */
export interface ParsedChat {
  messages: ChatMessage[];
  groupTitle: string;
  totalFound: number;
  dateOrder: DateOrder;
  dateOrderSource: DateOrderSource;
}
/** Whole-file numbers for the one-line summary. Never range-limited, never contains names. */
export interface ParseReport {
  messages: number;
  members: number;
  media: number;
  systemLines: number;
  olderSkipped: number;
  dateOrder: DateOrder;
  dateOrderSource: DateOrderSource;
}

export type CardFormat = 'post' | 'story';
export type ThemeName = 'dark' | 'neon' | 'pastel';
export type AnonymizeMode = 'off' | 'first' | 'initials' | 'mask';
export type DateRange = 'latest-year' | 'all-time';

/** Cover editor state. photo is always a data: URL (never blob:). accent is '#rrggbb'. Page memory only. */
export interface CoverOptions { title: string; photo: string | null; accent: string | null }

export interface CardProps {
  stats: ChatStatsView;
  nameOf: (sender: string) => string;
  format?: CardFormat;
  cover?: CoverOptions;
}

export type WorkerIn =
  | { type: 'parse'; requestId: number; file: File; range: DateRange; anonymizeMode: AnonymizeMode }
  | { type: 'range'; requestId: number; range: DateRange }
  | { type: 'anonymize'; requestId: number; mode: AnonymizeMode }
  | { type: 'member'; requestId: number; memberId: number | null }
  | { type: 'reparse'; requestId: number; dateOrder: DateOrder }
  | { type: 'cancel' };

export type ProgressPhase = 'reading' | 'crunching';

export type WorkerOut =
  | { type: 'progress'; requestId: number; pct: number; count: number; phase: ProgressPhase }
  | { type: 'done'; requestId: number; messages: number; stats: ChatStatsView; report: ParseReport }
  | { type: 'error'; requestId: number; message: string; code: ChatFileErrorCode };
