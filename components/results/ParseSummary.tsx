'use client';

import { useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { textLink } from '@/components/ui/button';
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

  return (
    <div className="flex flex-col items-start text-sm text-muted">
      <p data-parse-summary>{summary}</p>
      {report.olderSkipped > 0 && (
        <p data-cap-notice>{t('customize.capNotice', { found, max: MAX_MESSAGES })}</p>
      )}
      {adjustable && !assumed && !open && (
        <button
          type="button"
          aria-expanded="false"
          onClick={() => setOpened(true)}
          className={textLink}
        >
          {t('customize.dateWrong')}
        </button>
      )}
      {open && (
        <>
          {assumed && (
            <p data-date-order-notice className="mt-3 flex items-start gap-2 rounded-control bg-warn-soft px-3 py-2 text-warn-ink text-pretty">
              <CircleAlert size={18} aria-hidden="true" className="mt-px shrink-0" />
              {t('customize.dateGuessed')}
            </p>
          )}
          <fieldset className={`mt-3 flex flex-wrap gap-2 ${pending ? 'opacity-50' : ''}`}>
            <legend className="eyebrow mb-1.5">{t('customize.dateFormat')}</legend>
            {ORDERS.map((o) => (
              <label
                key={o.value}
                className="focus-ring-within relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-line-strong px-3 font-semibold text-ink has-checked:bg-raised"
              >
                <input
                  type="radio"
                  name="date-format"
                  value={o.value}
                  checked={o.value === report.dateOrder}
                  aria-disabled={pending}
                  onChange={() => !pending && onDateOrderChange(o.value)}
                  onClick={() => o.value === report.dateOrder && setOpened(false)}
                  className="size-4 accent-current"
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
