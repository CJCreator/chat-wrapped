import type { AnonymizeMode, ChatStatsView } from "./types";

const PHONE_NAME = /^[+\d][\d\s\-()]{6,}$/;
const PHONE_IN_TEXT = /\+?\d[\d\s\-()]{5,}\d/g;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const firstChar = (w: string) => Array.from(w)[0] ?? "";

function baseName(name: string, mode: AnonymizeMode): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (mode === "first") return words[0] ?? name;
  if (mode === "initials") return words.map((w) => firstChar(w).toUpperCase()).join("") || name;
  return name;
}

/** Old name -> new name. Every old name gets a distinct new name. */
function buildNameMap(stats: ChatStatsView, mode: AnonymizeMode): Map<string, string> {
  const names = new Set<string>();
  for (const rec of [
    stats.messagesBySender,
    stats.conversationStarters,
    stats.medianReplyTimeSeconds,
    stats.laughScores,
    stats.mediaCount,
    stats.linkCount,
  ]) {
    Object.keys(rec).forEach((n) => names.add(n));
  }
  if (stats.longestMessage) names.add(stats.longestMessage.sender);
  if (stats.longestSilence) names.add(stats.longestSilence.endedBy);

  const ordered = [...names].sort(
    (a, b) => (stats.messagesBySender[b] ?? 0) - (stats.messagesBySender[a] ?? 0) || (a < b ? -1 : a > b ? 1 : 0),
  );

  const used = new Set<string>();
  const map = new Map<string, string>();
  let memberNo = 0;
  for (const name of ordered) {
    const masked = mode === "mask" || PHONE_NAME.test(name);
    let candidate = masked ? `Member ${++memberNo}` : baseName(name, mode);
    const root = candidate;
    for (let n = 2; used.has(candidate); n++) candidate = `${root} ${n}`;
    used.add(candidate);
    map.set(name, candidate);
  }
  return map;
}

function renameKeys<V>(rec: Record<string, V>, map: Map<string, string>): Record<string, V> {
  return Object.fromEntries(Object.entries(rec).map(([k, v]) => [map.get(k) ?? k, v]));
}

function scrubText(text: string, map: Map<string, string>): string {
  const changed = [...map.keys()].filter((n) => n && map.get(n) !== n).sort((a, b) => b.length - a.length);
  const namePart = changed.map((n) => `(?<![\\p{L}\\p{N}])${escapeRegExp(n)}(?![\\p{L}\\p{N}])`).join("|");
  const re = new RegExp(namePart ? `${namePart}|${PHONE_IN_TEXT.source}` : PHONE_IN_TEXT.source, "gu");
  return text.replace(re, (hit) => {
    const renamed = map.get(hit);
    if (renamed !== undefined) return renamed;
    return hit.replace(/\D/g, "").length >= 7 ? "[number]" : hit;
  });
}

export function applyAnonymization(stats: ChatStatsView, mode: AnonymizeMode): ChatStatsView {
  const map = buildNameMap(stats, mode);
  const rename = (n: string) => map.get(n) ?? n;

  return {
    ...stats,
    messagesBySender: renameKeys(stats.messagesBySender, map),
    conversationStarters: renameKeys(stats.conversationStarters, map),
    medianReplyTimeSeconds: renameKeys(stats.medianReplyTimeSeconds, map),
    laughScores: renameKeys(stats.laughScores, map),
    mediaCount: renameKeys(stats.mediaCount, map),
    linkCount: renameKeys(stats.linkCount, map),
    topEmojis: stats.topEmojis.map((e) => ({ ...e })),
    topWords: stats.topWords.map((w) => ({ ...w })),
    hourlyCounts: [...stats.hourlyCounts],
    longestMessage: stats.longestMessage && {
      ...stats.longestMessage,
      sender: rename(stats.longestMessage.sender),
      text: scrubText(stats.longestMessage.text, map),
    },
    longestSilence: stats.longestSilence && {
      ...stats.longestSilence,
      endedBy: rename(stats.longestSilence.endedBy),
      timestamp: new Date(stats.longestSilence.timestamp),
    },
  };
}
