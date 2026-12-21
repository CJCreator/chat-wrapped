import type { CardProps } from '@/lib/types';
import { DAYS, hourLabel, nf } from '@/lib/format';
import { CardShell, Empty, Pill } from './CardShell';

export function NightOwlCard({ stats: s, format }: CardProps) {
  const max = Math.max(...s.hourlyCounts, 0);
  const owl = s.busiestHour >= 19 || s.busiestHour < 4;
  return (
    <CardShell id="card-3" eyebrow="03 · Night Owl vs. Early Bird" accent="a3" headline="When the chat comes alive." format={format}>
      {max === 0 ? (
        <Empty>No messages in this range, so no busy hours to show.</Empty>
      ) : (
        <>
          <div className="text-base font-semibold text-[color:var(--c-a3-ink)]">Peak hour: {hourLabel(s.busiestHour)} {owl ? '🦉' : '🐦'}</div>
          <div className={`flex items-end gap-[3px] ${format === 'story' ? 'h-[220px]' : 'h-[130px]'}`}>
            {s.hourlyCounts.map((v, h) => (
              <div key={h} className="flex-1 rounded-[3px]" style={{
                height: `${Math.max(5, (v / max) * 100)}%`,
                background: h === s.busiestHour ? 'var(--c-a3)' : h >= 19 ? 'var(--c-a2)' : 'var(--c-bar-quiet)',
              }} />
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-[color:var(--c-faint)]">{['12AM', '6AM', '12PM', '6PM', '11PM'].map((t) => <span key={t}>{t}</span>)}</div>
          <div><Pill>📆 Busiest day: {DAYS[s.busiestDayOfWeek]}</Pill></div>
          <div><Pill tone="yellow">🔥 Longest streak: {nf(s.longestStreakDays)} {s.longestStreakDays === 1 ? 'day' : 'days'}</Pill></div>
        </>
      )}
    </CardShell>
  );
}
