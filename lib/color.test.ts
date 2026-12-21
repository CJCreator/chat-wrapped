import { describe, expect, it } from 'vitest';
import { accentVars, contrastRatio } from './color';
import { ACCENT_PRESETS, THEMES } from './theme';
import type { ThemeName } from './types';

const THEME_NAMES: ThemeName[] = ['dark', 'neon', 'pastel'];
const PICKS = ['#FFFF00', '#000000', '#808080', '#25D366', '#FFFFFF', ...ACCENT_PRESETS.map((p) => p.hex)];

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for identical colours', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#123456', '#123456')).toBeCloseTo(1, 5);
  });

  it('accepts short hex and ignores argument order', () => {
    expect(contrastRatio('#fff', '#000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
  });
});

describe('accentVars', () => {
  for (const theme of THEME_NAMES) {
    const t = THEMES[theme];
    for (const pick of PICKS) {
      it(`keeps text readable for ${pick} in ${theme}`, () => {
        const { vars } = accentVars(pick, theme);
        const panel = vars['--c-panel1'];
        expect(contrastRatio(vars['--c-on-a1'], vars['--c-a1'])).toBeGreaterThanOrEqual(4.5);
        for (const surface of [t.card, t.elev, panel]) {
          expect(contrastRatio(vars['--c-a1-ink'], surface)).toBeGreaterThanOrEqual(4.5);
        }
        for (const text of [t.ink, t.mut, t.faint]) {
          expect(contrastRatio(text, panel)).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }

  it('leaves every preset fill unchanged in every theme', () => {
    for (const theme of THEME_NAMES) {
      for (const { hex: pick } of ACCENT_PRESETS) {
        const r = accentVars(pick, theme);
        expect(r.vars['--c-a1']).toBe(pick.toUpperCase());
        expect(r.adjusted).toBe(false);
      }
    }
  });

  it('moves a fill that no text colour can sit on, and says so', () => {
    const r = accentVars('#808080', 'dark');
    expect(r.adjusted).toBe(true);
    expect(r.vars['--c-a1']).not.toBe('#808080');
  });

  it('does not flag an accent that already reads', () => {
    const r = accentVars('#25D366', 'dark');
    expect(r.adjusted).toBe(false);
    expect(r.vars['--c-a1']).toBe('#25D366');
  });

  it('flags yellow on the pastel card, where the text accent has to turn olive', () => {
    const r = accentVars('#FFFF00', 'pastel');
    expect(r.vars['--c-a1']).toBe('#FFFF00');
    expect(r.adjusted).toBe(true);
  });

  it('does not flag yellow where it already reads as text', () => {
    expect(accentVars('#FFFF00', 'dark').adjusted).toBe(false);
    expect(accentVars('#FFFF00', 'neon').adjusted).toBe(false);
  });

  it('gives a theme-readable text accent for a dark pick in dark mode', () => {
    const r = accentVars('#000000', 'dark');
    expect(r.vars['--c-a1-ink']).not.toBe('#000000');
    expect(contrastRatio(r.vars['--c-a1-ink'], THEMES.dark.card)).toBeGreaterThanOrEqual(4.5);
  });
});
