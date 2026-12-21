import type { CardProps } from '@/lib/types';
import { duration, fitSize, hourLabel, nf } from '@/lib/format';
import { CardShell, Empty } from './CardShell';

export function PersonalCard({ stats, format }: CardProps) {
  const p = stats.personal;
  const story = format === 'story';
  const hasData = !!p && p.messages > 0;

  const rows = p
    ? [
        p.medianReplySeconds !== null && { key: 'reply', label: 'Median reply', value: duration(p.medianReplySeconds) },
        p.chatsStarted > 0 && { key: 'starts', label: 'Chats started', value: nf(p.chatsStarted) },
        p.peakHour !== null && { key: 'hour', label: 'Peak hour', value: hourLabel(p.peakHour) },
        p.favouriteEmoji && { key: 'emoji', label: 'Favourite emoji', value: `${p.favouriteEmoji.emoji} × ${nf(p.favouriteEmoji.count)}`, text: p.favouriteEmoji.emoji, count: nf(p.favouriteEmoji.count) },
        p.topWord && { key: 'word', label: 'Most-used word', value: `“${p.topWord.word}” × ${nf(p.topWord.count)}`, text: `“${p.topWord.word}”`, count: nf(p.topWord.count) },
        p.longestMessageLength !== null && { key: 'long', label: 'Longest message', value: `${nf(p.longestMessageLength)} characters` },
      ]
        .filter((r) => r !== false && r !== null)
        .map((r) => ({ text: r.value, count: '', ...r }))
    : [];
  const shown = story ? rows : rows.slice(0, 4);

  const label = hasData
    ? `Your year card for ${p.name}: ${nf(p.messages)} ${p.messages === 1 ? 'message' : 'messages'}, ${p.sharePct}% of the chat, number ${p.rank} of ${p.of}${shown.length > 0 ? `; ${shown.map((r) => `${r.label.toLowerCase()} ${r.value}`).join(', ')}` : ''}.`
    : 'Your year card: not enough data yet.';

  const total = hasData ? nf(p.messages) : '';

  return (
    <CardShell id="card-10" eyebrow="10 · Your Year" accent="a1" headline="Your year in the chat." format={format} label={label}>
      <div data-personal className={`flex min-h-0 flex-col ${story ? 'gap-5' : 'gap-3'}`}>
        {hasData ? (
          <>
            <span dir="auto" className="line-clamp-2 break-words font-display text-[22px] leading-[1.15] tracking-[-0.01em] [overflow-wrap:anywhere]">{p.name}</span>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline gap-2">
                <span className="whitespace-nowrap font-display leading-none tracking-[-0.04em] text-[color:var(--c-a1-ink)]" style={{ fontSize: fitSize(total, story ? 250 : 220, story ? 72 : 52, 32) }}>{total}</span>
                <span className="font-display text-lg text-[color:var(--c-mut)]">{p.messages === 1 ? 'message' : 'messages'}</span>
              </div>
              <span className="text-[13px] font-semibold text-[color:var(--c-mut)]">{p.sharePct}% of the chat · #{p.rank} of {nf(p.of)}</span>
            </div>
            {shown.length > 0 && (
              <div className={`flex flex-col rounded-[18px] bg-[var(--c-elev)] px-[18px] ${story ? 'py-2' : 'py-0.5'}`}>
                {shown.map((r) => (
                  <div key={r.key} className={`flex min-w-0 items-baseline justify-between gap-3 border-b border-[var(--c-line)] last:border-b-0 ${story ? 'py-3' : 'py-2'}`}>
                    <span className="shrink-0 text-[12px] text-[color:var(--c-mut)]">{r.label}</span>
                    <span className="flex min-w-0 items-baseline justify-end gap-1 text-[14px] font-bold text-[color:var(--c-ink)]">
                      <span dir="auto" className="min-w-0 truncate">{r.text}</span>
                      {r.count && <span className="shrink-0 whitespace-nowrap">× {r.count}</span>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : p ? (
          <Empty>{p.name} didn’t post in this range. Try All time.</Empty>
        ) : (
          <Empty>Pick yourself above to see your card.</Empty>
        )}
      </div>
    </CardShell>
  );
}
