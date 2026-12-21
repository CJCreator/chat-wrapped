import type { AnonymizeMode } from './types';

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
