/** Taking a piece of text apart for the Unicode inspector: its graphemes, code points and counts. */

export interface Grapheme {
  /** The grapheme as written. */
  text: string;
  /** Its code points, in order. */
  cps: number[];
}

/** The text as a reader sees its letters: a consonant with its vowel signs, or a conjunct, is one grapheme. */
export function graphemesOf(text: string, limit = Infinity): { graphemes: Grapheme[]; truncated: boolean } {
  const graphemes: Grapheme[] = [];
  let count = 0;
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)) {
    const cps = [...segment].map((char) => char.codePointAt(0)!);
    if (count + cps.length > limit) return { graphemes, truncated: true };
    graphemes.push({ text: segment, cps });
    count += cps.length;
  }
  return { graphemes, truncated: false };
}

export interface TextStats {
  codePoints: number;
  graphemes: number;
  utf8Bytes: number;
  utf16Units: number;
  /** Whether the text is in Unicode's composed normal form, as text on the web is expected to be. */
  nfc: boolean;
}

export function textStats(text: string): TextStats {
  return {
    codePoints: [...text].length,
    graphemes: [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].length,
    utf8Bytes: new TextEncoder().encode(text).length,
    utf16Units: text.length,
    nfc: text === text.normalize("NFC"),
  };
}

/**
 * Whether a character draws nothing of its own: controls and format characters (ZWJ, ZWNJ, the direction
 * marks), spaces and separators, and the marks and fillers that only change their neighbours, such as
 * variation selectors and the combining grapheme joiner.
 */
export function isInvisible(cp: number, category?: string): boolean {
  if (category && ["Cc", "Cf", "Zs", "Zl", "Zp"].includes(category)) return true;
  return (
    (cp >= 0xfe00 && cp <= 0xfe0f) || // variation selectors
    (cp >= 0xe0100 && cp <= 0xe01ef) ||
    (cp >= 0xe0000 && cp <= 0xe007f) || // tags
    (cp >= 0x180b && cp <= 0x180f) || // Mongolian variation selectors and vowel separator
    cp === 0x034f || // combining grapheme joiner
    cp === 0x115f ||
    cp === 0x1160 ||
    cp === 0x3164 ||
    cp === 0xffa0 || // Hangul fillers
    cp === 0x17b4 ||
    cp === 0x17b5 // Khmer inherent vowels
  );
}
