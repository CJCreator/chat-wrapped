import { describe, expect, it } from 'vitest';
import { computeAwards, conversationKills, ghostScores, mentionCounts } from './awards';
import { computeStats } from './stats';
import type { ChatMessage, MediaType } from './types';

const H = 3_600_000;
const MIN = 60_000;
const DAY = 24 * H;
const BASE = new Date(2026, 2, 1, 9, 0).getTime();

interface Extra { mediaType?: MediaType; mentions?: string[]; system?: boolean }

let seq = 0;
function msg(sender: string, atMs: number, content = 'hello', extra: Extra = {}): ChatMessage {
  return {
    id: String(seq++),
    timestamp: new Date(atMs),
    sender,
    content,
    isSystemMessage: extra.system ?? false,
    isMediaOmitted: extra.mediaType !== undefined,
    containsLink: /https?:\/\//.test(content),
    mediaType: extra.mediaType ?? null,
    mentions: extra.mentions ?? [],
  };
}

const sorted = (msgs: ChatMessage[]) => [...msgs].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
const countBy = (msgs: ChatMessage[]) =>
  msgs.reduce<Record<string, number>>((acc, m) => ({ ...acc, [m.sender]: (acc[m.sender] ?? 0) + 1 }), {});

/** Each burst: G speaks, then A and B send two messages each. Bursts are 3 days apart and G never replies. */
function ghostChat(bursts: number, others: string[] = ['A', 'B']): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (let d = 0; d < bursts; d++) {
    const t = BASE + d * 3 * DAY;
    out.push(msg('G', t));
    others.forEach((o, i) => {
      out.push(msg(o, t + (i + 1) * 10 * MIN));
      out.push(msg(o, t + (i + 1) * 10 * MIN + 5 * MIN));
    });
  }
  return out;
}

function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('ghostScores', () => {
  it('scores 0 for a member who replies within an hour', () => {
    const msgs: ChatMessage[] = [];
    for (let d = 0; d < 10; d++) {
      const t = BASE + d * 3 * DAY;
      msgs.push(msg('X', t), msg('Y', t + 5 * MIN), msg('X', t + 15 * MIN), msg('Y', t + 20 * MIN), msg('X', t + 25 * MIN));
    }
    const scores = ghostScores(msgs);
    expect(scores.X.ignored).toBe(0);
    expect(scores.X.chances).toBeGreaterThan(0);
  });

  it('scores high for a member silent for days after each burst, and skips the final 24 hours', () => {
    const scores = ghostScores(ghostChat(10));
    // 10 bursts x 4 replies, minus the last burst which sits inside the final 24 hours
    expect(scores.G).toEqual({ ignored: 36, chances: 36 });
  });

  it('never crowns someone with fewer than 10 own messages', () => {
    const msgs = ghostChat(9);
    expect(ghostScores(msgs).G.chances).toBeGreaterThanOrEqual(30);
    expect(computeAwards(msgs, countBy(msgs)).ghost).toBeNull();
  });

  it('crowns the ghost with the rounded percentage', () => {
    const msgs = ghostChat(10);
    expect(computeAwards(msgs, countBy(msgs)).ghost).toEqual({ sender: 'G', ignoredPct: 100, ignored: 36, chances: 36 });
  });

  it('gives null in a 2-person chat', () => {
    const msgs = ghostChat(10, ['A']);
    expect(computeAwards(msgs, countBy(msgs)).ghost).toBeNull();
  });

  /** Burst i: ghosts[i] speaks, then Q sends 5 messages. Bursts are 3 days apart and no ghost ever replies. */
  function alternatingBursts(ghosts: string[]): ChatMessage[] {
    const out: ChatMessage[] = [];
    ghosts.forEach((g, d) => {
      const t = BASE + d * 3 * DAY;
      out.push(msg(g, t));
      for (let i = 1; i <= 5; i++) out.push(msg('Q', t + i * MIN));
    });
    return out;
  }

  it('breaks a percentage tie by more chances, then alphabetically', () => {
    // Zed speaks first, so Amy's message counts as one more chance for him in every burst
    const bursts: ChatMessage[] = [];
    for (let d = 0; d < 10; d++) {
      const t = BASE + d * 3 * DAY;
      bursts.push(msg('Zed', t), msg('Amy', t + MIN));
      for (let i = 2; i <= 6; i++) bursts.push(msg('Q', t + i * MIN));
    }
    const scores = ghostScores(bursts);
    expect(scores.Zed.chances).toBeGreaterThan(scores.Amy.chances);
    expect(scores.Zed.ignored).toBe(scores.Zed.chances);
    expect(scores.Amy.ignored).toBe(scores.Amy.chances);
    expect(computeAwards(bursts, countBy(bursts)).ghost?.sender).toBe('Zed');

    // Same chances and same percentage: the alphabetically first name wins
    const even = alternatingBursts(Array.from({ length: 21 }, (_, i) => (i % 2 === 0 ? 'Zed' : 'Amy')));
    const evenScores = ghostScores(even);
    expect(evenScores.Zed).toEqual({ ignored: 50, chances: 50 });
    expect(evenScores.Amy).toEqual({ ignored: 50, chances: 50 });
    expect(computeAwards(even, countBy(even)).ghost?.sender).toBe('Amy');
  });

  it('agrees with a brute-force reference on 300 random messages', () => {
    const rnd = seededRandom(7);
    const people = ['Ann', 'Bo', 'Cy', 'Di'];
    let at = BASE;
    const msgs: ChatMessage[] = [];
    for (let i = 0; i < 300; i++) {
      at += Math.floor(rnd() * 20 * H) + (rnd() < 0.3 ? 0 : MIN);
      msgs.push(msg(people[Math.floor(rnd() * people.length)], at));
    }
    const t = msgs.map((m) => m.timestamp.getTime());
    const last = t[t.length - 1];
    const expected: Record<string, { ignored: number; chances: number }> = {};
    for (const who of people) {
      let chances = 0;
      let ignored = 0;
      for (let i = 0; i < msgs.length; i++) {
        if (msgs[i].sender === who || t[i] > last - DAY) continue;
        let prev = -1;
        for (let j = i - 1; j >= 0; j--) if (msgs[j].sender === who) { prev = j; break; }
        if (prev < 0 || t[i] - t[prev] > DAY) continue;
        chances++;
        let replied = false;
        for (let j = i + 1; j < msgs.length && t[j] - t[i] <= DAY; j++) if (msgs[j].sender === who) { replied = true; break; }
        if (!replied) ignored++;
      }
      expected[who] = { ignored, chances };
    }
    const actual = ghostScores(msgs);
    for (const who of people) expect(actual[who]).toEqual(expected[who]);
  });
});

describe('conversationKills', () => {
  /** K speaks, 7 h of silence, O speaks, then K again 10 minutes later. Ends with one more K message. */
  function killerChat(cycles: number): ChatMessage[] {
    const out: ChatMessage[] = [];
    let t = BASE;
    for (let i = 0; i < cycles; i++) {
      out.push(msg('K', t), msg('O', t + 7 * H));
      t += 7 * H + 10 * MIN;
    }
    out.push(msg('K', t));
    return out;
  }

  it('hides the award at 19 kills and shows it at 20; the last message never counts', () => {
    const nineteen = killerChat(19);
    expect(conversationKills(nineteen)).toEqual({ K: 19 });
    expect(computeAwards(nineteen, countBy(nineteen)).killer).toBeNull();

    const twenty = killerChat(20);
    expect(computeAwards(twenty, countBy(twenty)).killer).toEqual({ sender: 'K', count: 20 });
  });

  it('breaks a tie alphabetically', () => {
    const msgs: ChatMessage[] = [];
    let t = BASE;
    for (const who of ['Zed', 'Amy']) {
      for (let i = 0; i < 20; i++) {
        msgs.push(msg(who, t), msg('O', t + 7 * H));
        t += 7 * H + 10 * MIN;
      }
    }
    msgs.push(msg('O', t));
    expect(conversationKills(msgs)).toMatchObject({ Zed: 20, Amy: 20 });
    expect(computeAwards(msgs, countBy(msgs)).killer).toEqual({ sender: 'Amy', count: 20 });
  });

  it('needs at least 10 own messages', () => {
    const msgs = killerChat(20);
    expect(computeAwards(msgs, { K: 9, O: 20 }).killer).toBeNull();
  });
});

describe('mentionCounts', () => {
  const FSI = '⁨';
  const senders = ['Arjun Mehta', 'Priya Sharma', 'Priya Nair', '+91 98765 43210', 'Sam Lee'];
  const at = (i: number) => BASE + i * MIN;
  const run = (from: string, mentions: string[]) => mentionCounts([...senders.map((s, i) => msg(s, at(i))), msg(from, at(10), 'x', { mentions })]);

  it('resolves an exact name, even with isolate marks and a leading tilde', () => {
    expect(run('Sam Lee', ['Arjun Mehta'])).toEqual({ 'Arjun Mehta': 1 });
    expect(run('Sam Lee', [`~${FSI}Arjun Mehta${FSI}`])).toEqual({ 'Arjun Mehta': 1 });
  });

  it('resolves a phone number by its last 10 digits', () => {
    expect(run('Sam Lee', ['919876543210'])).toEqual({ '+91 98765 43210': 1 });
    expect(run('Sam Lee', ['+91 98765 43210'])).toEqual({ '+91 98765 43210': 1 });
  });

  it('resolves a unique first word and a multi-word token by prefix', () => {
    expect(run('Priya Nair', ['Arjun'])).toEqual({ 'Arjun Mehta': 1 });
    expect(run('Arjun Mehta', ['Sam Lee tomorrow'])).toEqual({ 'Sam Lee': 1 });
    expect(run('Arjun Mehta', ['Sam please'])).toEqual({ 'Sam Lee': 1 });
  });

  it('drops ambiguous first words, non-members, honorifics and phone numbers nobody has', () => {
    expect(run('Sam Lee', ['Priya'])).toEqual({});
    expect(run('Sam Lee', ['Zorro'])).toEqual({});
    expect(run('Sam Lee', ['bhai'])).toEqual({});
    expect(run('Sam Lee', ['919999999999'])).toEqual({});
  });

  it('drops self-mentions and counts a member once per message', () => {
    expect(run('Arjun Mehta', ['Arjun'])).toEqual({});
    expect(run('Priya Nair', ['Sam', 'Sam Lee', '~Sam Lee'])).toEqual({ 'Sam Lee': 1 });
  });
});

describe('media, links and ties', () => {
  it('reports every media type, zeros included, once the winner has 5', () => {
    const msgs: ChatMessage[] = [];
    (['photo', 'photo', 'photo', 'sticker', 'voice'] as MediaType[]).forEach((mediaType, i) =>
      msgs.push(msg('Mia', BASE + i * MIN, '<Media omitted>', { mediaType })),
    );
    msgs.push(msg('Noa', BASE + 9 * MIN, 'hi'));
    const award = computeAwards(sorted(msgs), countBy(msgs)).mediaHoarder;
    expect(award).toEqual({
      sender: 'Mia',
      count: 5,
      byType: { photo: 3, video: 0, sticker: 1, voice: 1, doc: 0, other: 0 },
    });
  });

  it('hides media at 4 and links at 2 URLs', () => {
    const msgs = [
      ...[0, 1, 2, 3].map((i) => msg('Mia', BASE + i * MIN, 'x', { mediaType: 'photo' })),
      msg('Noa', BASE + 9 * MIN, 'https://a.com and https://b.com'),
    ];
    const awards = computeAwards(msgs, countBy(msgs));
    expect(awards.mediaHoarder).toBeNull();
    expect(awards.linkDropper).toBeNull();
  });

  it('counts every URL in a message', () => {
    const msgs = [msg('Noa', BASE, 'https://a.com https://b.com www.c.com'), msg('Mia', BASE + MIN, 'ok')];
    expect(computeAwards(msgs, countBy(msgs)).linkDropper).toEqual({ sender: 'Noa', count: 3 });
  });

  it('breaks ties alphabetically', () => {
    const msgs: ChatMessage[] = [];
    for (const who of ['Zed', 'Amy']) {
      for (let i = 0; i < 5; i++) msgs.push(msg(who, BASE + msgs.length * MIN, 'https://x.com', { mediaType: 'photo' }));
    }
    const awards = computeAwards(msgs, countBy(msgs));
    expect(awards.mediaHoarder?.sender).toBe('Amy');
    expect(awards.linkDropper?.sender).toBe('Amy');
  });

  it('lets members with under 10 messages win counts but hides mentions below 3 members', () => {
    const msgs = [
      ...[0, 1, 2, 3, 4].map((i) => msg('Mia', BASE + i * MIN, 'x', { mediaType: 'video' })),
      msg('Noa', BASE + 9 * MIN, 'hey @Mia', { mentions: ['Mia'] }),
      msg('Noa', BASE + 10 * MIN, 'hey @Mia', { mentions: ['Mia'] }),
      msg('Noa', BASE + 11 * MIN, 'hey @Mia', { mentions: ['Mia'] }),
    ];
    const awards = computeAwards(msgs, countBy(msgs));
    expect(awards.mediaHoarder?.sender).toBe('Mia');
    expect(awards.mostMentioned).toBeNull();
  });

  it('crowns Most Mentioned from 3 members and 3 mentions', () => {
    const msgs = [
      msg('Cat', BASE, 'hi'),
      msg('Mia', BASE + MIN, 'hi'),
      ...[2, 3, 4].map((i) => msg('Noa', BASE + i * MIN, 'hey @Mia', { mentions: ['Mia'] })),
    ];
    expect(computeAwards(msgs, countBy(msgs)).mostMentioned).toEqual({ sender: 'Mia', count: 3 });
  });

  it('breaks a Most Mentioned tie alphabetically', () => {
    const msgs = [
      msg('Cat', BASE, 'hi'),
      msg('Zed', BASE + MIN, 'hi'),
      msg('Amy', BASE + 2 * MIN, 'hi'),
      ...[3, 4, 5].map((i) => msg('Cat', BASE + i * MIN, 'hey', { mentions: ['Zed'] })),
      ...[6, 7, 8].map((i) => msg('Cat', BASE + i * MIN, 'hey', { mentions: ['Amy'] })),
    ];
    expect(computeAwards(msgs, countBy(msgs)).mostMentioned).toEqual({ sender: 'Amy', count: 3 });
  });
});

describe('empty input', () => {
  const none = { ghost: null, killer: null, mediaHoarder: null, linkDropper: null, mostMentioned: null };

  it('returns all-null awards for an empty message list', () => {
    expect(computeAwards([], {})).toEqual(none);
  });

  it('returns all-null awards for an empty range', () => {
    expect(computeStats([], 'latest-year').awards).toEqual(none);
    expect(computeStats([], 'all-time').awards).toEqual(none);
  });
});

describe('range', () => {
  it('drops an old winner once the range is the latest year', () => {
    const msgs: ChatMessage[] = [];
    for (let i = 0; i < 10; i++) msgs.push(msg('Old', new Date(2024, 0, 1 + i).getTime(), '<Media omitted>', { mediaType: 'photo' }));
    for (let i = 0; i < 5; i++) msgs.push(msg('New', new Date(2026, 2, 1 + i).getTime(), '<Media omitted>', { mediaType: 'photo' }));
    msgs.push(msg('Old', new Date(2026, 2, 10).getTime(), 'hi'));

    expect(computeStats(msgs, 'all-time').awards.mediaHoarder?.sender).toBe('Old');
    expect(computeStats(msgs, 'latest-year').awards.mediaHoarder?.sender).toBe('New');
  });
});
