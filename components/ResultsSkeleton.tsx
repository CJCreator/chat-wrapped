import type { ReactNode } from 'react';
import { TopBar } from '@/components/TopBar';
import { COLUMNS, DECK, HEADER, PAGE, SLOT } from '@/components/results/layout';
import type { CardFormat } from '@/lib/types';

/** The results page before there are results: same bar, same columns, same card boxes. `header` says what is going on. */
export function ResultsSkeleton({ bar, header, format, active = true }: {
  bar?: ReactNode; header?: ReactNode; format: CardFormat; active?: boolean;
}) {
  const aspect = format === 'story' ? 'aspect-[400/711]' : 'aspect-[4/5]';
  return (
    <>
      <TopBar>{bar}</TopBar>
      <main id="main" className="min-h-screen overflow-x-clip pb-16">
        <div className={PAGE}>
          <div className={COLUMNS}>
            <div className="min-w-0">
              <div className={`${HEADER} min-h-56`}>{header}</div>
              <div aria-hidden="true" className={`${DECK} overflow-hidden! ${active ? 'opacity-100' : 'opacity-40'}`}>
                {[1, 2, 3].map((n) => (
                  <div key={n} data-card-skeleton className={`${SLOT} rounded-card border border-line bg-surface ${active ? 'motion-safe:animate-pulse' : ''} ${aspect}`} />
                ))}
              </div>
            </div>
            <div aria-hidden="true" className="mt-10 hidden h-[32rem] rounded-panel border border-line bg-surface lg:block" />
          </div>
        </div>
      </main>
    </>
  );
}
