import { describe, expect, it } from 'vitest';
import { personalStats } from './personal';
import type { ChatMessage } from './types';

let n = 0;
const msg = (
  sender: string, y: number, mo: number, d: number, h: number, min: number, content: string, media = false,
): ChatMessage => ({
  id: `m${n++}`,
  timestamp: new Date(y, mo - 1, d, h, min),
  sender,
  content,
  isSystemMessage: false,
  isMediaOmitted: media,
  containsLink: false,
  mediaType: null,
  mentions: [],
});

describe('personalStats', () => {
  it('returns null for an id outside the roster', () => {
    const file = [msg('Asha', 2026, 3, 1, 9, 0, 'hello')];
    expect(personalStats(file, 'all-time', 1)).toBeNull();
    expect(personalStats(file, 'all-time', -1)).toBeNull();
  });

  it('gives different numbers for latest-year and all-time', () => {
    const file = [
      msg('Asha', 2024, 1, 5, 9, 0, 'pizza pizza pizza'),
      msg('Asha', 2024, 1, 6, 9, 0, 'pizza night'),
      msg('Ben', 2026, 3, 1, 9, 0, 'hello there'),
      msg('Asha', 2026, 3, 1, 9, 10, 'coffee coffee'),
    ];
    const all = personalStats(file, 'all-time', 0)!;
    const year = personalStats(file, 'latest-year', 0)!;
    expect(all.messages).toBe(3);
    expect(all.sharePct).toBe(75);
    expect(all.topWord).toEqual({ word: 'pizza', count: 4 });
    expect(year.messages).toBe(1);
    expect(year.sharePct).toBe(50);
    expect(year.topWord).toEqual({ word: 'coffee', count: 2 });
    expect(year.of).toBe(2);
  });

  it('has no median reply with fewer than 3 replies, and the median with 3', () => {
    const ben = (h: number, min: number) => msg('Ben', 2026, 3, 1, h, min, 'ping');
    const asha = (h: number, min: number) => msg('Asha', 2026, 3, 1, h, min, 'pong');
    const two = [ben(10, 0), asha(10, 5), ben(11, 0), asha(11, 10)];
    expect(personalStats(two, 'all-time', 1)!.medianReplySeconds).toBeNull();
    const three = [...two, ben(12, 0), asha(12, 3)];
    expect(personalStats(three, 'all-time', 1)!.medianReplySeconds).toBe(300);
  });

  it('ignores reply gaps under 2 minutes and over 12 hours, and counts starters after 6 hours', () => {
    const file = [
      msg('Ben', 2026, 3, 1, 8, 0, 'one'),
      msg('Asha', 2026, 3, 1, 8, 1, 'too quick'),
      msg('Ben', 2026, 3, 1, 8, 30, 'two'),
      msg('Asha', 2026, 3, 2, 8, 31, 'a day later'),
      msg('Asha', 2026, 3, 2, 8, 32, 'again'),
    ];
    const asha = personalStats(file, 'all-time', 1)!;
    expect(asha.chatsStarted).toBe(1);
    expect(asha.medianReplySeconds).toBeNull();
  });

  it('reports a member with no messages in the range', () => {
    const file = [
      msg('Cy', 2024, 1, 1, 9, 0, 'old'),
      msg('Asha', 2026, 3, 1, 9, 0, 'new'),
    ];
    expect(personalStats(file, 'latest-year', 1)!.messages).toBe(1);
    expect(personalStats(file, 'latest-year', 0)).toEqual({
      id: 0, name: 'Cy', messages: 0, sharePct: 0, rank: 0, of: 1, medianReplySeconds: null, chatsStarted: 0,
      peakHour: null, favouriteEmoji: null, topWord: null, longestMessageLength: null,
    });
  });

  it('ranks ties alphabetically', () => {
    const file = [
      msg('Zed', 2026, 3, 1, 9, 0, 'a1'), msg('Zed', 2026, 3, 1, 9, 1, 'a2'), msg('Zed', 2026, 3, 1, 9, 2, 'a3'),
      msg('Bo', 2026, 3, 1, 10, 0, 'b1'), msg('Bo', 2026, 3, 1, 10, 1, 'b2'),
      msg('Amy', 2026, 3, 1, 11, 0, 'c1'), msg('Amy', 2026, 3, 1, 11, 1, 'c2'),
    ];
    expect(personalStats(file, 'all-time', 0)!.rank).toBe(1);
    expect(personalStats(file, 'all-time', 2)!.rank).toBe(2);
    expect(personalStats(file, 'all-time', 1)!.rank).toBe(3);
    expect(personalStats(file, 'all-time', 1)!.of).toBe(3);
  });

  it('handles an emoji-only member and skips media', () => {
    const file = [
      msg('Asha', 2026, 3, 1, 21, 0, '😂😂🔥'),
      msg('Asha', 2026, 3, 1, 21, 5, '<Media omitted>', true),
      msg('Asha', 2026, 3, 1, 22, 0, '😂'),
    ];
    const p = personalStats(file, 'all-time', 0)!;
    expect(p.messages).toBe(3);
    expect(p.favouriteEmoji).toEqual({ emoji: '😂', count: 3 });
    expect(p.topWord).toBeNull();
    expect(p.longestMessageLength).toBe(3);
    expect(p.peakHour).toBe(21);
  });

  it('measures the longest message in graphemes, not code units', () => {
    const file = [
      msg('Asha', 2026, 3, 1, 9, 0, '👨‍👩‍👧‍👦👨‍👩‍👧‍👦'),
      msg('Asha', 2026, 3, 1, 9, 1, 'abcdefgh'),
    ];
    expect(personalStats(file, 'all-time', 0)!.longestMessageLength).toBe(8);
  });
});
