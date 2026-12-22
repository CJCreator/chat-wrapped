'use client';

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
    <div className="flex flex-col gap-2">
      <p className="text-sm text-mut">{t('customize.pickYourself')}</p>
      <div
        data-people-picker
        role="group"
        aria-label={t('customize.whoAreYou')}
        className="flex gap-2 overflow-x-auto p-1"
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
            onClick={() => !disabled && onSelect(p.id === selected ? null : p.id)}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green aria-disabled:opacity-50 ${
              p.id === selected ? 'border-green bg-green text-bg' : 'border-line bg-elev text-ink hover:border-green'
            }`}
          >
            {truncate(p.name, 24)}
          </button>
        ))}
      </div>
    </div>
  );
}
