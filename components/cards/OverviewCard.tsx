import type { CardProps } from '@/lib/types';
import { fitSize, nf } from '@/lib/format';
import { CardShell, Pill } from './CardShell';

export function OverviewCard({ stats: s, format }: CardProps) {
  const total = nf(s.totalMessages);
  return (
    <CardShell id="card-1" eyebrow="01 · The Overview" accent="a1" headline="We talked... a lot." format={format}>
      <div className="flex"><span dir="auto" className="inline-block max-w-full truncate rounded-[10px] bg-[var(--c-elev)] px-3 py-[7px] text-[13px] font-semibold">👥 {s.groupTitle}</span></div>
      <div className="whitespace-nowrap font-display leading-none tracking-[-0.04em] text-[color:var(--c-a1-ink)]" style={{ fontSize: fitSize(total, 344, 96, 40) }}>{total}</div>
      <div className="text-lg font-medium text-[color:var(--c-mut)]">messages sent</div>
      <div className="flex flex-wrap gap-2">
        <Pill tone="yellow">📅 {nf(s.activeDays)} active days</Pill>
        <Pill>{nf(s.memberCount)} {s.memberCount === 1 ? 'member' : 'members'}</Pill>
      </div>
    </CardShell>
  );
}
