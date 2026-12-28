import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import { REDUCED_MOTION } from './useMediaQuery';

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const calm = () => window.matchMedia(REDUCED_MOTION).matches;
const slotsOf = (deck: HTMLElement | null) => Array.from(deck?.children ?? []) as HTMLElement[];

/**
 * Movement for the card grid, with transforms only. Cards rise in once when the results open, and slide to their
 * new place after a reorder. Call the returned function just before the order changes.
 */
export function useDeckMotion(deckRef: RefObject<HTMLElement | null>, order: string): () => void {
  const before = useRef<Map<HTMLElement, { x: number; y: number }> | null>(null);

  useLayoutEffect(() => {
    if (calm()) return;
    slotsOf(deckRef.current).slice(0, 6).forEach((slot, i) => {
      slot.animate(
        [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
        { duration: 360, delay: i * 45, easing: EASE, fill: 'backwards' },
      );
    });
  }, [deckRef]);

  useLayoutEffect(() => {
    const old = before.current;
    before.current = null;
    if (!old) return;
    for (const slot of slotsOf(deckRef.current)) {
      const from = old.get(slot);
      const x = (from?.x ?? slot.offsetLeft) - slot.offsetLeft;
      const y = (from?.y ?? slot.offsetTop) - slot.offsetTop;
      if (x || y) slot.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 320, easing: EASE });
    }
  }, [deckRef, order]);

  return useCallback(() => {
    const deck = deckRef.current;
    // On phones the deck is a swipeable row that scrolls to the moved card instead.
    if (!deck || calm() || getComputedStyle(deck).display !== 'grid') return;
    before.current = new Map(slotsOf(deck).map((slot) => [slot, { x: slot.offsetLeft, y: slot.offsetTop }]));
  }, [deckRef]);
}
