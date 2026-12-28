/**
 * Every button-shaped control. One `primary` per region: it marks the thing to do next.
 * The transparent border turns visible in forced-colours mode, where fills disappear.
 */
const BASE =
  'relative inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-control border font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100';

const VARIANTS = {
  primary: 'border-transparent bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'border-transparent bg-raised text-ink hover:bg-raised-hover',
  outline: 'border-line text-ink hover:bg-raised',
  ghost: 'border-transparent text-muted hover:bg-raised hover:text-ink',
} as const;

const SIZES = {
  md: 'min-h-11 min-w-11 px-4 py-2 text-sm',
  lg: 'min-h-12 min-w-12 px-5 py-2.5 text-base',
  icon: 'size-11 shrink-0',
  iconLg: 'size-12 shrink-0',
} as const;

export const button = (variant: keyof typeof VARIANTS, size: keyof typeof SIZES = 'md') =>
  `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`;

/** Inline text action, still 44px tall for thumbs. */
export const textLink =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-1.5 text-sm font-semibold text-accent-ink underline decoration-1 underline-offset-4 hover:decoration-2 disabled:cursor-not-allowed disabled:opacity-50';

export const field =
  'min-h-11 w-full rounded-control border border-line-strong bg-canvas px-3 text-base text-ink placeholder:text-muted disabled:opacity-50';
