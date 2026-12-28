'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, CircleAlert } from 'lucide-react';
import { button, field } from '@/components/ui/button';
import type { CoverOptions } from '@/types/chat';
import { useT } from '@/lib/i18n/I18nProvider';
import type { Key } from '@/lib/i18n';
import { coverPhotoFromFile } from '@/lib/photo';
import { ACCENT_PRESETS } from '@/lib/theme';

interface CoverEditorProps {
  cover: CoverOptions;
  masked: boolean;
  defaultTitle: string;
  disabled: boolean;
  adjusted: boolean;
  onChange: (next: CoverOptions) => void;
}

const TITLE_MAX = 60;
const PHOTO_ERRORS: Record<string, Key> = { 'photo-too-big': 'customize.photoTooBig' };
const ACCENT_NAMES: Record<string, Key> = {
  'WhatsApp green': 'customize.accentWhatsAppGreen',
  'Neon mint': 'customize.accentNeonMint',
  'Soft green': 'customize.accentSoftGreen',
  Coral: 'customize.accentCoral',
  'Sky blue': 'customize.accentSkyBlue',
  Orange: 'customize.accentOrange',
  Teal: 'customize.accentTeal',
  Rose: 'customize.accentRose',
};

/** Cuts to 60 graphemes without adding an ellipsis, so an emoji is never split. */
function clipTitle(s: string): string {
  const parts = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)];
  return parts.length <= TITLE_MAX ? s : parts.slice(0, TITLE_MAX).map((p) => p.segment).join('');
}

/** Group name, group photo and accent colour for the Overview card. Everything stays in page memory. */
export function CoverEditor({ cover, masked, defaultTitle, disabled, adjusted, onChange }: CoverEditorProps) {
  const { t } = useT();
  const id = useId();
  const [photoError, setPhotoError] = useState<Key | ''>('');
  const [dragged, setDragged] = useState<string | null>(null);
  const latest = useRef(cover);
  const frame = useRef(0);
  useEffect(() => {
    latest.current = cover;
  }, [cover]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const photo = await coverPhotoFromFile(file);
      setPhotoError('');
      onChange({ ...latest.current, photo });
    } catch (e) {
      setPhotoError(PHOTO_ERRORS[e instanceof Error ? e.message : ''] ?? 'customize.photoUnreadable');
    }
  };

  const pickAccent = (hex: string | null) => {
    cancelAnimationFrame(frame.current);
    setDragged(null);
    onChange({ ...latest.current, accent: hex });
  };

  /** The colour wheel fires on every drag step: show it here at once, tell the parent once per frame. */
  const dragAccent = (hex: string) => {
    setDragged(hex);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => onChange({ ...latest.current, accent: hex }));
  };

  const accent = (dragged ?? cover.accent)?.toLowerCase() ?? null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-title`} className="eyebrow">{t('customize.groupName')}</label>
        <input
          id={`${id}-title`}
          type="text"
          dir="auto"
          value={cover.title}
          placeholder={defaultTitle}
          disabled={disabled}
          onChange={(e) => onChange({ ...cover, title: clipTitle(e.target.value) })}
          className={field}
        />
        {masked && <p className="text-xs text-muted">{t('customize.maskOn')}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="eyebrow">{t('customize.groupPhoto')}</span>
        <div className="flex flex-wrap items-center gap-2">
          {cover.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- a local data: URL, nothing for next/image to optimise
            <img src={cover.photo} alt={t('customize.photoPreview')} width={44} height={44} className="size-11 rounded-full object-cover" />
          )}
          <label className={`${button('secondary')} focus-ring-within has-disabled:cursor-not-allowed has-disabled:opacity-50`}>
            {t(cover.photo ? 'customize.changePhoto' : 'customize.choosePhoto')}
            <input
              data-testid="cover-photo-input"
              type="file"
              accept="image/*"
              disabled={disabled}
              onChange={(e) => {
                void pickPhoto(e.target.files?.[0]);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>
          {cover.photo && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setPhotoError('');
                onChange({ ...cover, photo: null });
              }}
              className={button('ghost')}
            >
              {t('customize.removePhoto')}
            </button>
          )}
        </div>
        {photoError && (
          <p role="alert" className="flex items-start gap-1.5 text-sm font-medium text-danger-ink">
            <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            {t(photoError)}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <span id={`${id}-accent`} className="eyebrow">{t('customize.accentColour')}</span>
        <div role="radiogroup" aria-labelledby={`${id}-accent`} className="flex flex-wrap items-center gap-2">
          {ACCENT_PRESETS.map(({ name, hex }) => (
            <label
              key={hex}
              style={{ backgroundColor: hex }}
              className="focus-ring-within relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-black ring-offset-2 ring-offset-surface forced-color-adjust-none has-checked:ring-2 has-checked:ring-ink has-disabled:cursor-not-allowed has-disabled:opacity-50"
            >
              <input
                type="radio"
                name={`${id}-accent`}
                value={hex}
                checked={accent === hex.toLowerCase()}
                disabled={disabled}
                onChange={() => pickAccent(hex)}
                className="peer sr-only"
              />
              <Check size={20} strokeWidth={2.5} aria-hidden="true" className="hidden peer-checked:block" />
              <span className="sr-only">{ACCENT_NAMES[name] ? t(ACCENT_NAMES[name]) : name}</span>
            </label>
          ))}
          <input
            type="color"
            aria-label={t('customize.customColour')}
            value={dragged ?? cover.accent ?? ACCENT_PRESETS[0].hex}
            disabled={disabled}
            onChange={(e) => dragAccent(e.target.value)}
            className="size-11 cursor-pointer rounded-control border border-line-strong bg-canvas p-1 disabled:opacity-50"
          />
          <button type="button" disabled={disabled || cover.accent === null} onClick={() => pickAccent(null)} className={button('ghost')}>
            {t('customize.resetColour')}
          </button>
        </div>
        <div role="status">
          {adjusted && <p data-accent-adjusted className="text-xs text-muted">{t('customize.accentAdjusted')}</p>}
        </div>
      </div>
    </div>
  );
}
