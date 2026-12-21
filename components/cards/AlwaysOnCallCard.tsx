import type { CardProps } from '@/lib/types';
import { duration, fitSize, top } from '@/lib/format';
import { CardShell, Empty, Label } from './CardShell';

export function AlwaysOnCallCard({ stats: s, nameOf, format }: CardProps) {
  const [starter] = top(s.conversationStarters, 1);
  const [fast] = Object.entries(s.medianReplyTimeSeconds).sort((a, b) => a[1] - b[1]);
  const time = fast ? duration(fast[1]) : '';
  return (
    <CardShell id="card-5" eyebrow="05 · Conversation Starter" accent="a1" headline="Always on call." format={format}>
      {starter ? (
        <div className="flex flex-col gap-1 rounded-[20px] border border-[var(--c-a1)] bg-[var(--c-panel1)] px-5 py-[18px]">
          <Label accent="a1">The chat reviver</Label>
          <span dir="auto" className="font-display truncate text-[34px]">{nameOf(starter[0])}</span>
          <span className="text-[13px] text-[color:var(--c-mut)]">Restarted dead chats {starter[1]} {starter[1] === 1 ? 'time' : 'times'}</span>
          <span className="text-xs text-[color:var(--c-faint)]">after 6h+ of silence</span>
        </div>
      ) : (
        <Empty>No dead chat was ever brought back to life. Nobody went quiet for 6 hours.</Empty>
      )}
      {fast ? (
        <div className="flex flex-col gap-1 rounded-[20px] border border-[var(--c-a2)] bg-[var(--c-panel2)] px-5 py-[18px]">
          <Label accent="soft">The fast responder</Label>
          <span dir="auto" className="font-display truncate text-[34px]">{nameOf(fast[0])}</span>
          <span className="whitespace-nowrap font-display leading-none tracking-[-0.02em] text-[color:var(--c-a2-soft)]" style={{ fontSize: fitSize(time, 316, 44, 28) }}>{time}</span>
          <span className="text-xs text-[color:var(--c-mut)]">median reply time</span>
        </div>
      ) : (
        <Empty>Not enough back-and-forth to crown a fast responder. It takes two to reply.</Empty>
      )}
    </CardShell>
  );
}
