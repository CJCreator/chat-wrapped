'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { download, shareOrDownload } from '@/lib/export';
import type { CardFormat, ThemeName } from '@/lib/types';

const CARD_WIDTH = 400;
const CARD_HEIGHT: Record<CardFormat, number> = { post: 500, story: 711 };

interface CardBlockProps {
  title: string;
  filename: string;
  theme: ThemeName;
  format: CardFormat;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  children: ReactNode;
}

/**
 * The card is always laid out at its natural 400px size (inside `naturalRef`).
 * Only the outer wrapper is shrunk with a CSS transform for display, so the
 * export functions receive the unscaled card element and still produce 1080px PNGs.
 */
export function CardBlock({ title, filename, theme, format, busy, onBusyChange, children }: CardBlockProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const naturalRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setScale(Math.min(1, box.clientWidth / CARD_WIDTH));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const run = async (action: (card: HTMLElement) => Promise<unknown>) => {
    const card = naturalRef.current?.firstElementChild as HTMLElement | null;
    if (!card || busy) return;
    onBusyChange(true);
    setStatus('');
    try {
      await action(card);
    } catch {
      setStatus('Could not make the image. Please try again.');
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <div className="flex w-[min(390px,calc(100vw-2rem))] shrink-0 snap-start flex-col gap-3 sm:w-auto sm:shrink">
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
      <div className="flex gap-3">
        <button
          type="button"
          aria-label={`Share ${title}`}
          disabled={busy}
          onClick={() => run((card) => shareOrDownload(card, filename))}
          className="h-11 flex-1 rounded-xl border border-line text-sm font-semibold text-ink transition hover:bg-elev disabled:opacity-50"
        >
          Share
        </button>
        <button
          type="button"
          aria-label={`Download ${title} as PNG`}
          disabled={busy}
          onClick={() => run((card) => download(card, filename))}
          className="h-11 flex-1 rounded-xl bg-green text-sm font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
        >
          Download PNG
        </button>
      </div>
      {status && <p role="status" className="text-xs text-mut">{status}</p>}
    </div>
  );
}
