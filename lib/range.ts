import type { ChatMessage, DateRange, Person } from './types';

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;

/** Calendar-day index in local time, so streaks and active days follow the reader's clock. */
export const dayIndex = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);

/** Latest year = 365 calendar days ending on the last message's day, local time. Matches `rangeLabel`. */
export function inRange(messages: ChatMessage[], dateRange: DateRange): ChatMessage[] {
  const real = messages.filter((m) => !m.isSystemMessage);
  if (dateRange === 'all-time' || real.length === 0) return real;
  const last = real.reduce((max, m) => (m.timestamp > max ? m.timestamp : max), real[0].timestamp);
  const cutoff = new Date(last.getFullYear(), last.getMonth(), last.getDate() - 364).getTime();
  return real.filter((m) => m.timestamp.getTime() >= cutoff);
}

/** `inRange` plus one stable sort by time. Every stat module takes this output, so nobody sorts again. */
export function inRangeSorted(messages: ChatMessage[], dateRange: DateRange): ChatMessage[] {
  return inRange(messages, dateRange).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
}

/** Non-system senders of the whole file, in the order of their first message in the file (not by timestamp). */
export function rosterOf(messages: ChatMessage[]): string[] {
  const seen = new Set<string>();
  for (const m of messages) if (!m.isSystemMessage) seen.add(m.sender);
  return [...seen];
}

/** Members with at least 1 message in the range, most messages first, ties alphabetical. `id` is the roster index. */
export function peopleOf(roster: string[], messagesBySender: Record<string, number>): Person[] {
  const people: Person[] = [];
  roster.forEach((name, id) => {
    const messages = messagesBySender[name] ?? 0;
    if (messages > 0) people.push({ id, name, messages });
  });
  return people.sort((a, b) => b.messages - a.messages || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
