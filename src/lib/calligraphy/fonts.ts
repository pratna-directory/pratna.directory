/**
 * The calligraphy tool's fonts. A font may be one file, or two as the Diwan fonts come: one that lays the text out
 * (cmap, GSUB, advances) and one with the outlines under the same glyph numbers. Shaping uses the first, drawing the second.
 */
export interface CalligraphyFont {
  id: string;
  name: { bn: string; en: string; ar: string };
  /** Files under src/fonts/calligraphy, without the extension; the outlines are `${file}-glyphs`. */
  file: string;
  /** Laid out by Apple's `mort` tables, which aat.ts runs, rather than by OpenType's GSUB. */
  aat?: boolean;
  /** One file holds layout and outlines both (no `-glyphs` twin). */
  single?: boolean;
  /** The script's language, for HarfBuzz's language-specific forms. */
  lang?: string;
  /** Features to start switched off, where the font's own version of them draws wrongly. */
  defaultOff?: string[];
}

export const CALLIGRAPHY_FONTS: CalligraphyFont[] = [
  { id: "noto-nastaliq-urdu", file: "noto-nastaliq-urdu", single: true, lang: "ur", name: { bn: "নোটো নাস্তালিক (উর্দু)", en: "Noto Nastaliq Urdu", ar: "نوٹو نستعلیق" } },
  { id: "noto-kufi-arabic", file: "noto-kufi-arabic", single: true, name: { bn: "নোটো কুফি", en: "Noto Kufi Arabic", ar: "نوتو كوفي" } },
  { id: "reem-kufi", file: "reem-kufi", single: true, name: { bn: "রীম কুফি", en: "Reem Kufi", ar: "ريم كوفي" } },
  { id: "layla-thuluth", file: "layla-thuluth", single: true, defaultOff: ["liga"], name: { bn: "লায়লা সুলুস", en: "Layla Thuluth", ar: "ليلى ثلث" } },
];

export const fontById = (id: string) => CALLIGRAPHY_FONTS.find((font) => font.id === id);
