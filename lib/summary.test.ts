import { describe, expect, it } from 'vitest';
import { parseChatText } from './parse';
import { summarize } from './summary';
import type { ChatMessage, ParsedChat } from './types';

const msg = (sender: string, over: Partial<ChatMessage> = {}): ChatMessage =>
  ({ sender, isSystemMessage: false, isMediaOmitted: false, containsLink: false, ...over }) as ChatMessage;

const chat = (messages: ChatMessage[], totalFound = messages.length): ParsedChat => ({
  messages,
  groupTitle: 'g',
  totalFound,
  dateOrder: 'dmy',
  dateOrderSource: 'detected',
});

describe('summarize', () => {
  it('counts messages, members, media and system lines', () => {
    const report = summarize(
      chat([
        msg('A'),
        msg('A', { isMediaOmitted: true }),
        msg('B'),
        msg('', { isSystemMessage: true }),
        msg('', { isSystemMessage: true }),
      ]),
    );
    expect(report).toMatchObject({ messages: 3, members: 2, media: 1, systemLines: 2, olderSkipped: 0 });
  });

  it('counts a photo with a caption as media', () => {
    expect(summarize(chat([msg('A', { mediaType: 'photo' }), msg('A', { isMediaOmitted: true, mediaType: 'photo' }), msg('B')])).media).toBe(2);
  });

  it('does not count system senders as members', () => {
    expect(summarize(chat([msg('A'), msg('Ghost', { isSystemMessage: true })])).members).toBe(1);
  });

  it('reports older messages beyond the cap', () => {
    expect(summarize(chat([msg('A')], 100_001)).olderSkipped).toBe(100_000);
  });

  it('carries the date order through', () => {
    const report = summarize({ ...chat([]), dateOrder: 'mdy', dateOrderSource: 'chosen' });
    expect(report).toMatchObject({ dateOrder: 'mdy', dateOrderSource: 'chosen', messages: 0, members: 0 });
  });

  it('holds no names', () => {
    expect(JSON.stringify(summarize(chat([msg('Priya Sharma')])))).not.toContain('Priya');
  });

  it('caps a real parse at 1,00,000 messages and reports the rest as skipped', () => {
    const lines = Array.from({ length: 100_005 }, (_, i) => `01/01/24, 10:00 - ${i % 2 ? 'A' : 'B'}: m${i}`);
    const report = summarize(parseChatText(lines.join('\n'), 'chat.txt'));
    expect(report.messages + report.systemLines).toBe(100_000);
    expect(report.olderSkipped).toBe(5);
  });
});
