import { ChatFileError, ERROR_COPY, type ChatFileErrorCode } from './errors';
import type {
  AnonymizeMode,
  ChatMessage,
  ChatStatsView,
  DateRange,
  ParsedChat,
  ParseProgress,
  WorkerIn,
  WorkerOut,
} from './types';

export interface SessionDeps {
  readFile: (file: File) => Promise<string>;
  parseText: (text: string, fileName: string, onProgress: (p: ParseProgress) => void) => ParsedChat;
  computeStats: (messages: ChatMessage[], range: DateRange) => ChatStatsView;
  anonymize: (stats: ChatStatsView, mode: AnonymizeMode) => ChatStatsView;
  post: (out: WorkerOut) => void;
}

const READ_SHARE = 10;
const PARSE_END = 95;

export function createSession(deps: SessionDeps) {
  let messages: ChatMessage[] = [];
  let groupTitle = '';
  let range: DateRange = 'latest-year';
  let mode: AnonymizeMode = 'off';
  let loaded = false;
  let parsing = false;
  let statsByRange = new Map<DateRange, ChatStatsView>();
  let parseId = 0;
  let latestId = 0;
  let shownPct = 0;
  let shownCount = 0;

  /** Last step before posting: pct and count only ever go up within one parse. */
  const postProgress = (pct: number, count: number) => {
    shownPct = Math.max(shownPct, pct);
    shownCount = Math.max(shownCount, count);
    deps.post({ type: 'progress', requestId: latestId, pct: shownPct, count: shownCount });
  };

  const clear = () => {
    messages = [];
    groupTitle = '';
    loaded = false;
    statsByRange = new Map();
  };

  const publish = () => {
    let stats = statsByRange.get(range);
    if (!stats) {
      stats = deps.computeStats(messages, range);
      statsByRange.set(range, stats);
    }
    deps.post({
      type: 'done',
      requestId: latestId,
      messages: messages.length,
      stats: deps.anonymize({ ...stats, groupTitle }, mode),
    });
  };

  const postError = (code: ChatFileErrorCode) =>
    deps.post({ type: 'error', requestId: latestId, message: ERROR_COPY[code], code });

  const parse = async (msg: Extract<WorkerIn, { type: 'parse' }>) => {
    const id = msg.requestId;
    parseId = id;
    latestId = id;
    clear();
    range = msg.range;
    mode = msg.anonymizeMode;
    parsing = true;
    const stale = () => parseId !== id;
    shownPct = 0;
    shownCount = 0;
    try {
      postProgress(0, 0);
      const text = await deps.readFile(msg.file);
      if (stale()) return;
      postProgress(READ_SHARE, 0);
      const parsed = deps.parseText(text, msg.file.name, ({ pct, count }) => {
        if (stale()) return;
        const mapped = READ_SHARE + (pct / 100) * (PARSE_END - READ_SHARE);
        postProgress(Math.round(mapped), count);
      });
      if (stale()) return;
      messages = parsed.messages;
      groupTitle = parsed.groupTitle;
      loaded = true;
      parsing = false;
      postProgress(100, messages.length);
      publish();
    } catch (error) {
      if (stale()) return;
      parsing = false;
      postError(error instanceof ChatFileError ? error.code : 'unknown');
    }
  };

  const handle = async (msg: WorkerIn) => {
    if (msg.type === 'cancel') {
      parseId += 1;
      parsing = false;
      clear();
      return;
    }
    if (msg.type === 'parse') return parse(msg);
    latestId = msg.requestId;
    if (msg.type === 'range') range = msg.range;
    else mode = msg.mode;
    if (parsing || !loaded) return;
    try {
      publish();
    } catch {
      postError('unknown');
    }
  };

  const fail = (code: ChatFileErrorCode) => {
    parseId += 1;
    parsing = false;
    postError(code);
  };

  return { handle, fail };
}
