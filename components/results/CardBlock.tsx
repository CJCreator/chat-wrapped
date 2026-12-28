'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, CircleAlert, Download, Eye, EyeOff, LoaderCircle, Pencil, Share2 } from 'lucide-react';
import { CardScopeContext } from '@/components/cards/scope';
import { button } from '@/components/ui/button';
import { download, shareOrDownload, warmCard } from '@/lib/export';
import { useT } from '@/lib/i18n/I18nProvider';
import type { CardFormat, ThemeName } from '@/lib/types';
import type { ShareResult } from '@/types/chat';
import { CardZoom } from './CardZoom';
import { EditCard, type CardMove } from './EditCard';
import { SLOT } from './layout';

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
  move?: CardMove;
  /** Accessible name of the block, e.g. "Chatterbox, card 2 of 9". */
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
  const editId = useId();
  const [editing, setEditing] = useState(false);
  const [working, setWorking] = useState<'share' | 'download' | null>(null);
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

  const run = async (kind: 'share' | 'download') => {
    const card = getCard();
    if (!card || busy) return;
    onBusyChange(true);
    setWorking(kind);
    setResult(null);
    try {
      const outcome = await (kind === 'share' ? shareOrDownload : download)(card, filename, cacheKey);
      if (outcome !== 'cancelled') {
        setResult({ key: cacheKey, status: outcome === 'shared' ? 'shared' : 'saved' });
        onExported(outcome);
      }
    } catch {
      setResult({ key: cacheKey, status: 'failed' });
    } finally {
      onBusyChange(false);
      setWorking(null);
    }
  };

  const status = result && result.key === cacheKey ? result.status : null;
  const StatusIcon = status === 'failed' ? CircleAlert : Check;

  return (
    <div data-card-slot={n} role="group" aria-label={positionLabel} className={`flex flex-col gap-3 ${SLOT}`}>
      <div className="relative">
        <CardZoom title={title} cacheKey={cacheKey} getCard={getCard} format={format} disabled={busy}>
          <div
            ref={boxRef}
            className={`w-full overflow-hidden rounded-card transition-opacity motion-reduce:transition-none ${dimmed ? 'opacity-50' : ''}`}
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
          <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-canvas px-3 py-1 text-xs font-semibold">
            <EyeOff size={14} aria-hidden="true" />
            {t('cardActions.hiddenChip')}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={shareLabel ?? t('cardActions.shareName', { title })}
          disabled={busy}
          onClick={() => run('share')}
          className={`${button('secondary')} min-w-0 flex-1 basis-24`}
        >
          {working === 'share' ? <Spinner /> : <Share2 size={18} aria-hidden="true" className="shrink-0" />}
          {shareLabel ?? t('cardActions.share')}
        </button>
        <button
          type="button"
          aria-label={t('cardActions.downloadName', { title })}
          title={t('cardActions.downloadPng')}
          disabled={busy}
          onClick={() => run('download')}
          className={button('outline', 'icon')}
        >
          {working === 'download' ? <Spinner /> : <Download size={18} aria-hidden="true" />}
        </button>
        {!skipped && (
          <>
            <label title={t('cardActions.showCard', { title })} className={`${button('outline', 'icon')} focus-ring-within has-disabled:cursor-not-allowed has-disabled:opacity-50`}>
              <input
                type="checkbox"
                data-include-toggle={n}
                checked={!hidden}
                disabled={busy}
                onChange={(e) => onHiddenChange(!e.target.checked)}
                className="sr-only"
              />
              {hidden ? <EyeOff size={18} aria-hidden="true" className="text-muted" /> : <Eye size={18} aria-hidden="true" />}
              <span className="sr-only">{t('cardActions.showCard', { title })}</span>
            </label>
            <button
              type="button"
              aria-label={t('cardActions.editName', { title })}
              aria-expanded={editing}
              aria-controls={editId}
              disabled={busy}
              onClick={() => setEditing((open) => !open)}
              className={`${button('outline')} px-3 aria-expanded:bg-raised`}
            >
              <Pencil size={16} aria-hidden="true" className="shrink-0" />
              {t('cardActions.edit')}
            </button>
          </>
        )}
      </div>
      {editing && !skipped && (
        <EditCard id={editId} title={title} headline={headline ?? ''} onHeadlineChange={onHeadlineChange} move={move} disabled={busy} />
      )}
      {skipped && <p data-card-skipped className="text-sm text-muted text-pretty">{t('cardActions.skippedNote')}</p>}
      {/* Always takes up its line, so "Saved" never pushes the cards below it down. */}
      <p
        role="status"
        data-share-status={status ? '' : undefined}
        className={`-mt-1 flex min-h-5 items-center gap-1.5 text-sm font-medium ${status === 'failed' ? 'text-danger-ink' : 'text-accent-ink'}`}
      >
        {status && <StatusIcon size={16} aria-hidden="true" className="shrink-0" />}
        {status && t(`cardActions.${status}`)}
      </p>
    </div>
  );
}

const Spinner = () => <LoaderCircle size={18} aria-hidden="true" className="shrink-0 animate-spin motion-reduce:animate-none" />;
