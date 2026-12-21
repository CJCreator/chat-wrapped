import type { ChatMessage, MonthCount, MonthlyActivity } from './types';

const key = (index: number): string => {
  const year = Math.floor(index / 12);
  return `${year}-${String(index - year * 12 + 1).padStart(2, '0')}`;
};

/** Messages per local calendar month, zero-filled from the first to the last month. */
export function monthlyActivity(msgs: ChatMessage[]): MonthlyActivity {
  if (msgs.length === 0) return { counts: [], busiest: null, quietest: null };

  const perMonth = new Map<number, number>();
  let min = Infinity;
  let max = -Infinity;
  for (const m of msgs) {
    const d = m.timestamp;
    const index = d.getFullYear() * 12 + d.getMonth();
    perMonth.set(index, (perMonth.get(index) ?? 0) + 1);
    if (index < min) min = index;
    if (index > max) max = index;
  }

  const counts: MonthCount[] = [];
  for (let i = min; i <= max; i++) counts.push({ month: key(i), count: perMonth.get(i) ?? 0 });

  let busiest = counts[0];
  for (const c of counts) if (c.count > busiest.count) busiest = c;

  // The first and last months are usually partial, so only the ones in between can be "quiet".
  let quietest: MonthCount | null = null;
  if (counts.length >= 3) {
    for (let i = 1; i < counts.length - 1; i++) {
      if (quietest === null || counts[i].count < quietest.count) quietest = counts[i];
    }
    if (quietest !== null && quietest.count >= busiest.count) quietest = null;
  }
  return { counts, busiest, quietest };
}
