/** The bubble from public/icons/icon.svg next to the name. */
export function Logo({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5 font-display text-lg font-bold tracking-tight">
      <svg viewBox="96 92 320 324" aria-hidden="true" className="size-7 shrink-0">
        <path d="M256 96c-88 0-160 68-160 152 0 34 12 66 32 91l-14 69 74-24c21 9 45 14 68 14 88 0 160-68 160-152S344 96 256 96z" className="fill-accent" />
        <path d="M192 280v48M256 216v112M320 248v80" className="stroke-on-accent" strokeWidth="32" strokeLinecap="round" />
      </svg>
      <span className="min-w-0 leading-tight">{name}</span>
    </span>
  );
}
