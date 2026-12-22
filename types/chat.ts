import type { AnonymizeMode, CardFormat, ChatMessage, ChatStatsView, DateRange, ThemeName } from '../lib/types';

export type {
  ChatMessage, ChatStats, ChatStatsView, CardFormat, ThemeName, DateRange, ChatPersonality, ParseProgress, ParsedChat,
  MediaType, DateOrder, DateOrderSource, ParseOptions, ParseReport,
  Person, GhostAward, CountAward, MediaAward, GroupAwards, Duo, MonthCount, MonthlyActivity, PersonalStats,
  CoverOptions, CardProps, WorkerIn, WorkerOut, ProgressPhase,
} from '../lib/types';

export interface WrapOptions {
  dateRange: DateRange;
  anonymizeMode: AnonymizeMode;
  cardTheme: ThemeName;
  cardFormat: CardFormat;
}

export type ParseChatInput = string | ArrayBuffer;
export type ParseChatFn = (input: ParseChatInput, onProgress?: (pct: number) => void) => Promise<ChatMessage[]>;
// Uses ChatStatsView (not ChatStats): the cards need the extra fields. Deliberate deviation from the brief.
export type ComputeStatsFn = (messages: ChatMessage[], dateRange: DateRange) => ChatStatsView;
export type ApplyAnonymizationFn = (stats: ChatStatsView, mode: AnonymizeMode) => ChatStatsView;
export type ShareResult = 'shared' | 'downloaded' | 'cancelled';
// Deviation from the brief, recorded here: widened from 'shared' | 'downloaded' so a cancelled share sheet is not treated as "download instead".
export type ShareOrDownloadCardFn = (element: HTMLElement, filename: string) => Promise<ShareResult>;
