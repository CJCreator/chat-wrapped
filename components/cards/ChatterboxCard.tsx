import type { CardProps } from '@/lib/types';
import { nf, pct, top } from '@/lib/format';
import { CardShell, Empty, Pill } from './CardShell';

const SHOWN = 5;

export function ChatterboxCard({ stats: s, nameOf, format }: CardProps) {
  const rows = top(s.messagesBySender, SHOWN);
  const everyone = Object.entries(s.messagesBySender);
  const others = everyone.length > SHOWN ? top(s.messagesBySender, everyone.length).slice(SHOWN) : [];
  const othersCount = others.reduce((sum, [, n]) => sum + n, 0);
  const othersPct = pct(othersCount, s.totalMessages);
  // Every bar is scaled to the biggest share on the card, so none can pass 100%.
  const scale = Math.max(pct(rows[0]?.[1] ?? 0, s.totalMessages), othersPct) || 1;
  const champ = s.doubleTextChampion;
  // Post has no spare height once the "Others" row is there, so the pill gives way first.
  const showChamp = champ !== null && (format === 'story' || others.length === 0);
  const podium = rows.slice(0, 3).map(([name, n]) => `${nameOf(name)} with ${nf(n)}`).join(', ');
  const label = rows.length === 0
    ? 'Chatterbox card: not enough data yet.'
    : `Chatterbox card: top senders ${podium}${others.length > 0 ? `; others ${nf(others.length)} ${others.length === 1 ? 'person' : 'people'}` : ''}.`;
  return (
    <CardShell id="card-2" eyebrow="02 · The Chatterbox" accent="a2" headline="Who carried the group chat?" format={format} label={label}>
      {rows.length === 0 && <Empty>No messages to rank yet. Send a few and come back.</Empty>}
      {rows.map(([name, n], i) => {
        const p = pct(n, s.totalMessages);
        return (
          <div key={name} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 gap-2 text-[15px] font-semibold">
                <span className="shrink-0">{i + 1}</span>
                <span dir="auto" className="truncate">{nameOf(name)}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap text-[13px] font-medium text-[color:var(--c-mut)]">{nf(n)} · {p}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[var(--c-elev)]">
              <div className="h-full rounded-full" style={{ width: `${Math.max(4, (p / scale) * 100)}%`, background: i === 0 ? 'var(--c-a3)' : 'var(--c-a2)' }} />
            </div>
          </div>
        );
      })}
      {others.length > 0 && (
        <div data-others-row className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-[15px] font-semibold text-[color:var(--c-mut)]">
              Others · {nf(others.length)} {others.length === 1 ? 'person' : 'people'}
            </span>
            <span className="shrink-0 whitespace-nowrap text-[13px] font-medium text-[color:var(--c-mut)]">{nf(othersCount)} · {othersPct}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--c-elev)]">
            <div className="h-full rounded-full bg-[var(--c-mut)] opacity-50" style={{ width: `${Math.max(4, (othersPct / scale) * 100)}%` }} />
          </div>
        </div>
      )}
      {rows.length === 1 && <Empty>Just one voice here. Add friends to see the race.</Empty>}
      {showChamp && champ && (
        <div className="flex">
          <Pill tone="yellow">
            <span className="flex min-w-0 gap-1">
              <span className="shrink-0">Double-text champ:</span>
              <span dir="auto" className="truncate">{nameOf(champ.sender)}</span>
              <span className="shrink-0">· {nf(champ.run)} in a row</span>
            </span>
          </Pill>
        </div>
      )}
    </CardShell>
  );
}
