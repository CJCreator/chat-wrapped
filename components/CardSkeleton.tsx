import type { CardFormat } from '@/lib/types';

/** Placeholder slots sized like CardBlock, so nothing shifts when the real cards arrive. */
export function CardSkeleton({ count, format, visible = true }: { count: number; format: CardFormat; visible?: boolean }) {
  const aspect = format === 'story' ? 'aspect-[400/711]' : 'aspect-[4/5]';
  return (
    <div
      aria-hidden="true"
      className={`mt-8 flex gap-4 overflow-hidden transition-opacity motion-reduce:transition-none sm:grid sm:grid-cols-3 sm:gap-8 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          data-card-skeleton
          className={`w-[min(390px,calc(100vw-2rem))] shrink-0 rounded-card bg-elev motion-safe:animate-pulse sm:w-auto sm:shrink ${aspect}`}
        />
      ))}
    </div>
  );
}
