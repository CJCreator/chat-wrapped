'use client';

import { Check } from 'lucide-react';
import type { Person } from '@/types/chat';
import { truncate } from '@/lib/format';
import { useT } from '@/lib/i18n/I18nProvider';

interface PeoplePickerProps {
  people: Person[];
  selected: number | null;
  disabled: boolean;
  onSelect: (id: number | null) => void;
}

/** Chip row for "Who are you?". Tapping the picked chip again clears the pick. */
export function PeoplePicker({ people, selected, disabled, onSelect }: PeoplePickerProps) {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t('customize.pickYourself')}</p>
      <div
        data-people-picker
        role="group"
        aria-label={t('customize.whoAreYou')}
        className="-mx-4 flex scroll-px-4 scroll-py-1 gap-2 overflow-x-auto px-4 py-1 sm:-mx-1 sm:max-h-44 sm:flex-wrap sm:overflow-y-auto sm:px-1"
      >
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            dir="auto"
            data-person-id={p.id}
            title={p.name}
            aria-disabled={disabled}
            aria-pressed={p.id === selected}
            // Tabbing to a chip that barely peeks in does not scroll it into view by itself.
            onFocus={(e) => e.currentTarget.matches(':focus-visible') && e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
            onClick={() => !disabled && onSelect(p.id === selected ? null : p.id)}
            className={`inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors aria-disabled:cursor-not-allowed aria-disabled:opacity-50 motion-reduce:transition-none ${
              p.id === selected ? 'border-accent-ink bg-accent-soft text-accent-ink' : 'border-line-strong hover:bg-raised'
            }`}
          >
            {p.id === selected && <Check size={16} aria-hidden="true" className="shrink-0" />}
            {truncate(p.name, 24)}
          </button>
        ))}
      </div>
    </div>
  );
}
