import { englishStopwords, hinglishStopwords } from './stopwords';

// Laugh spellings: hahaha, hehe, ahahah, lol, lolll, lolol, lmao, lmaooo, rofl. Each is one token, not a word.
const LAUGH_SHAPE = /^(?:(?:h+[aeiu]+){2,}h*|(?:a+h+){2,}a*|l+o+l+(?:o+l+)*|l+m+f*a+o+|r+o+f+l+)$/;
const LAUGH_FIRST = new Set(['h', 'a', 'l', 'r']);
const LAUGH_EMOJI = /[😂🤣😭💀]/gu;
const LINK = /(?:https?:\/\/|www\.)\S+/gi;
const ASCII_WORDS = /[a-z]+/g;
// "don't", "didn’t", "won't": filler, and splitting at the apostrophe would leave "don" and "didn" behind.
const NEGATIONS = /[a-z]+n['’]t(?![a-z])/g;
const ANY_WORDS = /[\p{L}\p{M}]+/gu;
// True when a message has a non-ASCII character that could be part of a word (accents, Devanagari, CJK and so on).
// Emoji, arrows and other symbols do not count, so emoji messages still take the fast ASCII path.
const NON_ASCII_LETTER = /[\u00aa-\u1fff\u2c00-\ud83b\ud83f-\udbff\ue000-\ufdff\ufe70-\uffef]/;
const LETTER_RUN = /(.)\1\1/;
const LETTER_RUNS = /(.)\1{2,}/g;
// A grapheme is an emoji when it looks pictographic (or is a flag or keycap) AND is shown as an emoji.
// This keeps flags, keycaps and ZWJ sequences whole, and ignores plain-text symbols such as (c), (R) and TM.
const EMOJI_SHAPE = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|\u20E3/u;
const EMOJI_SHOWN = /\p{Emoji_Presentation}|\uFE0F|\p{Regional_Indicator}|\u20E3/u;
const NOT_PLAIN_TEXT = /[^\x00-\xA8]/;
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export interface WordTally {
  add(content: string): void;
  /** Most used first, ties alphabetical. */
  top(n: number): { word: string; count: number }[];
}

function isLaughToken(token: string): boolean {
  return token.length >= 3 && LAUGH_FIRST.has(token[0]) && LAUGH_SHAPE.test(token);
}

/** The lower-cased words of a message: links removed, digits and emoji never included. */
function wordsOf(content: string): RegExpMatchArray | null {
  let text = content.toLowerCase();
  if (text.includes('http') || text.includes('www.')) text = text.replace(LINK, ' ');
  if (text.includes("n't") || text.includes('n’t')) text = text.replace(NEGATIONS, ' ');
  return text.match(NON_ASCII_LETTER.test(text) ? ANY_WORDS : ASCII_WORDS);
}

const isStopword = (word: string) => englishStopwords.has(word) || hinglishStopwords.has(word);

/**
 * Counts plain words: links removed, emoji and digits never count, laugh spellings left out (they have their own stat),
 * stopwords and words under 3 letters skipped. A stretched word ("bhaaaai") joins its normal spelling.
 */
export function createWordTally(): WordTally {
  // A plain word maps to its count. A laugh or stretched token maps to 0 for good, so repeats cost one lookup.
  const plain = new Map<string, number>();
  const stretched = new Map<string, number>();
  return {
    add(content) {
      const tokens = wordsOf(content);
      if (!tokens) return;
      for (const token of tokens) {
        const seen = plain.get(token);
        if (seen === undefined) {
          if (token.length < 2) continue;
          if (isLaughToken(token)) plain.set(token, 0);
          else if (LETTER_RUN.test(token)) {
            plain.set(token, 0);
            stretched.set(token, 1);
          } else plain.set(token, 1);
        } else if (seen > 0) plain.set(token, seen + 1);
        else {
          const count = stretched.get(token);
          if (count !== undefined) stretched.set(token, count + 1);
        }
      }
    },
    top(n) {
      const counts = new Map<string, number>();
      for (const [word, count] of plain) if (count > 0 && word.length >= 3 && !isStopword(word)) counts.set(word, count);
      for (const [word, count] of stretched) {
        // The 1-letter or 2-letter form, whichever the chat wrote more often as a plain word; the 2-letter form on a tie.
        const one = word.replace(LETTER_RUNS, '$1');
        const two = word.replace(LETTER_RUNS, '$1$1');
        const target = (plain.get(one) ?? 0) > (plain.get(two) ?? 0) ? one : two;
        if (target.length >= 3 && !isStopword(target)) counts.set(target, (counts.get(target) ?? 0) + count);
      }
      return [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
        .slice(0, n)
        .map(([word, count]) => ({ word, count }));
    },
  };
}

/** Each laugh spelling (haha, hehe, lolll, LMAOOO, rofl) and each of 😂🤣😭💀 counts once. */
export function laughCount(content: string): number {
  let count = content.match(LAUGH_EMOJI)?.length ?? 0;
  for (const token of content.toLowerCase().match(ASCII_WORDS) ?? []) if (isLaughToken(token)) count++;
  return count;
}

/** Calls `visit` once per emoji in the text, with each flag, keycap and ZWJ sequence kept whole. */
export function forEachEmoji(content: string, visit: (emoji: string) => void): void {
  if (!NOT_PLAIN_TEXT.test(content)) return;
  for (const { segment } of graphemes.segment(content)) {
    if (EMOJI_SHAPE.test(segment) && EMOJI_SHOWN.test(segment)) visit(segment);
  }
}
