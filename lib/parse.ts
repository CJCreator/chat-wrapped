import JSZip from 'jszip';
import type { ChatMessage } from './types';

const MAX_MESSAGES = 100_000;
const DEFAULT_TITLE = 'Your Group Chat';

const HIDDEN_CHARS = /[‎‏‪-‮​-‍﻿]/g;
const ODD_SPACES = /[  ]/g;

const DATE = String.raw`(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})`;
const TIME = String.raw`(\d{1,2})[:.](\d{2})(?::(\d{2}))?\s*([ap]\.?\s?m\.?)?`;
const ANDROID_LINE = new RegExp(String.raw`^${DATE},?\s+${TIME}\s+-\s+(.*)$`, 'i');
const IOS_LINE = new RegExp(String.raw`^\[${DATE},?\s+${TIME}\]\s*(.*)$`, 'i');

const SYSTEM_PATTERNS = [
  /end-to-end encrypted/i,
  /^[^:]+ (?:joined|left)(?: using this group's invite link| via .*)?$/i,
  /^[^:]+ (?:added|removed) .+$/i,
  /^[^:]+ changed (?:this group's icon|the group icon|the group name|the subject|the group description|their phone number)/i,
  /^[^:]+ (?:created group|deleted this group's icon)/i,
  /^[^:]+ (?:joined using|was added|were added|is now an admin|are now an admin)/i,
  /^You (?:were added|were removed|left)/i,
];
const DELETED_PATTERN = /^(?:This message was deleted|You deleted this message)\.?$/i;
const MEDIA_PATTERN =
  /^(?:<media omitted>|(?:image|sticker|video|audio|gif|document|contact card|voice call|video call)(?:\s\S+)? omitted)$/i;
const LINK_PATTERN = /https?:\/\//i;

interface RawEntry {
  a: number;
  b: number;
  year: number;
  hour: number;
  minute: number;
  second: number;
  sender: string;
  text: string;
  hasDate: boolean;
}

function parseHeader(line: string): RawEntry | null {
  const match = ANDROID_LINE.exec(line) ?? IOS_LINE.exec(line);
  if (!match) return null;
  const [, d1, d2, d3, hh, mm, ss, meridiem, rest] = match;
  const year = d3.length === 2 ? 2000 + Number(d3) : Number(d3);
  let hour = Number(hh);
  if (meridiem) {
    const pm = meridiem.toLowerCase().startsWith('p');
    hour = (hour % 12) + (pm ? 12 : 0);
  }
  const split = rest.indexOf(': ');
  const isSender = split > 0 && !SYSTEM_PATTERNS.some((p) => p.test(rest));
  return {
    a: Number(d1),
    b: Number(d2),
    year,
    hour,
    minute: Number(mm),
    second: ss ? Number(ss) : 0,
    sender: isSender ? rest.slice(0, split) : '',
    text: isSender ? rest.slice(split + 2) : rest,
    hasDate: true,
  };
}

function isDayFirst(entries: RawEntry[]): boolean {
  let firstOver12 = false;
  let secondOver12 = false;
  for (const e of entries) {
    if (!e.hasDate) continue;
    if (e.a > 12) firstOver12 = true;
    if (e.b > 12) secondOver12 = true;
  }
  return firstOver12 || !secondOver12;
}

function toMessage(e: RawEntry, dayFirst: boolean, fallback: Date): ChatMessage {
  const text = e.text.replace(/\s+$/, '');
  const timestamp = e.hasDate
    ? new Date(e.year, (dayFirst ? e.b : e.a) - 1, dayFirst ? e.a : e.b, e.hour, e.minute, e.second)
    : fallback;
  const isSystemMessage = !e.sender || DELETED_PATTERN.test(text);
  return {
    id: '',
    timestamp,
    sender: e.sender,
    content: text,
    isSystemMessage,
    isMediaOmitted: !isSystemMessage && MEDIA_PATTERN.test(text),
    containsLink: LINK_PATTERN.test(text),
  };
}

async function readZipText(buffer: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const file = Object.values(zip.files).find((f) => !f.dir && /\.txt$/i.test(f.name) && !f.name.startsWith('__MACOSX'));
  if (!file) throw new Error('No .txt chat file found inside the zip.');
  return file.async('string');
}

export async function parseChat(input: string | ArrayBuffer, onProgress?: (pct: number) => void): Promise<ChatMessage[]> {
  onProgress?.(0);
  const raw = typeof input === 'string' ? input : await readZipText(input);
  const lines = raw.replace(HIDDEN_CHARS, '').replace(ODD_SPACES, ' ').split(/\r\n|\r|\n/);

  const entries: RawEntry[] = [];
  const step = Math.max(1, Math.floor(lines.length / 50));
  lines.forEach((line, i) => {
    const header = parseHeader(line);
    const last = entries[entries.length - 1];
    if (header) entries.push(header);
    else if (last) last.text += `\n${line}`;
    else if (line.trim()) {
      entries.push({ a: 0, b: 0, year: 0, hour: 0, minute: 0, second: 0, sender: '', text: line, hasDate: false });
    }
    if (i % step === 0) onProgress?.(Math.min(95, Math.round((i / lines.length) * 95)));
  });

  const firstDated = entries.find((e) => e.hasDate);
  if (!firstDated) throw new Error('This file does not look like a WhatsApp chat export.');

  const dayFirst = isDayFirst(entries);
  const fallback = firstDated ? toMessage(firstDated, dayFirst, new Date(0)).timestamp : new Date(0);
  const messages = entries
    .slice(-MAX_MESSAGES)
    .map((e, index) => ({ ...toMessage(e, dayFirst, fallback), id: String(index) }));

  onProgress?.(100);
  return messages;
}

export function findGroupTitle(fileName: string, messages: ChatMessage[]): string {
  const fromName = /WhatsApp Chat (?:with|-) (.+?)(?:\.(?:zip|txt))?$/i.exec(fileName.replace(/^.*[\\/]/, ''));
  if (fromName) return fromName[1].trim();

  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m.isSystemMessage) continue;
    const renamed =
      /changed the subject from ".*" to "(.+)"$/i.exec(m.content) ??
      /changed the (?:group name|subject) to "?(.+?)"?$/i.exec(m.content);
    if (renamed) return renamed[1].trim();
  }
  return DEFAULT_TITLE;
}
