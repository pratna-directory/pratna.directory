/**
 * Noto families loaded from Google Fonts at runtime, only on pages that render the
 * script. The CJK families would otherwise add hundreds of font slices to every build, and
 * most of the rest aren't used by any entry yet, so none of them should cost anything until they are.
 *
 * To support a new script, add its ISO 15924 code here with a Google Fonts family; the checks
 * flag any script code that has no font.
 */
export interface OnDemandFont {
  name: string;
  nativeName?: string;
  family: string;
  /**
   * Picks regional glyph forms, which matters most for Han characters. Left out for scripts
   * written in several languages, such as cuneiform, so each form keeps its own language.
   */
  lang?: string;
  direction?: "rtl";
  /** Written top to bottom, in columns running left to right. */
  vertical?: boolean;
  /** The CSS variable of a font this site serves itself, tried before the Google download. */
  selfHosted?: string;
}

export const ON_DEMAND_FONTS: Record<string, OnDemandFont> = {
  Hans: { name: "Chinese (Simplified)", nativeName: "简体中文", family: "Noto Serif SC", lang: "zh-Hans" },
  Hant: { name: "Chinese (Traditional)", nativeName: "繁體中文", family: "Noto Serif TC", lang: "zh-Hant" },
  Jpan: { name: "Japanese", nativeName: "日本語", family: "Noto Serif JP", lang: "ja" },
  Kore: { name: "Korean", nativeName: "한국어", family: "Noto Serif KR", lang: "ko" },
  Taml: { name: "Tamil", nativeName: "தமிழ்", family: "Noto Serif Tamil", lang: "ta" },
  Telu: { name: "Telugu", nativeName: "తెలుగు", family: "Noto Serif Telugu", lang: "te" },
  Knda: { name: "Kannada", nativeName: "ಕನ್ನಡ", family: "Noto Serif Kannada", lang: "kn" },
  Mlym: { name: "Malayalam", nativeName: "മലയാളം", family: "Noto Serif Malayalam", lang: "ml" },
  Gujr: { name: "Gujarati", nativeName: "ગુજરાતી", family: "Noto Serif Gujarati", lang: "gu" },
  Guru: { name: "Gurmukhi", nativeName: "ਗੁਰਮੁਖੀ", family: "Noto Serif Gurmukhi", lang: "pa" },
  Orya: { name: "Odia", nativeName: "ଓଡ଼ିଆ", family: "Noto Serif Oriya", lang: "or" },
  Sinh: { name: "Sinhala", nativeName: "සිංහල", family: "Noto Serif Sinhala", lang: "si" },
  Tibt: { name: "Tibetan", nativeName: "བོད་ཡིག", family: "Noto Serif Tibetan", lang: "bo" },
  Thai: { name: "Thai", nativeName: "ไทย", family: "Noto Serif Thai", lang: "th" },
  Armn: { name: "Armenian", nativeName: "Հայերեն", family: "Noto Serif Armenian", lang: "hy" },
  Geor: { name: "Georgian", nativeName: "ქართული", family: "Noto Serif Georgian", lang: "ka" },
  Ethi: { name: "Ethiopic", nativeName: "ግዕዝ", family: "Noto Serif Ethiopic", lang: "am" },
  Mymr: { name: "Burmese", nativeName: "မြန်မာ", family: "Noto Serif Myanmar", lang: "my" },
  Khmr: { name: "Khmer", nativeName: "ខ្មែរ", family: "Noto Serif Khmer", lang: "km" },
  Laoo: { name: "Lao", nativeName: "ລາວ", family: "Noto Serif Lao", lang: "lo" },
  Syrc: { name: "Syriac", nativeName: "ܣܘܪܝܝܐ", family: "Noto Sans Syriac", lang: "syc", direction: "rtl" },
  Samr: { name: "Samaritan", nativeName: "ࠔࠌࠓࠉࠕ", family: "Noto Sans Samaritan", lang: "smp", direction: "rtl" },
  // Mehraban, from src/app/layout.tsx; Noto fills in anything it lacks.
  Avst: { name: "Avestan", nativeName: "𐬀𐬎𐬎𐬀𐬯𐬙𐬀", family: "Noto Sans Avestan", lang: "ae", direction: "rtl", selfHosted: "--font-avst" },
  Xpeo: { name: "Old Persian", nativeName: "𐎠𐎼𐎹", family: "Noto Sans Old Persian", lang: "peo" },
  Xsux: {
    name: "Cuneiform (Sumerian, Akkadian, Hittite)",
    nativeName: "𒅆𒂟",
    family: "Noto Sans Cuneiform",
    // Cuneiform OB, from src/app/layout.tsx. Noto only fills in signs it lacks.
    selfHosted: "--font-xsux",
  },
  Orkh: { name: "Old Turkic", nativeName: "𐱅𐰇𐰼𐰚", family: "Noto Sans Old Turkic", lang: "otk", direction: "rtl" },

  // Bangladesh and its neighbours
  Cakm: { name: "Chakma", family: "Noto Sans Chakma", lang: "ccp" },
  Sylo: { name: "Syloti Nagri", family: "Noto Sans Syloti Nagri", lang: "syl" },
  Olck: { name: "Ol Chiki (Santali)", family: "Noto Sans Ol Chiki", lang: "sat" },
  Mtei: { name: "Meetei Mayek (Manipuri)", family: "Noto Sans Meetei Mayek", lang: "mni" },
  Tirh: { name: "Tirhuta (Maithili)", family: "Noto Sans Tirhuta", lang: "mai" },

  // Old Indian scripts
  Brah: { name: "Brahmi", family: "Noto Sans Brahmi" },
  Khar: { name: "Kharoshthi", family: "Noto Sans Kharoshthi", direction: "rtl" },
  Sidd: { name: "Siddham", family: "Noto Sans Siddham" },
  Shrd: { name: "Sharada", family: "Noto Sans Sharada" },

  // The ancient Near East
  Ugar: { name: "Ugaritic", family: "Noto Sans Ugaritic", lang: "uga" },
  Phnx: { name: "Phoenician", family: "Noto Sans Phoenician", direction: "rtl" },
  Armi: { name: "Imperial Aramaic", family: "Noto Sans Imperial Aramaic", direction: "rtl" },
  Nbat: { name: "Nabataean", family: "Noto Sans Nabataean", direction: "rtl" },
  Sarb: { name: "Old South Arabian", family: "Noto Sans Old South Arabian", direction: "rtl" },

  // Middle Iranian
  Prti: { name: "Inscriptional Parthian", family: "Noto Sans Inscriptional Parthian", lang: "xpr", direction: "rtl" },
  Sogd: { name: "Sogdian", family: "Noto Sans Sogdian", lang: "sog", direction: "rtl" },
  Sogo: { name: "Old Sogdian", family: "Noto Sans Old Sogdian", lang: "sog", direction: "rtl" },
  Mani: { name: "Manichaean", family: "Noto Sans Manichaean", direction: "rtl" },

  // Europe
  Goth: { name: "Gothic", family: "Noto Sans Gothic", lang: "got" },
  Runr: { name: "Runic", family: "Noto Sans Runic" },
  Linb: { name: "Linear B (Mycenaean Greek)", family: "Noto Sans Linear B", lang: "gmy" },

  Mong: {
    name: "Mongolian (traditional)",
    nativeName: "ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ",
    family: "Noto Sans Mongolian",
    lang: "mn-Mong",
    vertical: true,
    // Mongolian White, from src/app/layout.tsx. Noto only fills in letters it lacks.
    selfHosted: "--font-mong",
  },
};

/**
 * Fonts of a script in the hand of an era, for a text copied in it (a version's or a title's `font`): cuneiform as
 * the Neo-Assyrian, Neo-Babylonian, Old Babylonian (cursive and monumental) and Hittite scribes wrote it, from
 * src/app/layout.tsx. Each holds
 * only the signs of the texts that use it; the script's own font fills in the rest.
 */
export const HANDS: Record<string, { variable: string; name: string }> = {
  na: { variable: "--font-xsux-na", name: "Assurbanipal (Neo-Assyrian)" },
  nb: { variable: "--font-xsux-nb", name: "Esagil (Neo-Babylonian)" },
  ob: { variable: "--font-xsux-ob", name: "Santakku (Old Babylonian cursive)" },
  obm: { variable: "--font-xsux-obm", name: "SantakkuM (Old Babylonian monumental)" },
  hit: { variable: "--font-xsux-hit", name: "Ullikummi A (Hittite)" },
  // The King Fahd Complex's fonts for the Qurʾān's riwāyāt, each drawing its reading's marks and āyah ends.
  "kfgqpc-hafs": { variable: "--font-kfgqpc-hafs", name: "KFGQPC Hafs" },
  "kfgqpc-shuba": { variable: "--font-kfgqpc-shuba", name: "KFGQPC Shouba" },
  "kfgqpc-warsh": { variable: "--font-kfgqpc-warsh", name: "KFGQPC Warsh" },
  "kfgqpc-qalun": { variable: "--font-kfgqpc-qalun", name: "KFGQPC Qaloon" },
  "kfgqpc-duri": { variable: "--font-kfgqpc-duri", name: "KFGQPC Doori" },
  "kfgqpc-susi": { variable: "--font-kfgqpc-susi", name: "KFGQPC Soosi" },
  "kfgqpc-bazzi": { variable: "--font-kfgqpc-bazzi", name: "KFGQPC Bazzi" },
  "kfgqpc-qunbul": { variable: "--font-kfgqpc-qunbul", name: "KFGQPC Qumbul" },
};

/** The CSS font stack for a script: a hand's font, if one is asked for, then the site's own font, then the download. */
export function onDemandFontStack(font: OnDemandFont, hand?: string): string {
  return [hand && HANDS[hand] && `var(${HANDS[hand].variable})`, font.selfHosted && `var(${font.selfHosted})`, `"${font.family}"`, "var(--font-fallbacks)"].filter(Boolean).join(", ");
}

export function onDemandStylesheetUrl(family: string): string {
  return `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}&display=swap`;
}

/**
 * Where a script's font loads on demand (Chinese, Tamil, Gurmukhi…): the font stack to set on its text and the
 * stylesheet to load (a <link precedence> that React hoists and dedupes). Without them such text, a title or a
 * heading as much as a paragraph, falls back to the system's sans-serif.
 */
export function onDemandFor(code: string, hand?: string): { fontFamily: string; stylesheet: string } | undefined {
  const font = ON_DEMAND_FONTS[code];
  return font ? { fontFamily: onDemandFontStack(font, hand), stylesheet: onDemandStylesheetUrl(font.family) } : undefined;
}
