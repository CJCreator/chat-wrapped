import type { CardProps } from '@/lib/types';
import { crown, nf } from '@/lib/format';
import { CardShell, Empty, Label } from './CardShell';

const PODIUM_ORDER = [1, 0, 2]; // 2nd, 1st, 3rd, left to right

export function VibeCheckCard({ stats: s, nameOf, format }: CardProps) {
  const story = format === 'story';
  const funny = crown(s.laughScores, { min: 3 });
  const emojis = s.topEmojis.slice(0, 5);
  const podium = PODIUM_ORDER.filter((i) => i < emojis.length && i < 3).map((i) => ({ ...emojis[i], rank: i }));
  const small = emojis.slice(3);
  const blockH = story ? [96, 72, 56] : [44, 34, 26];
  const words = s.topWords.slice(0, 3);

  const parts = [
    emojis.length > 0 && `top emojis ${emojis.slice(0, 3).map((e) => e.emoji).join(' ')}`,
    funny && `funniest member ${nameOf(funny[0])}`,
    words.length > 0 && `top words ${words.map((w) => w.word).join(', ')}`,
  ].filter(Boolean);
  const label = parts.length > 0 ? `Vibe check card: ${parts.join('; ')}.` : 'Vibe check card: not enough data yet.';
  return (
    <CardShell id="card-4" eyebrow="04 · The Vibe Check" accent="a3" headline="The official vibe check." format={format} label={label}>
      {emojis.length === 0 ? (
        <Empty>No emojis in this chat. Very serious people.</Empty>
      ) : (
        <div data-podium className="flex items-end gap-2">
          <div className="flex min-w-0 flex-1 items-end gap-1.5">
            {podium.map((e) => (
              <div key={e.emoji} className="flex min-w-0 flex-1 flex-col items-center">
                <span style={{ fontSize: e.rank === 0 ? 44 : 34, lineHeight: 1.15 }}>{e.emoji}</span>
                <span className="mb-1 max-w-full truncate text-[11px] font-semibold text-[color:var(--c-mut)]">{nf(e.count)}</span>
                <div
                  className={`font-display flex w-full items-center justify-center rounded-t-[10px] text-lg font-bold ${e.rank === 0 ? 'bg-[var(--c-a3)] text-[color:var(--c-on-a3)]' : 'border border-b-0 border-[var(--c-line)] bg-[var(--c-elev)]'}`}
                  style={{ height: blockH[e.rank] }}
                >
                  {e.rank + 1}
                </div>
              </div>
            ))}
          </div>
          {small.length > 0 && (
            <div className="flex w-14 shrink-0 flex-col gap-1.5">
              {small.map((e, i) => (
                <div key={e.emoji} className="flex flex-col items-center leading-tight">
                  <span className="text-[20px]">{e.emoji}</span>
                  <span className="max-w-full truncate text-[10px] font-semibold text-[color:var(--c-mut)]">#{i + 4} · {nf(e.count)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {funny ? (
        <div className="flex flex-col gap-1 rounded-[18px] border border-[var(--c-a3)] bg-[var(--c-elev)] px-[18px] py-3">
          <Label accent="a3">Funniest member</Label>
          <span dir="auto" className="font-display line-clamp-2 break-words text-[22px] leading-tight">{nameOf(funny[0])} 😂</span>
          <span className="text-xs text-[color:var(--c-mut)]">Laugh score {nf(funny[1])} · haha, lol, lmao &amp; 😂</span>
        </div>
      ) : (
        <Empty>Nobody laughed out loud. Tough crowd.</Empty>
      )}
      <Label accent="mut">Top recurring words</Label>
      {words.length === 0 ? (
        <Empty>No word came up often enough to crown.</Empty>
      ) : (
        <div className="flex gap-2">
          {words.map((w, i) => (
            <span key={w.word} dir="auto" className={`min-w-[30%] max-w-[50%] truncate rounded-full px-3.5 py-1.5 text-sm font-semibold ${i === 0 ? 'bg-[var(--c-a1)] text-[color:var(--c-on-a1)]' : 'bg-[var(--c-elev)]'}`}>#{i + 1} {w.word}</span>
          ))}
        </div>
      )}
    </CardShell>
  );
}
