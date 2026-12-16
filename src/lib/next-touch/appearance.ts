/**
 * Appearance as token sets: one palette = four numbers, expanded into the same semantic tokens for light and dark.
 * Pure. Screens never fork per palette; they only read the tokens. The server keeps light/dark; "follow the device"
 * and the palette are non-sensitive and kept on this device, per account, until the profile can store them.
 */
export type Mode = 'light' | 'dark' | 'system';
export const PALETTE_IDS = ['courtClassic', 'tokyo', 'sunsetServe', 'mintSpike', 'nightMatch', 'championship', 'monochrome', 'ocean', 'forest', 'lavender', 'rose', 'sand'] as const;
export type PaletteId = typeof PALETTE_IDS[number];
export type Palette = { id: PaletteId; group: 'volleyball' | 'general'; hue: number; chroma: number; accentHue: number; accentChroma: number };
const p = (id: PaletteId, group: Palette['group'], hue: number, chroma: number, accentHue: number, accentChroma: number): Palette => ({ id, group, hue, chroma, accentHue, accentChroma });
export const PALETTES: Palette[] = [
  p('courtClassic', 'volleyball', 265, 0.22, 118, 0.2), p('tokyo', 'volleyball', 22, 0.17, 250, 0.07), p('sunsetServe', 'volleyball', 42, 0.15, 350, 0.1),
  p('mintSpike', 'volleyball', 172, 0.09, 125, 0.17), p('nightMatch', 'volleyball', 285, 0.14, 200, 0.11), p('championship', 'volleyball', 80, 0.08, 88, 0.16),
  p('monochrome', 'general', 0, 0, 0, 0), p('ocean', 'general', 232, 0.11, 195, 0.1), p('forest', 'general', 150, 0.09, 105, 0.13),
  p('lavender', 'general', 300, 0.12, 325, 0.08), p('rose', 'general', 5, 0.15, 45, 0.11), p('sand', 'general', 68, 0.06, 55, 0.1),
];
export const DEFAULT_PALETTE: PaletteId = 'courtClassic';
export const isPalette = (v: unknown): v is PaletteId => typeof v === 'string' && (PALETTE_IDS as readonly string[]).includes(v);
export const paletteOf = (id: PaletteId): Palette => PALETTES.find(x => x.id === id) ?? (PALETTES[0] as Palette);

export type Lch = [l: number, c: number, h: number];
export type TokenName = 'background' | 'foreground' | 'card' | 'primary' | 'primaryForeground' | 'secondary' | 'mutedForeground' | 'accent' | 'border' | 'ring' | 'surface' | 'court' | 'courtForeground' | 'highlight' | 'highlightForeground';
/** The whole visual identity of a palette in one mode. Lightness is fixed per token so contrast holds for every hue. */
export function tokens(pal: Palette, dark: boolean): Record<TokenName, Lch> {
  const k = pal.chroma > 0 ? 1 : 0; const h = pal.hue; const hi: Lch = [0.95, pal.accentChroma, pal.accentHue]; const hiFg: Lch = [0.22, pal.accentChroma > 0 ? 0.04 : 0, pal.accentHue];
  return dark ? {
    background: [0.17, 0.02 * k, h], foreground: [0.96, 0.005 * k, h], card: [0.215, 0.022 * k, h], primary: [0.8, Math.min(pal.chroma, 0.12), h], primaryForeground: [0.17, 0.03 * k, h],
    secondary: [0.27, 0.02 * k, h], mutedForeground: [0.74, 0.015 * k, h], accent: [0.31, 0.05 * k, h], border: [0.34, 0.02 * k, h], ring: [0.7, pal.chroma, h], surface: [0.2, 0.02 * k, h],
    court: [0.36, pal.chroma, h], courtForeground: [0.985, 0, h], highlight: hi, highlightForeground: hiFg,
  } : {
    background: [0.992, 0.004 * k, h], foreground: [0.22, 0.06 * k, h], card: [1, 0, h], primary: [0.44, pal.chroma, h], primaryForeground: [0.985, 0, h],
    secondary: [0.955, 0.012 * k, h], mutedForeground: [0.47, 0.03 * k, h], accent: [0.94, 0.035 * k, h], border: [0.9, 0.012 * k, h], ring: [0.55, pal.chroma, h], surface: [0.965, 0.008 * k, h],
    court: [0.46, pal.chroma, h], courtForeground: [0.985, 0, h], highlight: hi, highlightForeground: hiFg,
  };
}
const css = ([l, c, h]: Lch) => `oklch(${+l.toFixed(3)} ${+c.toFixed(3)} ${h})`;
/** CSS custom properties for a palette and mode. The default palette's values are also the static ones in styles.css. */
export function paletteVars(pal: Palette, dark: boolean): Record<string, string> {
  const t = tokens(pal, dark); const fg = css(t.foreground);
  return {
    '--background': css(t.background), '--foreground': fg, '--card': css(t.card), '--card-foreground': fg, '--popover': css(t.card), '--popover-foreground': fg,
    '--primary': css(t.primary), '--primary-foreground': css(t.primaryForeground), '--secondary': css(t.secondary), '--secondary-foreground': fg, '--muted': css(t.secondary), '--muted-foreground': css(t.mutedForeground),
    '--accent': css(t.accent), '--accent-foreground': fg, '--border': css(t.border), '--input': css(t.border), '--ring': css(t.ring), '--surface': css(t.surface),
    '--court': css(t.court), '--court-foreground': css(t.courtForeground), '--highlight': css(t.highlight), '--highlight-foreground': css(t.highlightForeground),
  };
}
/** WCAG relative luminance of an OKLCH colour, clipped to sRGB. */
export function luminance([l, c, hDeg]: Lch): number {
  const h = (hDeg * Math.PI) / 180; const a = c * Math.cos(h); const b = c * Math.sin(h);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3; const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3; const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (x: number) => Math.min(1, Math.max(0, x));
  const r = clip(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S); const g = clip(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S); const bl = clip(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}
const channels = ([l, c, hDeg]: Lch): [number, number, number] => {
  const h = (hDeg * Math.PI) / 180; const a = c * Math.cos(h); const b = c * Math.sin(h);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3; const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3; const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const gamma = (x: number) => { const v = Math.min(1, Math.max(0, x)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
  return [gamma(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S), gamma(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S), gamma(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S)];
};
export const toHex = (x: Lch) => `#${channels(x).map(v => v.toString(16).padStart(2, '0')).join('')}`;
/** Browser and installed-app chrome colour: the court colour over the Today stage, the page background everywhere else. */
export const themeColor = (id: PaletteId, dark: boolean, stage: boolean) => { const t = tokens(paletteOf(id), dark); return toHex(stage ? t.court : t.background); };
export function contrast(x: Lch, y: Lch): number { const a = luminance(x); const b = luminance(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
/** Text/background pairs that carry key text and actions. */
export const CONTRAST_PAIRS: [TokenName, TokenName][] = [['foreground', 'background'], ['foreground', 'card'], ['foreground', 'accent'], ['foreground', 'secondary'], ['mutedForeground', 'background'], ['mutedForeground', 'card'], ['primaryForeground', 'primary'], ['primary', 'background'], ['primary', 'card'], ['courtForeground', 'court'], ['highlightForeground', 'highlight'], ['highlight', 'court']];

export type DevicePrefs = { system: boolean; palette: PaletteId };
export const DEFAULT_PREFS: DevicePrefs = { system: false, palette: DEFAULT_PALETTE };
/** One entry per account on this device (and one for signed-out use), so a choice never carries over to another account. */
export const prefsKey = (accountId: string | null | undefined) => `next-touch-appearance:${accountId ?? 'public'}`;
export function parsePrefs(raw: string | null): DevicePrefs {
  try { const v = JSON.parse(raw ?? '') as { system?: unknown; palette?: unknown } | null; if (v && typeof v === 'object') return { system: v.system === true, palette: isPalette(v.palette) ? v.palette : DEFAULT_PALETTE }; } catch { /* Unreadable entry: defaults. */ }
  return DEFAULT_PREFS;
}
export const modeOf = (system: boolean, theme: 'light' | 'dark'): Mode => (system ? 'system' : theme);
export const resolveDark = (system: boolean, theme: 'light' | 'dark', deviceDark: boolean): boolean => (system ? deviceDark : theme === 'dark');
