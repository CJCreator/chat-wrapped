import type { ChatMessage, Duo } from './types';

const EXCHANGE_WINDOW_MS = 10 * 60 * 1000;
const MIN_EXCHANGES = 5;
const KEY_SEPARATOR = '\u0000';

/** Most frequent back-and-forth pair. msgs = inRangeSorted output. */
export function duoOfTheYear(msgs: ChatMessage[]): Duo | null {
  const messageCounts = new Map<string, number>();
  const pairCounts = new Map<string, number>();
  let total = 0;

  // Sender and last message time of the three most recent turns (2 = oldest, 0 = current).
  let sender2 = '', sender1 = '', sender0 = '';
  let last2 = 0, last1 = 0, last0 = 0;
  let turns = 0;

  for (const m of msgs) {
    const t = m.timestamp.getTime();
    messageCounts.set(m.sender, (messageCounts.get(m.sender) ?? 0) + 1);
    if (turns > 0 && m.sender === sender0) {
      last0 = t;
      continue;
    }
    sender2 = sender1; sender1 = sender0; sender0 = m.sender;
    last2 = last1; last1 = last0; last0 = t;
    turns++;
    if (turns >= 3 && sender2 === sender0 && sender1 !== sender0 && t - last2 <= EXCHANGE_WINDOW_MS) {
      const key = sender2 < sender1 ? sender2 + KEY_SEPARATOR + sender1 : sender1 + KEY_SEPARATOR + sender2;
      pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      total++;
    }
  }

  let bestKey: string | null = null;
  let best = 0;
  for (const [key, n] of pairCounts) {
    if (n > best || (n === best && bestKey !== null && key < bestKey)) {
      best = n;
      bestKey = key;
    }
  }
  if (bestKey === null || best < MIN_EXCHANGES) return null;

  const [first, second] = bestKey.split(KEY_SEPARATOR);
  const secondIsBusier = (messageCounts.get(second) ?? 0) > (messageCounts.get(first) ?? 0);
  const [a, b] = secondIsBusier ? [second, first] : [first, second];
  return { a, b, exchanges: best, sharePct: Math.round((100 * best) / total) };
}
