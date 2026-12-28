import { Check, CircleAlert } from 'lucide-react';

export interface Notice { text: string; failed: boolean }

/** One short message above the page, so nothing on it has to move. The live region is always there to announce it. */
export function Snackbar({ notice }: { notice: Notice | null }) {
  return (
    <div
      role="status"
      data-snackbar
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-toast flex justify-center sm:bottom-6"
    >
      {notice && (
        <p
          key={notice.text}
          className="rounded-control border border-line-strong bg-raised px-4 py-3 text-sm font-semibold shadow-pop transition duration-300 ease-glide motion-safe:starting:translate-y-3 motion-safe:starting:opacity-0"
        >
          <NoticeLine notice={notice} />
        </p>
      )}
    </div>
  );
}

export function NoticeLine({ notice: { text, failed } }: { notice: Notice }) {
  const Icon = failed ? CircleAlert : Check;
  return (
    <span className="flex max-w-md items-center gap-2">
      <Icon size={18} aria-hidden="true" className={`shrink-0 ${failed ? 'text-danger-ink' : 'text-accent-ink'}`} />
      {text}
    </span>
  );
}
