import { describe, expect, it } from 'vitest';
import { createTranslate, translate, type Dictionary } from './index';
import { en } from './en';
import { hi } from './hi';
import { sameAsEnglish } from './hi/sameAsEnglish';

const fixtureEn: Dictionary = {
  demo: {
    hello: 'Hello {name}',
    total: 'Read {count} messages',
    cards: { one: 'Share {count} card', other: 'Share {count} cards' },
    onlyEn: 'Only English',
  },
};
const fixtureHi: Dictionary = {
  demo: {
    hello: 'नमस्ते {name}',
    total: '{count} संदेश पढ़े',
    cards: { one: 'एक: {count}', other: 'कई: {count}' },
  },
};
const tr = createTranslate({ en: fixtureEn, hi: fixtureHi });

describe('translate', () => {
  it('fills placeholders', () => {
    expect(tr('en', 'demo.hello', { name: 'Asha' })).toBe('Hello Asha');
    expect(tr('hi', 'demo.hello', { name: 'Asha' })).toBe('नमस्ते Asha');
  });

  it('formats numbers with Indian grouping in both languages', () => {
    expect(tr('en', 'demo.total', { count: 123456 })).toBe('Read 1,23,456 messages');
    expect(tr('hi', 'demo.total', { count: 123456 })).toBe('1,23,456 संदेश पढ़े');
  });

  it('leaves an unknown placeholder visible rather than printing undefined', () => {
    expect(tr('en', 'demo.hello')).toBe('Hello {name}');
  });

  it('picks English plurals', () => {
    expect(tr('en', 'demo.cards', { count: 1 })).toBe('Share 1 card');
    expect(tr('en', 'demo.cards', { count: 2 })).toBe('Share 2 cards');
  });

  it('treats 0 and 1 as singular in Hindi', () => {
    expect(tr('hi', 'demo.cards', { count: 0 })).toBe('एक: 0');
    expect(tr('hi', 'demo.cards', { count: 1 })).toBe('एक: 1');
    expect(tr('hi', 'demo.cards', { count: 2 })).toBe('कई: 2');
  });

  it('falls back to English for a key Hindi does not have', () => {
    expect(tr('hi', 'demo.onlyEn')).toBe('Only English');
  });

  it('returns the key itself when neither language has it', () => {
    expect(tr('en', 'demo.missing')).toBe('demo.missing');
    expect(translate('en', 'nothing.here' as never)).toBe('nothing.here');
  });
});

type Entry = string | { one: string; other: string };
type Entries = Record<string, Record<string, Entry>>;

const flatten = (dict: Entries) =>
  new Map(
    Object.entries(dict).flatMap(([area, items]) =>
      Object.entries(items).map(([name, entry]) => [`${area}.${name}`, entry] as const),
    ),
  );
const texts = (entry: Entry) => (typeof entry === 'string' ? [entry] : [entry.one, entry.other]);
const placeholders = (entry: Entry) =>
  texts(entry).flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));

const enMap = flatten(en as unknown as Entries);
const hiMap = flatten(hi as unknown as Entries);

describe('real dictionaries', () => {
  it('keeps every placeholder of an English entry in its Hindi entry', () => {
    for (const [key, hiEntry] of hiMap) {
      const enEntry = enMap.get(key);
      if (!enEntry) continue;
      const have = new Set(placeholders(hiEntry));
      expect(placeholders(enEntry).filter((p) => !have.has(p)), key).toEqual([]);
    }
  });
});

describe.skipIf(!process.env.I18N_STRICT)('I18N_STRICT', () => {
  it('has exactly the English keys in Hindi', () => {
    expect([...hiMap.keys()].sort()).toEqual([...enMap.keys()].sort());
  });

  it('translates every value unless the key is listed as the same in both', () => {
    const same = new Set(sameAsEnglish);
    for (const [key, hiEntry] of hiMap) {
      if (same.has(key)) continue;
      expect(JSON.stringify(hiEntry), key).not.toBe(JSON.stringify(enMap.get(key)));
    }
  });
});
