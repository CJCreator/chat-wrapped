'use client';

import { useState } from 'react';
import type { DateOrder, ParseReport } from '@/types/chat';
import { useT } from '@/lib/i18n/I18nProvider';
import { MAX_MESSAGES } from '@/lib/limits';

interface ParseSummaryProps {
  report: ParseReport;
  pending: boolean;
  onDateOrderChange: (order: DateOrder) => void;
}

const ORDERS: { value: DateOrder; label: 'customize.dayFirst' | 'customize.monthFirst' }[] = [
  { value: 'dmy', label: 'customize.dayFirst' },
  { value: 'mdy', label: 'customize.monthFirst' },
];

/** One line saying what was read, plus the "Looks wrong?" date format control. */
export function ParseSummary({ report, pending, onDateOrderChange }: ParseSummaryProps) {
  const { t } = useT();
  const [opened, setOpened] = useState(false);
  const assumed = report.dateOrderSource === 'assumed';
  const adjustable = report.dateOrderSource !== 'not-needed';
  const chosen = report.dateOrderSource === 'chosen';
  const open = adjustable && (assumed || chosen || opened);
  const summary = [
    t('customize.readLine', {
      messages: t('customize.messageCount', { count: report.messages }),
      members: t('customize.memberCount', { count: report.members }),
      media: report.media > 0 ? t('customize.mediaPart', { count: report.media }) : '',
    }),
    report.systemLines > 0 ? t('customize.skippedLine', { lines: t('customize.systemLineCount', { count: report.systemLines }) }) : '',
  ].filter(Boolean).join(' ');
  const found = report.messages + report.systemLines + report.olderSkipped;
  const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';

  return (
    <div className="flex flex-col items-start gap-1 text-sm text-mut">
      <p data-parse-summary>{summary}</p>
      {report.olderSkipped > 0 && (
        <p data-cap-notice>{t('customize.capNotice', { found, max: MAX_MESSAGES })}</p>
      )}
      {adjustable && !assumed && !open && (
        <button
          type="button"
          aria-expanded="false"
          onClick={() => setOpened(true)}
          className={`inline-flex min-h-11 items-center px-1 font-semibold text-green underline underline-offset-4 ${focus}`}
        >
          {t('customize.dateWrong')}
        </button>
      )}
      {open && (
        <>
          {assumed && (
            <p data-date-order-notice>{t('customize.dateGuessed')}</p>
          )}
          <fieldset className={`flex flex-wrap gap-2 ${pending ? 'opacity-50' : ''}`}>
            <legend className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-mut">{t('customize.dateFormat')}</legend>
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
                {t(o.label)}
              </label>
            ))}
          </fieldset>
        </>
      )}
    </div>
  );
}
