import type { CardProps, MonthCount } from '@/lib/types';
import { monthLabel, nf } from '@/lib/format';
import { CardShell, Empty, Pill } from './CardShell';

const MAX_BARS = 24;
const MIN_BAR = 4;
const STUB = 3;
const POST_CHART_PX = 150;
const POST_CHART_CAPTION_PX = 130; // Post chart height when the "Last 24 months shown" line also has to fit
const STORY_CHART_PX = 250;

const messages = (n: number) => `${nf(n)} ${n === 1 ? 'message' : 'messages'}`;

export function MonthsCard({ stats: s, format }: CardProps) {
  const { counts, busiest, quietest } = s.months;
  const story = format === 'story';
  const shown = counts.slice(-MAX_BARS);
  const max = Math.max(1, ...shown.map((c) => c.count));
  const captioned = counts.length > MAX_BARS;
  const chartH = story ? STORY_CHART_PX : captioned ? POST_CHART_CAPTION_PX : POST_CHART_PX;
  const withYear = counts.length > 0 && counts[0].month.slice(0, 4) !== counts[counts.length - 1].month.slice(0, 4);
  const mon = (c: MonthCount) => monthLabel(c.month, withYear);
  const every = shown.length > 13 ? 3 : 1;

  const label = counts.length === 0 || busiest === null
    ? 'Year in months card: not enough data yet.'
    : `Year in months card: ${nf(counts.length)} ${counts.length === 1 ? 'month' : 'months'}; peak ${mon(busiest)} with ${messages(busiest.count)}${quietest ? `; went quiet in ${mon(quietest)} with ${messages(quietest.count)}` : ''}.`;

  return (
    <CardShell id="card-9" eyebrow="09 · Year in Months" accent="a1" headline="The year, month by month." format={format} label={label}>
      <div data-months className="flex min-h-0 flex-col gap-3.5">
        {counts.length === 0 || busiest === null ? (
          <Empty>No messages in this range, so no months to show.</Empty>
        ) : (
          <>
            <div aria-hidden="true" className="flex flex-col gap-1.5">
              <div className="flex items-end justify-center gap-[3px]" style={{ height: chartH + 18 }}>
                {shown.map((c, i) => {
                  const isBusiest = c.month === busiest.month;
                  const isQuietest = quietest !== null && c.month === quietest.month;
                  const h = c.count === 0 ? STUB : Math.max(MIN_BAR, Math.round((c.count / max) * chartH));
                  const place = i < shown.length / 3 ? 'left-0' : i >= (shown.length * 2) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2';
                  return (
                    <div key={c.month} className="relative flex h-full min-w-0 max-w-[28px] flex-1 items-end">
                      {isBusiest && (
                        <span className={`absolute whitespace-nowrap text-[10px] font-bold leading-none text-[color:var(--c-a1-ink)] ${place}`} style={{ bottom: h + 3 }}>{nf(c.count)}</span>
                      )}
                      <div
                        data-month-bar
                        {...(isBusiest ? { 'data-busiest': '' } : {})}
                        className="w-full rounded-t-[3px]"
                        style={{
                          height: h,
                          background: isBusiest ? 'var(--c-a1-ink)' : 'var(--c-a2-soft)',
                          outline: isQuietest ? '1.5px dashed var(--c-mut)' : undefined,
                          outlineOffset: isQuietest ? '1px' : undefined,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-center gap-[3px]">
                {shown.map((c, i) => (
                  <span key={c.month} className="min-w-0 max-w-[28px] flex-1 overflow-visible whitespace-nowrap text-center text-[10px] font-semibold leading-none text-[color:var(--c-mut)]">
                    {i % every === 0 ? monthLabel(c.month).charAt(0) : ''}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex flex-col items-start gap-2">
              <Pill tone="green">📈 Peak month: {mon(busiest)} · {messages(busiest.count)}</Pill>
              {quietest && (
                <Pill>{quietest.count === 0 ? `🤫 Total silence in ${mon(quietest)}.` : `🤫 Went quiet in ${mon(quietest)} · ${messages(quietest.count)}`}</Pill>
              )}
            </div>
            {captioned && <p className="text-[11px] text-[color:var(--c-mut)]">Last {MAX_BARS} months shown</p>}
          </>
        )}
      </div>
    </CardShell>
  );
}
