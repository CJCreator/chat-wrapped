import { useContext } from 'react';
import { headlineSize, labelWithHeadline } from '@/lib/cardText';
import type { CardFormat } from '@/lib/types';
import { CARD_W, POST_H, STORY_H } from '@/lib/format';
import { SITE_HOST } from '@/lib/site';
import { CardScopeContext } from './scope';

export type Accent = 'a1' | 'a2' | 'a3'; // green, purple, yellow (theme-swappable)

/** 400 px wide; 500 tall (post) or 1920/2.7 tall (story). Export at pixelRatio 2.7 → 1080×1350 / 1080×1920. */
export function CardShell({ id, eyebrow, accent, headline, format = 'post', label, children }: {
  id: string; eyebrow: string; accent: Accent; headline: string; format?: CardFormat; label: string; children: React.ReactNode;
}) {
  const story = format === 'story';
  const { kind, headline: custom } = useContext(CardScopeContext);
  const scopeProps =
    kind === 'live'
      ? { id, 'data-card': '', role: 'img', 'aria-label': labelWithHeadline(label, custom) }
      : kind === 'story'
        ? { 'data-card-story': '', role: 'img', 'aria-label': labelWithHeadline(label, custom) }
        : { 'data-card-decorative': '', 'aria-hidden': true as const };
  return (
    <div
      {...scopeProps}
      lang="en"
      data-format={format}
      style={{ width: CARD_W, height: story ? STORY_H : POST_H }}
      className="flex flex-col gap-4 overflow-hidden rounded-[28px] border border-[var(--c-line)] bg-[var(--c-card)] p-7 text-[color:var(--c-ink)]"
    >
      <div className="flex items-center gap-2">
        <span className="size-2 shrink-0 rounded-full" style={{ background: `var(--c-${accent})` }} />
        <span className="truncate text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: `var(--c-${accent}-ink)` }}>{eyebrow}</span>
      </div>
      {custom ? (
        <h2
          data-custom-headline
          className="-my-[0.12em] truncate py-[0.12em] font-display leading-[1.05] tracking-[-0.01em]"
          style={{ fontSize: headlineSize(custom) }}
        >{custom}</h2>
      ) : (
        <h2 className="font-display text-[30px] leading-[1.05] tracking-[-0.01em]">{headline}</h2>
      )}
      <div data-card-body className={`flex min-h-0 flex-1 flex-col overflow-hidden ${story ? 'justify-evenly gap-5' : 'gap-3.5'}`}>{children}</div>
      <div data-card-stamp className="box-border flex h-4 shrink-0 items-center justify-between gap-2 border-t border-[var(--c-line)] leading-none">
        <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.14em] text-[color:var(--c-mut)]">Chat Wrapped ’26</span>
        {SITE_HOST
          ? <span className="font-display truncate text-[12px] text-[color:var(--c-a1-ink)]">{SITE_HOST}</span>
          : <span className="truncate text-[12px] text-[color:var(--c-faint)]">100% on-device</span>}
      </div>
    </div>
  );
}

export const Pill = ({ children, tone = 'elev' }: { children: React.ReactNode; tone?: 'elev' | 'yellow' | 'green' }) => (
  <span
    className={`inline-flex max-w-full items-center rounded-full px-3.5 py-2 text-[13px] font-semibold ${
      tone === 'yellow' ? 'bg-[var(--c-a3)] text-[color:var(--c-on-a3)]' : tone === 'green' ? 'bg-[var(--c-a1)] text-[color:var(--c-on-a1)]' : 'bg-[var(--c-elev)] text-[color:var(--c-ink)]'
    }`}
  ><span className="truncate">{children}</span></span>
);

export const Label = ({ children, accent = 'a1' }: { children: React.ReactNode; accent?: Accent | 'soft' | 'mut' }) => (
  <span
    className="text-[10px] font-bold uppercase tracking-[0.12em]"
    style={{ color: accent === 'mut' ? 'var(--c-mut)' : accent === 'soft' ? 'var(--c-a2-soft)' : `var(--c-${accent}-ink)` }}
  >{children}</span>
);

/** Friendly one-liner shown when a stat has no data. */
export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-[18px] border border-dashed border-[var(--c-line)] px-[18px] py-4 text-[13px] leading-snug text-[color:var(--c-mut)]">{children}</p>
);
