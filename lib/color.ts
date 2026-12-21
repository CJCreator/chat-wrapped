import { THEMES } from './theme';
import type { ThemeName } from './types';

function channels(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two '#rrggbb' (or '#rgb') colours, 1 to 21. Text needs 4.5. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export interface AccentResult {
  vars: Record<'--c-a1' | '--c-a1-ink' | '--c-on-a1' | '--c-panel1', string>;
  adjusted: boolean;
}

type Hsl = [h: number, s: number, l: number];

const STEP = 0.02;
const TEXT_MIN = 4.5;
const PANEL_MIX = 0.14;
/** The text accent counts as visibly changed once it contrasts this much with the picked colour. The eight presets stay below 3.7. */
const SHIFT_NOTICEABLE = 4.5;

function toHsl(hex: string): Hsl {
  const [r, g, b] = channels(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function fromHsl([h, s, l]: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const sector = Math.floor(h / 60) % 6;
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][sector];
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Moves a colour's HSL lightness by `dir` * 2 % until `ok` holds. Lightness 0 or 1 is the last stop. */
function shiftUntil(hex: string, dir: 1 | -1, ok: (hex: string) => boolean): string {
  const [h, s, l0] = toHsl(hex);
  let out = hex;
  for (let l = l0; !ok(out) && (dir === 1 ? l < 1 : l > 0); ) {
    l = Math.min(1, Math.max(0, l + dir * STEP));
    out = fromHsl([h, s, l]);
  }
  return out;
}

function mix(base: string, over: string, amount: number): string {
  const [a, b] = [channels(base), channels(over)];
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('').toUpperCase();
}

const normalise = (hex: string) => '#' + channels(hex).map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

/**
 * Card colour overrides for a picked accent, kept readable in the given theme:
 * the fill gets text that reaches 4.5:1, the accent used as text reaches 4.5:1 on card, elev and the panel,
 * and the panel (the accent mixed 14 % into card) is thinned until ink, mut and faint reach 4.5:1 on it.
 * `adjusted` is true when the fill had to change colour, or when the text accent had to move far enough from the pick to look like another colour (yellow on a white card).
 * Thinning the panel and small shades of the text accent are quiet theme-fit steps.
 */
export function accentVars(hex: string, theme: ThemeName): AccentResult {
  const t = THEMES[theme];
  const picked = normalise(hex);
  const lighterInk = luminance(t.ink) > luminance(t.card);

  let fill = picked;
  const onOf = (f: string) => (contrastRatio(t.ink, f) >= contrastRatio(t.card, f) ? t.ink : t.card);
  const readsOn = (f: string) => contrastRatio(onOf(f), f) >= TEXT_MIN;
  if (!readsOn(fill)) {
    const best = onOf(fill);
    fill = shiftUntil(fill, luminance(best) > luminance(fill) ? -1 : 1, readsOn);
  }

  let amount = PANEL_MIX;
  let panel = mix(t.card, picked, amount);
  const panelReads = (p: string) => [t.ink, t.mut, t.faint].every((c) => contrastRatio(c, p) >= TEXT_MIN);
  while (!panelReads(panel) && amount > 0) {
    amount = Math.max(0, amount - STEP);
    panel = mix(t.card, picked, amount);
  }

  const ink = shiftUntil(
    picked,
    lighterInk ? 1 : -1,
    (c) => [t.card, t.elev, panel].every((s) => contrastRatio(c, s) >= TEXT_MIN),
  );

  return {
    vars: { '--c-a1': fill, '--c-a1-ink': ink, '--c-on-a1': onOf(fill), '--c-panel1': panel },
    adjusted: fill !== picked || contrastRatio(ink, picked) >= SHIFT_NOTICEABLE,
  };
}
