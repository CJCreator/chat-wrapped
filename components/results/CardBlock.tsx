'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { CardScopeContext } from '@/components/cards/scope';
import { download, shareOrDownload, warmCard } from '@/lib/export';
import { useT } from '@/lib/i18n/I18nProvider';
import type { CardFormat, ThemeName } from '@/lib/types';
import type { ShareResult } from '@/types/chat';
import { CardZoom } from './CardZoom';
import { EditHeadline } from './EditHeadline';
import { ReorderButtons } from './ReorderButtons';

const CARD_WIDTH = 400;
const CARD_HEIGHT: Record<CardFormat, number> = { post: 500, story: 711 };
// Rendering a PNG blocks the main thread for about a second on a phone, so it waits until the person has settled in.
const WARM_AFTER_MS = 4000;

interface CardBlockProps {
  n: number;
  title: string;
  filename: string;
  theme: ThemeName;
  format: CardFormat;
  version: number;
  /** Goes up on every cover edit so a stale PNG is never reused. */
  revision: number;
  hidden: boolean;
  skipped: boolean;
  onHiddenChange: (hidden: boolean) => void;
  headline: string | undefined;
  onHeadlineChange: (text: string | null) => void;
  move?: { canUp: boolean; canDown: boolean; onMove: (dir: -1 | 1) => void };
  /** Accessible name of the block, e.g. "Card 2 of 9: Chatterbox". */
  positionLabel: string;
  /** Visible text and name of the Share button when it is not just "Share {title}". */
  shareLabel?: string;
  /** Inline overrides (accent colours) on the same element that carries data-theme. */
  wrapperStyle?: CSSProperties;
  pending: boolean;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  /** Called after a share or download that went through. */
  onExported: (outcome: ShareResult) => void;
  children: ReactNode;
}

/**
 * The card is always laid out at its natural 400px size (inside `naturalRef`).
 * Only the outer wrapper is shrunk with a CSS transform for display, so the
 * export functions receive the unscaled card element and still produce 1080px PNGs.
 */
export function CardBlock({
  n, title, filename, theme, format, version, revision, hidden, skipped, onHiddenChange, headline, onHeadlineChange, move, positionLabel, shareLabel, wrapperStyle, pending, busy, onBusyChange, onExported, children,
}: CardBlockProps) {
  const { t } = useT();
  const dimmed = hidden || skipped;
  const scope = useMemo(() => ({ kind: 'live' as const, headline }), [headline]);
  const boxRef = useRef<HTMLDivElement>(null);
  const naturalRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [result, setResult] = useState<{ key: string; status: 'shared' | 'saved' | 'failed' } | null>(null);
  // The headline is part of the key so an edit never reuses an old PNG, and only this card's key changes.
  const cacheKey = `${n}-${format}-${theme}-${version}-${revision}-${headline ?? ''}`;

  const getCard = useCallback(() => naturalRef.current?.firstElementChild as HTMLElement | null, []);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setScale(Math.min(1, box.clientWidth / CARD_WIDTH));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // Pre-render the PNG once the card has been on screen for a moment, so Share feels instant.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || pending) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (!entry.isIntersecting) return;
      timer = setTimeout(() => {
        const card = getCard();
        if (card) warmCard(card, cacheKey);
      }, WARM_AFTER_MS);
    });
    observer.observe(box);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, [pending, cacheKey, getCard]);

  const run = async (action: (card: HTMLElement) => Promise<ShareResult>) => {
    const card = getCard();
    if (!card || busy) return;
    onBusyChange(true);
    setResult(null);
    try {
      const outcome = await action(card);
      if (outcome !== 'cancelled') {
        setResult({ key: cacheKey, status: outcome === 'shared' ? 'shared' : 'saved' });
        onExported(outcome);
      }
    } catch {
      setResult({ key: cacheKey, status: 'failed' });
    } finally {
      onBusyChange(false);
    }
  };


  const shown = result && result.key === cacheKey ? t(`cardActions.${result.status}`) : '';
  const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';

  return (
    <div
      data-card-slot={n}
      role="group"
      aria-label={positionLabel}
      className="flex w-[min(390px,calc(100vw-2rem))] shrink-0 snap-start flex-col gap-3 sm:w-auto sm:shrink"
    >
      <div className="relative">
        <CardZoom n={n} title={title} cacheKey={cacheKey} getCard={getCard} disabled={busy}>
          <div
            ref={boxRef}
            className={`w-full overflow-hidden transition-opacity motion-reduce:transition-none ${dimmed ? 'opacity-50' : ''}`}
            style={{ height: CARD_HEIGHT[format] * scale }}
          >
            <div
              ref={naturalRef}
              data-theme={theme}
              // The explicit size keeps the slot the same height while the browser skips laying out cards that are far off screen.
              // Exports still work: html-to-image reads styles, which makes the browser lay a skipped card out on demand.
              style={{ ...wrapperStyle, width: CARD_WIDTH, height: CARD_HEIGHT[format], transform: `scale(${scale})`, transformOrigin: 'top left', contentVisibility: 'auto' }}
            >
              <CardScopeContext.Provider value={scope}>{children}</CardScopeContext.Provider>
            </div>
          </div>
        </CardZoom>
        {hidden && !skipped && (
          <span className="pointer-events-none absolute left-2 top-2 rounded-full border border-line bg-bg px-3 py-1 text-xs font-semibold text-ink">
            {t('cardActions.hiddenChip')}
          </span>
        )}
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          aria-label={shareLabel ?? t('cardActions.shareName', { title })}
          disabled={busy}
          onClick={() => run((card) => shareOrDownload(card, filename, cacheKey))}
          className={`min-h-11 flex-1 rounded-xl bg-green text-sm font-bold text-bg transition motion-reduce:transition-none hover:brightness-110 ${ring} disabled:opacity-50`}
        >
          {shareLabel ?? t('cardActions.share')}
        </button>
        <button
          type="button"
          aria-label={t('cardActions.downloadName', { title })}
          disabled={busy}
          onClick={() => run((card) => download(card, filename, cacheKey))}
          className={`min-h-11 flex-1 rounded-xl border border-line text-sm font-semibold text-ink transition motion-reduce:transition-none hover:bg-elev ${ring} disabled:opacity-50`}
        >
          {t('cardActions.downloadPng')}
        </button>
      </div>
      {skipped ? (
        <p data-card-skipped className="text-sm text-mut">{t('cardActions.skippedNote')}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line text-ink transition motion-reduce:transition-none hover:bg-elev has-[:checked]:border-green has-[:disabled]:cursor-default has-[:disabled]:opacity-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-green">
            <input
              type="checkbox"
              data-include-toggle={n}
              checked={!hidden}
              disabled={busy}
              onChange={(e) => onHiddenChange(!e.target.checked)}
              className="sr-only"
            />
            {hidden ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5 text-green" />}
            <span className="sr-only">{t('cardActions.showCard', { title })}</span>
          </label>
          {move && <ReorderButtons title={title} canUp={move.canUp} canDown={move.canDown} disabled={busy} onMove={move.onMove} />}
          <EditHeadline title={title} value={headline ?? ''} disabled={busy} onChange={onHeadlineChange} />
        </div>
      )}
      {shown && (
        <p role="status" data-share-status className="text-xs text-mut">{shown}</p>
      )}
    </div>
  );
}
