import type { AnonymizeMode, CardFormat, ChatMessage, ChatStatsView, DateRange, ThemeName } from '../lib/types';

export type { ChatMessage, ChatStats, ChatStatsView, CardFormat, ThemeName, DateRange } from '../lib/types';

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
export type ShareOrDownloadCardFn = (element: HTMLElement, filename: string) => Promise<'shared' | 'downloaded'>;
