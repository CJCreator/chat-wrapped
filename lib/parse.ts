import { ChatFileError } from './errors';
import { MAX_MESSAGES } from './limits';
import { readChatFile } from './readFile';
import type { ChatMessage, DateOrder, DateOrderSource, MediaType, ParsedChat, ParseOptions, ParseProgress } from './types';

const DEFAULT_TITLE = 'Your Group Chat';
/** The first pass (sniffing) takes this share of the progress bar; the second pass takes the rest. */
const SNIFF_SHARE = 30;
const MAX_PREFIX_LENGTH = 64;
const MAX_PREFIX_ENTRIES = 20_000;
/** Shared by every message without a mention, so 100,000 messages cost no extra arrays. */
export const NO_MENTIONS: readonly string[] = Object.freeze([]);

// LRM/RLM, bidi embeds and isolates, zero-width space, BOM. ZWNJ (U+200C) and ZWJ (U+200D) are kept: emoji and Indic scripts need them.
const HIDDEN_CHARS = /[‎‏‪-‮⁦-⁩​﻿]/g;
/** Cheap yes/no check so the (allocating) replace only runs on the rare lines that need it. */
const HIDDEN_TEST = /[‎‏‪-‮⁦-⁩​﻿]/;
const LRM_AFTER_COLON = /: ‎/;

// Digits of the scripts WhatsApp localises timestamps into: Arabic-Indic, Extended Arabic-Indic, Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam.
const DIGIT_ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66];
const D = '[0-9\\u0660-\\u0669\\u06f0-\\u06f9\\u0966-\\u096f\\u09e6-\\u09ef\\u0a66-\\u0a6f\\u0ae6-\\u0aef\\u0b66-\\u0b6f\\u0be6-\\u0bef\\u0c66-\\u0c6f\\u0ce6-\\u0cef\\u0d66-\\u0d6f]';
const DATE = String.raw`(${D}{1,4})[/.\-](${D}{1,2})[/.\-](${D}{1,4})`;
const MERIDIEM = String.raw`(?:[ap]\.?\s?m\.?|पूर्वाह्न|अपराह्न)`;
const TIME = String.raw`(${D}{1,2})[:.](${D}{2})(?::(${D}{2}))?\s*(${MERIDIEM})?`;
const ANDROID_LINE = new RegExp(String.raw`^${DATE},?\s+${TIME}\s+[-–]\s+(.*)$`, 'i');
const IOS_LINE = new RegExp(String.raw`^\[${DATE},?\s+${TIME}\]\s*(.*)$`, 'i');
const PM_MERIDIEM = /^(?:p|अ)/i;

const SYSTEM_SOURCES = [
  String.raw`^Messages and calls are end-to-end encrypted`,
  String.raw`^Messages to this (?:group|chat) are now secured`,
  String.raw`^[^:]+ (?:joined|left)(?: using this group's invite link| via .*)?$`,
  String.raw`^[^:]+ (?:added|removed) .+$`,
  String.raw`^[^:]+ changed (?:this group's icon|the group icon|the group name|the subject|the group description|their phone number)`,
  String.raw`^[^:]+ (?:created group|deleted this group's icon)`,
  String.raw`^[^:]+ (?:joined using|was added|were added|is now an admin|are now an admin)`,
  String.raw`^You (?:were added|were removed|left)`,
  String.raw`^[^:]*\bsecurity code\b`,
  String.raw`^[^:]*\bdisappearing messages\b`,
  String.raw`^[^:]+ pinned a message`,
  String.raw`^You (?:blocked|unblocked) this contact`,
  String.raw`^This chat is with a business account`,
];
const SYSTEM = new RegExp(SYSTEM_SOURCES.join('|'), 'i');
/** Every verb or phrase a SYSTEM pattern needs before the first colon. Ordinary chat lines fail this check and skip the big regex. */
const SYSTEM_WORDS = /joined|left|added|removed|changed|created|deleted|admin|security code|disappearing messages|pinned|blocked/i;
const SYSTEM_STARTS = /^(?:messages |you |this chat )/i;

function isSystemText(rest: string): boolean {
  if (!SYSTEM_STARTS.test(rest)) {
    const colon = rest.indexOf(':');
    if (!SYSTEM_WORDS.test(colon < 0 ? rest : rest.slice(0, colon))) return false;
  }
  return SYSTEM.test(rest);
}

const DELETED = /^(?:This message was deleted(?: by admin [^\n]{1,80}?)?|You deleted this message|यह मैसेज हटा दिया गया|आपने यह मैसेज हटा दिया)[.।]?$/i;
/** What WhatsApp writes after "Voice call, ". Listed in full so a typed "voice call, please" stays a message. */
const CALL_RESULT = String.raw`(?:tap to call back|no answer|not answered|declined|\d+ joined|\d+\s*(?:hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)(?:\s+\d+\s*(?:minutes?|mins?|m|seconds?|secs?|s))*)`;
const CALL = new RegExp(String.raw`^(?:Missed (?:group )?(?:voice|video) call|(?:Missed )?(?:group )?(?:voice|video) call(?:[,.] ${CALL_RESULT})+)$`, 'i');
const EDITED_SUFFIX = /\s*<This message was edited>$/;
const OMITTED = /^(?:<media omitted>|(?:image|photo|sticker|video|audio|gif|document|contact card|voice call|video call)(?:\s\S+)? omitted)$/i;
const ANGLE_PLACEHOLDER = /^<[^<>\n]{1,60}>$/;
const WAITING = /^Waiting for this message/i;
const LOCATION = /^(?:location: https?:\/\/maps\.google\.com\/|live location shared)/i;
const DOCUMENT_OMITTED = /(?:^|\s)document omitted$/i;
const FILE_ATTACHED = /^([\s\S]*) \(file attached\)$/;
const IOS_ATTACHED = /^<attached: ([\s\S]*)>$/;
const IOS_OMITTED = /^(image|photo|video|gif|sticker|audio)(?:\s\S+)? omitted$/i;
/** Android puts the caption on the lines after the marker, iOS on the same line before it. */
const MARKER_THEN_CAPTION = /^(<[^<>\n]{1,60}>|[^\n]+\.[a-z0-9]{2,5} \(file attached\))\n([\s\S]*\S)$/i;
const CAPTION_THEN_MARKER = /^([\s\S]*\S)\s+(<attached: [^<>\n]+>|(?:image|photo|video|gif|sticker|audio) omitted)$/i;
const ANDROID_FILE_PREFIX = /^(IMG|VID|STK|PTT|AUD|DOC)-/i;
const IOS_FILE_TAG = /-(PHOTO|VIDEO|GIF|STICKER|AUDIO)-/i;
const PREFIX_TYPE: Record<string, MediaType> = { IMG: 'photo', VID: 'video', STK: 'sticker', PTT: 'voice', AUD: 'voice', DOC: 'doc' };
const TAG_TYPE: Record<string, MediaType> = { PHOTO: 'photo', VIDEO: 'video', GIF: 'video', STICKER: 'sticker', AUDIO: 'voice' };
const OMITTED_TYPE: Record<string, MediaType> = { image: 'photo', photo: 'photo', video: 'video', gif: 'video', sticker: 'sticker', audio: 'voice' };
const EXTENSION_TYPE = new Map<string, MediaType>();
for (const [type, extensions] of [
  ['photo', 'jpg jpeg png heic'],
  ['video', 'mp4 mov 3gp'],
  ['sticker', 'webp'],
  ['voice', 'opus m4a mp3 aac ogg'],
  ['doc', 'pdf doc docx xls xlsx ppt pptx txt csv zip'],
] as const) {
  for (const extension of extensions.split(' ')) EXTENSION_TYPE.set(extension, type);
}
const LINK = /https?:\/\//i;
/** "@" opens a mention only at the start or after a non-letter, non-digit, so emails are skipped. Groups: isolated name, phone number, up to three words. */
const MENTION = /(?<![\p{L}\p{Nd}])@(?:⁨([^⁩]{1,64})⁩|(\+?\p{Nd}[\p{Nd} \-]{5,}\p{Nd})|([\p{L}\p{M}][\p{L}\p{M}\p{Nd}._'’-]*(?: [\p{L}\p{M}][\p{L}\p{M}\p{Nd}._'’-]*){0,2}))/gu;
const RENAMES = [/changed the subject from ".*" to "(.+)"$/i, /changed the (?:group name|subject) to "?(.+?)"?$/i];
const FILE_NAME_TITLE = /WhatsApp Chat (?:with|-) (.+?)(?:\.(?:zip|txt))?$/i;

interface Header {
  a: number;
  b: number;
  c: number;
  yearFirst: boolean;
  yearDigits: number;
  hour: number;
  minute: number;
  second: number;
  meridiem: string;
  rest: string;
}

interface Pending {
  ts: Date | null;
  sender: string;
  text: string;
  mentions: string[] | null;
}

function toNumber(digits: string): number {
  const ascii = Number(digits);
  if (ascii === ascii) return ascii;
  let n = 0;
  for (let i = 0; i < digits.length; i++) {
    const code = digits.charCodeAt(i);
    const zero = DIGIT_ZEROS.find((z) => code >= z && code < z + 10) ?? 48;
    n = n * 10 + (code - zero);
  }
  return n;
}

function matchHeader(line: string): Header | null {
  const first = line.charCodeAt(0);
  if (!(first === 91 || (first >= 48 && first <= 57) || first >= 0x660)) return null;
  const m = ANDROID_LINE.exec(line) ?? IOS_LINE.exec(line);
  if (!m) return null;
  const meridiem = m[7] ?? '';
  const hour = toNumber(m[4]);
  const minute = toNumber(m[5]);
  const second = m[6] ? toNumber(m[6]) : 0;
  if (minute > 59 || second > 59) return null;
  if (meridiem ? hour < 1 || hour > 12 : hour > 23) return null;
  const yearFirst = m[1].length === 4;
  if (yearFirst ? m[3].length > 2 : m[3].length !== 2 && m[3].length !== 4) return null;
  if (!yearFirst && m[1].length > 2) return null;
  return {
    a: toNumber(m[1]),
    b: toNumber(m[2]),
    c: toNumber(m[3]),
    yearFirst,
    yearDigits: m[3].length,
    hour,
    minute,
    second,
    meridiem,
    rest: m[8],
  };
}

function daysInMonth(month: number, year: number): number {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/** Real calendar date or null. The first number decides day-first when it is over 12, the second decides month-first, else the file default applies. */
function toDate(h: Header, dayFirstDefault: boolean): Date | null {
  let year: number;
  let month: number;
  let day: number;
  if (h.yearFirst) {
    year = h.a;
    month = h.b;
    day = h.c;
  } else {
    year = h.yearDigits === 2 ? 2000 + h.c : h.c;
    const dayFirst = h.a > 12 ? true : h.b > 12 ? false : dayFirstDefault;
    day = dayFirst ? h.a : h.b;
    month = dayFirst ? h.b : h.a;
  }
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(month, year)) return null;
  const hour = h.meridiem ? (h.hour % 12) + (PM_MERIDIEM.test(h.meridiem) ? 12 : 0) : h.hour;
  return new Date(year, month - 1, day, hour, h.minute, h.second);
}

/** Calls visit(line, endOffset) for each line. Handles \n, \r\n and \r without copying the text. */
function eachLine(text: string, visit: (line: string, end: number) => void): void {
  const length = text.length;
  let pos = 0;
  let nl = -1;
  let cr = -1;
  while (pos < length) {
    if (nl < pos) {
      nl = text.indexOf('\n', pos);
      if (nl < 0) nl = length;
    }
    if (cr < pos) {
      cr = text.indexOf('\r', pos);
      if (cr < 0) cr = length;
    }
    const end = nl < cr ? nl : cr;
    visit(text.slice(pos, end), end);
    pos = end + 1;
    if (end === cr && text.charCodeAt(pos) === 10) pos++;
  }
}

/** Text before each ": " in the line, shortest first, at most three. */
function senderCandidates(rest: string): string[] {
  const out: string[] = [];
  let at = rest.indexOf(': ');
  while (at > 0 && out.length < 3) {
    out.push(rest.slice(0, at));
    at = rest.indexOf(': ', at + 2);
  }
  return out;
}

function renamedTo(content: string): string | null {
  for (const pattern of RENAMES) {
    const m = pattern.exec(content);
    if (m) return m[1].trim();
  }
  return null;
}

function titleFromFileName(fileName: string): string | null {
  const m = FILE_NAME_TITLE.exec(fileName.replace(/^.*[\\/]/, ''));
  return m ? m[1].trim() : null;
}

function isPlaceholder(text: string): boolean {
  return (
    ANGLE_PLACEHOLDER.test(text) ||
    OMITTED.test(text) ||
    text === 'null' ||
    WAITING.test(text) ||
    text.startsWith('POLL:') ||
    LOCATION.test(text) ||
    text.endsWith('(file attached)') ||
    DOCUMENT_OMITTED.test(text)
  );
}

function fileType(name: string): MediaType {
  const prefix = ANDROID_FILE_PREFIX.exec(name);
  if (prefix) return PREFIX_TYPE[prefix[1].toUpperCase()];
  const tag = IOS_FILE_TAG.exec(name);
  if (tag) return TAG_TYPE[tag[1].toUpperCase()];
  return EXTENSION_TYPE.get(name.slice(name.lastIndexOf('.') + 1).toLowerCase()) ?? 'other';
}

/** Kind of media for a placeholder line (FEATURE_PLAN 2.6). Null for polls, locations, contact cards and calls, which are not media. */
function mediaTypeOf(content: string): MediaType | null {
  const attached = FILE_ATTACHED.exec(content);
  if (attached) return /\.vcf$/i.test(attached[1]) ? null : fileType(attached[1]);
  const ios = IOS_ATTACHED.exec(content);
  if (ios) return fileType(ios[1]);
  if (DOCUMENT_OMITTED.test(content)) return 'doc';
  const omitted = IOS_OMITTED.exec(content);
  if (omitted) return OMITTED_TYPE[omitted[1].toLowerCase()];
  return /^<media omitted>$/i.test(content) || ANGLE_PLACEHOLDER.test(content) ? 'other' : null;
}

/** A photo or file sent with a caption: its media type and the caption alone. Null for everything else. */
function splitCaption(content: string): { type: MediaType; caption: string } | null {
  const before = content.includes('\n') ? MARKER_THEN_CAPTION.exec(content) : null;
  const after = !before && /(?:>|omitted)$/i.test(content) ? CAPTION_THEN_MARKER.exec(content) : null;
  if (!before && !after) return null;
  const [marker, caption] = before ? [before[1], before[2]] : [after![2], after![1]];
  const type = mediaTypeOf(marker);
  return type && { type, caption };
}

/** The raw line after its first `visibleCount` characters, not counting hidden ones. */
function rawAfter(raw: string, visibleCount: number): string {
  let skip = 0;
  for (let seen = 0; seen < visibleCount && skip < raw.length; skip++) {
    if (!HIDDEN_TEST.test(raw[skip])) seen++;
  }
  return raw.slice(skip);
}

function addMentions(p: Pending, raw: string): void {
  MENTION.lastIndex = 0;
  for (let m = MENTION.exec(raw); m; m = MENTION.exec(raw)) {
    (p.mentions ??= []).push(m[1] ?? m[2] ?? m[3]);
  }
}

interface Sniff {
  firstOver12: boolean;
  secondOver12: boolean;
  /** True when at least one header is not year-first, so day and month order matters. */
  hasDayMonthDates: boolean;
  headers: number;
  prefixCounts: Map<string, number>;
}

/** Pass 1: stores counts only. Date-order votes and how often each "name:" prefix starts a message. */
function sniff(text: string, report: (pct: number, count: number) => void): Sniff {
  let firstOver12 = false;
  let secondOver12 = false;
  let hasDayMonthDates = false;
  let headers = 0;
  const prefixCounts = new Map<string, number>();
  const total = text.length || 1;
  eachLine(text, (raw, end) => {
    const h = matchHeader(HIDDEN_TEST.test(raw) ? raw.replace(HIDDEN_CHARS, '') : raw);
    if (h) {
      headers++;
      if (!h.yearFirst) {
        hasDayMonthDates = true;
        if (!(h.a > 12 && h.b > 12)) {
          if (h.a > 12) firstOver12 = true;
          if (h.b > 12) secondOver12 = true;
        }
      }
      if (!isSystemText(h.rest)) {
        for (const prefix of senderCandidates(h.rest)) {
          if (prefix.length > MAX_PREFIX_LENGTH) break;
          const n = prefixCounts.get(prefix);
          if (n !== undefined) prefixCounts.set(prefix, n + 1);
          else if (prefixCounts.size < MAX_PREFIX_ENTRIES) prefixCounts.set(prefix, 1);
        }
      }
    }
    report((SNIFF_SHARE * end) / total, Math.min(headers, MAX_MESSAGES));
  });
  return { firstOver12, secondOver12, hasDayMonthDates, headers, prefixCounts };
}

const UNCLOSED_TAG = /<[^<>]*$/;

interface Classified {
  sender: string;
  text: string;
  /** True when the line matched a known system phrase. */
  system: boolean;
  /** iOS only: the group name written where a sender would be on a system line. */
  group: string;
}

function classify(rest: string, lrmAfterColon: boolean, prefixCounts: Map<string, number>): Classified {
  if (isSystemText(rest)) return { sender: '', text: rest, system: true, group: '' };
  const candidates = senderCandidates(rest);
  if (candidates.length === 0) return { sender: '', text: rest, system: false, group: '' };
  if (lrmAfterColon) {
    const body = rest.slice(candidates[0].length + 2);
    if (isSystemText(body)) return { sender: '', text: body, system: true, group: candidates[0] };
  }
  let sender = candidates[0];
  const base = prefixCounts.get(sender) ?? 1;
  for (let i = candidates.length - 1; i > 0; i--) {
    const n = prefixCounts.get(candidates[i]) ?? 0;
    // "Ravi: <attached" and "Ravi: nice pic <attached" can repeat, but they are messages, not longer names.
    if (UNCLOSED_TAG.test(candidates[i])) continue;
    if (n >= 2 && n >= 0.8 * base) {
      sender = candidates[i];
      break;
    }
  }
  return { sender, text: rest.slice(sender.length + 2), system: false, group: '' };
}

function toMessage(p: Pending, ts: Date): ChatMessage {
  const trimmed = p.text.trimEnd();
  const full = trimmed.endsWith('>') ? trimmed.replace(EDITED_SUFFIX, '').trimEnd() : trimmed;
  const isSystemMessage = !p.sender || CALL.test(full) || DELETED.test(full);
  const isMediaOmitted = !isSystemMessage && isPlaceholder(full);
  const captioned = isSystemMessage || isMediaOmitted ? null : splitCaption(full);
  const content = captioned ? captioned.caption : full;
  return {
    id: '',
    timestamp: ts,
    sender: p.sender,
    content,
    isSystemMessage,
    isMediaOmitted,
    containsLink: LINK.test(content),
    mediaType: captioned ? captioned.type : isMediaOmitted ? mediaTypeOf(content) : null,
    mentions: isSystemMessage || !p.mentions ? NO_MENTIONS : p.mentions,
  };
}

/** A number over 12 settles the order. Day-first wins when both sides have one, and when nothing settles it. A forced order replaces only that default. */
function decideDateOrder(
  firstOver12: boolean,
  secondOver12: boolean,
  hasDayMonthDates: boolean,
  forced: DateOrder | undefined,
): { dateOrder: DateOrder; dateOrderSource: DateOrderSource } {
  if (!hasDayMonthDates) return { dateOrder: forced ?? 'dmy', dateOrderSource: 'not-needed' };
  if (forced) return { dateOrder: forced, dateOrderSource: 'chosen' };
  if (firstOver12) return { dateOrder: 'dmy', dateOrderSource: 'detected' };
  if (secondOver12) return { dateOrder: 'mdy', dateOrderSource: 'detected' };
  return { dateOrder: 'dmy', dateOrderSource: 'assumed' };
}

/**
 * Parses a WhatsApp export into messages (newest 100,000 only). Two passes over the text, no copy of it:
 * pass 1 stores counts, pass 2 builds messages straight into a ring. The group title is read from every line, before the cap.
 */
export function parseChatText(
  text: string,
  fileName: string,
  onProgress?: (p: ParseProgress) => void,
  options?: ParseOptions,
): ParsedChat {
  let lastPct = -1;
  const report = (pct: number, count: number, force = false) => {
    if (!onProgress) return;
    const whole = Math.min(100, Math.floor(pct));
    if (!force && whole - lastPct < 2) return;
    lastPct = whole;
    onProgress({ pct: whole, count });
  };
  report(0, 0, true);

  const { firstOver12, secondOver12, hasDayMonthDates, headers, prefixCounts } = sniff(text, report);
  if (headers === 0) throw new ChatFileError('not-chat');
  const { dateOrder, dateOrderSource } = decideDateOrder(firstOver12, secondOver12, hasDayMonthDates, options?.dateOrder);
  const dayFirst = dateOrder === 'dmy';

  const ring: ChatMessage[] = [];
  let ringStart = 0;
  let totalFound = 0;
  let datedFound = 0;
  let lastRename: string | null = null;
  let iosGroup: string | null = null;
  const senders = new Map<string, string>();
  const total = text.length || 1;
  /** The count pass 1 already showed stays put through pass 2, so the number never moves backwards. */
  const found = Math.min(headers, MAX_MESSAGES);

  const commit = (p: Pending, ts: Date) => {
    const message = toMessage(p, ts);
    if (message.isSystemMessage) lastRename = renamedTo(message.content) ?? lastRename;
    if (ring.length < MAX_MESSAGES) ring.push(message);
    else {
      ring[ringStart] = message;
      ringStart = (ringStart + 1) % MAX_MESSAGES;
    }
    totalFound++;
  };

  let current: Pending | null = null;
  eachLine(text, (raw, end) => {
    const line = HIDDEN_TEST.test(raw) ? raw.replace(HIDDEN_CHARS, '') : raw;
    const header = matchHeader(line);
    const ts = header ? toDate(header, dayFirst) : null;
    if (header && ts) {
      const info = classify(header.rest, line.length !== raw.length && LRM_AFTER_COLON.test(raw), prefixCounts);
      const pastedOldStamp = !info.sender && !info.system && current?.ts && ts.getTime() < current.ts.getTime();
      if (pastedOldStamp && current) current.text += `\n${line}`;
      else {
        if (current) commit(current, current.ts ?? ts);
        if (info.group) iosGroup = info.group;
        let sender = info.sender;
        if (sender) sender = senders.get(sender) ?? (senders.set(sender, sender), sender);
        current = { ts, sender, text: info.text, mentions: null };
        if (sender && raw.includes('@')) addMentions(current, rawAfter(raw, line.length - info.text.length));
        datedFound++;
      }
    } else if (current) {
      current.text += `\n${line}`;
      if (current.sender && raw.includes('@')) addMentions(current, raw);
    } else if (line.trim()) current = { ts: null, sender: '', text: line, mentions: null };
    report(SNIFF_SHARE + ((100 - SNIFF_SHARE) * end) / total, found);
  });
  const last = current as Pending | null;
  if (last?.ts) commit(last, last.ts);

  if (datedFound === 0) throw new ChatFileError('not-chat');

  const messages = ringStart === 0 ? ring : ring.slice(ringStart).concat(ring.slice(0, ringStart));
  messages.forEach((m, index) => {
    m.id = String(index);
  });
  report(100, messages.length, true);

  return {
    messages,
    groupTitle: titleFromFileName(fileName) ?? lastRename ?? iosGroup ?? DEFAULT_TITLE,
    totalFound,
    dateOrder,
    dateOrderSource,
  };
}

/** Text input is parsed directly; an ArrayBuffer is a zip export and goes through the file reader. */
export async function parseChat(input: string | ArrayBuffer, onProgress?: (pct: number) => void): Promise<ChatMessage[]> {
  onProgress?.(0);
  const text = typeof input === 'string' ? input : await readChatFile(new File([input], 'chat.zip'));
  return parseChatText(text, '', (p) => onProgress?.(p.pct)).messages;
}

export function findGroupTitle(fileName: string, messages: ChatMessage[]): string {
  const fromName = titleFromFileName(fileName);
  if (fromName) return fromName;

  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m.isSystemMessage) continue;
    const renamed = renamedTo(m.content);
    if (renamed) return renamed;
  }
  return DEFAULT_TITLE;
}
