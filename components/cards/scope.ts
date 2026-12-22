import { createContext } from 'react';

export type CardScopeKind = 'live' | 'story' | 'decorative';

export interface CardScope {
  kind: CardScopeKind;
  /** Custom headline typed by the user, already clipped. */
  headline?: string;
}

export const CardScopeContext = createContext<CardScope>({ kind: 'live' });
