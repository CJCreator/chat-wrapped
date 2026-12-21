import { describe, expect, it, vi } from 'vitest';
import { ChatFileError, ERROR_COPY } from './errors';
import { createSession, type SessionDeps } from './session';
import type { AnonymizeMode, ChatStatsView, DateRange, WorkerOut } from './types';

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
  const deps: SessionDeps = {
    readFile: async () => 'text',
    parseText: (_t, name, onProgress) => {
      onProgress({ pct: 50, count: 321 });
      return { messages: [], groupTitle: `title of ${name}`, totalFound: 0 };
    },
    computeStats,
    anonymize: (stats, mode: AnonymizeMode) => ({ ...stats, rangeLabel: `${stats.rangeLabel}|${mode}` }),
    post: (o) => out.push(o),
    ...overrides,
  };
  return { session: createSession(deps), out, computeStats };
}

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
        return { messages: kept, groupTitle: '', totalFound: 500 };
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
});
