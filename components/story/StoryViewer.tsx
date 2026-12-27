'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Share2, X } from 'lucide-react';
import { cardComponent, cardTitle } from '@/components/cards';
import { CardScopeContext } from '@/components/cards/scope';
import { shareOrDownload } from '@/lib/export';
import { useT } from '@/lib/i18n/I18nProvider';
import { useBackButton } from '@/lib/useBackButton';
import {
  HOLD_MS, STORY_CARD_MS, fitScale, initialStory, isPaused, segmentFill, storyStep, tapAction,
  type StoryAction, type StoryState,
} from '@/lib/storyNav';
import type { ChatStatsView, CoverOptions, ThemeName } from '@/lib/types';
import type { ShareResult } from '@/types/chat';

const CARD_WIDTH = 400;
const CARD_HEIGHT = 711;
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

interface StoryViewerProps {
  stats: ChatStatsView;
  cards: number[];
  theme: ThemeName;
  wrapperStyle?: CSSProperties;
  cover: CoverOptions;
  headlines: ReadonlyMap<number, string>;
  version: number;
  revision: number;
  onClose(): void;
  onExported(outcome: ShareResult): void;
}

const identity = (sender: string) => sender;

function subscribeMotion(cb: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', cb);
  return () => query.removeEventListener('change', cb);
}
const prefersReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;

const barButton =
  'flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-40';

export function StoryViewer({ stats, cards, theme, wrapperStyle, cover, headlines, version, revision, onClose, onExported }: StoryViewerProps) {
  const { t } = useT();
  const reduced = useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => false);
  const total = cards.length;

  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const opener = useRef<Element | null>(null);
  useBackButton(true, onClose);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  const [state, setState] = useState<StoryState>(() => initialStory(total));
  const stateRef = useRef(state);
  const [scale, setScale] = useState(0);
  const [failed, setFailed] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const holding = useRef(false);
  const sharing = useRef(false);

  const send = useCallback((action: StoryAction) => {
    const step = storyStep(stateRef.current, action);
    stateRef.current = step.state;
    setState(step.state);
    if (step.close) onCloseRef.current();
  }, []);

  const index = Math.min(state.index, Math.max(total - 1, 0));
  const n = cards[index];
  const paused = isPaused(state);

  const scope = useMemo(() => ({ kind: 'story' as const, headline: n === undefined ? undefined : headlines.get(n) }), [headlines, n]);

  // Open as a modal dialog (inert background, focus trap, Esc) and give focus back when we go.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    opener.current = document.activeElement;
    const handleClose = () => onCloseRef.current();
    dialog.addEventListener('close', handleClose);
    dialog.showModal();
    return () => {
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) dialog.close();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, []);

  useEffect(() => {
    if (total === 0) onCloseRef.current();
  }, [total]);

  // Scale the fixed-size card to the stage. Measured before paint so the box has its final size at once.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => setScale(fitScale(stage.clientWidth, stage.clientHeight, CARD_WIDTH, CARD_HEIGHT));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // The current segment fills over six seconds; finishing it moves to the next card.
  useEffect(() => {
    const fill = fillRef.current;
    if (!fill || reduced || n === undefined) return;
    const animation = fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: STORY_CARD_MS, easing: 'linear', fill: 'forwards' });
    animationRef.current = animation;
    let live = true;
    animation.finished.then(() => { if (live) send({ type: 'tick' }); }, () => undefined);
    return () => {
      live = false;
      animation.cancel();
      animationRef.current = null;
    };
  }, [index, reduced, n, send]);

  // Pausing freezes the animation where it is, so resuming keeps the time that was left.
  useEffect(() => {
    const animation = animationRef.current;
    if (!animation) return;
    if (paused) animation.pause();
    else animation.play();
  }, [paused, index, reduced]);

  useEffect(() => {
    const onVisibility = () => send({ type: 'visibility', hidden: document.hidden });
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [send]);

  useEffect(() => () => clearTimeout(holdTimer.current), []);

  const press = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    clearTimeout(holdTimer.current);
    holding.current = false;
    holdTimer.current = setTimeout(() => {
      holding.current = true;
      send({ type: 'hold' });
    }, HOLD_MS);
  };

  const lift = (event: PointerEvent<HTMLDivElement>) => {
    clearTimeout(holdTimer.current);
    if (holding.current) {
      holding.current = false;
      send({ type: 'release' });
      return;
    }
    if (event.type !== 'pointerup') return;
    const box = event.currentTarget.getBoundingClientRect();
    send({ type: tapAction(event.clientX - box.left, box.width) });
  };

  const share = async () => {
    const card = cardRef.current?.firstElementChild as HTMLElement | null;
    if (!card || n === undefined || sharing.current) return;
    sharing.current = true;
    send({ type: 'hold' });
    setFailed(false);
    try {
      const outcome = await shareOrDownload(card, `wrapped-${n}-story.png`, `${n}-story-${theme}-${version}-${revision}`);
      if (outcome !== 'cancelled') onExported(outcome);
    } catch {
      setFailed(true);
    } finally {
      sharing.current = false;
      send({ type: 'release' });
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    const onButton = event.target instanceof HTMLButtonElement;
    switch (event.key) {
      case 'ArrowRight':
      case 'PageDown':
        send({ type: 'next' });
        break;
      case 'ArrowLeft':
      case 'PageUp':
        send({ type: 'prev' });
        break;
      case ' ':
      case 'k':
        if (reduced || (event.key === ' ' && onButton)) return;
        send({ type: 'toggle' });
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const Card = n === undefined ? null : cardComponent(n);
  const pos = index + 1;
  const last = index === total - 1;

  return (
    <dialog
      ref={dialogRef}
      data-story
      aria-label={t('story.dialog')}
      onKeyDown={onKeyDown}
      className="fixed inset-0 m-0 h-dvh open:flex max-h-none w-screen max-w-none flex-col overflow-hidden border-0 bg-bg p-0 text-ink"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
    >
      <div className="flex h-14 shrink-0 items-center gap-2 px-3">
        <div
          data-story-progress
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={Math.max(total, 1)}
          aria-valuenow={pos}
          aria-valuetext={t('story.progress', { pos, total })}
          className="flex min-w-0 flex-1 gap-1"
        >
          {cards.map((card, i) => {
            const fill = segmentFill(i, index);
            const full = fill === 'full' || (fill === 'active' && reduced);
            return (
              <span key={card} aria-hidden="true" className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-elev">
                <span
                  ref={fill === 'active' && !reduced ? fillRef : undefined}
                  className={`block h-full origin-left rounded-full ${fill === 'active' ? 'bg-green' : 'bg-ink'}`}
                  style={{ transform: full ? 'scaleX(1)' : 'scaleX(0)' }}
                />
              </span>
            );
          })}
        </div>
        {!reduced && (
          <button type="button" aria-label={t(state.userPaused ? 'story.resume' : 'story.pause')} onClick={() => send({ type: 'toggle' })} className={`${barButton} text-ink hover:bg-elev`}>
            {state.userPaused ? <Play aria-hidden="true" size={20} /> : <Pause aria-hidden="true" size={20} />}
          </button>
        )}
        <button type="button" aria-label={t('story.close')} onClick={() => dialogRef.current?.close()} className={`${barButton} text-ink hover:bg-elev`}>
          <X aria-hidden="true" size={22} />
        </button>
      </div>

      <div ref={stageRef} className="relative flex min-h-0 flex-1 items-center justify-center px-2">
        {Card && n !== undefined && (
          <div className="relative shrink-0 overflow-hidden" style={{ width: CARD_WIDTH * scale, height: CARD_HEIGHT * scale }}>
            <div
              ref={cardRef}
              data-theme={theme}
              style={{ ...wrapperStyle, width: CARD_WIDTH, height: CARD_HEIGHT, transform: `scale(${scale})`, transformOrigin: 'top left' }}
            >
              <CardScopeContext.Provider value={scope}>
                {/* eslint-disable-next-line react-hooks/static-components -- cardComponent returns a stable module-level component, never a new one */}
                <Card stats={stats} nameOf={identity} format="story" cover={cover} />
              </CardScopeContext.Provider>
            </div>
          </div>
        )}
        <div
          aria-hidden="true"
          onPointerDown={press}
          onPointerUp={lift}
          onPointerCancel={lift}
          onPointerLeave={lift}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 touch-none select-none"
        />
      </div>

      <div className="flex min-h-16 shrink-0 items-center justify-between gap-2 px-3 py-2">
        <button type="button" disabled={index === 0} aria-label={t('story.previous')} onClick={() => send({ type: 'prev' })} className={`${barButton} border border-line text-ink hover:bg-elev`}>
          <ChevronLeft aria-hidden="true" size={18} />
          <span className="hidden sm:inline">{t('story.previous')}</span>
        </button>
        <button type="button" onClick={share} className={`${barButton} border border-line text-ink hover:bg-elev`}>
          <Share2 aria-hidden="true" size={18} />
          {t('story.share')}
        </button>
        <button type="button" aria-label={t(last ? 'story.done' : 'story.next')} onClick={() => send({ type: 'next' })} className={`${barButton} bg-green font-bold text-bg hover:brightness-110`}>
          <span className={last ? undefined : 'hidden sm:inline'}>{t(last ? 'story.done' : 'story.next')}</span>
          {!last && <ChevronRight aria-hidden="true" size={18} />}
        </button>
      </div>
      {failed && <p role="alert" className="px-3 pb-2 text-center text-sm text-ink">{t('story.shareFailed')}</p>}
      <p role="status" className="sr-only">
        {n === undefined ? '' : t('story.live', { pos, total, title: cardTitle(n) })}
      </p>
    </dialog>
  );
}
