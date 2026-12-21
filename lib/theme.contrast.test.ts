import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './color';
import { THEMES, type ThemeTokens } from './theme';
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

describe('page pairs used by the new controls (page always uses the dark tokens)', () => {
  const page = cssVars(cssBlock('@theme {'));
  const pair = (fg: string, bg: string) => contrastRatio(page[`color-${fg}`], page[`color-${bg}`]);

  it('reach 4.5:1', () => {
    expect(pair('mut', 'card')).toBeGreaterThanOrEqual(4.5);
    expect(pair('mut', 'bg')).toBeGreaterThanOrEqual(4.5);
    expect(pair('ink', 'elev')).toBeGreaterThanOrEqual(4.5);
    expect(pair('bg', 'green')).toBeGreaterThanOrEqual(4.5);
    expect(pair('ink', 'card')).toBeGreaterThanOrEqual(4.5);
  });

  it('match the dark card tokens', () => {
    expect(page['color-card']).toBe(THEMES.dark.card);
    expect(page['color-mut']).toBe(THEMES.dark.mut);
  });
});
