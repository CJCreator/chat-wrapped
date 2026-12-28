import { useCallback, useMemo, useState } from 'react';
import { cardTitle } from '@/components/cards';
import { buildDeck, moveCard, placeAfterMove, setHidden as withHidden, type DeckEntry } from './deck';
import { clipGraphemes, HEADLINE_MAX } from './cardText';
import { cardHasContent } from './format';
import { useT } from './i18n/I18nProvider';
import { resetLook, settingsStore, updateSettings, useSettings, type Settings } from './settings';
import type { ChatStatsView } from './types';

export interface DeckApi {
  /** 1 to 9 in user order, then 10 when shown. */
  entries: DeckEntry[];
  /** Story and bulk order. */
  included: number[];
  setHidden(n: number, hide: boolean): void;
  move(n: number, dir: -1 | 1): void;
  canMove(n: number, dir: -1 | 1): boolean;
  positionLabel(n: number): string;
  announcement: string;
  headlines: ReadonlyMap<number, string>;
  setHeadline(n: number, text: string | null): void;
  /** Goes up by one on every headline change. */
  contentRev: number;
  reset(): void;
  /** Takes back the last reset. Null once anything has changed since. */
  undoReset: (() => void) | null;
}

const NO_HEADLINES: ReadonlyMap<number, string> = new Map();

export function useDeck(stats: ChatStatsView): DeckApi {
  const { t } = useT();
  const settings = useSettings();
  const { order, hidden } = settings;
  const [announcement, setAnnouncement] = useState('');
  const [headlines, setHeadlines] = useState<ReadonlyMap<number, string>>(NO_HEADLINES);
  const [contentRev, setContentRev] = useState(0);
  const [lastReset, setLastReset] = useState<{ before: Settings; headlines: ReadonlyMap<number, string>; after: Settings; rev: number } | null>(null);

  const personalShown = stats.personal !== null;
  const hasContent = useCallback((n: number) => cardHasContent(n, stats), [stats]);
  const deck = useMemo(
    () => buildDeck({ order, hidden, personalShown, hasContent }),
    [order, hidden, personalShown, hasContent],
  );

  const setHidden = useCallback(
    (n: number, hide: boolean) => {
      updateSettings({ hidden: withHidden(hidden, n, hide) });
      setAnnouncement(t(hide ? 'deck.hiddenNote' : 'deck.shownNote', { title: cardTitle(n) }));
    },
    [hidden, t],
  );

  const canMove = useCallback(
    (n: number, dir: -1 | 1) => {
      const to = order.indexOf(n) + dir;
      return order.includes(n) && to >= 0 && to < order.length;
    },
    [order],
  );

  const move = useCallback(
    (n: number, dir: -1 | 1) => {
      if (!canMove(n, dir)) return;
      const title = cardTitle(n);
      const { pos, total } = placeAfterMove({ order, hidden, personalShown, hasContent }, n, dir);
      updateSettings({ order: moveCard(order, n, dir) });
      setAnnouncement(pos === null ? t('deck.movedUnshown', { title }) : t('deck.moved', { title, pos, total }));
    },
    [canMove, order, hidden, personalShown, hasContent, t],
  );

  const positionLabel = useCallback(
    (n: number) => {
      const title = cardTitle(n);
      const entry = deck.entries.find((e) => e.n === n);
      if (entry?.hidden) return t('deck.hiddenLabel', { title });
      if (!entry || entry.skipped || entry.position === null) return t('deck.skippedLabel', { title });
      return t('deck.position', { pos: entry.position, total: deck.included.length, title });
    },
    [deck, t],
  );

  const setHeadline = useCallback(
    (n: number, text: string | null) => {
      const clipped = text === null ? '' : clipGraphemes(text, HEADLINE_MAX);
      if ((headlines.get(n) ?? '') === clipped) return;
      const next = new Map(headlines);
      if (clipped) next.set(n, clipped);
      else next.delete(n);
      setHeadlines(next);
      setContentRev((rev) => rev + 1);
    },
    [headlines],
  );

  const reset = useCallback(() => {
    resetLook();
    setHeadlines(NO_HEADLINES);
    setContentRev(contentRev + 1);
    setAnnouncement('');
    setLastReset({ before: settings, headlines, after: settingsStore.get(), rev: contentRev + 1 });
  }, [settings, headlines, contentRev]);

  const canUndo = lastReset !== null && lastReset.after === settings && lastReset.rev === contentRev;
  const undoReset = canUndo
    ? () => {
        const { theme, format, hideNames, order: oldOrder, hidden: oldHidden } = lastReset.before;
        updateSettings({ theme, format, hideNames, order: oldOrder, hidden: oldHidden });
        setHeadlines(lastReset.headlines);
        setContentRev(contentRev + 1);
        setLastReset(null);
      }
    : null;

  return {
    entries: deck.entries,
    included: deck.included,
    setHidden,
    move,
    canMove,
    positionLabel,
    announcement,
    headlines,
    setHeadline,
    contentRev,
    reset,
    undoReset,
  };
}
