import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  LANG_SCRIPT,
  SETTINGS_KEY,
  createSettingsStore,
  parseSettings,
  serializeSettings,
  type Settings,
  type SettingsStorage,
} from './settings';

const WHITELIST = ['format', 'hidden', 'hideNames', 'lang', 'order', 'theme', 'v'];

const memoryStorage = (initial?: string): SettingsStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>(initial ? [[SETTINGS_KEY, initial]] : []);
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

const throwing: SettingsStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('quota');
  },
};

describe('parseSettings', () => {
  it('gives the defaults for null, broken JSON, other versions and non-objects', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{nope')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(JSON.stringify({ v: 2, theme: 'neon' }))).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('[1,2]')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('"hi"')).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips valid settings', () => {
    const s: Settings = { theme: 'pastel', format: 'story', hideNames: 'mask', order: [9, 8, 7, 6, 5, 4, 3, 2, 1], hidden: [2, 10], lang: 'hi' };
    expect(parseSettings(serializeSettings(s))).toEqual(s);
  });

  it('repairs one bad field without resetting the others', () => {
    const raw = JSON.stringify({ v: 1, theme: 'blue', format: 'story', hideNames: 'x', order: 'no', hidden: 'no', lang: 'fr' });
    expect(parseSettings(raw)).toEqual({ ...DEFAULT_SETTINGS, format: 'story' });
    expect(parseSettings(JSON.stringify({ v: 1, theme: 'neon', lang: 'xx' }))).toEqual({ ...DEFAULT_SETTINGS, theme: 'neon' });
  });

  it('repairs the order into a permutation of 1 to 9', () => {
    expect(parseSettings(JSON.stringify({ v: 1, order: [3, 3, 99] })).order).toEqual([3, 1, 2, 4, 5, 6, 7, 8, 9]);
    expect(parseSettings(JSON.stringify({ v: 1, order: [2, 1.5, '4', 0, 10, 9] })).order).toEqual([2, 9, 1, 3, 4, 5, 6, 7, 8]);
  });

  it('keeps only unique integers from 1 to 10 in hidden', () => {
    expect(parseSettings(JSON.stringify({ v: 1, hidden: [3, 3, 0, 11, 1.5, 'x', 10, 7] })).hidden).toEqual([3, 10, 7]);
  });
});

describe('serializeSettings', () => {
  it('writes only the whitelisted keys and drops anything extra', () => {
    const polluted = { ...DEFAULT_SETTINGS, title: 'Family Group', sender: 'Asha' } as unknown as Settings;
    const out = JSON.parse(serializeSettings(polluted)) as Record<string, unknown>;
    expect(Object.keys(out).sort()).toEqual(WHITELIST);
    expect(out.v).toBe(1);
  });

  it('holds only enum strings and small integers', () => {
    const out = JSON.parse(serializeSettings({ ...DEFAULT_SETTINGS, hidden: [4] })) as Record<string, unknown>;
    for (const key of ['theme', 'format', 'hideNames', 'lang']) expect(typeof out[key]).toBe('string');
    for (const list of [out.order, out.hidden] as number[][]) {
      for (const n of list) expect(Number.isInteger(n) && n >= 1 && n <= 10).toBe(true);
    }
  });
});

describe('createSettingsStore', () => {
  it('reads saved settings, persists updates and notifies subscribers', () => {
    const storage = memoryStorage(serializeSettings({ ...DEFAULT_SETTINGS, theme: 'neon' }));
    const store = createSettingsStore(storage);
    expect(store.get().theme).toBe('neon');
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.update({ format: 'story' });
    expect(calls).toBe(1);
    expect(parseSettings(storage.data.get(SETTINGS_KEY) ?? null)).toMatchObject({ theme: 'neon', format: 'story' });
    store.update({ format: 'story' });
    expect(calls).toBe(1);
    off();
    store.update({ format: 'post' });
    expect(calls).toBe(1);
  });

  it('keeps the same snapshot object until something changes', () => {
    const store = createSettingsStore(memoryStorage());
    const first = store.get();
    expect(store.get()).toBe(first);
    store.update({ lang: 'hi' });
    expect(store.get()).not.toBe(first);
  });

  it('still updates in memory when storage throws, or is missing', () => {
    for (const storage of [throwing, null]) {
      const store = createSettingsStore(storage);
      expect(store.get()).toEqual(DEFAULT_SETTINGS);
      store.update({ theme: 'pastel' });
      expect(store.get().theme).toBe('pastel');
    }
  });

  it('never stores a patch that is not valid', () => {
    const store = createSettingsStore(memoryStorage());
    store.update({ theme: 'blue' as never, order: [2, 2] });
    expect(store.get().theme).toBe('dark');
    expect(store.get().order).toEqual([2, 1, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('resetLook restores the look but keeps the language', () => {
    const store = createSettingsStore(memoryStorage());
    store.update({ theme: 'neon', format: 'story', hideNames: 'first', order: [9, 1, 2, 3, 4, 5, 6, 7, 8], hidden: [3], lang: 'hi' });
    store.resetLook();
    expect(store.get()).toEqual({ ...DEFAULT_SETTINGS, lang: 'hi' });
  });
});

describe('LANG_SCRIPT', () => {
  it('reads the settings key', () => {
    expect(LANG_SCRIPT).toContain(SETTINGS_KEY);
  });

  it('sets the page language only for Hindi', () => {
    const run = (stored: string | null) => {
      const attrs: Record<string, string> = {};
      const documentElement = { lang: 'en', setAttribute: (k: string, v: string) => void (attrs[k] = v) };
      new Function('localStorage', 'document', LANG_SCRIPT)({ getItem: () => stored }, { documentElement });
      return { lang: documentElement.lang, attrs };
    };
    expect(run(JSON.stringify({ v: 1, lang: 'hi' }))).toEqual({ lang: 'hi', attrs: { 'data-lang': 'hi' } });
    expect(run(JSON.stringify({ v: 1, lang: 'en' }))).toEqual({ lang: 'en', attrs: {} });
    expect(run('{broken')).toEqual({ lang: 'en', attrs: {} });
  });
});
