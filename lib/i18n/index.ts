import { nf } from '../format';
import type { Lang } from '../settings';
import { en } from './en';
import { hi } from './hi';

export type Plural = { one: string; other: string };
export type Messages = typeof en;
export type Area = keyof Messages;
export type Key = { [A in Area]: `${A}.${Extract<keyof Messages[A], string>}` }[Area];
export type Vars = Record<string, string | number>;
/** Wave 2 makes this the complete shape. */
export type HiMessages = { [A in Area]?: { [K in keyof Messages[A]]?: Messages[A][K] extends Plural ? Plural : string } };

type Entry = string | Plural;
export type Dictionary = Record<string, Record<string, Entry>>;

const isPlural = (entry: Entry): entry is Plural => typeof entry !== 'string';

const fill = (text: string, vars: Vars) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = vars[name];
    if (value === undefined) return whole;
    return typeof value === 'number' ? nf(value) : value;
  });

/** Builds `translate` over any pair of dictionaries; the app uses the real ones below. */
export function createTranslate(dictionaries: { en: Dictionary; hi: Dictionary }) {
  const rules = {
    en: new Intl.PluralRules('en-IN'),
    hi: new Intl.PluralRules('hi-IN'),
  };
  return (lang: Lang, key: string, vars: Vars = {}): string => {
    const dot = key.indexOf('.');
    const area = key.slice(0, dot);
    const name = key.slice(dot + 1);
    const entry: Entry | undefined = dictionaries[lang][area]?.[name] ?? dictionaries.en[area]?.[name];
    if (entry === undefined) return key;
    if (!isPlural(entry)) return fill(entry, vars);
    const count = typeof vars.count === 'number' ? vars.count : Number(vars.count);
    return fill(rules[lang].select(count) === 'one' ? entry.one : entry.other, vars);
  };
}

const translateAny = createTranslate({ en: en as unknown as Dictionary, hi: hi as unknown as Dictionary });

export const translate = (lang: Lang, key: Key, vars?: Vars): string => translateAny(lang, key, vars);
