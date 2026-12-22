export const LIVE_CARDS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export const PERSONAL_NO = 10;

export interface DeckEntry {
  n: number;
  hidden: boolean;
  skipped: boolean;
  included: boolean;
  /** 1-based place among the included cards (the story and bulk order); null when not included. */
  position: number | null;
}

/** Drops unknown and repeated numbers, then appends missing cards at the end in default order. */
function repairOrder(order: readonly number[]): number[] {
  const seen = new Set<number>();
  for (const n of order) if (LIVE_CARDS.includes(n)) seen.add(n);
  for (const n of LIVE_CARDS) seen.add(n);
  return [...seen];
}

export function buildDeck(o: {
  order: readonly number[];
  hidden: readonly number[];
  personalShown: boolean;
  hasContent: (n: number) => boolean;
}): { entries: DeckEntry[]; included: number[] } {
  const numbers = [...repairOrder(o.order), ...(o.personalShown ? [PERSONAL_NO] : [])];
  const included: number[] = [];
  const entries = numbers.map((n): DeckEntry => {
    const hidden = o.hidden.includes(n);
    const skipped = !o.hasContent(n);
    const isIncluded = !hidden && !skipped;
    if (isIncluded) included.push(n);
    return { n, hidden, skipped, included: isIncluded, position: isIncluded ? included.length : null };
  });
  return { entries, included };
}

/** Where a card lands among the shown cards after a move: its 1-based place and how many cards are shown. */
export function placeAfterMove(
  o: Parameters<typeof buildDeck>[0],
  n: number,
  dir: -1 | 1,
): { pos: number | null; total: number } {
  const next = buildDeck({ ...o, order: moveCard(o.order, n, dir) });
  return { pos: next.entries.find((e) => e.n === n)?.position ?? null, total: next.included.length };
}

/** Swaps a card with its neighbour. Card 10, unknown cards and the two ends leave the order unchanged. */
export function moveCard(order: readonly number[], n: number, dir: -1 | 1): number[] {
  const next = repairOrder(order);
  const from = next.indexOf(n);
  const to = from + dir;
  if (from === -1 || to < 0 || to >= next.length) return next;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function setHidden(hidden: readonly number[], n: number, hide: boolean): number[] {
  const rest = hidden.filter((h) => h !== n);
  return hide ? [...rest, n] : rest;
}
