'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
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
export function CardBlock({ n, title, filename, theme, format, version, pending, busy, onBusyChange, children }: CardBlockProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const naturalRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [result, setResult] = useState<{ key: string; text: string } | null>(null);
  const cacheKey = `${n}-${format}-${theme}-${version}`;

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
      <CardZoom title={title} cacheKey={cacheKey} getCard={getCard} disabled={busy}>
        <div
          ref={boxRef}
          className="w-full overflow-hidden"
          style={{ height: CARD_HEIGHT[format] * scale }}
        >
          <div
            ref={naturalRef}
            data-theme={theme}
            style={{ width: CARD_WIDTH, height: CARD_HEIGHT[format], transform: `scale(${scale})`, transformOrigin: 'top left' }}
          >
            {children}
          </div>
        </div>
      </CardZoom>
      <div className="flex gap-3">
        <button
          type="button"
          aria-label={`Share ${title}`}
          disabled={busy}
          onClick={() => run((card) => shareOrDownload(card, filename, cacheKey))}
          className="min-h-11 flex-1 rounded-xl border border-line text-sm font-semibold text-ink transition hover:bg-elev disabled:opacity-50"
        >
          Share
        </button>
        <button
          type="button"
          aria-label={`Download ${title} as PNG`}
          disabled={busy}
          onClick={() => run((card) => download(card, filename, cacheKey))}
          className="min-h-11 flex-1 rounded-xl bg-green text-sm font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
        >
          Download PNG
        </button>
      </div>
      {shown && (
        <p role="status" data-share-status className="text-xs text-mut">{shown}</p>
      )}
    </div>
  );
}
