import { describe, expect, it, vi } from 'vitest';
import { ChatFileError, ERROR_COPY } from './errors';
import { createSession, type SessionDeps } from './session';
import { summarize } from './summary';
import type { AnonymizeMode, ChatMessage, ChatStatsView, DateRange, ParsedChat, PersonalStats, WorkerOut } from './types';

const fakeStats = (range: DateRange) => ({ rangeLabel: range, groupTitle: '', totalMessages: 1 }) as unknown as ChatStatsView;
const file = (name = 'chat.txt') => new File(['x'], name);

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup(overrides: Partial<SessionDeps> = {}) {
  const out: WorkerOut[] = [];
  const computeStats = vi.fn((_m: unknown, range: DateRange) => fakeStats(range));
  const personal = vi.fn((_m: unknown, _r: DateRange, id: number) => ({ id }) as unknown as PersonalStats);
  const deps: SessionDeps = {
    readFile: async () => 'text',
    parseText: (_t, name, onProgress) => {
      onProgress({ pct: 50, count: 321 });
      return { messages: [], groupTitle: `title of ${name}`, totalFound: 0, dateOrder: 'dmy', dateOrderSource: 'detected' };
    },
    computeStats,
    personal,
    anonymize: (stats, mode: AnonymizeMode) => ({ ...stats, rangeLabel: `${stats.rangeLabel}|${mode}` }),
    post: (o) => out.push(o),
    ...overrides,
  };
  return { session: createSession(deps), out, computeStats, personal };
}

const parsedOf = (over: Partial<ParsedChat> = {}): ParsedChat => ({
  messages: [],
  groupTitle: '',
  totalFound: 0,
  dateOrder: 'dmy',
  dateOrderSource: 'detected',
  ...over,
});

const parseMsg = (requestId: number, name = 'chat.txt', mode: AnonymizeMode = 'off') =>
  ({ type: 'parse', requestId, file: file(name), range: 'latest-year', anonymizeMode: mode }) as const;

describe('createSession', () => {
  it('never lets pct or count go down, and still reaches 100', async () => {
    const kept = Array.from({ length: 3 }, (_, i) => ({ id: String(i) }) as never);
    const { session, out } = setup({
      parseText: (_t, _n, onProgress) => {
        onProgress({ pct: 30, count: 500 });
        onProgress({ pct: 40, count: 0 });
        onProgress({ pct: 20, count: 300 });
        onProgress({ pct: 90, count: 500 });
        return { messages: kept, groupTitle: '', totalFound: 500, dateOrder: 'dmy', dateOrderSource: 'detected' };
      },
    });
    await session.handle(parseMsg(1));
    const progress = out.flatMap((o) => (o.type === 'progress' ? [o] : []));
    for (let i = 1; i < progress.length; i++) {
      expect(progress[i].pct).toBeGreaterThanOrEqual(progress[i - 1].pct);
      expect(progress[i].count).toBeGreaterThanOrEqual(progress[i - 1].count);
    }
    expect(progress[progress.length - 1].pct).toBe(100);
  });

  it('drops the first parse when a second one overtakes it', async () => {
    const first = deferred<string>();
    let calls = 0;
    const { session, out } = setup({ readFile: () => (++calls === 1 ? first.promise : Promise.resolve('b')) });
    const p1 = session.handle(parseMsg(1, 'first.txt'));
    await session.handle(parseMsg(2, 'second.txt'));
    first.resolve('a');
    await p1;
    const done = out.filter((o) => o.type === 'done');
    expect(done).toHaveLength(1);
    expect(done[0].requestId).toBe(2);
    expect(out.every((o) => o.requestId === 1 || o.requestId === 2)).toBe(true);
    expect(out.filter((o) => o.requestId === 1 && o.type === 'done')).toHaveLength(0);
  });

  it('sends no empty stats when anonymize arrives during a read', async () => {
    const read = deferred<string>();
    const { session, out } = setup({ readFile: () => read.promise });
    const p = session.handle(parseMsg(1));
    await session.handle({ type: 'anonymize', requestId: 2, mode: 'mask' });
    expect(out.some((o) => o.type === 'done')).toBe(false);
    read.resolve('text');
    await p;
    const done = out.filter((o) => o.type === 'done');
    expect(done).toHaveLength(1);
    expect(done[0].requestId).toBe(2);
    expect(done[0].type === 'done' && done[0].stats.rangeLabel).toBe('latest-year|mask');
  });

  it('does not recompute stats when only the names setting changes', async () => {
    const { session, out, computeStats } = setup();
    await session.handle(parseMsg(1));
    expect(computeStats).toHaveBeenCalledTimes(1);
    await session.handle({ type: 'anonymize', requestId: 2, mode: 'initials' });
    await session.handle({ type: 'anonymize', requestId: 3, mode: 'first' });
    expect(computeStats).toHaveBeenCalledTimes(1);
    const last = out[out.length - 1];
    expect(last.type === 'done' && last.stats.rangeLabel).toBe('latest-year|first');
    expect(last.requestId).toBe(3);
  });

  it('computes each date range once and caches it', async () => {
    const { session, computeStats } = setup();
    await session.handle(parseMsg(1));
    await session.handle({ type: 'range', requestId: 2, range: 'all-time' });
    await session.handle({ type: 'range', requestId: 3, range: 'latest-year' });
    expect(computeStats).toHaveBeenCalledTimes(2);
  });

  it('puts the parsed group title on the stats', async () => {
    const seen: string[] = [];
    const { session } = setup({
      anonymize: (stats) => {
        seen.push(stats.groupTitle);
        return stats;
      },
    });
    await session.handle(parseMsg(1, 'My Group.txt'));
    expect(seen).toEqual(['title of My Group.txt']);
  });

  it('hides library error text behind the unknown message', async () => {
    const { session, out } = setup({ readFile: () => Promise.reject(new Error('Corrupted zip ?')) });
    await session.handle(parseMsg(1));
    const err = out.find((o) => o.type === 'error');
    expect(err).toMatchObject({ type: 'error', code: 'unknown', message: ERROR_COPY.unknown, requestId: 1 });
    expect(JSON.stringify(out)).not.toContain('Corrupted');
  });

  it('posts the copy for a known file error', async () => {
    const { session, out } = setup({ readFile: () => Promise.reject(new ChatFileError('too-big')) });
    await session.handle(parseMsg(1));
    expect(out.find((o) => o.type === 'error')).toMatchObject({ code: 'too-big', message: ERROR_COPY['too-big'] });
  });

  it('reports the real message count from the parser', async () => {
    const { session, out } = setup();
    await session.handle(parseMsg(1));
    const progress = out.filter((o) => o.type === 'progress');
    expect(progress.some((o) => o.type === 'progress' && o.count === 321)).toBe(true);
    const pcts = progress.map((o) => (o.type === 'progress' ? o.pct : 0));
    expect(pcts).toEqual([...pcts].sort((a, b) => a - b));
    expect(pcts[pcts.length - 1]).toBe(100);
  });

  it('ignores a parse that was cancelled while reading', async () => {
    const read = deferred<string>();
    const { session, out } = setup({ readFile: () => read.promise });
    const p = session.handle(parseMsg(1));
    await session.handle({ type: 'cancel' });
    read.resolve('text');
    await p;
    expect(out.some((o) => o.type === 'done')).toBe(false);
  });

  it('posts an error from fail()', () => {
    const { session, out } = setup();
    session.fail('unknown');
    expect(out[0]).toMatchObject({ type: 'error', code: 'unknown', message: ERROR_COPY.unknown });
  });

  it('holds a member pick during a parse and delivers personal on the final done', async () => {
    const read = deferred<string>();
    const { session, out } = setup({ readFile: () => read.promise });
    const p = session.handle(parseMsg(1));
    await session.handle({ type: 'member', requestId: 2, memberId: 3 });
    expect(out.some((o) => o.type === 'done')).toBe(false);
    read.resolve('text');
    await p;
    const done = out.filter((o) => o.type === 'done');
    expect(done).toHaveLength(1);
    expect(done[0].type === 'done' && done[0].stats.personal).toMatchObject({ id: 3 });
  });

  it('computes personal once per range and member, and never on a names change', async () => {
    const { session, personal } = setup();
    await session.handle(parseMsg(1));
    expect(personal).not.toHaveBeenCalled();
    await session.handle({ type: 'member', requestId: 2, memberId: 1 });
    await session.handle({ type: 'range', requestId: 3, range: 'all-time' });
    await session.handle({ type: 'range', requestId: 4, range: 'latest-year' });
    await session.handle({ type: 'range', requestId: 5, range: 'all-time' });
    expect(personal).toHaveBeenCalledTimes(2);
    await session.handle({ type: 'anonymize', requestId: 6, mode: 'mask' });
    expect(personal).toHaveBeenCalledTimes(2);
  });

  it('clears the pick with a null member', async () => {
    const { session, out } = setup();
    await session.handle(parseMsg(1));
    await session.handle({ type: 'member', requestId: 2, memberId: 1 });
    await session.handle({ type: 'member', requestId: 3, memberId: null });
    const last = out[out.length - 1];
    expect(last.type === 'done' && last.stats.personal).toBeNull();
  });

  it('re-reads the same file with a forced date order and keeps mode, range and member', async () => {
    const readFile = vi.fn(async (_f: File) => 'text');
    const parseText = vi.fn((_t: string, name: string, _p: unknown, _o?: unknown) => parsedOf({ groupTitle: name }));
    const { session, out } = setup({ readFile, parseText });
    const msg = parseMsg(1, 'chat.txt', 'initials');
    await session.handle({ ...msg, range: 'all-time' });
    await session.handle({ type: 'member', requestId: 2, memberId: 4 });
    await session.handle({ type: 'reparse', requestId: 3, dateOrder: 'mdy' });
    expect(readFile).toHaveBeenCalledTimes(2);
    expect(readFile.mock.calls[1][0]).toBe(msg.file);
    expect(parseText.mock.calls[0][3]).toBeUndefined();
    expect(parseText.mock.calls[1][3]).toEqual({ dateOrder: 'mdy' });
    const last = out[out.length - 1];
    expect(last).toMatchObject({ type: 'done', requestId: 3 });
    expect(last.type === 'done' && last.stats.rangeLabel).toBe('all-time|initials');
    expect(last.type === 'done' && last.stats.personal).toMatchObject({ id: 4 });
  });

  it('a new parse forgets the forced order and the pick', async () => {
    const parseText = vi.fn((_t: string, _n: string, _p: unknown, _o?: unknown) => parsedOf());
    const { session, out } = setup({ parseText });
    await session.handle(parseMsg(1));
    await session.handle({ type: 'member', requestId: 2, memberId: 1 });
    await session.handle({ type: 'reparse', requestId: 3, dateOrder: 'mdy' });
    await session.handle(parseMsg(4));
    expect(parseText.mock.calls[2][3]).toBeUndefined();
    const last = out[out.length - 1];
    expect(last.type === 'done' && last.stats.personal).toBeNull();
  });

  it('does nothing on reparse before any file or after cancel', async () => {
    const { session, out } = setup();
    await session.handle({ type: 'reparse', requestId: 1, dateOrder: 'mdy' });
    expect(out).toHaveLength(0);
    await session.handle(parseMsg(2));
    await session.handle({ type: 'cancel' });
    const before = out.length;
    await session.handle({ type: 'reparse', requestId: 3, dateOrder: 'mdy' });
    expect(out).toHaveLength(before);
  });

  it('restarts with the new order when reparse arrives during a parse', async () => {
    const first = deferred<string>();
    let calls = 0;
    const parseText = vi.fn((_t: string, _n: string, _p: unknown, _o?: unknown) => parsedOf());
    const { session, out } = setup({ readFile: () => (++calls === 1 ? first.promise : Promise.resolve('b')), parseText });
    const p1 = session.handle(parseMsg(1));
    await session.handle({ type: 'reparse', requestId: 2, dateOrder: 'mdy' });
    first.resolve('a');
    await p1;
    expect(parseText).toHaveBeenCalledTimes(1);
    expect(parseText.mock.calls[0][3]).toEqual({ dateOrder: 'mdy' });
    expect(out.filter((o) => o.type === 'done').map((o) => o.requestId)).toEqual([2]);
  });

  it('sends the summary of the parsed chat with every done', async () => {
    const make = (over: Partial<ChatMessage>) =>
      ({ sender: 'A', isSystemMessage: false, isMediaOmitted: false, ...over }) as ChatMessage;
    const parsed = parsedOf({
      messages: [make({}), make({ sender: 'B', isMediaOmitted: true }), make({ isSystemMessage: true })],
      totalFound: 5,
      dateOrder: 'mdy',
      dateOrderSource: 'chosen',
    });
    const { session, out } = setup({ parseText: () => parsed });
    await session.handle(parseMsg(1));
    await session.handle({ type: 'range', requestId: 2, range: 'all-time' });
    const dones = out.flatMap((o) => (o.type === 'done' ? [o] : []));
    expect(dones).toHaveLength(2);
    for (const d of dones) expect(d.report).toEqual(summarize(parsed));
    expect(dones[0].report).toMatchObject({ messages: 2, members: 2, media: 1, systemLines: 1, olderSkipped: 2 });
  });

  it('never posts a raw mention', async () => {
    const msg = { sender: 'A', content: 'hi', isSystemMessage: false, isMediaOmitted: false, mentions: ['Secret Person'] } as unknown as ChatMessage;
    const { session, out } = setup({ parseText: () => parsedOf({ messages: [msg], totalFound: 1 }) });
    await session.handle(parseMsg(1));
    await session.handle({ type: 'member', requestId: 2, memberId: 0 });
    expect(JSON.stringify(out)).not.toContain('Secret Person');
  });
  describe('progress phases', () => {
    const phasesOf = (out: WorkerOut[]) => out.flatMap((o) => (o.type === 'progress' ? [o.phase] : []));

    it('sends reading until the single crunching, which arrives before done', async () => {
      const { session, out } = setup();
      await session.handle(parseMsg(1));
      const phases = phasesOf(out);
      expect(phases.filter((p) => p === 'crunching')).toHaveLength(1);
      expect(phases.indexOf('crunching')).toBe(phases.length - 1);
      expect(phases.slice(0, -1).every((p) => p === 'reading')).toBe(true);
      const lastProgress = out.map((o) => o.type).lastIndexOf('progress');
      expect(lastProgress).toBeLessThan(out.findIndex((o) => o.type === 'done'));
    });

    it('starts again at reading on a reparse', async () => {
      const { session, out } = setup();
      await session.handle(parseMsg(1));
      const before = out.length;
      await session.handle({ type: 'reparse', requestId: 2, dateOrder: 'mdy' });
      const phases = phasesOf(out.slice(before));
      expect(phases[0]).toBe('reading');
      expect(phases[phases.length - 1]).toBe('crunching');
    });
  });
});
