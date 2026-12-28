import type { ReactNode } from 'react';

/** One landing section: heading on the left, content on the right, all on the same two columns. */
export function Section({ id, title, children, ...data }: {
  id: string; title: string; children: ReactNode; [key: `data-${string}`]: string | boolean;
}) {
  return (
    <section {...data} id={id} aria-labelledby={`${id}-title`} className="mx-auto w-full max-w-page px-5 md:px-8">
      <div className="grid gap-6 border-t border-line py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.5fr)] lg:gap-12 lg:py-20">
        <h2 id={`${id}-title`} tabIndex={-1} className="font-display text-title font-bold text-balance outline-none">{title}</h2>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
