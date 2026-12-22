import { ChatFileError, ERROR_COPY, type ChatFileErrorCode } from './errors';
import { summarize } from './summary';
import type {
  AnonymizeMode,
  ChatMessage,
  ChatStatsView,
  DateOrder,
  DateRange,
  ParsedChat,
  ParseOptions,
  ParseProgress,
  ParseReport,
  PersonalStats,
  ProgressPhase,
  WorkerIn,
  WorkerOut,
} from './types';

export interface SessionDeps {
  readFile: (file: File) => Promise<string>;
  parseText: (text: string, fileName: string, onProgress: (p: ParseProgress) => void, options?: ParseOptions) => ParsedChat;
  computeStats: (messages: ChatMessage[], range: DateRange) => ChatStatsView;
  personal: (messages: ChatMessage[], range: DateRange, id: number) => PersonalStats | null;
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
  let report: ParseReport | null = null;
  let memberId: number | null = null;
  let file: File | null = null;
  let forcedOrder: DateOrder | null = null;
  let parsing = false;
  let statsByRange = new Map<DateRange, ChatStatsView>();
  let personalCache = new Map<string, PersonalStats | null>();
  let parseId = 0;
  let latestId = 0;
  let shownPct = 0;
  let shownCount = 0;

  /** Last step before posting: pct and count only ever go up within one parse. */
  const postProgress = (pct: number, count: number, phase: ProgressPhase = 'reading') => {
    shownPct = Math.max(shownPct, pct);
    shownCount = Math.max(shownCount, count);
    deps.post({ type: 'progress', requestId: latestId, pct: shownPct, count: shownCount, phase });
  };

  const clear = () => {
    messages = [];
    groupTitle = '';
    report = null;
    statsByRange = new Map();
    personalCache = new Map();
  };

  const personalFor = (id: number) => {
    const key = `${range}:${id}`;
    if (!personalCache.has(key)) personalCache.set(key, deps.personal(messages, range, id));
    return personalCache.get(key) ?? null;
  };

  const publish = (summary: ParseReport) => {
    let stats = statsByRange.get(range);
    if (!stats) {
      stats = deps.computeStats(messages, range);
      statsByRange.set(range, stats);
    }
    deps.post({
      type: 'done',
      requestId: latestId,
      messages: messages.length,
      stats: deps.anonymize(
        { ...stats, groupTitle, personal: memberId === null ? null : personalFor(memberId) },
        mode,
      ),
      report: summary,
    });
  };

  const postError = (code: ChatFileErrorCode) =>
    deps.post({ type: 'error', requestId: latestId, message: ERROR_COPY[code], code });

  const runParse = async (id: number, source: File) => {
    parseId = id;
    latestId = id;
    clear();
    parsing = true;
    const stale = () => parseId !== id;
    shownPct = 0;
    shownCount = 0;
    try {
      postProgress(0, 0);
      const text = await deps.readFile(source);
      if (stale()) return;
      postProgress(READ_SHARE, 0);
      const options = forcedOrder ? { dateOrder: forcedOrder } : undefined;
      const parsed = deps.parseText(
        text,
        source.name,
        ({ pct, count }) => {
          if (stale()) return;
          const mapped = READ_SHARE + (pct / 100) * (PARSE_END - READ_SHARE);
          postProgress(Math.round(mapped), count);
        },
        options,
      );
      if (stale()) return;
      messages = parsed.messages;
      groupTitle = parsed.groupTitle;
      report = summarize(parsed);
      parsing = false;
      postProgress(100, messages.length, 'crunching');
      publish(report);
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
      file = null;
      forcedOrder = null;
      memberId = null;
      clear();
      return;
    }
    if (msg.type === 'parse') {
      file = msg.file;
      forcedOrder = null;
      memberId = null;
      range = msg.range;
      mode = msg.anonymizeMode;
      return runParse(msg.requestId, msg.file);
    }
    if (msg.type === 'reparse') {
      if (!file) return;
      forcedOrder = msg.dateOrder;
      return runParse(msg.requestId, file);
    }
    latestId = msg.requestId;
    if (msg.type === 'range') range = msg.range;
    else if (msg.type === 'anonymize') mode = msg.mode;
    else memberId = msg.memberId;
    if (parsing || !report) return;
    try {
      publish(report);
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
