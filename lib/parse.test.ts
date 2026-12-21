import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { findGroupTitle, parseChat } from './parse';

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
