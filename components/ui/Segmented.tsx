import type { ReactNode } from 'react';

/** Drawn 44px tall like every other control. The options fill it edge to edge, so the whole track can be tapped. */
export const SEGMENT_TRACK =
  'relative grid auto-cols-fr grid-flow-col rounded-control bg-canvas inset-ring inset-ring-line forced-colors:border';

export const segmentItem = (on: boolean) =>
  `relative flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control px-3 py-1 text-center text-sm font-semibold leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${
    on ? 'text-ink' : 'text-muted hover:text-ink'
  }`;

/** The raised block behind the chosen option. It slides with a transform, so nothing around it moves. */
export function SegmentThumb({ index, count }: { index: number; count: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 left-0 p-1 transition-transform duration-300 ease-spring motion-reduce:transition-none"
      style={{ width: `${100 / count}%`, transform: `translateX(${index * 100}%)` }}
    >
      <span className="block size-full rounded-inner border border-line-strong bg-raised" />
    </span>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  /** Full name, when the label is short. Read out after it, so saying what is on the button still works. */
  name?: string;
  lang?: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  disabled?: boolean;
  onChange: (value: T) => void;
  className?: string;
}

/** A small set of choices, all visible, one on. */
export function Segmented<T extends string>({ label, value, options, disabled, onChange, className = '' }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={`${SEGMENT_TRACK} ${className}`}>
      <SegmentThumb index={options.findIndex((o) => o.value === value)} count={options.length} />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.lang}
          aria-label={o.name && `${o.label} ${o.name}`}
          aria-pressed={o.value === value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className={segmentItem(o.value === value)}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
