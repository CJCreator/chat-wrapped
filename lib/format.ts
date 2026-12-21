import type { AnonymizeMode, ChatStatsView, MediaType } from './types';

export const nf = (n: number) => n.toLocaleString('en-IN');

/** Card design size in px. Export at pixelRatio 1080/CARD_W gives exactly 1080×1350 (post) and 1080×1920 (story). */
export const CARD_W = 400;
export const POST_H = 500;
export const STORY_H = (1920 * CARD_W) / 1080;

/** Largest font size (px) at which `text` fits `width`, between `min` and `max`. `em` is average glyph width in ems. */
export const fitSize = (text: string, width: number, max: number, min: number, em = 0.62) =>
  Math.max(min, Math.min(max, Math.floor(width / (Math.max(text.length, 1) * em))));

export const pct = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

export function duration(seconds: number) {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export function silence(hours: number) {
  const total = Math.round(hours);
  const d = Math.floor(total / 24);
  const h = total % 24;
  const hrs = `${h} hr${h !== 1 ? 's' : ''}`;
  const days = `${d} day${d > 1 ? 's' : ''}`;
  return d ? (h ? `${days} ${hrs}` : days) : hrs;
}

export const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const top = (rec: Record<string, number>, n: number) =>
  Object.entries(rec).sort((a, b) => b[1] - a[1]).slice(0, n);

/** Cuts to `n` graphemes (never splits an emoji) and adds an ellipsis. */
export function truncate(s: string, n: number) {
  const parts = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)];
  if (parts.length <= n) return s;
  return parts.slice(0, n).map((p) => p.segment).join('').trimEnd() + '…';
}

/** Highest entry (lowest with `lowest`), ties broken alphabetically. null when empty or the winner is below `min` (default 1; ignored with `lowest`). */
export function crown(rec: Record<string, number>, opts: { min?: number; lowest?: boolean } = {}): [string, number] | null {
  const entries = Object.entries(rec);
  if (entries.length === 0) return null;
  const dir = opts.lowest ? 1 : -1;
  const [name, value] = entries.sort((a, b) => dir * (a[1] - b[1]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))[0];
  if (!opts.lowest && value < (opts.min ?? 1)) return null;
  return [name, value];
}

export const isNightHour = (h: number) => h >= 19 || h < 4;

/** Anonymize sender names consistently (same input → same output). */
export function makeNameOf(mode: AnonymizeMode, senders: string[]) {
  const idx = new Map(senders.map((s, i) => [s, i + 1]));
  return (name: string) => {
    switch (mode) {
      case 'first': return name.trim().split(/\s+/)[0] ?? name;
      case 'initials': return name.trim().split(/\s+/).map((p) => p[0]?.toUpperCase()).join('').slice(0, 3) || '?';
      case 'mask': return `Member ${idx.get(name) ?? '?'}`;
      default: return name;
    }
  };
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** '2026-03' becomes 'Mar', or 'Mar 2026' with `withYear`. */
export function monthLabel(key: string, withYear = false): string {
  const [year, month] = key.split('-');
  const name = MONTH_NAMES[Number(month) - 1] ?? key;
  return withYear ? `${name} ${year}` : name;
}

/** First grapheme of each of the first two words, upper-cased and emoji-safe. 'Member 3' becomes 'M3'. */
export function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...graphemes.segment(word)][0]?.segment.toUpperCase() ?? '');
  return letters.join('') || '?';
}

export const MEDIA_LABELS: Record<MediaType, [one: string, many: string]> = {
  photo: ['photo', 'photos'],
  video: ['video', 'videos'],
  sticker: ['sticker', 'stickers'],
  voice: ['voice note', 'voice notes'],
  doc: ['document', 'documents'],
  other: ['other media', 'other media'],
};

/** Whether card `no` has something real to show. Cards 1 to 6 always render their own empty states. */
export function cardHasContent(no: number, s: ChatStatsView): boolean {
  if (no >= 1 && no <= 6) return true;
  if (no === 7) return Object.values(s.awards).some((award) => award !== null);
  if (no === 8) return s.duo !== null;
  if (no === 9) return s.months.counts.length > 0;
  if (no === 10) return (s.personal?.messages ?? 0) > 0;
  return false;
}
