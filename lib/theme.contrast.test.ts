import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './color';
import { PAGE_BG, THEMES, type ThemeTokens } from './theme';
import type { ThemeName } from './types';

const THEME_NAMES: ThemeName[] = ['dark', 'neon', 'pastel'];
const TEXT: (keyof ThemeTokens)[] = ['ink', 'mut', 'faint', 'a1Ink', 'a2Ink', 'a3Ink', 'a2Soft'];
const SURFACES: (keyof ThemeTokens)[] = ['card', 'elev', 'panel1', 'panel2'];

const css = readFileSync(join(__dirname, '..', 'app', 'globals.css'), 'utf8');

function cssBlock(selector: string): string {
  const start = css.indexOf(selector);
  return css.slice(start, css.indexOf('}', start));
}

function cssVars(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
}

const kebab = (key: string) => 'c-' + key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

describe('card theme contrast', () => {
  for (const theme of THEME_NAMES) {
    const t = THEMES[theme];

    it(`${theme}: every text token reaches 4.5:1 on card, elev, panel1 and panel2`, () => {
      for (const text of TEXT) {
        for (const surface of SURFACES) {
          expect(contrastRatio(t[text], t[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it(`${theme}: text on the accent fills reaches 4.5:1`, () => {
      expect(contrastRatio(t.onA1, t.a1)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(t.onA3, t.a3)).toBeGreaterThanOrEqual(4.5);
    });

    it(`${theme}: globals.css matches lib/theme.ts`, () => {
      const selector = theme === 'dark' ? ':root, [data-theme="dark"]' : `[data-theme="${theme}"]`;
      const vars = cssVars(cssBlock(selector));
      for (const [key, value] of Object.entries(t)) {
        expect(vars[kebab(key)], key).toBe(value);
      }
    });
  }
});

/** OKLCH to sRGB hex (Björn Ottosson's matrices), so the app tokens can go through the same contrast check. */
function oklchToHex(l: number, c: number, hue: number): string {
  const a = c * Math.cos((hue * Math.PI) / 180);
  const b = c * Math.sin((hue * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  const channel = (v: number) => {
    const clipped = Math.min(1, Math.max(0, v));
    const srgb = clipped <= 0.0031308 ? 12.92 * clipped : 1.055 * clipped ** (1 / 2.4) - 0.055;
    return Math.round(srgb * 255).toString(16).padStart(2, '0');
  };
  return `#${linear.map(channel).join('')}`;
}

const appTokens = (block: string): Record<string, string> =>
  Object.fromEntries(
    [...block.matchAll(/--color-([a-z-]+):\s*oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)].map((m) => [
      m[1], oklchToHex(Number(m[2]), Number(m[3]), Number(m[4])),
    ]),
  );

const darkApp = appTokens(cssBlock('@theme {'));
// Light only overrides what differs, so the rest (the accent and the text on it) comes from dark.
const lightApp = { ...darkApp, ...appTokens(cssBlock('@media (prefers-color-scheme: light)')) };

const TEXT_PAIRS: [string, string[]][] = [
  ['ink', ['canvas', 'surface', 'raised', 'raised-hover', 'accent-soft', 'danger-soft']],
  ['muted', ['canvas', 'surface', 'raised']],
  ['accent-ink', ['canvas', 'surface', 'raised', 'accent-soft']],
  ['on-accent', ['accent', 'accent-hover']],
  ['warn-ink', ['warn-soft']],
  ['danger-ink', ['danger-soft', 'canvas', 'surface', 'raised']],
];
/** Edges of fields and chosen options, and the focus ring. */
const CONTROL_PAIRS: [string, string[]][] = [
  ['line-strong', ['canvas', 'surface']],
  ['focus', ['canvas', 'surface', 'raised', 'accent']],
];

describe.each([['dark', darkApp], ['light', lightApp]])('app tokens, %s', (_, tokens) => {
  it.each(TEXT_PAIRS)('%s reaches 4.5:1 as text', (text, surfaces) => {
    for (const surface of surfaces) {
      expect(contrastRatio(tokens[text], tokens[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(CONTROL_PAIRS)('%s reaches 3:1 as a control edge', (edge, surfaces) => {
    for (const surface of surfaces) {
      // The ring on the accent button sits 2px outside it, on the page. It still has to stand out from the button.
      const least = edge === 'focus' && surface === 'accent' ? 1.5 : 3;
      expect(contrastRatio(tokens[edge], tokens[surface]), `${edge} on ${surface}`).toBeGreaterThanOrEqual(least);
    }
  });

  it('the page colour matches the browser bar colour in lib/theme.ts', () => {
    expect(tokens.canvas.toUpperCase()).toBe(PAGE_BG[tokens === darkApp ? 'dark' : 'light']);
  });
});
