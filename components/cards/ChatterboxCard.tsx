import type { CardProps } from '@/lib/types';
import { nf, pct, top } from '@/lib/format';
import { CardShell, Empty } from './CardShell';

export function ChatterboxCard({ stats: s, nameOf, format }: CardProps) {
  const rows = top(s.messagesBySender, 5);
  const lead = pct(rows[0]?.[1] ?? 0, s.totalMessages) || 1;
  return (
    <CardShell id="card-2" eyebrow="02 · The Chatterbox" accent="a2" headline="Who carried the group chat?" format={format}>
      {rows.length === 0 && <Empty>No messages to rank yet. Send a few and come back.</Empty>}
      {rows.map(([name, n], i) => {
        const p = pct(n, s.totalMessages);
        return (
          <div key={name} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 gap-2 text-[15px] font-semibold">
                <span className="shrink-0">{i + 1}</span>
                <span dir="auto" className="truncate">{nameOf(name)}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap text-[13px] font-medium text-[color:var(--c-mut)]">{nf(n)} · {p}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[var(--c-elev)]">
              <div className="h-full rounded-full" style={{ width: `${Math.max(4, (p / lead) * 100)}%`, background: i === 0 ? 'var(--c-a3)' : 'var(--c-a2)' }} />
            </div>
          </div>
        );
      })}
      {rows.length === 1 && <Empty>Just one voice here. Add friends to see the race.</Empty>}
    </CardShell>
  );
}
