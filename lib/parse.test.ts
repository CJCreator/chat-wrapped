import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { ChatFileError } from './errors';
import { findGroupTitle, NO_MENTIONS, parseChat, parseChatText } from './parse';

const ANDROID_24H = [
  '25/12/23, 18:05 - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.',
  '25/12/23, 18:06 - Asha: Merry Christmas!',
  '26/12/23, 09:15 - Ravi: <Media omitted>',
  '26/12/23, 09:20 - Asha: see https://example.com/x',
  '27/12/23, 10:00 - Ravi added Meera',
].join('\n');

const IOS_DAY_FIRST = [
  '[25/12/2023, 18:05:10] Asha: Hello there',
  '[25/12/2023, 18:06:00] Ravi: image omitted',
  '[26/12/2023, 07:00:59] Ravi left',
].join('\n');

const ANDROID_MONTH_FIRST_12H = [
  '12/25/23, 6:05 PM - Asha: First',
  '12/25/23, 12:30 AM - Ravi: Midnight one',
  '1/2/24, 12:10 PM - Ravi: Noon one',
].join('\n');

const IOS_MULTILINE = [
  '[01/02/24, 9:00:00 AM] Asha: line one',
  'line two',
  '',
  'line four',
  '[01/02/24, 9:01:00 AM] Ravi: reply',
].join('\n');

describe('parseChat formats', () => {
  it('parses Android day-first 24h', async () => {
    const msgs = await parseChat(ANDROID_24H);
    expect(msgs).toHaveLength(5);
    expect(msgs[1].timestamp).toEqual(new Date(2023, 11, 25, 18, 6));
    expect(msgs[1].sender).toBe('Asha');
    expect(msgs[1].content).toBe('Merry Christmas!');
    expect(msgs[2].isMediaOmitted).toBe(true);
    expect(msgs[3].containsLink).toBe(true);
    expect(msgs.map((m) => m.id)).toEqual(['0', '1', '2', '3', '4']);
  });

  it('parses iOS day-first', async () => {
    const msgs = await parseChat(IOS_DAY_FIRST);
    expect(msgs).toHaveLength(3);
    expect(msgs[0].timestamp).toEqual(new Date(2023, 11, 25, 18, 5, 10));
    expect(msgs[1].isMediaOmitted).toBe(true);
    expect(msgs[2].isSystemMessage).toBe(true);
    expect(msgs[2].timestamp).toEqual(new Date(2023, 11, 26, 7, 0, 59));
  });

  it('parses Android month-first 12h with narrow no-break space', async () => {
    const msgs = await parseChat(ANDROID_MONTH_FIRST_12H);
    expect(msgs).toHaveLength(3);
    expect(msgs[0].timestamp).toEqual(new Date(2023, 11, 25, 18, 5));
    expect(msgs[1].timestamp).toEqual(new Date(2023, 11, 25, 0, 30));
    expect(msgs[2].timestamp).toEqual(new Date(2024, 0, 2, 12, 10));
  });

  it('defaults to day-first when ambiguous', async () => {
    const msgs = await parseChat('01/02/24, 10:00 - Asha: hi');
    expect(msgs[0].timestamp).toEqual(new Date(2024, 1, 1, 10, 0));
  });

  it('appends continuation lines to the previous message', async () => {
    const msgs = await parseChat(IOS_MULTILINE);
    expect(msgs).toHaveLength(2);
    expect(msgs[0].content).toBe('line one\nline two\n\nline four');
    expect(msgs[1].content).toBe('reply');
  });

  it('keeps text before the first dated line as a system message', async () => {
    const msgs = await parseChat('stray header\n25/12/23, 18:06 - Asha: hi');
    expect(msgs).toHaveLength(2);
    expect(msgs[0].isSystemMessage).toBe(true);
    expect(msgs[0].content).toBe('stray header');
  });
});

describe('system lines and cleaning', () => {
  it('tags system messages and not normal chat', async () => {
    const text = [
      '25/12/23, 18:05 - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.',
      '25/12/23, 18:06 - Asha created group "Family"',
      '25/12/23, 18:07 - Asha added Ravi',
      '25/12/23, 18:08 - Ravi joined using this group\'s invite link',
      '25/12/23, 18:09 - Meera left',
      '25/12/23, 18:10 - Asha removed Meera',
      '25/12/23, 18:11 - Asha changed this group\'s icon',
      '25/12/23, 18:12 - Asha changed the subject from "Family" to "Fam Jam"',
      '25/12/23, 18:13 - Ravi: This message was deleted',
      '25/12/23, 18:14 - Asha: You deleted this message',
      '25/12/23, 18:15 - Asha: I added you to the sheet',
      '25/12/23, 18:16 - Ravi: Meera left early today',
    ].join('\n');
    const msgs = await parseChat(text);
    expect(msgs.map((m) => m.isSystemMessage)).toEqual([
      true, true, true, true, true, true, true, true, true, true, false, false,
    ]);
  });

  it('flags all media-omitted variants', async () => {
    const kinds = ['<Media omitted>', 'image omitted', 'sticker omitted', 'video omitted', 'audio omitted', 'GIF omitted', 'document omitted'];
    const text = kinds.map((k, i) => `25/12/23, 18:0${i} - Asha: ${k}`).join('\n');
    const msgs = await parseChat(text);
    expect(msgs.every((m) => m.isMediaOmitted)).toBe(true);
  });

  it('strips hidden unicode characters', async () => {
    const text = '﻿[25/12/2023, 18:05:10] ‎Asha‪: ‎Hel​lo‏\n[25/12/2023, 18:06:00] Ravi: ‎image omitted';
    const msgs = await parseChat(text);
    expect(msgs[0].sender).toBe('Asha');
    expect(msgs[0].content).toBe('Hello');
    expect(msgs[1].isMediaOmitted).toBe(true);
  });

  it('reports progress ending at 100', async () => {
    const seen: number[] = [];
    await parseChat(ANDROID_24H, (p) => seen.push(p));
    expect(seen[0]).toBe(0);
    expect(seen[seen.length - 1]).toBe(100);
    expect(seen.every((p) => p >= 0 && p <= 100)).toBe(true);
  });
});

describe('limits and zip', () => {
  it('keeps the newest 100,000 of 100,001 messages', async () => {
    const lines = Array.from({ length: 100_001 }, (_, i) => `25/12/23, 18:05 - Asha: msg ${i + 1}`);
    const msgs = await parseChat(lines.join('\n'));
    expect(msgs).toHaveLength(100_000);
    expect(msgs[0].content).toBe('msg 2');
    expect(msgs[0].id).toBe('0');
    expect(msgs[99_999].content).toBe('msg 100001');
  });

  it('parses a zip given as an ArrayBuffer', async () => {
    const zip = new JSZip().file('_chat.txt', ANDROID_24H);
    const buffer = await zip.generateAsync({ type: 'arraybuffer' });
    const msgs = await parseChat(buffer);
    expect(msgs).toHaveLength(5);
    expect(msgs[1].sender).toBe('Asha');
  });

  it('rejects a zip with no txt file', async () => {
    const buffer = await new JSZip().file('a.png', 'x').generateAsync({ type: 'arraybuffer' });
    await expect(parseChat(buffer)).rejects.toThrow();
  });
});

describe('findGroupTitle', () => {
  it('reads the title from the file name', async () => {
    expect(findGroupTitle('WhatsApp Chat with Office Gang.zip', [])).toBe('Office Gang');
    expect(findGroupTitle('WhatsApp Chat - Family.txt', [])).toBe('Family');
  });

  it('falls back to the latest rename line', async () => {
    const msgs = await parseChat(
      [
        '25/12/23, 18:06 - Asha changed the subject from "A" to "B"',
        '26/12/23, 18:06 - Asha changed the group name to "Latest"',
      ].join('\n'),
    );
    expect(findGroupTitle('chat.txt', msgs)).toBe('Latest');
  });

  it('falls back to the default title', async () => {
    const msgs = await parseChat(ANDROID_24H);
    expect(findGroupTitle('chat.txt', msgs)).toBe('Your Group Chat');
  });
});

function fixture(name: string): string {
  return readFileSync(fileURLToPath(new URL(`../fixtures/parse/${name}`, import.meta.url)), 'utf8');
}

const FIXTURES: Array<[string, number]> = [
  ['android-dmy-24h.txt', 8],
  ['ios-dmy-24h.txt', 8],
  ['android-mdy-12h.txt', 10],
  ['ios-mdy-12h.txt', 10],
  ['android-hindi-12h.txt', 7],
  ['iso-24h.txt', 6],
  ['placeholders.txt', 16],
  ['tricky-lines.txt', 11],
  ['mentions-android.txt', 7],
  ['media-attached-android.txt', 11],
  ['media-attached-ios.txt', 10],
  ['ambiguous-dates.txt', 10],
];

describe('fixtures drop no lines', () => {
  it.each(FIXTURES)('%s: every line is a message header or sits inside a message', (name, expected) => {
    const text = fixture(name);
    const lineCount = text.replace(/\n$/, '').split('\n').length;
    const { messages } = parseChatText(text, name);
    expect(messages).toHaveLength(expected);
    const used = messages.reduce((sum, m) => sum + 1 + (m.content.match(/\n/g)?.length ?? 0), 0);
    expect(used).toBe(lineCount);
  });
});

describe('header formats', () => {
  it('reads Hindi AM/PM words and Devanagari digits', async () => {
    const msgs = await parseChat(fixture('android-hindi-12h.txt'));
    expect(msgs[1].timestamp).toEqual(new Date(2024, 2, 15, 9, 13));
    expect(msgs[1].sender).toBe('Asha');
    expect(msgs[3].timestamp).toEqual(new Date(2024, 2, 15, 13, 5));
    expect(msgs[4].timestamp).toEqual(new Date(2024, 2, 15, 18, 30));
    expect(msgs[4].sender).toBe('Asha');
    expect(msgs[5].timestamp).toEqual(new Date(2024, 2, 16, 0, 0));
    expect(msgs[5].isSystemMessage).toBe(true);
    expect(msgs[6].timestamp).toEqual(new Date(2024, 2, 16, 12, 1));
    expect(msgs[6].content).toBe('दोपहर का खाना\nरात को बात करते हैं');
    expect(msgs[2].isMediaOmitted).toBe(true);
  });

  it('reads yyyy-mm-dd and yyyy/mm/dd dates, with or without a comma', async () => {
    const msgs = await parseChat(fixture('iso-24h.txt'));
    expect(msgs[1].timestamp).toEqual(new Date(2024, 2, 15, 9, 13));
    expect(msgs[2].timestamp).toEqual(new Date(2024, 2, 16, 18, 5, 30));
    expect(msgs[3].timestamp).toEqual(new Date(2024, 2, 16, 18, 6));
    expect(msgs[4].isSystemMessage).toBe(true);
    expect(msgs[5].sender).toBe('Kabir');
  });

  it('treats a line with an impossible date as a continuation, not a new message', async () => {
    const msgs = await parseChat(fixture('tricky-lines.txt'));
    const meera = msgs.find((m) => m.sender === 'Meera' && m.content.startsWith('the date'));
    expect(meera?.content).toContain('31/02/24, 10:00 - Asha: this line has an impossible date');
    expect(msgs.some((m) => m.content === 'this line has an impossible date')).toBe(false);
  });

  it('accepts 29 Feb only in a leap year', async () => {
    const msgs = await parseChat(['29/02/24, 10:00 - Asha: leap day', '29/02/23, 10:00 - Asha: not a day'].join('\n'));
    expect(msgs).toHaveLength(1);
    expect(msgs[0].timestamp).toEqual(new Date(2024, 1, 29, 10, 0));
    expect(msgs[0].content).toContain('not a day');
  });

  it('decides the date order per line when a number cannot be a month', async () => {
    const msgs = await parseChat(fixture('tricky-lines.txt'));
    const byText = (t: string) => msgs.find((m) => m.content.startsWith(t))!;
    expect(byText('day first because 13').timestamp).toEqual(new Date(2024, 2, 13, 9, 20));
    expect(byText('ambiguous so day first').timestamp).toEqual(new Date(2024, 3, 3, 10, 0));
    expect(byText('month first on this line').timestamp).toEqual(new Date(2024, 3, 13, 11, 0));
  });

  it('handles CRLF and lone CR line endings', async () => {
    const crlf = await parseChat('25/12/23, 18:05 - Asha: one\r\n25/12/23, 18:06 - Ravi: two\r\nmore\r\n');
    expect(crlf.map((m) => m.content)).toEqual(['one', 'two\nmore']);
    const cr = await parseChat('25/12/23, 18:05 - Asha: one\r25/12/23, 18:06 - Ravi: two');
    expect(cr.map((m) => m.content)).toEqual(['one', 'two']);
  });
});

describe('cleaning', () => {
  it('keeps the zero-width joiner and non-joiner so emoji and Indic text stay whole', async () => {
    const content = '👩‍💻 coding क्‍ष and ‌ok';
    const msgs = await parseChat(`25/12/23, 18:05 - Asha: ${content}`);
    expect(msgs[0].content).toBe(content);
    expect([...new Intl.Segmenter().segment(msgs[0].content.slice(0, 5))]).toHaveLength(1);
  });
});

describe('placeholders and system lines', () => {
  it('tags every placeholder kind as media omitted', async () => {
    const msgs = await parseChat(fixture('placeholders.txt'));
    expect(msgs.map((m) => m.isMediaOmitted)).toEqual([
      true, true, true, true, true, true, true, true, false, false, false, false, false, false, true, false,
    ]);
    expect(msgs[4].content).toBe('POLL: Lunch?\nOPTION: Pizza (3 votes)\nOPTION: Dosa (5 votes)');
  });

  it('marks missed calls and deleted messages as system lines', async () => {
    const msgs = await parseChat(fixture('placeholders.txt'));
    expect(msgs.slice(8, 11).every((m) => m.isSystemMessage && !m.isMediaOmitted)).toBe(true);
    expect(msgs.slice(12, 14).every((m) => m.isSystemMessage)).toBe(true);
    expect(msgs[15].isSystemMessage).toBe(false);
  });

  it('treats iPhone call lines and admin deletes as system lines, but not typed text', async () => {
    const system = [
      'Missed voice call, Tap to call back', 'Missed group video call, Tap to call back', 'Voice call, 5 min', 'Video call, 1 hr 12 min',
      'Voice call, No answer', 'This message was deleted by admin Ravi.',
    ];
    const typed = ['voice call, please', 'Video call at 5', 'Missed your call'];
    const msgs = await parseChat([...system, ...typed].map((m, i) => `[25/12/23, 18:0${i}:00] Asha: \u200e${m}`).join('\n'));
    expect(msgs.filter((m) => m.isSystemMessage).map((m) => m.content)).toEqual(system);
  });

  it('strips the edited suffix, with or without the hidden mark', async () => {
    const msgs = await parseChat(
      ['25/12/23, 18:05 - Asha: fixed typo <This message was edited>', '25/12/23, 18:06 - Asha: again ‎<This message was edited>'].join('\n'),
    );
    expect(msgs.map((m) => m.content)).toEqual(['fixed typo', 'again']);
  });

  it('splits "Dr: Ravi: hi" at the longest prefix a person always uses', async () => {
    const msgs = await parseChat(fixture('tricky-lines.txt'));
    const dr = msgs.filter((m) => m.sender === 'Dr: Ravi');
    expect(dr.map((m) => m.content)).toEqual(['hello team', 'second message', 'third message']);
    const note = msgs.find((m) => m.content.startsWith('note:'));
    expect(note?.sender).toBe('Asha');
    expect(note?.content).toBe('note: buy milk');
  });

  it('keeps a user message that mentions end-to-end encryption', async () => {
    const msgs = await parseChat(fixture('tricky-lines.txt'));
    const m = msgs.find((x) => x.content.startsWith('Messages and calls are end-to-end encrypted, right?'));
    expect(m?.sender).toBe('Asha');
    expect(m?.isSystemMessage).toBe(false);
    expect(msgs[0].isSystemMessage).toBe(true);
  });

  it('glues a sender-less dated line that goes back in time onto the previous message', async () => {
    const msgs = await parseChat(fixture('tricky-lines.txt'));
    const ok = msgs.find((m) => m.sender === 'Ravi');
    expect(ok?.content).toBe('ok\n15/03/24, 09:10 - an old timestamp pasted without a sender');
  });

  it('keeps an unknown sender-less dated line as a system line when time moves forward', async () => {
    const msgs = await parseChat('25/12/23, 18:05 - Asha: hi\n25/12/23, 18:06 - something unknown happened');
    expect(msgs).toHaveLength(2);
    expect(msgs[1].isSystemMessage).toBe(true);
  });

  it('treats an iOS group system line (hidden mark after the group name) as a system line', () => {
    const text = [
      '[15/03/24, 09:12:00] Family: ‎Messages and calls are end-to-end encrypted. No one outside of this chat can read them.',
      '[15/03/24, 09:13:00] Family: ‎Ravi added Meera',
      '[15/03/24, 09:14:00] Asha: ‎image omitted',
      '[15/03/24, 09:15:00] Asha: I added you to the sheet',
    ].join('\n');
    const { messages, groupTitle } = parseChatText(text, 'chat.txt');
    expect(messages.map((m) => m.isSystemMessage)).toEqual([true, true, false, false]);
    expect(messages[1].content).toBe('Ravi added Meera');
    expect(messages[2].isMediaOmitted).toBe(true);
    expect(groupTitle).toBe('Family');
  });
});

describe('media types', () => {
  const types = async (name: string) => (await parseChat(fixture(name))).map((m) => m.mediaType);

  it('reads the type from Android file names and prefixes', async () => {
    expect(await types('media-attached-android.txt')).toEqual([
      'photo', 'video', 'sticker', 'voice', 'voice', 'doc', null, 'doc', 'photo', 'other', 'other',
    ]);
  });

  it('reads the type from iOS attachment tags and omitted lines', async () => {
    const msgs = await parseChat(fixture('media-attached-ios.txt'));
    expect(msgs.map((m) => m.mediaType)).toEqual([
      'photo', 'video', 'sticker', 'voice', 'video', 'doc', 'doc', 'other', 'photo', null,
    ]);
    expect(msgs.every((m) => m.isMediaOmitted)).toBe(true);
  });

  it('keeps non-media placeholders as media-omitted with no type', async () => {
    const msgs = await parseChat(fixture('placeholders.txt'));
    expect(msgs.map((m) => m.mediaType)).toEqual([
      'other', 'photo', null, null, null, null, null, null, null, null, null, null, null, null, 'other', null,
    ]);
  });

  it('maps every iOS omitted word', async () => {
    const words = ['image', 'photo', 'video', 'GIF', 'sticker', 'audio', 'document', 'Contact card'];
    const text = words.map((w, i) => `25/12/23, 18:0${i} - Asha: ${w} omitted`).join('\n');
    const msgs = await parseChat(text);
    expect(msgs.map((m) => m.mediaType)).toEqual(['photo', 'photo', 'video', 'video', 'sticker', 'voice', 'doc', null]);
  });

  it('keeps the caption of a photo or file and drops the marker, on both phones', async () => {
    const android = [
      '15/03/24, 09:12 - Asha: IMG-20240315-WA0001.jpg (file attached)', 'Look at this sunset',
      '15/03/24, 09:13 - Ravi: <Media omitted>', 'two', 'lines',
      '15/03/24, 09:14 - Ravi: Report final.pdf (file attached)', 'please read',
    ].join('\n');
    const ios = [
      '[15/03/24, 09:12:00] Asha: Look at this sunset \u200e<attached: 00000012-PHOTO-2024-03-15-09-12-00.jpg>',
      '[15/03/24, 09:13:00] Ravi: Goa: day one \u200evideo omitted',
    ].join('\n');
    const seen = async (text: string) => (await parseChat(text)).map((m) => [m.sender, m.content, m.mediaType, m.isMediaOmitted]);
    expect(await seen(android)).toEqual([
      ['Asha', 'Look at this sunset', 'photo', false], ['Ravi', 'two\nlines', 'other', false], ['Ravi', 'please read', 'doc', false],
    ]);
    expect(await seen(ios)).toEqual([['Asha', 'Look at this sunset', 'photo', false], ['Ravi', 'Goa: day one', 'video', false]]);
  });

  it('does not read a repeated iPhone caption as part of the name', async () => {
    const line = (i: number) => `[15/03/24, 09:1${i}:00] Ravi: Look at this sunset \u200e<attached: 0000001${i}-PHOTO-2024-03-15-09-1${i}-00.jpg>`;
    const msgs = await parseChat([0, 1, 2].map(line).join('\n'));
    expect(new Set(msgs.map((m) => m.sender))).toEqual(new Set(['Ravi']));
  });

  it('gives plain text no media type', async () => {
    const msgs = await parseChat(ANDROID_24H);
    expect(msgs.map((m) => m.mediaType)).toEqual([null, null, 'other', null, null]);
  });
});

describe('mentions', () => {
  const mentionsOf = async () => (await parseChat(fixture('mentions-android.txt'))).map((m) => [...m.mentions]);

  it('reads isolated names, phone numbers, plain @names and numbers with spaces', async () => {
    const all = await mentionsOf();
    expect(all[0]).toEqual(['Ravi Kumar', '919876543210']);
    expect(all[1]).toEqual(['Ravi hi there']);
    expect(all[5]).toEqual([]);
  });

  it('skips emails and finds mentions on continuation lines', async () => {
    const all = await mentionsOf();
    expect(all[2]).toEqual([]);
    expect(all[3]).toEqual(['Meera']);
    expect(all[4]).toEqual(['+91 98765 43210']);
  });

  it('shares one frozen empty array when there is no mention, and never scans system lines', async () => {
    const msgs = await parseChat(fixture('mentions-android.txt'));
    expect(msgs[2].mentions).toBe(NO_MENTIONS);
    expect(msgs[5].mentions).toBe(NO_MENTIONS);
    expect(msgs[6].mentions).toBe(NO_MENTIONS);
    expect(Object.isFrozen(NO_MENTIONS)).toBe(true);
    const system = await parseChat('25/12/23, 18:00 - Asha: hi\n25/12/23, 18:01 - Asha added @Ravi');
    expect(system[1].isSystemMessage).toBe(true);
    expect(system[1].mentions).toBe(NO_MENTIONS);
  });

  it('does not scan the sender name and ignores hidden marks before the message', async () => {
    const msgs = await parseChat('[25/12/23, 18:00:00] ‎@Asha: ‎hello @⁨Ravi⁩');
    expect(msgs[0].sender).toBe('@Asha');
    expect([...msgs[0].mentions]).toEqual(['Ravi']);
  });

  it('counts a mention at the start of a message', async () => {
    const msgs = await parseChat('25/12/23, 18:00 - Asha: @⁨Meera⁩ come');
    expect([...msgs[0].mentions]).toEqual(['Meera']);
  });
});

describe('date order', () => {
  const run = (lines: string[], dateOrder?: 'dmy' | 'mdy') => parseChatText(lines.join('\n'), 'chat.txt', undefined, { dateOrder });

  it('detects day-first from a first number over 12', () => {
    const r = run(['13/01/24, 10:00 - Asha: a', '02/03/24, 10:00 - Asha: b']);
    expect([r.dateOrder, r.dateOrderSource]).toEqual(['dmy', 'detected']);
    expect(r.messages[1].timestamp).toEqual(new Date(2024, 2, 2, 10, 0));
  });

  it('detects month-first from a second number over 12', () => {
    const r = run(['01/13/24, 10:00 - Asha: a', '02/03/24, 10:00 - Asha: b']);
    expect([r.dateOrder, r.dateOrderSource]).toEqual(['mdy', 'detected']);
    expect(r.messages[1].timestamp).toEqual(new Date(2024, 1, 3, 10, 0));
  });

  it('prefers day-first when both sides have a number over 12', () => {
    const r = run(['13/01/24, 10:00 - Asha: a', '01/13/24, 10:00 - Asha: b', '02/03/24, 10:00 - Asha: c']);
    expect([r.dateOrder, r.dateOrderSource]).toEqual(['dmy', 'detected']);
  });

  it('assumes day-first when every date is ambiguous', () => {
    const r = parseChatText(fixture('ambiguous-dates.txt'), 'chat.txt');
    expect([r.dateOrder, r.dateOrderSource]).toEqual(['dmy', 'assumed']);
    expect(r.messages[0].timestamp).toEqual(new Date(2024, 1, 1, 9, 0));
  });

  it('needs no order when every header is year-first', () => {
    const r = parseChatText(fixture('iso-24h.txt'), 'chat.txt');
    expect([r.dateOrder, r.dateOrderSource]).toEqual(['dmy', 'not-needed']);
  });

  it('swaps an ambiguous file when month-first is chosen', () => {
    const r = parseChatText(fixture('ambiguous-dates.txt'), 'chat.txt', undefined, { dateOrder: 'mdy' });
    expect([r.dateOrder, r.dateOrderSource]).toEqual(['mdy', 'chosen']);
    expect(r.messages[0].timestamp).toEqual(new Date(2024, 0, 2, 9, 0));
  });

  it('still reads a line whose first number is over 12 day-first when month-first is chosen', () => {
    const r = run(['13/01/24, 10:00 - Asha: a', '02/03/24, 10:00 - Asha: b'], 'mdy');
    expect([r.dateOrder, r.dateOrderSource]).toEqual(['mdy', 'chosen']);
    expect(r.messages[0].timestamp).toEqual(new Date(2024, 0, 13, 10, 0));
    expect(r.messages[1].timestamp).toEqual(new Date(2024, 1, 3, 10, 0));
  });
});

describe('parseChatText', () => {
  it('throws not-chat when no line has a date', () => {
    expect(() => parseChatText('hello world\nthis is not a chat', 'x.txt')).toThrow(ChatFileError);
    expect(() => parseChatText('hello world', 'x.txt')).toThrow(expect.objectContaining({ code: 'not-chat' }));
  });

  it('reads the title from the file name first', () => {
    const text = '25/12/23, 18:06 - Asha changed the subject from "A" to "B"\n25/12/23, 18:07 - Asha: hi';
    expect(parseChatText(text, 'WhatsApp Chat with Office Gang.zip').groupTitle).toBe('Office Gang');
    expect(parseChatText(text, 'chat.txt').groupTitle).toBe('B');
  });

  it('still finds the rename line when it falls before the newest 100,000 messages', () => {
    const lines = ['25/12/23, 18:06 - Asha changed the group name to "Old Gang"'];
    for (let i = 0; i < 100_001; i++) lines.push('26/12/23, 18:06 - Asha: hi');
    const { messages, groupTitle, totalFound } = parseChatText(lines.join('\n'), 'chat.txt');
    expect(totalFound).toBe(100_002);
    expect(messages).toHaveLength(100_000);
    expect(messages.some((m) => m.isSystemMessage)).toBe(false);
    expect(groupTitle).toBe('Old Gang');
  });

  it('reports a message count before it reaches 100%', () => {
    const lines = Array.from({ length: 5000 }, (_, i) => `25/12/23, 18:05 - Asha: msg ${i}`);
    const seen: Array<{ pct: number; count: number }> = [];
    parseChatText(lines.join('\n'), 'chat.txt', (p) => seen.push(p));
    expect(seen[seen.length - 1]).toEqual({ pct: 100, count: 5000 });
    expect(seen.some((p) => p.pct < 100 && p.count > 0)).toBe(true);
    const pcts = seen.map((p) => p.pct);
    expect(pcts).toEqual([...pcts].sort((a, b) => a - b));
  });

  it('never moves the count backwards, never exceeds the cap, and ends on the kept count', () => {
    const lines = Array.from({ length: 120_000 }, (_, i) => `25/12/23, 18:05 - Asha: msg ${i}`);
    const seen: Array<{ pct: number; count: number }> = [];
    const { messages } = parseChatText(lines.join('\n'), 'chat.txt', (p) => seen.push(p));
    for (let i = 1; i < seen.length; i++) {
      expect(seen[i].pct).toBeGreaterThanOrEqual(seen[i - 1].pct);
      expect(seen[i].count).toBeGreaterThanOrEqual(seen[i - 1].count);
    }
    expect(Math.max(...seen.map((p) => p.count))).toBe(100_000);
    expect(seen[seen.length - 1]).toEqual({ pct: 100, count: messages.length });
    expect(messages).toHaveLength(100_000);
  });
});
