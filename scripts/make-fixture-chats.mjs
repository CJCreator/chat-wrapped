// Writes three synthetic WhatsApp exports to fixtures/chats/ for browser and parser tests.
// Deterministic: seeded PRNG (mulberry32, seed 2026). Node built-ins only. All names and numbers are invented.
//
// Chats are built from conversations: a burst of messages seconds to a few minutes apart, then a gap of hours.
// That is what the Duo, Ghost and Killer rules in lib/duo.ts and lib/awards.ts need, so each planted winner
// wins by a wide margin in both "latest-year" and "all-time". After writing the files this script runs
// fixtures/chats/chats.test.ts in update mode, which fills the `measured` block of expected.json from the
// real parser and stats code.
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'fixtures', 'chats');
const NNBSP = ' ';
const LRM = '‎';
const FSI = '⁨';
const PDI = '⁩';
const LINK = 'https://example.com/';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);
const pick = (xs) => xs[Math.floor(rand() * xs.length)];
const pad = (n) => String(n).padStart(2, '0');
const utc = (y, m, d) => Date.UTC(y, m - 1, d);
const monthKey = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

const PRIYA = 'Priyadarshini Venkataraghavan';
const PHONE = '+91 98765 00001';
const BASE_WEIGHT = { [PRIYA]: 1.2, [PHONE]: 1, Aarav: 1, Ananya: 1, Kavya: 1, Rohan: 1, Vikram: 0.9, Meera: 1, Tanvi: 1 };
const PHRASES = [
  'Morning everyone', 'ok will check tonight', 'bhai kal chal scene hai', 'toh kya plan hai', 'acha theek hai',
  'hmm let me see', 'mujhe bhi chahiye', 'ye scene toh mast hai', 'done, sent the money', 'who is free this weekend',
  'lunch kahan karna hai', 'haan haan bilkul', 'kal milte hain', 'photo kal bhejta hu', 'bahut busy hu aaj',
  'Thik hai, thanks', 'ghar pe kaun hai abhi', 'this is so true', 'chai pe milte hain?', 'aaj bahut garmi hai yaar',
];
const LAUGHS = ['hahahaha', 'lolll', 'hahaha bhai', 'lmao', 'ROFL', 'haha ok'];
const EMOJIS = ['😂', '🤣', '🙏', '🔥', '❤️', '👍', '😭', '💀', '🎉', '😅', '👀'];
const SLUGS = ['society-bill', 'trip-plan', 'cricket-score', 'recipe', 'flat-rent', 'news-story', 'bike-sale'];
const MEDIA_ANDROID = ['<Media omitted>', 'IMG-20250704-WA0012.jpg (file attached)', 'VID-20250814-WA0013.mp4 (file attached)',
  'PTT-20250902-WA0014.opus (file attached)', 'STK-20251010-WA0015.webp (file attached)', 'DOC-20251118-WA0016.pdf (file attached)'];
const MEDIA_IOS = ['image omitted', 'photo omitted', 'video omitted', 'GIF omitted', 'sticker omitted', 'audio omitted',
  'Report.pdf • 3 pages document omitted', '<attached: 00000012-PHOTO-2025-07-04-18-22-10.jpg>',
  '<attached: 00000013-VIDEO-2025-08-14-09-01-55.mp4>', '<attached: 00000014-GIF-2025-08-20-12-00-00.mp4>',
  '<attached: 00000015-STICKER-2025-09-02-10-10-10.webp>', '<attached: 00000016-AUDIO-2025-09-02-21-44-08.opus>',
  '<attached: 00000017-DOCUMENT-2025-10-11-12-30-00.pdf>'];

function mentionText(name) {
  if (name === PHONE) return '@919876500001';
  return /\s/.test(name) ? `@${FSI}${name}${PDI}` : `@${name}`;
}

function makeMessage(cfg, sender, isLast) {
  const mediaRate = cfg.mediaBy[sender] ?? cfg.mediaRate;
  const deleted = !isLast && sender !== cfg.ghost && rand() < 0.004;
  if (rand() < mediaRate) {
    const raw = pick(cfg.style === 'ios' ? MEDIA_IOS : MEDIA_ANDROID);
    return { text: deleted ? 'This message was deleted' : cfg.style === 'ios' ? `${LRM}${raw}` : raw, system: deleted, media: true };
  }
  const r = rand();
  let text = r < 0.1 ? `${pick(LAUGHS)} ${pick(EMOJIS)}` : r < 0.2 ? `${pick(PHRASES)} ${pick(EMOJIS)}` : pick(PHRASES);
  if (cfg.mentionTarget && rand() < cfg.mentionRate) {
    const k = rand();
    const target = k < 0.7 ? cfg.mentionTarget : k < 0.85 && cfg.mentionPhone ? PHONE : pick(cfg.members);
    if (target !== sender) text += ` ${mentionText(target)}`;
  }
  if (rand() < (sender === cfg.linkDropper ? 0.3 : 0.008)) text += ` ${LINK}${pick(SLUGS)}`;
  if (rand() < 0.02) text += `\n${pick(PHRASES)}`;
  return { text: deleted ? 'This message was deleted' : text, system: deleted, media: false };
}

function header(ms, style) {
  const d = new Date(ms);
  const y = pad(d.getUTCFullYear() % 100);
  const M = d.getUTCMonth() + 1;
  const D = d.getUTCDate();
  const H = d.getUTCHours();
  const mi = pad(d.getUTCMinutes());
  const s = pad(d.getUTCSeconds());
  if (style === 'android24') return `${pad(D)}/${pad(M)}/${y}, ${pad(H)}:${mi} - `;
  if (style === 'android12') return `${pad(D)}/${pad(M)}/${y}, ${H % 12 || 12}:${mi}${NNBSP}${H < 12 ? 'AM' : 'PM'} - `;
  return `[${M}/${D}/${y}, ${H % 12 || 12}:${mi}:${s}${NNBSP}${H < 12 ? 'AM' : 'PM'}] `;
}

function render(ev, style) {
  const body = ev.sender ? `${ev.sender}: ${ev.text}` : ev.text;
  const lrm = style === 'ios' && ev.system ? LRM : '';
  return `${header(ev.t, style)}${lrm}${body}`;
}

/** Morning slot starts 06:00-10:00, evening slot 19:00-22:00, so two conversations a day are always 6 h or more apart. */
function slotStart(dayMs, slot) {
  const [from, to] = slot === 0 ? [6, 10] : [19, 22];
  return dayMs + Math.floor((from + rand() * (to - from)) * 3600) * 1000;
}

function weightOf(cfg, name, start) {
  let w = cfg.weights[name] ?? BASE_WEIGHT[name] ?? 1;
  for (const b of cfg.boosts) if (name === b.name && start >= (b.from ?? -Infinity) && start < (b.until ?? Infinity)) w *= b.factor;
  return w;
}

function sampleWeighted(cfg, names, count, start) {
  const left = [...names];
  const chosen = [];
  while (chosen.length < count && left.length > 0) {
    const ws = left.map((n) => weightOf(cfg, n, start));
    let r = rand() * ws.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < left.length - 1 && r >= ws[i]) r -= ws[i++];
    chosen.push(left.splice(i, 1)[0]);
  }
  return chosen;
}

const gapMs = () => {
  const r = rand();
  return Math.floor((r < 0.7 ? 5 + rand() * 85 : r < 0.95 ? 90 + rand() * 150 : 240 + rand() * 300) * 1000);
};

function planConversations(cfg) {
  const convs = [];
  for (let day = cfg.from; day <= cfg.to; day += DAY) {
    if (!cfg.dayOk(new Date(day))) continue;
    for (const slot of [0, 1]) {
      const forced = cfg.forced.find(([d, s]) => d === day && s === slot);
      const chance = cfg.slotChance * (cfg.monthWeight[monthKey(day)] ?? 1);
      if (!forced && !(rand() < chance)) continue;
      const len = forced?.[2] ?? cfg.minLen + Math.floor(rand() * (cfg.maxLen - cfg.minLen + 1));
      convs.push({ start: slotStart(day, slot), len });
    }
  }
  return convs;
}

function fillConversation(cfg, conv, index, ghostState) {
  const pool = cfg.members.filter((m) => m !== cfg.ghost);
  const duoMode = cfg.duo && rand() < cfg.duoShare;
  let parts;
  if (duoMode) {
    parts = [...cfg.duo];
    const others = pool.filter((m) => !parts.includes(m));
    if (others.length > 0 && rand() < 0.3) parts.push(...sampleWeighted(cfg, others, 1, conv.start));
  } else {
    parts = sampleWeighted(cfg, pool, 3 + Math.floor(rand() * 3), conv.start);
  }

  const senders = [];
  let prev = null;
  for (let i = 0; i < conv.len; i++) {
    const stick = rand() < 0.2;
    const ws = parts.map((n) => {
      if (n === prev && !stick) return 0;
      return weightOf(cfg, n, conv.start) * (duoMode && cfg.duo.includes(n) ? 6 : 1);
    });
    let r = rand() * ws.reduce((a, b) => a + b, 0);
    let pickIdx = 0;
    while (pickIdx < parts.length - 1 && r >= ws[pickIdx]) r -= ws[pickIdx++];
    prev = parts[pickIdx];
    senders.push(prev);
  }
  // The closer sends the last message of a share of conversations; every conversation end is followed by 6 h or more.
  if (cfg.closer && rand() < cfg.closerChance) senders[conv.len - 1] = cfg.closer;
  // The ghost speaks rarely, at least 3 days apart, always early in a conversation so others reply after it.
  if (cfg.ghost && index % 9 === 4 && conv.len >= 5 && conv.start - ghostState.last >= 3 * DAY) {
    senders[1] = cfg.ghost;
    ghostState.last = conv.start;
  }

  let t = conv.start;
  return senders.map((sender, i) => {
    if (i > 0) t += gapMs();
    return { t, sender, ...makeMessage(cfg, sender, i === conv.len - 1) };
  });
}

function buildChat(cfg) {
  const convs = planConversations(cfg);
  const ghostState = { last: -Infinity };
  const events = convs.flatMap((conv, i) => fillConversation(cfg, conv, i, ghostState));
  const times = events.map((e) => e.t);

  // System lines: encryption notice, joins, adds, and one leave right after a member's last message.
  events.push({ t: times[0], sender: null, text: 'Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.', system: true });
  for (let i = 0; i < 3; i++) events.push({ t: pick(times), sender: null, text: `${pick(cfg.members)} joined using this group's invite link`, system: true });
  for (let i = 0; i < 2; i++) events.push({ t: pick(times), sender: null, text: `${pick(cfg.members)} added ${pick(cfg.members)}`, system: true });
  const last = events.filter((e) => e.sender === cfg.leaver && !e.system).sort((a, b) => b.t - a.t)[0];
  if (last) events.push({ t: last.t, sender: null, text: `${cfg.leaver} left`, system: true });

  events.sort((a, b) => a.t - b.t);
  const lines = events.map((e) => render(e, cfg.style));
  const text = `${lines.join('\n')}\n`;
  const messages = events.filter((e) => !e.system);
  const senders = [...new Set(messages.map((e) => e.sender))].sort();
  const continuationLines = (text.match(/\n/g) || []).length - lines.length;
  const expected = {
    messages: messages.length,
    members: senders.length,
    memberList: senders,
    media: messages.filter((e) => e.media).length,
    systemLines: events.length - messages.length,
    olderSkipped: 0,
    continuationLines,
    dateOrder: cfg.dateOrder,
    dateOrderSource: cfg.dateOrderSource,
    planted: cfg.planted,
  };
  return { text, expected };
}

const COMMON = { weights: {}, forced: [], monthWeight: {}, mediaBy: {}, minLen: 4, maxLen: 13, closer: null, closerChance: 0, ghost: null, boosts: [], linkDropper: null, duo: null, duoShare: 0, mentionTarget: null, mentionRate: 0, mentionPhone: false };

const CONFIGS = [
  {
    ...COMMON,
    file: 'android-24h-dmy.txt',
    style: 'android24',
    members: [PRIYA, PHONE, 'Aarav', 'Ananya', 'Kavya', 'Rohan', 'Vikram', 'Meera', 'Tanvi'],
    from: utc(2025, 11, 1),
    to: utc(2026, 12, 20),
    dayOk: () => true,
    slotChance: 0.205,
    // August 2026 is the busiest month; March 2026 keeps only two short conversations (the quietest full month).
    monthWeight: { '2026-03': 0, '2026-08': 2.2 },
    forced: [[utc(2025, 11, 1), 0], [utc(2026, 12, 20), 1], [utc(2026, 3, 9), 1, 4], [utc(2026, 3, 21), 0, 4]],
    mediaRate: 0.02,
    mediaBy: { Meera: 0.25 },
    leaver: 'Aarav',
    duo: ['Ananya', 'Kavya'],
    duoShare: 0.3,
    closer: 'Rohan',
    closerChance: 0.45,
    ghost: 'Tanvi',
    linkDropper: 'Vikram',
    mentionTarget: PRIYA,
    mentionRate: 0.04,
    mentionPhone: true,
    // Kavya talks most before the latest-year window starts (22 Dec 2025) and Ananya after it, so the busiest sender differs between ranges.
    boosts: [{ name: 'Kavya', factor: 8, until: utc(2025, 12, 22) }, { name: 'Ananya', factor: 1.15, from: utc(2025, 12, 22) }],
    dateOrder: 'dmy',
    dateOrderSource: 'detected',
    planted: {
      duo: ['Ananya', 'Kavya'],
      ghost: 'Tanvi',
      killer: 'Rohan',
      linkDropper: 'Vikram',
      mostMentioned: PRIYA,
      mediaHoarder: 'Meera',
      busiestMonth: '2026-08',
      quietestMonth: '2026-03',
    },
  },
  {
    ...COMMON,
    file: 'ios-12h-mdy.txt',
    style: 'ios',
    members: [PRIYA, 'Aarav', 'Ananya', 'Kavya', 'Rohan', 'Vikram', 'Meera'],
    from: utc(2025, 6, 1),
    to: utc(2025, 12, 28),
    dayOk: () => true,
    slotChance: 0.23,
    forced: [[utc(2025, 6, 1), 0], [utc(2025, 12, 28), 1]],
    mediaRate: 0.04,
    // Typed media: photos, stickers, voice notes, videos and documents all show in the breakdown.
    mediaBy: { Vikram: 0.3 },
    weights: { Vikram: 2 },
    leaver: 'Meera',
    duo: ['Aarav', 'Ananya'],
    duoShare: 0.35,
    mentionTarget: 'Kavya',
    mentionRate: 0.03,
    dateOrder: 'mdy',
    dateOrderSource: 'detected',
    planted: { duo: ['Aarav', 'Ananya'], mediaHoarder: 'Vikram', mostMentioned: 'Kavya' },
  },
  {
    ...COMMON,
    file: 'two-person.txt',
    style: 'android12',
    members: [PRIYA, 'Aarav'],
    from: utc(2026, 1, 1),
    to: utc(2026, 6, 12),
    // Every day is 12 or less, so no number settles the order and the app shows the selector.
    dayOk: (d) => d.getUTCDate() <= 12,
    slotChance: 0.35,
    // The last day (12 June) has day and month that differ, so switching to month-first changes the range label.
    forced: [[utc(2026, 1, 1), 0], [utc(2026, 6, 12), 1]],
    mediaRate: 0.03,
    leaver: 'Aarav',
    duo: [PRIYA, 'Aarav'],
    duoShare: 1,
    dateOrder: 'dmy',
    dateOrderSource: 'assumed',
    planted: { duo: [PRIYA, 'Aarav'], ghost: null },
  },
];

mkdirSync(OUT, { recursive: true });
const expectedAll = {};
for (const cfg of CONFIGS) {
  const { text, expected } = buildChat(cfg);
  writeFileSync(join(OUT, cfg.file), text, 'utf8');
  expectedAll[cfg.file] = expected;
  console.log(`${cfg.file}: ${expected.messages} messages, ${expected.systemLines} system lines, ${expected.members} members`);
}
writeFileSync(join(OUT, 'expected.json'), `${JSON.stringify(expectedAll, null, 2)}\n`, 'utf8');

// Fill the `measured` block from the real parser and stats code (the test file does the measuring in update mode).
const run = spawnSync('npx vitest run fixtures/chats/chats.test.ts', {
  cwd: ROOT,
  shell: true,
  stdio: 'inherit',
  env: { ...process.env, UPDATE_EXPECTED: '1' },
});
if (run.status !== 0) console.warn('Measuring step reported failures: a planted winner does not hold. See the test output above.');
