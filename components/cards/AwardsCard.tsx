import type { CardProps, MediaAward, MediaType } from '@/lib/types';
import { MEDIA_LABELS, nf } from '@/lib/format';
import { AWARD_TITLES, ROASTS, pickLine, type AwardKey } from '@/lib/roasts';
import { CardShell, Empty } from './CardShell';

// Post body is about 334 px. A row is about 52 px without its roast, 17 px more with it.
const POST_BODY_PX = 326;
const ROW_PX = 52;
const ROW_GAP_PX = 10;
const ROAST_PX = 17;

interface Row { key: AwardKey; sender: string; stat: string; seed: number }

const plainTitle = (key: AwardKey) => AWARD_TITLES[key].replace(/\s*\p{Extended_Pictographic}+$/u, '');

function mediaStat(m: MediaAward, kinds: number) {
  const split = (Object.keys(m.byType) as MediaType[])
    .filter((t) => t !== 'other' && m.byType[t] > 0)
    .sort((a, b) => m.byType[b] - m.byType[a])
    .slice(0, kinds)
    .map((t) => `${nf(m.byType[t])} ${MEDIA_LABELS[t][m.byType[t] === 1 ? 0 : 1]}`);
  return [`${nf(m.count)} media`, ...split].join(' · ');
}

export function AwardsCard({ stats: s, nameOf, format }: CardProps) {
  const story = format === 'story';
  const a = s.awards;
  const rows = [
    a.ghost && { key: 'ghost', sender: a.ghost.sender, stat: `Didn't reply within a day to ${a.ghost.ignoredPct}% of messages`, seed: a.ghost.ignoredPct },
    a.killer && { key: 'killer', sender: a.killer.sender, stat: `Last word before ${nf(a.killer.count)} long silences`, seed: a.killer.count },
    a.mediaHoarder && { key: 'media', sender: a.mediaHoarder.sender, stat: mediaStat(a.mediaHoarder, story ? 3 : 2), seed: a.mediaHoarder.count },
    a.linkDropper && { key: 'links', sender: a.linkDropper.sender, stat: `${nf(a.linkDropper.count)} links shared`, seed: a.linkDropper.count },
    a.mostMentioned && { key: 'mentions', sender: a.mostMentioned.sender, stat: `Tagged ${nf(a.mostMentioned.count)} times`, seed: a.mostMentioned.count },
  ].filter((r): r is Row => Boolean(r));

  // Post drops roasts from the bottom row up until the rows fit; Story always keeps them all.
  const spare = POST_BODY_PX - rows.length * ROW_PX - Math.max(0, rows.length - 1) * ROW_GAP_PX;
  const roasts = story ? rows.length : Math.max(0, Math.min(rows.length, Math.floor(spare / ROAST_PX)));

  const label = rows.length === 0
    ? 'Group awards card: not enough data yet.'
    : `Group awards card: ${rows.map((r) => `${plainTitle(r.key)} ${nameOf(r.sender)}`).join('; ')}.`;
  return (
    <CardShell id="card-7" eyebrow="07 · Group Awards" accent="a3" headline="The group awards." format={format} label={label}>
      <div data-awards className={`flex min-h-0 flex-col ${story ? 'flex-1 justify-evenly' : 'gap-2.5'}`}>
        {rows.length === 0 && <Empty>Not enough drama for awards yet. Check back after a few hundred messages.</Empty>}
        {rows.map((r, i) => (
          <div key={r.key} data-award={r.key} className="flex min-w-0 flex-col gap-px border-l-2 border-[var(--c-a3)] pl-3">
            <span className="truncate text-[10px] font-bold uppercase leading-[12px] tracking-[0.12em]" style={{ color: 'var(--c-a3-ink)' }}>{AWARD_TITLES[r.key]}</span>
            <span dir="auto" className="font-display truncate text-[17px] leading-tight">{nameOf(r.sender)}</span>
            <span className={`text-xs leading-snug text-[color:var(--c-mut)] ${story ? 'line-clamp-2' : 'truncate'}`}>{r.stat}</span>
            {i < roasts && (
              <span className={`text-xs italic leading-snug text-[color:var(--c-ink)] ${story ? 'line-clamp-2' : 'line-clamp-1'}`}>{pickLine(ROASTS[r.key], r.seed)}</span>
            )}
          </div>
        ))}
      </div>
    </CardShell>
  );
}
