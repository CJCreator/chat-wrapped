import type { CardProps } from '@/lib/types';
import { fitSize, initialsOf, nf } from '@/lib/format';
import { DUO_CAPTIONS, pickLine } from '@/lib/roasts';
import { CardShell, Empty, Label } from './CardShell';

function Member({ name, fill, ring }: { name: string; fill: string; ring: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2.5 text-center">
      <span
        dir="auto"
        className="font-display flex size-[88px] shrink-0 items-center justify-center overflow-hidden rounded-full border-2 text-[30px] leading-none text-[color:var(--c-ink)]"
        style={{ background: `var(${fill})`, borderColor: `var(${ring})` }}
      >
        {initialsOf(name)}
      </span>
      <span dir="auto" className="font-display line-clamp-2 w-full min-w-0 break-words text-center text-[16px] [overflow-wrap:anywhere] leading-[1.15]">{name}</span>
    </div>
  );
}

export function DuoCard({ stats: s, nameOf, format }: CardProps) {
  const story = format === 'story';
  const duo = s.duo;

  if (!duo) {
    return (
      <CardShell id="card-8" eyebrow="08 · Duo of the Year" accent="a2" headline="Duo of the year." format={format} label="Duo of the year card: not enough data yet.">
        <div data-duo>
          <Empty>No proper back-and-forth yet. Someone start a debate.</Empty>
        </div>
      </CardShell>
    );
  }

  const a = nameOf(duo.a);
  const b = nameOf(duo.b);
  const count = nf(duo.exchanges);
  const caption = s.memberCount === 2 ? DUO_CAPTIONS.twoPerson : pickLine(DUO_CAPTIONS.pair, duo.exchanges);
  const unit = duo.exchanges === 1 ? 'back-and-forth' : 'back-and-forths';
  const label = `Duo of the year card: ${a} and ${b}, ${count} back-and-forth ${duo.exchanges === 1 ? 'exchange' : 'exchanges'}, ${duo.sharePct}% of all.`;

  return (
    <CardShell id="card-8" eyebrow="08 · Duo of the Year" accent="a2" headline="Duo of the year." format={format} label={label}>
      <div data-duo className={`flex min-h-0 flex-1 flex-col ${story ? 'justify-evenly' : 'gap-4'}`}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
          <Member name={a} fill="--c-panel1" ring="--c-a1" />
          <span
            aria-hidden
            className="font-display mt-[26px] flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--c-a3)] text-[18px] font-bold leading-none text-[color:var(--c-on-a3)]"
          >⇄</span>
          <Member name={b} fill="--c-panel2" ring="--c-a2" />
        </div>
        <div className="flex flex-col items-center gap-1 text-center">
          <Label accent="soft">Most back-and-forth</Label>
          <span className="max-w-full whitespace-nowrap font-display leading-none tracking-[-0.02em]" style={{ fontSize: fitSize(count, 340, story ? 72 : 56, 32) }}>{count}</span>
          <span className="text-[14px] font-semibold text-[color:var(--c-ink)]">{unit}</span>
          <span className="text-[12px] text-[color:var(--c-mut)]">{duo.sharePct}% of all exchanges</span>
        </div>
        <p className="text-center text-[13px] italic leading-snug text-[color:var(--c-mut)]">{caption}</p>
      </div>
    </CardShell>
  );
}
