import type { CardProps } from '@/lib/types';
import { nf, top } from '@/lib/format';
import { CardShell, Empty, Label } from './CardShell';

const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export function VibeCheckCard({ stats: s, nameOf, format }: CardProps) {
  const [funny] = top(s.laughScores, 1);
  const emojis = s.topEmojis.slice(0, 5);
  const words = s.topWords.slice(0, 3);
  return (
    <CardShell id="card-4" eyebrow="04 · The Vibe Check" accent="a3" headline="The official vibe check." format={format}>
      {emojis.length === 0 ? (
        <Empty>No emojis in this chat. Very serious people.</Empty>
      ) : (
        <div className="flex items-end justify-around">
          {emojis.map((e, i) => (
            <div key={e.emoji} className="flex flex-col items-center gap-1">
              <span style={{ fontSize: i === 0 ? 54 : 40, lineHeight: 1.1 }}>{e.emoji}</span>
              <span className="text-[11px] font-semibold text-[color:var(--c-mut)]">{k(e.count)}</span>
            </div>
          ))}
        </div>
      )}
      {funny ? (
        <div className="flex flex-col gap-1 rounded-[18px] border border-[var(--c-a3)] bg-[var(--c-elev)] px-[18px] py-4">
          <Label accent="a3">Funniest member</Label>
          <span dir="auto" className="font-display truncate text-[26px]">{nameOf(funny[0])} 😂</span>
          <span className="text-xs text-[color:var(--c-mut)]">Laugh score {nf(funny[1])} · haha, lol, lmao &amp; 😂</span>
        </div>
      ) : (
        <Empty>Nobody laughed out loud. Tough crowd.</Empty>
      )}
      <Label accent="mut">Top recurring words</Label>
      {words.length === 0 ? (
        <Empty>No word came up often enough to crown.</Empty>
      ) : (
        <div className="flex flex-wrap gap-2">
          {words.map((w, i) => (
            <span key={w.word} className={`max-w-full truncate rounded-full px-3.5 py-2 text-sm font-semibold ${i === 0 ? 'bg-[var(--c-a1)] text-[color:var(--c-on-a1)]' : 'bg-[var(--c-elev)]'}`}>#{i + 1} {w.word}</span>
          ))}
        </div>
      )}
    </CardShell>
  );
}
