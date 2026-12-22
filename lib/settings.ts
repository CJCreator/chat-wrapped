import { useSyncExternalStore } from 'react';
import { LANG_SCRIPT, SETTINGS_KEY } from './langScript';
import type { AnonymizeMode, CardFormat, ThemeName } from './types';

export { LANG_SCRIPT, SETTINGS_KEY };

export type Lang = 'en' | 'hi';

/** Display settings only. Nothing from a chat is ever stored here. */
export interface Settings {
  theme: ThemeName;
  format: CardFormat;
  hideNames: AnonymizeMode;
  order: number[];
  hidden: number[];
  lang: Lang;
}

export const DEFAULT_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const THEME_VALUES: readonly ThemeName[] = ['dark', 'neon', 'pastel'];
const FORMAT_VALUES: readonly CardFormat[] = ['post', 'story'];
const HIDE_VALUES: readonly AnonymizeMode[] = ['off', 'first', 'initials', 'mask'];
const LANG_VALUES: readonly Lang[] = ['en', 'hi'];
const HIDDEN_MAX = 10;

const defaults = (): Settings => ({
  theme: 'dark',
  format: 'post',
  hideNames: 'off',
  order: [...DEFAULT_ORDER],
  hidden: [],
  lang: 'en',
});

export const DEFAULT_SETTINGS: Readonly<Settings> = defaults();

const pick = <T extends string>(allowed: readonly T[], value: unknown, fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

/** Unknown numbers and duplicates are dropped; missing cards are appended in default order. */
function repairOrder(value: unknown): number[] {
  const seen = new Set<number>();
  if (Array.isArray(value)) {
    for (const n of value) if (isInt(n, 1, DEFAULT_ORDER.length)) seen.add(n);
  }
  for (const n of DEFAULT_ORDER) seen.add(n);
  return [...seen];
}

function repairHidden(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((n): n is number => isInt(n, 1, HIDDEN_MAX)))];
}

/** Repairs each field on its own, so one bad field never resets the others. */
function normalize(input: Partial<Record<keyof Settings, unknown>>): Settings {
  return {
    theme: pick(THEME_VALUES, input.theme, 'dark'),
    format: pick(FORMAT_VALUES, input.format, 'post'),
    hideNames: pick(HIDE_VALUES, input.hideNames, 'off'),
    order: repairOrder(input.order),
    hidden: repairHidden(input.hidden),
    lang: pick(LANG_VALUES, input.lang, 'en'),
  };
}

export function parseSettings(raw: string | null): Settings {
  if (!raw) return defaults();
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return defaults();
    if ((data as { v?: unknown }).v !== 1) return defaults();
    return normalize(data as Partial<Record<keyof Settings, unknown>>);
  } catch {
    return defaults();
  }
}

/** Writes the whitelist and nothing else. */
export function serializeSettings(s: Settings): string {
  const { theme, format, hideNames, order, hidden, lang } = normalize(s as unknown as Partial<Record<keyof Settings, unknown>>);
  return JSON.stringify({ v: 1, theme, format, hideNames, order, hidden, lang });
}

export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SettingsStore {
  get(): Settings;
  subscribe(cb: () => void): () => void;
  update(patch: Partial<Settings>): void;
  resetLook(): void;
}

/** A null or throwing storage keeps working from memory. */
export function createSettingsStore(storage: SettingsStorage | null): SettingsStore {
  const read = () => {
    try {
      return parseSettings(storage ? storage.getItem(SETTINGS_KEY) : null);
    } catch {
      return defaults();
    }
  };
  let snapshot: Settings | null = null;
  const listeners = new Set<() => void>();

  const get = () => (snapshot ??= read());
  const notify = () => listeners.forEach((cb) => cb());

  const update = (patch: Partial<Settings>) => {
    const next = normalize({ ...get(), ...patch });
    if (serializeSettings(next) === serializeSettings(get())) return;
    snapshot = next;
    try {
      storage?.setItem(SETTINGS_KEY, serializeSettings(next));
    } catch {
      // Private mode or full storage: the in-memory copy still applies.
    }
    notify();
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== SETTINGS_KEY) return;
    const next = read();
    if (serializeSettings(next) === serializeSettings(get())) return;
    snapshot = next;
    notify();
  };

  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    if (listeners.size === 1 && typeof window !== 'undefined') window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(cb);
      if (listeners.size === 0 && typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
    };
  };

  const resetLook = () =>
    update({ theme: 'dark', format: 'post', hideNames: 'off', order: [...DEFAULT_ORDER], hidden: [] });

  return { get, subscribe, update, resetLook };
}

function browserStorage(): SettingsStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const settingsStore: SettingsStore = createSettingsStore(browserStorage());

export const useSettings = (): Settings =>
  useSyncExternalStore(settingsStore.subscribe, settingsStore.get, () => DEFAULT_SETTINGS);

export const updateSettings = (patch: Partial<Settings>): void => settingsStore.update(patch);

export const resetLook = (): void => settingsStore.resetLook();
