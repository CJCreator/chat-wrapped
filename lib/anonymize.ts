import { englishStopwords, hinglishStopwords, nameHonorifics, nameTitles } from "./stopwords";
import type { AnonymizeMode, ChatStatsView } from "./types";

const WORD_CHARS = "\\p{L}\\p{M}\\p{Nd}";
const PHONE_NAME = /^\+?[\p{Nd}\s().\-]+$/u;
const NAME_PADDING = /^[~\s‎‏‪-‮⁦-⁩]+|[~\s‎‏‪-‮⁦-⁩]+$/gu;
const NAME_WORD = /[\p{L}\p{M}][\p{L}\p{M}\p{Nd}'’]*/gu;
const DATE_SHAPE = /^(?:\p{Nd}{1,2}[./-]\p{Nd}{1,2}[./-]\p{Nd}{2,4}|\p{Nd}{4}[./-]\p{Nd}{1,2}[./-]\p{Nd}{1,2})$/u;
const PHONE_LINK = /^tel:|wa\.me\/|api\.whatsapp\.com\//i;
const PLACEHOLDER = /\[(?:number|link|name)\]/g;
const MASKED_TEXT = "Hidden while names are masked.";

const LINK_END = "[^\\s.,;:!?)\\]]";
const LINK =
  `(?:https?:\\/\\/|www\\.)\\S*${LINK_END}|tel:\\S*${LINK_END}` +
  `|(?<![\\p{L}\\p{Nd}])(?:wa\\.me|api\\.whatsapp\\.com)\\/\\S*${LINK_END}`;
const PHONE = "(?<![\\p{L}\\p{Nd}])\\+?\\p{Nd}[\\p{Nd}\\s().\\-]{5,}\\p{Nd}(?!\\p{Nd})";

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const firstChar = (w: string) => Array.from(w)[0] ?? "";
const digitCount = (s: string) => (s.match(/\p{Nd}/gu) ?? []).length;
const letterCount = (s: string) => (s.match(/\p{L}/gu) ?? []).length;

function isPhoneName(name: string): boolean {
  const core = name.replace(NAME_PADDING, "");
  return PHONE_NAME.test(core) && digitCount(core) >= 7;
}

const isTitle = (word: string) => nameTitles.has(word.toLowerCase().replace(/\.$/, ""));

/** WhatsApp writes unsaved contacts as "~ Ravi". The mark is not part of the name, so no mode shows it. */
const bareName = (name: string) => name.replace(NAME_PADDING, "") || name;

function baseName(name: string, mode: AnonymizeMode): string {
  const bare = bareName(name);
  const words = bare.split(/\s+/);
  if (mode === "first") return words.find((w) => letterCount(w) > 0 && !isTitle(w)) ?? bare;
  if (mode === "initials") return words.map((w) => firstChar(w).toUpperCase()).join("") || bare;
  return bare;
}

/** Old name -> new name. Every old name gets a distinct new name. */
function buildNameMap(stats: ChatStatsView, mode: AnonymizeMode) {
  const names = new Set<string>();
  for (const rec of [
    stats.messagesBySender,
    stats.conversationStarters,
    stats.medianReplyTimeSeconds,
    stats.laughScores,
    stats.mediaCount,
    stats.linkCount,
    stats.replyCounts ?? {},
  ]) {
    Object.keys(rec).forEach((n) => names.add(n));
  }
  if (stats.longestMessage) names.add(stats.longestMessage.sender);
  if (stats.longestSilence) names.add(stats.longestSilence.endedBy);
  if (stats.doubleTextChampion) names.add(stats.doubleTextChampion.sender);
  for (const p of stats.people) names.add(p.name);
  for (const award of [
    stats.awards.ghost,
    stats.awards.killer,
    stats.awards.mediaHoarder,
    stats.awards.linkDropper,
    stats.awards.mostMentioned,
  ]) {
    if (award) names.add(award.sender);
  }
  if (stats.duo) {
    names.add(stats.duo.a);
    names.add(stats.duo.b);
  }
  if (stats.personal) names.add(stats.personal.name);

  const ordered = [...names].sort(
    (a, b) => (stats.messagesBySender[b] ?? 0) - (stats.messagesBySender[a] ?? 0) || (a < b ? -1 : a > b ? 1 : 0),
  );

  const used = new Set<string>();
  const lastSuffix = new Map<string, number>();
  const map = new Map<string, string>();
  let memberNo = 0;
  for (const name of ordered) {
    const masked = mode === "mask" || isPhoneName(name);
    let candidate = masked ? `Member ${++memberNo}` : baseName(name, mode);
    const root = candidate;
    let n = lastSuffix.get(root) ?? 1;
    while (used.has(candidate)) candidate = `${root} ${++n}`;
    lastSuffix.set(root, n);
    used.add(candidate);
    map.set(name, candidate);
  }
  return { map, senders: ordered };
}

/** Lower-cased name piece -> what to write instead. Phone-like senders are left to the number scrubber. */
function nameTokens(senders: string[], map: Map<string, string>): Map<string, string> {
  const owners = new Map<string, { full: Set<string>; part: Set<string> }>();
  const add = (token: string, sender: string, kind: "full" | "part") => {
    const entry = owners.get(token) ?? { full: new Set<string>(), part: new Set<string>() };
    entry[kind].add(sender);
    owners.set(token, entry);
  };
  for (const sender of senders) {
    const full = bareName(sender).trim();
    if (!full || isPhoneName(sender)) continue;
    add(full.toLowerCase(), sender, "full");
    for (const word of full.match(NAME_WORD) ?? []) {
      const lower = word.toLowerCase();
      if (
        letterCount(word) >= 3 &&
        !englishStopwords.has(lower) &&
        !hinglishStopwords.has(lower) &&
        !nameHonorifics.has(lower) &&
        !nameTitles.has(lower)
      ) {
        add(lower, sender, "part");
      }
    }
  }
  const tokens = new Map<string, string>();
  for (const [token, { full, part }] of owners) {
    const who = full.size ? full : part;
    tokens.set(token, who.size === 1 ? (map.get([...who][0]) ?? "[name]") : "[name]");
  }
  return tokens;
}

/** One pass over the text: links first, then names, then phone numbers. */
function makeScrubber(tokens: Map<string, string>): (text: string) => string {
  const keys = [...tokens.keys()].sort((a, b) => b.length - a.length);
  const names = keys.length
    ? `|(?<nm>(?<![${WORD_CHARS}])(?:${keys.map(escapeRegExp).join("|")})(?![${WORD_CHARS}]))`
    : "";
  const re = new RegExp(`(?<url>${LINK})${names}|(?<ph>${PHONE})`, "giu");
  return (text) =>
    text.replace(re, (hit: string, ...rest: unknown[]) => {
      const groups = rest[rest.length - 1] as Record<string, string | undefined>;
      if (groups.url !== undefined) return PHONE_LINK.test(hit) ? "[link]" : hit;
      if (groups.nm !== undefined) return tokens.get(hit.toLowerCase()) ?? hit;
      return DATE_SHAPE.test(hit) || digitCount(hit) < 7 ? hit : "[number]";
    });
}

function renameKeys<V>(rec: Record<string, V>, map: Map<string, string>): Record<string, V> {
  return Object.fromEntries(Object.entries(rec).map(([k, v]) => [map.get(k) ?? k, v]));
}

export function applyAnonymization(stats: ChatStatsView, mode: AnonymizeMode): ChatStatsView {
  const { map, senders } = buildNameMap(stats, mode);
  const rename = (n: string) => map.get(n) ?? n;
  const masked = mode === "mask";
  const tokens = mode === "first" || mode === "initials" ? nameTokens(senders, map) : new Map<string, string>();
  const scrub = makeScrubber(tokens);

  const title = scrub(stats.groupTitle);
  const groupTitle = masked
    ? stats.memberCount > 2
      ? "Our group chat"
      : "Our chat"
    : letterCount(title.replace(PLACEHOLDER, "")) > 0
      ? title
      : "Our chat";

  return {
    ...stats,
    groupTitle,
    messagesBySender: renameKeys(stats.messagesBySender, map),
    conversationStarters: renameKeys(stats.conversationStarters, map),
    medianReplyTimeSeconds: renameKeys(stats.medianReplyTimeSeconds, map),
    laughScores: renameKeys(stats.laughScores, map),
    mediaCount: renameKeys(stats.mediaCount, map),
    linkCount: renameKeys(stats.linkCount, map),
    replyCounts: stats.replyCounts && renameKeys(stats.replyCounts, map),
    doubleTextChampion: stats.doubleTextChampion && {
      ...stats.doubleTextChampion,
      sender: rename(stats.doubleTextChampion.sender),
    },
    topEmojis: stats.topEmojis.map((e) => ({ ...e })),
    topWords: masked
      ? []
      : stats.topWords
          .filter((w) => !tokens.has(w.word.toLowerCase()))
          .slice(0, 10)
          .map((w) => ({ ...w })),
    people: stats.people.map((p) => ({ ...p, name: rename(p.name) })),
    awards: {
      ghost: stats.awards.ghost && { ...stats.awards.ghost, sender: rename(stats.awards.ghost.sender) },
      killer: stats.awards.killer && { ...stats.awards.killer, sender: rename(stats.awards.killer.sender) },
      mediaHoarder: stats.awards.mediaHoarder && {
        ...stats.awards.mediaHoarder,
        sender: rename(stats.awards.mediaHoarder.sender),
        byType: { ...stats.awards.mediaHoarder.byType },
      },
      linkDropper: stats.awards.linkDropper && {
        ...stats.awards.linkDropper,
        sender: rename(stats.awards.linkDropper.sender),
      },
      mostMentioned: stats.awards.mostMentioned && {
        ...stats.awards.mostMentioned,
        sender: rename(stats.awards.mostMentioned.sender),
      },
    },
    duo: stats.duo && { ...stats.duo, a: rename(stats.duo.a), b: rename(stats.duo.b) },
    months: {
      counts: stats.months.counts.map((m) => ({ ...m })),
      busiest: stats.months.busiest && { ...stats.months.busiest },
      quietest: stats.months.quietest && { ...stats.months.quietest },
    },
    personal: stats.personal && {
      ...stats.personal,
      name: rename(stats.personal.name),
      favouriteEmoji: stats.personal.favouriteEmoji && { ...stats.personal.favouriteEmoji },
      topWord:
        stats.personal.topWord && !masked && !tokens.has(stats.personal.topWord.word.toLowerCase())
          ? { ...stats.personal.topWord }
          : null,
    },
    hourlyCounts: [...stats.hourlyCounts],
    weekHourCounts: stats.weekHourCounts.map((row) => [...row]),
    longestMessage: stats.longestMessage && {
      ...stats.longestMessage,
      sender: rename(stats.longestMessage.sender),
      text: masked ? MASKED_TEXT : scrub(stats.longestMessage.text),
    },
    longestSilence: stats.longestSilence && {
      ...stats.longestSilence,
      endedBy: rename(stats.longestSilence.endedBy),
      timestamp: new Date(stats.longestSilence.timestamp),
    },
  };
}
