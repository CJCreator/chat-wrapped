import type { Area, Messages, Plural } from '../index';

/** The complete Hindi shape: every English key, same string-or-plural form. */
export type HiComplete = { [A in Area]: { [K in keyof Messages[A]]: Messages[A][K] extends Plural ? Plural : string } };
