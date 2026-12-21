import type { CardProps } from '@/lib/types';
import { fitSize, nf, silence, truncate } from '@/lib/format';
import { CardShell, Empty, Label } from './CardShell';

export function HallOfFameCard({ stats: s, nameOf, format }: CardProps) {
  const m = s.longestMessage, q = s.longestSilence;
  const gap = q ? silence(q.durationHours) : '';
  return (
    <CardShell id="card-6" eyebrow="06 · The Hall of Fame" accent="a2" headline="Unforgettable moments." format={format}>
      {m ? (
        <div className="flex min-h-0 gap-3.5 px-1">
          <div className="w-1 shrink-0 rounded-sm bg-[var(--c-a2)]" />
          <div className="flex min-w-0 flex-col gap-2">
            <span className="flex gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[color:var(--c-a2-soft)]">
              <span className="shrink-0">Longest message ·</span>
              <span dir="auto" className="truncate">{nameOf(m.sender)}</span>
              <span className="shrink-0">· {nf(m.length)} chars</span>
            </span>
            <p dir="auto" className="line-clamp-6 break-words text-[15px] leading-[1.4]">“{truncate(m.text, 140)}”</p>
          </div>
        </div>
      ) : (
        <Empty>No standout message yet. Nobody wrote an essay.</Empty>
      )}
      {q ? (
        <div className="flex shrink-0 flex-col gap-1 rounded-[18px] border border-[var(--c-a3)] bg-[var(--c-elev)] px-[18px] py-4">
          <Label accent="a3">Longest silence broken</Label>
          <span className="whitespace-nowrap font-display tracking-[-0.01em] text-[color:var(--c-a3-ink)]" style={{ fontSize: fitSize(gap, 306, 32, 20) }}>{gap}</span>
          <span className="flex gap-1 text-[13px] text-[color:var(--c-mut)]">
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
