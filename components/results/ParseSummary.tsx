'use client';

import { useState } from 'react';
import type { DateOrder, ParseReport } from '@/types/chat';
import { nf } from '@/lib/format';

interface ParseSummaryProps {
  report: ParseReport;
  pending: boolean;
  onDateOrderChange: (order: DateOrder) => void;
}

const ORDERS: { value: DateOrder; label: string }[] = [
  { value: 'dmy', label: 'Day first (31/12/24)' },
  { value: 'mdy', label: 'Month first (12/31/24)' },
];
const LINE_CAP = 100_000;

const count = (n: number, one: string, many: string) => `${nf(n)} ${n === 1 ? one : many}`;

function summaryText(r: ParseReport): string {
  const media = r.media > 0 ? ` (${nf(r.media)} media)` : '';
  const parts = [`Read ${count(r.messages, 'message', 'messages')} from ${count(r.members, 'member', 'members')}${media}.`];
  if (r.systemLines > 0) parts.push(`Skipped ${count(r.systemLines, 'system line', 'system lines')}.`);
  if (r.olderSkipped > 0) parts.push(`Only the newest ${nf(LINE_CAP)} were read.`);
  return parts.join(' ');
}

/** One line saying what was read, plus the "Looks wrong?" date format control. */
export function ParseSummary({ report, pending, onDateOrderChange }: ParseSummaryProps) {
  const [opened, setOpened] = useState(false);
  const assumed = report.dateOrderSource === 'assumed';
  const adjustable = report.dateOrderSource !== 'not-needed';
  const chosen = report.dateOrderSource === 'chosen';
  const open = adjustable && (assumed || chosen || opened);
  const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';

  return (
    <div className="flex flex-col items-start gap-1 text-sm text-mut">
      <p data-parse-summary>{summaryText(report)}</p>
      {adjustable && !assumed && !open && (
        <button
          type="button"
          aria-expanded="false"
          onClick={() => setOpened(true)}
          className={`inline-flex min-h-11 items-center px-1 font-semibold text-green underline underline-offset-4 ${focus}`}
        >
          Looks wrong? Change date format
        </button>
      )}
      {open && (
        <>
          {assumed && (
            <p data-date-order-notice>Every date in this chat could be read either way, so we guessed day first.</p>
          )}
          <fieldset className={`flex flex-wrap gap-2 ${pending ? 'opacity-50' : ''}`}>
            <legend className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-mut">Date format</legend>
            {ORDERS.map((o) => (
              <label
                key={o.value}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-line bg-bg px-4 font-semibold text-ink has-[:checked]:border-green has-[:checked]:bg-green has-[:checked]:text-bg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-green"
              >
                <input
                  type="radio"
                  name="date-format"
                  value={o.value}
                  checked={o.value === report.dateOrder}
                  aria-disabled={pending}
                  onChange={() => !pending && onDateOrderChange(o.value)}
                  onClick={() => o.value === report.dateOrder && setOpened(false)}
                  className="sr-only"
                />
                {o.label}
              </label>
            ))}
          </fieldset>
        </>
      )}
    </div>
  );
}
