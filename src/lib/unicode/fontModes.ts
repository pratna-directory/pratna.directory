/**
 * The fonts a reader can draw the Unicode pages' characters in. The site's own fonts are the default; the Noto
 * CJK fonts show the regional forms of Chinese characters; Unifont has a glyph for almost every character, so
 * nothing is left blank; Last Resort shows each character as its block's sign, which says what a character is
 * when no font has it. Each loads only when picked.
 */

import { UL, type Label } from "./labels.ts";

export type FontMode =
  | "site"
  | "noto-sc"
  | "noto-tc"
  | "noto-hk"
  | "noto-jp"
  | "unifont"
  | "unifont-t"
  | "unifont-jp"
  | "unifont-csur"
  | "last-resort"
  | "system";

export interface FontModeInfo {
  id: FontMode;
  group: "site" | "noto" | "unifont" | "other";
  bn: string;
  en: string;
  /** The font stack, or none for the site's own fonts. */
  family?: string;
  stylesheet?: string;
  lang?: string;
  /** Only for Chinese, Japanese and Korean characters; the rest keep the site's fonts. */
  cjkOnly?: boolean;
}

const UNICODE_FONTS = "/fonts/unicode/fonts.css";
const google = (family: string) => `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}&display=swap`;

const MODES: Array<Omit<FontModeInfo, "bn" | "en">> = [
  { id: "site", group: "site" },
  { id: "noto-sc", group: "noto", family: '"Noto Serif SC"', stylesheet: google("Noto Serif SC"), lang: "zh-Hans", cjkOnly: true },
  { id: "noto-tc", group: "noto", family: '"Noto Serif TC"', stylesheet: google("Noto Serif TC"), lang: "zh-Hant", cjkOnly: true },
  { id: "noto-hk", group: "noto", family: '"Noto Serif HK"', stylesheet: google("Noto Serif HK"), lang: "zh-HK", cjkOnly: true },
  { id: "noto-jp", group: "noto", family: '"Noto Serif JP"', stylesheet: google("Noto Serif JP"), lang: "ja", cjkOnly: true },
  { id: "unifont", group: "unifont", family: '"Unifont"', stylesheet: UNICODE_FONTS },
  { id: "unifont-t", group: "unifont", family: '"Unifont T"', stylesheet: UNICODE_FONTS },
  { id: "unifont-jp", group: "unifont", family: '"Unifont JP"', stylesheet: UNICODE_FONTS },
  { id: "unifont-csur", group: "unifont", family: '"Unifont CSUR"', stylesheet: UNICODE_FONTS },
  { id: "last-resort", group: "other", family: '"Last Resort"', stylesheet: UNICODE_FONTS },
  { id: "system", group: "other", family: "serif" },
];

/** Each mode with its name from data/unicode-labels.json. */
export const FONT_MODES: FontModeInfo[] = MODES.map((mode) => {
  const { bn, en } = (UL.fonts as Record<string, Label>)[mode.id];
  return { ...mode, bn, en };
});

export const fontMode = (id: string | null | undefined): FontModeInfo => FONT_MODES.find((mode) => mode.id === id) ?? FONT_MODES[0];

/** Scripts the CJK fonts are for: Han, kana, Hangul, Bopomofo, and the forms and punctuation they share. */
const CJK_SCRIPTS = new Set(["Hani", "Hans", "Hant", "Hira", "Kana", "Hrkt", "Jpan", "Hang", "Kore", "Bopo"]);

/**
 * The font to draw a character of this script in, or null where the site's own font for the script applies:
 * always in the default mode, and for characters outside Chinese, Japanese and Korean in a CJK mode.
 */
export function fontFor(mode: FontModeInfo, script: string | undefined): FontModeInfo | null {
  if (!mode.family) return null;
  if (mode.cjkOnly && !(script && CJK_SCRIPTS.has(script))) return null;
  return mode;
}
