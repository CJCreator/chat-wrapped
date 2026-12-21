import type { CardProps } from '@/lib/types';
import { crown, duration, fitSize, nf } from '@/lib/format';
import { CardShell, Empty, Label } from './CardShell';

const COL = 'flex min-w-0 flex-col gap-2 overflow-hidden rounded-[20px] border px-5 py-4';
const NAME_WIDTH = 130;
const NAME_MAX = 20;
const NAME_MIN = 13;
const GLYPH_EM = 0.62;

function Name({ children }: { children: string }) {
  const longest = children.split(/\s+/).reduce((a, w) => (w.length > a.length ? w : a), '');
  const size = fitSize(longest, NAME_WIDTH, NAME_MAX, NAME_MIN);
  const fits = longest.length * size * GLYPH_EM <= NAME_WIDTH;
  return (
    <span dir="auto" className={`font-display leading-[1.15] ${fits ? 'line-clamp-2' : 'truncate'}`} style={{ fontSize: size, overflowWrap: 'normal', wordBreak: 'normal' }}>
      {children}
    </span>
  );
}

export function AlwaysOnCallCard({ stats: s, nameOf, format }: CardProps) {
  const reviver = crown(s.conversationStarters);
  const fast = s.memberCount >= 2 ? crown(s.medianReplyTimeSeconds, { lowest: true }) : null;
  const time = fast ? duration(fast[1]) : '';
  const count = reviver ? nf(reviver[1]) : '';
  const replies = (name: string) => s.replyCounts?.[name] ?? 0;
  const starts = (name: string) => s.conversationStarters[name] ?? 0;

  const parts = [
    reviver && `chat reviver ${nameOf(reviver[0])} with ${count} ${reviver[1] === 1 ? 'restart' : 'restarts'}`,
    fast && `fastest responder ${nameOf(fast[0])}, median reply ${time}`,
  ].filter(Boolean);
  const label = parts.length > 0 ? `Always on call card: ${parts.join('; ')}.` : 'Always on call card: not enough data yet.';
  return (
    <CardShell id="card-5" eyebrow="05 · Conversation Starter" accent="a1" headline="Always on call." format={format} label={label}>
      <div data-vs className="relative grid min-h-0 flex-1 grid-cols-2 gap-3">
        {reviver ? (
          <div className={COL} style={{ borderColor: 'var(--c-a1)', background: 'var(--c-panel1)' }}>
            <Label accent="a1">The chat reviver</Label>
            <Name>{nameOf(reviver[0])}</Name>
            <div className="mt-auto flex flex-col gap-1">
              <span className="whitespace-nowrap font-display leading-none tracking-[-0.02em]" style={{ fontSize: fitSize(count, 126, 40, 22) }}>{count}</span>
              <span className="text-[12px] leading-snug text-[color:var(--c-mut)]">{reviver[1] === 1 ? 'restart' : 'restarts'} after 6h+ of silence</span>
              {s.replyCounts && (
                <span className="text-[11px] leading-snug text-[color:var(--c-faint)]">starts {nf(starts(reviver[0]))} · replies {nf(replies(reviver[0]))}</span>
              )}
            </div>
          </div>
        ) : (
          <Empty>No dead chat was ever revived. Nobody went quiet for 6 hours.</Empty>
        )}
        {fast ? (
          <div className={COL} style={{ borderColor: 'var(--c-a2)', background: 'var(--c-panel2)' }}>
            <Label accent="soft">The fast responder</Label>
            <Name>{nameOf(fast[0])}</Name>
            <div className="mt-auto flex flex-col gap-1">
              <span className="whitespace-nowrap font-display leading-none tracking-[-0.02em] text-[color:var(--c-a2-soft)]" style={{ fontSize: fitSize(time, 126, 36, 20) }}>{time}</span>
              <span className="text-[12px] leading-snug text-[color:var(--c-mut)]">median reply time</span>
              {s.replyCounts && (
                <span className="text-[11px] leading-snug text-[color:var(--c-faint)]">starts {nf(starts(fast[0]))} · replies {nf(replies(fast[0]))}</span>
              )}
            </div>
          </div>
        ) : (
          <Empty>Not enough back-and-forth to crown a fast responder yet.</Empty>
        )}
        <span
          aria-hidden
          style={{ transform: 'translate(-50%, -50%)' }}
          className="absolute left-1/2 top-1/2 flex size-10 items-center justify-center rounded-full border-[3px] border-[var(--c-card)] bg-[var(--c-a3)] font-display text-[13px] font-bold text-[color:var(--c-on-a3)]"
        >VS</span>
      </div>
    </CardShell>
  );
}
