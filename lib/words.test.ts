import { describe, expect, it } from 'vitest';
import { nameHonorifics } from './stopwords';
import { createWordTally, forEachEmoji, laughCount } from './words';

function tally(...messages: string[]) {
  const t = createWordTally();
  for (const m of messages) t.add(m);
  return t.top(50);
}

const wordsOf = (...messages: string[]) => tally(...messages).map((w) => w.word);

describe('laugh spellings', () => {
  it('never appear in top words', () => {
    const words = wordsOf('hahahaha', 'Hehe', 'lolll', 'LMAOOO', 'rofl', 'ahahah', 'lolol', 'haha lol lmao');
    expect(words).toEqual([]);
  });

  it('each count once in laughCount', () => {
    for (const laugh of ['hahahaha', 'Hehe', 'lolll', 'LMAOOO', 'rofl', 'ahahah', 'lolol']) {
      expect(laughCount(laugh), laugh).toBe(1);
    }
    expect(laughCount('lolll hahaha 😂😂 ok')).toBe(4);
    expect(laughCount('😭 💀 🤣')).toBe(3);
  });

  it('do not swallow real words', () => {
    expect(laughCount('hello hi loan lamp rolf')).toBe(0);
    expect(wordsOf('hehe loan lamp heel')).toEqual(['heel', 'lamp', 'loan']);
  });
});

describe('stretched words', () => {
  it('join their normal spelling', () => {
    expect(tally('bhaaaai bhai bhai')).toEqual([{ word: 'bhai', count: 3 }]);
    expect(tally('coooool cool')).toEqual([{ word: 'cool', count: 2 }]);
  });

  it('use the 2-letter form on a tie or when neither appeared, and the 1-letter form when it is more common', () => {
    expect(tally('coooool')).toEqual([{ word: 'cool', count: 1 }]);
    expect(tally('goooood', 'god god')).toEqual([{ word: 'god', count: 3 }]);
  });

  it('drop a stretched stopword', () => {
    expect(wordsOf('sooo', 'sooo so')).toEqual([]);
  });

  it('leave real double letters alone', () => {
    expect(wordsOf('good coffee letter')).toEqual(['coffee', 'letter']);
    expect(tally('coffee coffee')).toEqual([{ word: 'coffee', count: 2 }]);
  });
});

describe('which words show', () => {
  it('keeps Hinglish slang visible', () => {
    expect(wordsOf('bhai scene chal yaar')).toEqual(['bhai', 'chal', 'scene', 'yaar']);
  });

  it('drops Hinglish and Devanagari filler', () => {
    expect(wordsOf('hai toh nahi है नहीं nhi gaya hoga kiya')).toEqual([]);
  });

  it('drops negations whole, with either apostrophe or none', () => {
    expect(wordsOf("don't didn't won't isn't", 'don’t can’t', 'didnt wont')).toEqual([]);
    expect(wordsOf("don't watch the don movie, it isn't pizza")).toEqual(['don', 'movie', 'pizza', 'watch']);
  });

  it('keeps emoji out of words and counts them separately', () => {
    expect(tally('bhai😂😂')).toEqual([{ word: 'bhai', count: 1 }]);
    const seen: string[] = [];
    forEachEmoji('bhai😂😂', (e) => seen.push(e));
    expect(seen).toEqual(['😂', '😂']);
  });

  it('never makes words from links or numbers', () => {
    expect(wordsOf('https://example.com/menu', 'see www.site.org/page now', 'call 9876543210 room42')).toEqual(['call', 'room']);
  });

  it('ranks by count, then alphabetically', () => {
    expect(tally('zebra apple apple', 'mango zebra')).toEqual([
      { word: 'apple', count: 2 },
      { word: 'zebra', count: 2 },
      { word: 'mango', count: 1 },
    ]);
  });
});

describe('forEachEmoji', () => {
  it('skips plain ASCII text and keeps sequences whole', () => {
    const seen: string[] = [];
    forEachEmoji('plain text (c) 1 2 3', (e) => seen.push(e));
    expect(seen).toEqual([]);
    forEachEmoji('🇮🇳 1️⃣ 👨‍👩‍👧', (e) => seen.push(e));
    expect(seen).toEqual(['🇮🇳', '1️⃣', '👨‍👩‍👧']);
  });
});

describe('nameHonorifics', () => {
  it('includes bhai', () => {
    expect(nameHonorifics.has('bhai')).toBe(true);
  });
});
