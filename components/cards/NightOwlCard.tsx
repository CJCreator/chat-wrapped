import type { CardProps } from '@/lib/types';
import { DAYS, hourLabel, isNightHour, nf } from '@/lib/format';
import { CardShell, Empty, Pill } from './CardShell';

const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const AXIS = ['12AM', '6AM', '12PM', '6PM', '11PM'];

export function NightOwlCard({ stats: s, format }: CardProps) {
  const grid = s.weekHourCounts;
  const max = Math.max(0, ...grid.flat());
  const story = format === 'story';
  const cellH = story ? 34 : 17;
  let peakDay = 0;
  let peakHour = 0;
  grid.forEach((row, d) => row.forEach((v, h) => {
    if (v > grid[peakDay][peakHour]) { peakDay = d; peakHour = h; }
  }));

  const label = max === 0
    ? 'Night owl card: not enough data yet.'
    : `Night owl card: peak hour ${hourLabel(s.busiestHour)}, busiest day ${DAYS[s.busiestDayOfWeek]}, longest streak ${nf(s.longestStreakDays)} ${s.longestStreakDays === 1 ? 'day' : 'days'}.`;
  return (
    <CardShell id="card-3" eyebrow="03 · Night Owl vs. Early Bird" accent="a3" headline="When the chat comes alive." format={format} label={label}>
      {max === 0 ? (
        <Empty>No messages in this range, so no busy hours to show.</Empty>
      ) : (
        <>
          <div className="text-base font-semibold text-[color:var(--c-a3-ink)]">
            Peak hour: {hourLabel(s.busiestHour)} {isNightHour(s.busiestHour) ? '🦉' : '🐦'}
          </div>
          <div className="flex flex-col gap-[2px]">
            {grid.map((row, d) => (
              <div key={d} className="flex items-center gap-1">
                <span className="w-3 shrink-0 text-center text-[9px] font-bold leading-none text-[color:var(--c-faint)]">{DAY_INITIALS[d]}</span>
                <div className="grid min-w-0 flex-1 gap-[2px]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
                  {row.map((v, h) => {
                    const peak = d === peakDay && h === peakHour;
                    return (
                      <div
                        key={h}
                        data-heat-cell
                        className="relative rounded-[2px]"
                        style={{ height: cellH, outline: peak ? '2px solid var(--c-ink)' : undefined, outlineOffset: peak ? '-1px' : undefined, zIndex: peak ? 1 : undefined }}
                      >
                        <div
                          className="absolute inset-0 rounded-[2px]"
                          style={v === 0
                            ? { background: 'var(--c-bar-quiet)' }
                            : { background: isNightHour(h) ? 'var(--c-a2)' : 'var(--c-a3)', opacity: 0.35 + (0.65 * v) / max }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between pl-4 text-[10px] text-[color:var(--c-faint)]">{AXIS.map((t) => <span key={t}>{t}</span>)}</div>
          <div><Pill>📆 Busiest day: {DAYS[s.busiestDayOfWeek]}</Pill></div>
          <div><Pill tone="yellow">🔥 Longest streak: {nf(s.longestStreakDays)} {s.longestStreakDays === 1 ? 'day' : 'days'}</Pill></div>
        </>
      )}
    </CardShell>
  );
}
