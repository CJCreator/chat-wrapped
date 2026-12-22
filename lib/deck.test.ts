import { describe, expect, it } from 'vitest';
import { buildDeck, LIVE_CARDS, moveCard, PERSONAL_NO, placeAfterMove, setHidden } from './deck';

const ORDER = [...LIVE_CARDS];
const all = () => true;
const build = (o: Partial<Parameters<typeof buildDeck>[0]> = {}) =>
  buildDeck({ order: ORDER, hidden: [], personalShown: false, hasContent: all, ...o });

describe('buildDeck', () => {
  it('keeps the identity order with nothing hidden', () => {
    const d = build();
    expect(d.included).toEqual(ORDER);
    expect(d.entries.map((e) => e.position)).toEqual(ORDER);
    expect(d.entries.every((e) => e.included && !e.hidden && !e.skipped)).toBe(true);
  });

  it('drops a hidden card from included and renumbers positions', () => {
    const d = build({ hidden: [7] });
    expect(d.included).toEqual([1, 2, 3, 4, 5, 6, 8, 9]);
    expect(d.entries.find((e) => e.n === 7)).toMatchObject({ hidden: true, included: false, position: null });
    expect(d.entries.find((e) => e.n === 8)?.position).toBe(7);
  });

  it('gives a skipped card no position even when not hidden', () => {
    const d = build({ hasContent: (n) => n !== 8 });
    expect(d.included).not.toContain(8);
    expect(d.entries.find((e) => e.n === 8)).toMatchObject({ skipped: true, hidden: false, included: false, position: null });
  });

  it('follows the user order', () => {
    expect(build({ order: [9, 8, 7, 6, 5, 4, 3, 2, 1] }).included).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });

  it('has nothing included when every card is hidden', () => {
    const d = build({ hidden: [...LIVE_CARDS, PERSONAL_NO], personalShown: true });
    expect(d.included).toEqual([]);
    expect(d.entries).toHaveLength(10);
  });

  it('puts the personal card last, and only while it is shown', () => {
    expect(build({ personalShown: true, order: [3, 1, 2, 4, 5, 6, 7, 8, 9] }).included.at(-1)).toBe(PERSONAL_NO);
    expect(build({ personalShown: false }).entries.map((e) => e.n)).not.toContain(PERSONAL_NO);
  });

  it('keeps the personal card out of the story when hidden or empty, but still lists it', () => {
    const hidden = build({ personalShown: true, hidden: [PERSONAL_NO] });
    expect(hidden.included).toEqual(ORDER);
    expect(hidden.entries.at(-1)).toMatchObject({ n: PERSONAL_NO, hidden: true });
    const empty = build({ personalShown: true, hasContent: (n) => n !== PERSONAL_NO });
    expect(empty.entries.at(-1)).toMatchObject({ n: PERSONAL_NO, skipped: true, position: null });
  });

  it('repairs a saved order from an older version, unknown and repeated numbers', () => {
    expect(build({ order: [3, 1, 2, 3, 99, 0, 10, 1.5] }).entries.map((e) => e.n)).toEqual([3, 1, 2, 4, 5, 6, 7, 8, 9]);
    expect(build({ order: [] }).included).toEqual(ORDER);
  });
});

describe('moveCard', () => {
  it('swaps in the middle', () => {
    expect(moveCard(ORDER, 5, -1)).toEqual([1, 2, 3, 5, 4, 6, 7, 8, 9]);
    expect(moveCard(ORDER, 5, 1)).toEqual([1, 2, 3, 4, 6, 5, 7, 8, 9]);
  });

  it('does nothing at either end', () => {
    expect(moveCard(ORDER, 1, -1)).toEqual(ORDER);
    expect(moveCard(ORDER, 9, 1)).toEqual(ORDER);
  });

  it('can move a card to each end', () => {
    expect(moveCard([2, 1, 3, 4, 5, 6, 7, 8, 9], 1, -1)[0]).toBe(1);
    expect(moveCard([1, 2, 3, 4, 5, 6, 7, 9, 8], 8, 1).at(-1)).toBe(8);
  });

  it('ignores the personal card and unknown cards', () => {
    expect(moveCard(ORDER, PERSONAL_NO, -1)).toEqual(ORDER);
    expect(moveCard(ORDER, 42, 1)).toEqual(ORDER);
  });

  it('never mutates its input', () => {
    const input = [...ORDER];
    moveCard(input, 3, 1);
    expect(input).toEqual(ORDER);
  });
});

describe('setHidden', () => {
  it('hides and shows', () => {
    expect(setHidden([], 4, true)).toEqual([4]);
    expect(setHidden([4, 6], 4, false)).toEqual([6]);
  });

  it('is idempotent', () => {
    expect(setHidden([4], 4, true)).toEqual([4]);
    expect(setHidden([], 4, false)).toEqual([]);
  });

  it('hiding every card leaves a bulk count of 0, and showing one brings it back', () => {
    const hiddenAll = LIVE_CARDS.reduce<number[]>((h, n) => setHidden(h, n, true), []);
    expect(build({ hidden: hiddenAll }).included).toHaveLength(0);
    expect(build({ hidden: setHidden(hiddenAll, 2, false) }).included).toEqual([2]);
  });
});

describe('reset', () => {
  it('returns to the default deck when order and hidden are cleared', () => {
    const messy = build({ order: moveCard(ORDER, 3, 1), hidden: [2, 5] });
    expect(messy.included).not.toEqual(ORDER);
    expect(build({ order: ORDER, hidden: [] }).included).toEqual(ORDER);
  });
});

describe('placeAfterMove', () => {
  const o = (extra: Partial<Parameters<typeof buildDeck>[0]> = {}) => ({
    order: ORDER, hidden: [], personalShown: false, hasContent: all, ...extra,
  });

  it('matches the raw place when every card is shown', () => {
    expect(placeAfterMove(o(), 1, 1)).toEqual({ pos: 2, total: 9 });
  });

  it('counts only shown cards, like the card label does', () => {
    // Card 2 is hidden, so card 1 moving later swaps past it and stays first among the shown cards.
    expect(placeAfterMove(o({ hidden: [2] }), 1, 1)).toEqual({ pos: 1, total: 8 });
    expect(placeAfterMove(o({ hidden: [2] }), 3, -1)).toEqual({ pos: 2, total: 8 });
  });

  it('counts the personal card in the total when it is shown', () => {
    expect(placeAfterMove(o({ personalShown: true }), 1, 1)).toEqual({ pos: 2, total: 10 });
  });

  it('has no place for a hidden or skipped card', () => {
    expect(placeAfterMove(o({ hidden: [4] }), 4, 1)).toEqual({ pos: null, total: 8 });
    expect(placeAfterMove(o({ hasContent: (n) => n !== 4 }), 4, 1)).toEqual({ pos: null, total: 8 });
  });
});
