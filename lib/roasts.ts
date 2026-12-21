export type AwardKey = 'ghost' | 'killer' | 'media' | 'links' | 'mentions';

export const AWARD_TITLES: Record<AwardKey, string> = {
  ghost: 'The Ghost 👻',
  killer: 'Conversation Killer 💤',
  media: 'Media Hoarder 📸',
  links: 'Link Dropper 🔗',
  mentions: 'Most Mentioned 📣',
};

/** Lines never name anyone and never use a pronoun, so they read the same with "Member 3". */
export const ROASTS: Record<AwardKey, readonly string[]> = {
  ghost: [
    'Present. Silent. Mysterious.',
    'Replies are coming. Any day now.',
    'Here in spirit, mostly.',
    'Keeps the group guessing, one unanswered message at a time.',
  ],
  killer: [
    'Says one thing and the chat takes a long nap.',
    'Has the last word, then hours of peace and quiet.',
    'Not a killer, just a very effective full stop.',
    'Their goodnight texts really mean goodnight.',
  ],
  media: [
    'Why type a sentence when a sticker will do?',
    'Phone storage: full. Regrets: none.',
    'Single-handedly keeping the gallery busy.',
  ],
  links: [
    'Drops a link, walks away. Homework for everyone.',
    "The group's unofficial newsletter.",
    'Opens tabs so nobody else has to.',
  ],
  mentions: [
    "The group's favourite search term.",
    'When in doubt, tag this one.',
    'Gets summoned more than the group admin.',
  ],
};

export const DUO_CAPTIONS: { pair: readonly string[]; twoPerson: string } = {
  pair: [
    'Basically a group chat inside the group chat.',
    'The rest of the group is just the audience.',
    "The chat's most reliable double act.",
  ],
  twoPerson: 'Just the two of you. Obviously.',
};

/** Same seed, same line, so the preview and the exported PNG always match. Nothing is random. */
export function pickLine(lines: readonly string[], seed: number): string {
  const n = lines.length;
  return lines[((Math.trunc(seed) % n) + n) % n];
}
