import { describe, expect, it } from 'vitest';
import { duoOfTheYear } from './duo';
import type { ChatMessage } from './types';

const MIN = 60_000;
const BASE = new Date(2026, 0, 1, 10, 0).getTime();

/** Each step is [sender, minutes after the previous message]. */
function chat(steps: [string, number][]): ChatMessage[] {
  let t = BASE;
  return steps.map(([sender, gap], i) => {
    t += gap * MIN;
    return {
      id: String(i), timestamp: new Date(t), sender, content: 'x',
      isSystemMessage: false, isMediaOmitted: false, containsLink: false, mediaType: null, mentions: [],
    };
  });
}

/** n exchanges for a pair: A,B,A,B... gives n = length - 2. */
const pingPong = (a: string, b: string, length: number, gap = 1): [string, number][] =>
  Array.from({ length }, (_, i) => [i % 2 === 0 ? a : b, gap] as [string, number]);

describe('duoOfTheYear', () => {
  it('collapses runs into turns: A,A,B,A counts once', () => {
    expect(duoOfTheYear(chat([['Asha', 1], ['Asha', 1], ['Ben', 1], ['Asha', 1]]))).toBeNull();
    // 10 messages, but only 7 turns (A B A B A B A), so 5 exchanges.
    const runs = ['Asha', 'Asha', 'Ben', 'Ben', 'Asha', 'Asha', 'Ben', 'Asha', 'Ben', 'Asha'];
    expect(duoOfTheYear(chat(runs.map((s) => [s, 1] as [string, number])))).toMatchObject({ exchanges: 5 });
  });

  it('does not count an exchange wider than 10 minutes', () => {
    const msgs = chat([...pingPong('Asha', 'Ben', 20, 6)]); // turn k vs k-2 = 12 min apart
    expect(duoOfTheYear(msgs)).toBeNull();
  });

  it('counts an exchange of exactly 10 minutes', () => {
    const msgs = chat(pingPong('Asha', 'Ben', 7, 5));
    expect(duoOfTheYear(msgs)).toMatchObject({ exchanges: 5 });
  });

  it('A,B,A,B is 2 exchanges, so 7 messages make 5', () => {
    expect(duoOfTheYear(chat(pingPong('Asha', 'Ben', 4)))).toBeNull();
    expect(duoOfTheYear(chat(pingPong('Asha', 'Ben', 7)))?.exchanges).toBe(5);
    expect(duoOfTheYear(chat(pingPong('Asha', 'Ben', 6)))).toBeNull();
  });

  it('returns null below 5 exchanges and for empty input', () => {
    expect(duoOfTheYear([])).toBeNull();
    expect(duoOfTheYear(chat(pingPong('Asha', 'Ben', 6)))).toBeNull();
  });

  it('gives 100 percent in a 2-person chat', () => {
    expect(duoOfTheYear(chat(pingPong('Asha', 'Ben', 12)))).toEqual({
      a: 'Asha', b: 'Ben', exchanges: 10, sharePct: 100,
    });
  });

  it('computes share against all exchanges in the chat', () => {
    // 6 Asha/Ben exchanges (8 msgs), then a 1-hour break, then 2 Cara/Dev exchanges (4 msgs).
    const steps: [string, number][] = [
      ...pingPong('Asha', 'Ben', 8),
      ...pingPong('Cara', 'Dev', 4).map(([s, g], i) => [s, i === 0 ? 60 : g] as [string, number]),
    ];
    expect(duoOfTheYear(chat(steps))).toMatchObject({ a: 'Asha', b: 'Ben', exchanges: 6, sharePct: 75 });
  });

  it('breaks ties alphabetically by pair', () => {
    const steps: [string, number][] = [
      ...pingPong('Zed', 'Yan', 7),
      ...pingPong('Cara', 'Dev', 7).map(([s, g], i) => [s, i === 0 ? 60 : g] as [string, number]),
    ];
    const duo = duoOfTheYear(chat(steps));
    expect(duo).toMatchObject({ exchanges: 5, sharePct: 50 });
    expect([duo?.a, duo?.b].sort()).toEqual(['Cara', 'Dev']);
  });

  it('puts the member with more messages in a', () => {
    // Ben sends two messages per turn, so Ben has more messages in the range.
    const steps: [string, number][] = [];
    for (let i = 0; i < 6; i++) steps.push(['Asha', 1], ['Ben', 1], ['Ben', 1]);
    steps.push(['Asha', 1]);
    const duo = duoOfTheYear(chat(steps));
    expect(duo).toMatchObject({ a: 'Ben', b: 'Asha', exchanges: 11 });
  });
});
