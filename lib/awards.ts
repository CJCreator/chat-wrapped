import { englishStopwords, hinglishStopwords, nameHonorifics } from './stopwords';
import type { ChatMessage, GroupAwards, MediaType } from './types';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const KILL_GAP_MS = 6 * HOUR_MS;

const MIN_OWN_FOR_RATES = 10;
const GHOST_MIN_CHANCES = 30;
const GHOST_MIN_PCT = 20;
const KILLER_MIN = 20;
const MEDIA_MIN = 5;
const LINKS_MIN = 3;
const MENTIONS_MIN = 3;

const MEDIA_TYPES: MediaType[] = ['photo', 'video', 'sticker', 'voice', 'doc', 'other'];
const URL_RE = /(?:https?:\/\/|www\.)\S+/gi;
const EDGE_JUNK = /^[~\s‎‏‪-‮⁦-⁩]+|[~\s‎‏‪-‮⁦-⁩]+$/g;
const PHONE_NAME = /^\+?[\p{Nd}\s().-]+$/u;

/** First index in [0, n) whose value is >= x (n when none). */
function lowerBound(t: Float64Array, n: number, x: number): number {
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (t[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** First index in [0, n) whose value is > x (n when none). */
function upperBound(t: Float64Array, n: number, x: number): number {
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (t[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Per sender: how many messages from others followed their own message within 24 h ("chances"),
 * and how many of those got no reply from them within 24 h ("ignored"). msgs must be sorted by time.
 * Messages in the final 24 h of the range are left out, because a reply could fall outside it.
 */
export function ghostScores(msgs: ChatMessage[]): Record<string, { ignored: number; chances: number }> {
  const n = msgs.length;
  const scores: Record<string, { ignored: number; chances: number }> = {};
  if (n === 0) return scores;

  const t = new Float64Array(n);
  const own = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    t[i] = msgs[i].timestamp.getTime();
    const list = own.get(msgs[i].sender);
    if (list) list.push(i);
    else own.set(msgs[i].sender, [i]);
  }
  const cut = upperBound(t, n, t[n - 1] - DAY_MS);

  for (const [sender, idx] of own) {
    let chances = 0;
    let ignored = 0;
    for (let k = 0; k < idx.length; k++) {
      const p = idx[k];
      const q = k + 1 < idx.length ? idx[k + 1] : n;
      if (q === p + 1) continue;
      const chanceEnd = Math.min(q, upperBound(t, n, t[p] + DAY_MS), cut);
      if (chanceEnd <= p + 1) continue;
      const nextOwn = q < n ? t[q] : Infinity;
      const ignoredEnd = Math.min(chanceEnd, lowerBound(t, n, nextOwn - DAY_MS));
      chances += chanceEnd - p - 1;
      ignored += Math.max(0, ignoredEnd - p - 1);
    }
    scores[sender] = { ignored, chances };
  }
  return scores;
}

/** Per sender: how many times their message was the last one before a silence of 6 h or more. The final message never counts. */
export function conversationKills(msgs: ChatMessage[]): Record<string, number> {
  const kills: Record<string, number> = {};
  for (let i = 0; i + 1 < msgs.length; i++) {
    if (msgs[i + 1].timestamp.getTime() - msgs[i].timestamp.getTime() >= KILL_GAP_MS) {
      kills[msgs[i].sender] = (kills[msgs[i].sender] ?? 0) + 1;
    }
  }
  return kills;
}

function normalise(s: string): string {
  return s.replace(EDGE_JUNK, '').normalize('NFC').toLowerCase();
}

const digitsOf = (s: string) => s.replace(/\P{Nd}/gu, '');
const last10 = (s: string) => digitsOf(s).slice(-10);
const isPhoneName = (name: string) => PHONE_NAME.test(name.trim()) && digitsOf(name).length >= 7;
const letterCount = (s: string) => s.replace(/[^\p{L}]/gu, '').length;

/** Turns a raw "@..." token into a sender present in the range, or null. Anything unresolved is dropped. */
function createResolver(senders: Iterable<string>) {
  const byFullName = new Map<string, string>();
  const byPhone = new Map<string, string>();
  const firstWordOwners = new Map<string, string | null>();

  for (const sender of [...senders].sort()) {
    const full = normalise(sender);
    if (!byFullName.has(full)) byFullName.set(full, sender);
    if (isPhoneName(sender)) {
      const tail = last10(sender);
      if (!byPhone.has(tail)) byPhone.set(tail, sender);
      continue;
    }
    const first = full.split(/\s+/)[0];
    firstWordOwners.set(first, firstWordOwners.has(first) ? null : sender);
  }

  const isGeneric = (word: string) =>
    englishStopwords.has(word) || hinglishStopwords.has(word) || nameHonorifics.has(word);

  return (raw: string): string | null => {
    const token = normalise(raw);
    if (!token) return null;
    const exact = byFullName.get(token);
    if (exact) return exact;

    if (digitsOf(token).length >= 7) return byPhone.get(last10(token)) ?? null;

    const words = token.split(/\s+/);
    for (let len = Math.min(3, words.length); len >= 1; len--) {
      const hit = byFullName.get(words.slice(0, len).join(' '));
      if (hit) return hit;
    }
    const first = words[0];
    if (letterCount(first) >= 3 && !isGeneric(first)) return firstWordOwners.get(first) ?? null;
    return null;
  };
}

/** Resolved mentions per member of the range. Self-mentions and unknown names are dropped; a member counts once per message. */
export function mentionCounts(msgs: ChatMessage[]): Record<string, number> {
  const counts: Record<string, number> = {};
  let resolve: ((raw: string) => string | null) | null = null;
  const cache = new Map<string, string | null>();

  for (const m of msgs) {
    if (m.mentions.length === 0) continue;
    if (!resolve) resolve = createResolver(new Set(msgs.map((x) => x.sender)));
    const seen = new Set<string>();
    for (const raw of m.mentions) {
      let target = cache.get(raw);
      if (target === undefined) {
        target = resolve(raw);
        cache.set(raw, target);
      }
      if (target === null || target === m.sender || seen.has(target)) continue;
      seen.add(target);
      counts[target] = (counts[target] ?? 0) + 1;
    }
  }
  return counts;
}

/** Highest value wins, ties go to the alphabetically first name. */
function winner<T>(entries: Iterable<[string, T]>, value: (v: T) => number, min: number): [string, T] | null {
  let best: [string, T] | null = null;
  for (const entry of entries) {
    if (!best) {
      best = entry;
      continue;
    }
    const diff = value(entry[1]) - value(best[1]);
    if (diff > 0 || (diff === 0 && entry[0] < best[0])) best = entry;
  }
  return best && value(best[1]) >= min ? best : null;
}

function mediaAndLinks(msgs: ChatMessage[]) {
  const media = new Map<string, { count: number; byType: Record<MediaType, number> }>();
  const links = new Map<string, number>();
  for (const m of msgs) {
    if (m.mediaType !== null) {
      let entry = media.get(m.sender);
      if (!entry) {
        entry = { count: 0, byType: Object.fromEntries(MEDIA_TYPES.map((k) => [k, 0])) as Record<MediaType, number> };
        media.set(m.sender, entry);
      }
      entry.count++;
      entry.byType[m.mediaType]++;
    }
    URL_RE.lastIndex = 0;
    let urls = 0;
    while (URL_RE.exec(m.content) !== null) urls++;
    if (urls > 0) links.set(m.sender, (links.get(m.sender) ?? 0) + urls);
  }
  return { media, links };
}

export function computeAwards(msgs: ChatMessage[], messagesBySender: Record<string, number>): GroupAwards {
  const memberCount = Object.keys(messagesBySender).length;
  const rateEligible = (sender: string) => (messagesBySender[sender] ?? 0) >= MIN_OWN_FOR_RATES;

  let ghost: GroupAwards['ghost'] = null;
  if (memberCount >= 3) {
    const rows: [string, { ignored: number; chances: number; pct: number }][] = [];
    for (const [sender, s] of Object.entries(ghostScores(msgs))) {
      if (!rateEligible(sender) || s.chances < GHOST_MIN_CHANCES) continue;
      rows.push([sender, { ...s, pct: Math.round((100 * s.ignored) / s.chances) }]);
    }
    rows.sort((a, b) => b[1].pct - a[1].pct || b[1].chances - a[1].chances || (a[0] < b[0] ? -1 : 1));
    if (rows.length > 0 && rows[0][1].pct >= GHOST_MIN_PCT) {
      const [sender, s] = rows[0];
      ghost = { sender, ignoredPct: s.pct, ignored: s.ignored, chances: s.chances };
    }
  }

  const kills = Object.entries(conversationKills(msgs)).filter(([sender]) => rateEligible(sender));
  const killerWin = winner(kills, (v) => v, KILLER_MIN);

  const { media, links } = mediaAndLinks(msgs);
  const mediaWin = winner(media, (v) => v.count, MEDIA_MIN);
  const linkWin = winner(links, (v) => v, LINKS_MIN);
  const mentionWin = memberCount >= 3 ? winner(Object.entries(mentionCounts(msgs)), (v) => v, MENTIONS_MIN) : null;

  return {
    ghost,
    killer: killerWin && { sender: killerWin[0], count: killerWin[1] },
    mediaHoarder: mediaWin && { sender: mediaWin[0], count: mediaWin[1].count, byType: mediaWin[1].byType },
    linkDropper: linkWin && { sender: linkWin[0], count: linkWin[1] },
    mostMentioned: mentionWin && { sender: mentionWin[0], count: mentionWin[1] },
  };
}
