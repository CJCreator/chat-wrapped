import type { CardProps } from '@/lib/types';
import { fitSize, nf, silence, truncate } from '@/lib/format';
import { CardShell, Empty, Label } from './CardShell';

export function HallOfFameCard({ stats: s, nameOf, format }: CardProps) {
  const m = s.longestMessage, q = s.longestSilence;
  const gap = q ? silence(q.durationHours) : '';
  const story = format === 'story';
  const parts = [
    m && `longest message by ${nameOf(m.sender)}, ${nf(m.length)} characters`,
    q && `longest silence ${gap}, broken by ${nameOf(q.endedBy)}`,
  ].filter(Boolean);
  const label = parts.length > 0 ? `Hall of fame card: ${parts.join('; ')}.` : 'Hall of fame card: not enough data yet.';
  return (
    <CardShell id="card-6" eyebrow="06 · The Hall of Fame" accent="a2" headline="Unforgettable moments." format={format} label={label}>
      {m ? (
        <div className="relative shrink-0 pb-1.5">
          <div data-bubble className="flex min-w-0 flex-col gap-2 rounded-[18px] bg-[var(--c-panel1)] px-[18px] py-3">
            <span className="flex min-w-0 gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[color:var(--c-a1-ink)]">
              <span dir="auto" className="truncate">{nameOf(m.sender)}</span>
              <span className="shrink-0">· longest message</span>
            </span>
            <p dir="auto" className={`break-words text-[color:var(--c-ink)] [overflow-wrap:anywhere] ${story ? 'line-clamp-6 text-[17px] leading-[1.4]' : 'line-clamp-4 text-[15px] leading-[1.4]'}`}>
              “{truncate(m.text, 140)}”
            </p>
            <span className="text-[11px] font-semibold text-[color:var(--c-mut)]">{nf(m.length)} chars</span>
          </div>
          <span aria-hidden className="absolute bottom-0 left-6 size-3.5 rotate-45 rounded-[3px] bg-[var(--c-panel1)]" />
        </div>
      ) : (
        <Empty>No standout message yet. Nobody wrote an essay.</Empty>
      )}
      {q ? (
        <div className="flex shrink-0 flex-col gap-1 rounded-[18px] border border-[var(--c-a3)] bg-[var(--c-elev)] px-[18px] py-3">
          <Label accent="a3">Longest silence broken</Label>
          <span className="whitespace-nowrap font-display tracking-[-0.01em] text-[color:var(--c-a3-ink)]" style={{ fontSize: fitSize(gap, 306, 32, 20) }}>{gap}</span>
          <span className="flex min-w-0 gap-1 text-[13px] text-[color:var(--c-mut)]">
            <span className="shrink-0">finally broken by</span>
            <span dir="auto" className="truncate">{nameOf(q.endedBy)}</span>
            <span className="shrink-0">👀</span>
          </span>
        </div>
      ) : (
        <Empty>No long silences to report. This chat never sleeps.</Empty>
      )}
    </CardShell>
  );
}
