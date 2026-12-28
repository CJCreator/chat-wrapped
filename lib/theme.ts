import type { ThemeName } from './types';

/**
 * Every colour in the app. `app/globals.css` mirrors these as CSS variables
 * (`--c-*`) and switches them with `[data-theme]`. Change a colour in both places.
 */
export interface ThemeTokens {
  bg: string; card: string; elev: string; line: string;
  ink: string; mut: string; faint: string;
  a1: string; a2: string; a3: string; // accent fills: green, purple, yellow
  a1Ink: string; a2Ink: string; a3Ink: string; // accents used as text
  a2Soft: string; // light purple label / big number
  onA1: string; onA3: string; // text on accent fills
  barQuiet: string; // quiet-hour bars on card 3
  panel1: string; panel2: string; // card 5 panel fills
}

export const THEMES: Record<ThemeName, ThemeTokens> = {
  dark: {
    bg: '#0B141A', card: '#111B21', elev: '#1B2A31', line: '#233138',
    ink: '#E9EDEF', mut: '#8696A0',
    // faint #53656F -> #7F949F: worst 2.43 (elev) -> 4.67 (elev)
    faint: '#7F949F',
    a1: '#25D366', a2: '#A855F7', a3: '#FACC15',
    a1Ink: '#25D366',
    // a2Ink #A855F7 -> #B46DF8: worst 3.73 (elev) -> 4.56 (elev)
    a2Ink: '#B46DF8',
    a3Ink: '#FACC15',
    a2Soft: '#D8B4FE',
    onA1: '#0B141A', onA3: '#1A1500',
    barQuiet: '#2A3A42',
    panel1: '#10281C', panel2: '#241838',
  },
  neon: {
    bg: '#05010F', card: '#0E0720', elev: '#1A0F36', line: '#2E1B5E',
    ink: '#F5F0FF', mut: '#B5A9D6',
    // faint #8B7FB5 -> #9185B9: worst 4.21 (panel1) -> 4.55 (panel1)
    faint: '#9185B9',
    a1: '#00F5A0', a2: '#FF2BD6', a3: '#FFE600',
    a1Ink: '#00F5A0', a2Ink: '#FF2BD6', a3Ink: '#FFE600',
    a2Soft: '#FF8BE8',
    onA1: '#05010F', onA3: '#120E00',
    barQuiet: '#3A2670',
    panel1: '#062B22', panel2: '#2B0F3D',
  },
  pastel: {
    bg: '#FFF8F1', card: '#FFFFFF', elev: '#F4EDE6', line: '#E8DED3',
    ink: '#2B2B33',
    // mut #6B6B78 -> #696975: worst 4.39 (panel2) -> 4.52 (panel2)
    mut: '#696975',
    // faint #837E8C -> #6C6874: worst 3.29 (panel2) -> 4.53 (panel2)
    faint: '#6C6874',
    a1: '#4CC38A', a2: '#B58CFF', a3: '#FFC857',
    // a1Ink #14804F -> #13774A: worst 4.15 (panel2) -> 4.66 (panel2)
    a1Ink: '#13774A', a2Ink: '#7A45D6', a3Ink: '#8A5A00',
    a2Soft: '#6D3BC7',
    onA1: '#06281A', onA3: '#2B1D00',
    barQuiet: '#D6CABD',
    panel1: '#E3F6EC', panel2: '#EFE7FF',
  },
};

/** The browser's own bar around the page. Same colours as --color-canvas in app/globals.css. */
export const PAGE_BG = { dark: THEMES.dark.bg, light: '#F4F7F9' } as const;

/** Accent swatches for the cover editor: each theme's own green, then coral, sky, orange, teal and rose. */
export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'WhatsApp green', hex: THEMES.dark.a1 },
  { name: 'Neon mint', hex: THEMES.neon.a1 },
  { name: 'Soft green', hex: THEMES.pastel.a1 },
  { name: 'Coral', hex: '#FF6B6B' },
  { name: 'Sky blue', hex: '#38BDF8' },
  { name: 'Orange', hex: '#FB923C' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Rose', hex: '#FB7185' },
];
