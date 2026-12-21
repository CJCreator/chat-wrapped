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
  conversationStarters: Record<string, number>;
  medianReplyTimeSeconds: Record<string, number>;
  topEmojis: { emoji: string; count: number }[];
  topWords: { word: string; count: number }[];
  laughScores: Record<string, number>;
  longestMessage: { sender: string; text: string; length: number } | null;
  longestSilence: { durationHours: number; endedBy: string; timestamp: Date } | null;
  mediaCount: Record<string, number>;
  linkCount: Record<string, number>;
}

/** Extra fields the cards need beyond the agreed ChatStats. Agent B returns this. */
export interface ChatStatsView extends ChatStats {
  hourlyCounts: number[]; // length 24
  activeDays: number;
  memberCount: number;
  groupTitle: string;
  rangeLabel: string; // e.g. "Jan 1 – Dec 21, 2026"
}

export type CardFormat = 'post' | 'story';
export type ThemeName = 'dark' | 'neon' | 'pastel';
export type AnonymizeMode = 'off' | 'first' | 'initials' | 'mask';
export type DateRange = 'latest-year' | 'all-time';

export interface CardProps {
  stats: ChatStatsView;
  nameOf: (sender: string) => string;
  format?: CardFormat;
}

export type WorkerOut =
  | { type: 'progress'; pct: number; count: number }
  | { type: 'done'; messages: number; stats: ChatStatsView }
  | { type: 'error'; message: string };

export type WorkerIn =
  | { type: 'parse'; file: File; range: DateRange; anonymizeMode: AnonymizeMode }
  | { type: 'range'; range: DateRange }
  | { type: 'anonymize'; mode: AnonymizeMode }
  | { type: 'cancel' };
