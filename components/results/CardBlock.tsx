'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { download, shareOrDownload, warmCard } from '@/lib/export';
import type { CardFormat, ThemeName } from '@/lib/types';
import { CardZoom } from './CardZoom';

const CARD_WIDTH = 400;
const CARD_HEIGHT: Record<CardFormat, number> = { post: 500, story: 711 };
const WARM_AFTER_MS = 800;

interface CardBlockProps {
  n: number;
  title: string;
  filename: string;
  theme: ThemeName;
  format: CardFormat;
  version: number;
  /** Goes up on every cover edit so a stale PNG is never reused. */
  revision: number;
  included: boolean;
  onIncludedChange: (included: boolean) => void;
  /** Visible text and name of the Share button when it is not just "Share {title}". */
  shareLabel?: string;
  /** Inline overrides (accent colours) on the same element that carries data-theme. */
  wrapperStyle?: CSSProperties;
  pending: boolean;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  children: ReactNode;
}

/**
 * The card is always laid out at its natural 400px size (inside `naturalRef`).
 * Only the outer wrapper is shrunk with a CSS transform for display, so the
 * export functions receive the unscaled card element and still produce 1080px PNGs.
 */
export function CardBlock({
  n, title, filename, theme, format, version, revision, included, onIncludedChange, shareLabel, wrapperStyle, pending, busy, onBusyChange, children,
}: CardBlockProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const naturalRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [result, setResult] = useState<{ key: string; text: string } | null>(null);
  const cacheKey = `${n}-${format}-${theme}-${version}-${revision}`;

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

  const run = async (action: (card: HTMLElement) => Promise<'shared' | 'downloaded' | 'cancelled'>) => {
    const card = getCard();
    if (!card || busy) return;
    onBusyChange(true);
    setResult(null);
    try {
      const outcome = await action(card);
      if (outcome !== 'cancelled') setResult({ key: cacheKey, text: outcome === 'shared' ? 'Shared' : 'Saved' });
    } catch {
      setResult({ key: cacheKey, text: 'Could not make the image. Please try again.' });
    } finally {
      onBusyChange(false);
    }
  };

  const shown = result && result.key === cacheKey ? result.text : '';

  return (
    <div className="flex w-[min(390px,calc(100vw-2rem))] shrink-0 snap-start flex-col gap-3 sm:w-auto sm:shrink">
      <CardZoom n={n} title={title} cacheKey={cacheKey} getCard={getCard} disabled={busy}>
        <div
          ref={boxRef}
          className="w-full overflow-hidden"
          style={{ height: CARD_HEIGHT[format] * scale }}
        >
          <div
            ref={naturalRef}
            data-theme={theme}
            style={{ ...wrapperStyle, width: CARD_WIDTH, height: CARD_HEIGHT[format], transform: `scale(${scale})`, transformOrigin: 'top left' }}
          >
            {children}
          </div>
        </div>
      </CardZoom>
      <div className="flex gap-3">
        <button
          type="button"
          aria-label={shareLabel ?? `Share ${title}`}
          disabled={busy}
          onClick={() => run((card) => shareOrDownload(card, filename, cacheKey))}
          className="min-h-11 flex-1 rounded-xl border border-line text-sm font-semibold text-ink transition hover:bg-elev outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50"
        >
          {shareLabel ?? 'Share'}
        </button>
        <button
          type="button"
          aria-label={`Download ${title} as PNG`}
          disabled={busy}
          onClick={() => run((card) => download(card, filename, cacheKey))}
          className="min-h-11 flex-1 rounded-xl bg-green text-sm font-bold text-bg transition hover:brightness-110 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green disabled:opacity-50"
        >
          Download PNG
        </button>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 text-sm font-semibold text-ink has-[:checked]:border-green has-[:disabled]:opacity-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-green">
        <input
          type="checkbox"
          data-include-toggle={n}
          checked={included}
          disabled={busy}
          onChange={(e) => onIncludedChange(e.target.checked)}
          className="peer sr-only"
        />
        <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-mut text-xs text-bg peer-checked:border-green peer-checked:bg-green">
          {included ? '✓' : ''}
        </span>
        Include {title}
      </label>
      {shown && (
        <p role="status" data-share-status className="text-xs text-mut">{shown}</p>
      )}
    </div>
  );
}
