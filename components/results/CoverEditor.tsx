'use client';

import { useEffect, useRef, useState } from 'react';
import type { CoverOptions, ThemeName } from '@/types/chat';
import { coverPhotoFromFile } from '@/lib/photo';
import { ACCENT_PRESETS } from '@/lib/theme';

interface CoverEditorProps {
  cover: CoverOptions;
  theme: ThemeName;
  masked: boolean;
  defaultTitle: string;
  disabled: boolean;
  adjusted: boolean;
  onChange: (next: CoverOptions) => void;
}

const TITLE_MAX = 60;
const PHOTO_ERRORS: Record<string, string> = {
  'photo-too-big': 'That photo is too big. Pick one under 15 MB.',
};
const PHOTO_UNREADABLE = "That photo couldn't be opened. Try a JPG or PNG.";

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green';
const fieldLabel = 'text-[11px] font-semibold uppercase tracking-wider text-mut';
const buttonClass = `inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-bg px-4 text-sm font-semibold text-ink disabled:opacity-50 ${focusRing}`;

/** Cuts to 60 graphemes without adding an ellipsis, so an emoji is never split. */
function clipTitle(s: string): string {
  const parts = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)];
  return parts.length <= TITLE_MAX ? s : parts.slice(0, TITLE_MAX).map((p) => p.segment).join('');
}

/** Group name, group photo and accent colour for the Overview card. Everything stays in page memory. */
export function CoverEditor({ cover, masked, defaultTitle, disabled, adjusted, onChange }: CoverEditorProps) {
  const [photoError, setPhotoError] = useState('');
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
      setPhotoError(PHOTO_ERRORS[e instanceof Error ? e.message : ''] ?? PHOTO_UNREADABLE);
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
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <label htmlFor="cover-title" className={fieldLabel}>Group name on cards</label>
        <input
          id="cover-title"
          type="text"
          dir="auto"
          value={cover.title}
          placeholder={defaultTitle}
          disabled={disabled}
          onChange={(e) => onChange({ ...cover, title: clipTitle(e.target.value) })}
          className={`min-h-11 rounded-xl border border-line bg-bg px-3 text-sm font-semibold text-ink placeholder:text-mut disabled:opacity-50 ${focusRing}`}
        />
        {masked && <p className="text-xs text-mut">Full mask is on. What you type here will show on the cards.</p>}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="cover-photo" className={fieldLabel}>Group photo</label>
        <div className="flex flex-wrap items-center gap-3">
          {cover.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- a local data: URL, nothing for next/image to optimise
            <img src={cover.photo} alt="Group photo preview" className="h-14 w-14 rounded-full object-cover" />
          )}
          <input
            id="cover-photo"
            data-testid="cover-photo-input"
            type="file"
            accept="image/*"
            disabled={disabled}
            onChange={(e) => {
              void pickPhoto(e.target.files?.[0]);
              e.target.value = '';
            }}
            className={`min-h-11 max-w-full text-sm text-mut file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-elev file:px-4 file:text-sm file:font-semibold file:text-ink disabled:opacity-50 ${focusRing}`}
          />
          {cover.photo && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setPhotoError('');
                onChange({ ...cover, photo: null });
              }}
              className={buttonClass}
            >
              Remove photo
            </button>
          )}
        </div>
        {photoError && (
          <p role="alert" className="text-sm font-medium text-yellow">
            {photoError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span id="accent-label" className={fieldLabel}>Accent colour</span>
        <div role="radiogroup" aria-labelledby="accent-label" className="flex flex-wrap items-center gap-2">
          {ACCENT_PRESETS.map(({ name, hex }) => (
            <label
              key={hex}
              style={{ backgroundColor: hex }}
              className="relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full ring-offset-2 ring-offset-card has-[:checked]:ring-2 has-[:checked]:ring-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-green has-[:disabled]:opacity-50"
            >
              <input
                type="radio"
                name="accent"
                value={hex}
                checked={accent === hex.toLowerCase()}
                disabled={disabled}
                onChange={() => pickAccent(hex)}
                className="sr-only"
              />
              <span className="sr-only">{name}</span>
            </label>
          ))}
          <input
            type="color"
            aria-label="Custom colour"
            value={dragged ?? cover.accent ?? ACCENT_PRESETS[0].hex}
            disabled={disabled}
            onChange={(e) => dragAccent(e.target.value)}
            className={`h-11 w-11 cursor-pointer rounded-xl border border-line bg-bg p-1 disabled:opacity-50 ${focusRing}`}
          />
          <button
            type="button"
            disabled={disabled || cover.accent === null}
            onClick={() => pickAccent(null)}
            className={buttonClass}
          >
            Reset colour
          </button>
        </div>
        <div role="status" className="empty:-mt-2">
          {adjusted && (
            <p data-accent-adjusted className="text-xs text-mut">
              Adjusted slightly so text stays readable.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
