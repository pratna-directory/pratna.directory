/**
 * The shapes of the files scripts/build-unicode.mts writes to public/unicode, which the Unicode
 * pages fetch as they need them.
 */

/** A block, such as Bengali U+0980–U+09FF. */
export interface UnicodeBlock {
  name: string;
  start: number;
  end: number;
  plane: number;
  /** The Unicode version that added the block. */
  age: string;
}

/** A range whose names follow a rule rather than being listed: CJK ideographs, Tangut, Hangul. */
export interface NamedRange {
  start: number;
  end: number;
  /** The name is this plus the code point in hex, as in "CJK UNIFIED IDEOGRAPH-4E2D". Absent for Hangul. */
  prefix?: string;
  hangul?: boolean;
}

/** A range whose code points are reserved rather than given characters: private use and surrogates. */
export interface ReservedRange {
  start: number;
  end: number;
  /** General category: Co for private use, Cs for surrogates. */
  gc: "Co" | "Cs";
  label: string;
}

export interface UnicodeMeta {
  /** Such as "18.0.0". */
  version: string;
  blocks: UnicodeBlock[];
  /** Pages of 256 code points that have a file, by page number (code point >> 8). */
  pages: number[];
  namedRanges: NamedRange[];
  reservedRanges: ReservedRange[];
  /** Every Unicode version that added characters, oldest first. */
  versions: string[];
  /** Long names of property values by property, such as gc.Lu = "Uppercase_Letter". */
  aliases: Record<string, Record<string, string>>;
  /** HTML entity names by code point. */
  entities: Record<string, string>;
}

/** Unihan's data on a CJK ideograph, with the short keys the source uses. */
export interface UnihanRecord {
  rs?: string; // radical.strokes
  s?: string; // total strokes
  m?: string; // Mandarin
  c?: string; // Cantonese
  d?: string; // definition
  ja_on?: string;
  ja_kun?: string;
  ja_kana?: string;
  ko?: string;
  ko_hangul?: string;
  vi?: string;
  tang?: string;
  cj?: string; // Cangjie
  fc?: string; // four-corner
  gr?: string; // grade level
  sem?: string; // semantic variants
  sim?: string; // simplified variant
  trad?: string; // traditional variant
  zvar?: string;
  num?: string;
  [key: string]: string | undefined;
}

/** One character, with the short keys the page files use. Values the page shares are in its defaults. */
export interface CharRecord {
  /** Name. Absent where a rule gives it (see NamedRange). */
  n?: string;
  /** General category, such as Lo. */
  g?: string;
  /** Canonical combining class, when not 0. */
  c?: number;
  /** Bidi class. */
  b?: string;
  /** Decomposition, as UnicodeData writes it: "<compat> 0020 0308". */
  d?: string;
  /** Numeric value. */
  v?: string;
  /** Mirrored in right-to-left text. */
  m?: 1;
  /** Simple case mappings, in hex. */
  u?: string;
  l?: string;
  t?: string;
  /** Script, as its ISO 15924 code, such as Beng. */
  s?: string;
  /** The Unicode version that added it. */
  a?: string;
  /** East Asian width. */
  e?: string;
  /** Line break class. */
  lb?: string;
  /** Indic positional and syllabic categories. */
  ip?: string;
  is?: string;
  /** Arabic joining type and group. */
  jt?: string;
  jg?: string;
  /** Its mirror image, in hex. */
  mg?: string;
  /** Formal name aliases: [alias, type]. */
  al?: Array<[string, string]>;
  /** From the names list: informative aliases, notes and cross references. */
  nl?: { a?: string[]; n?: string[]; x?: string[] };
  /** Confusable with: [target code points in hex, type]. */
  cf?: [string, string];
  /** Allowed in identifiers. */
  id?: 1;
  /** Emoji: [group, subgroup, status]. */
  em?: [string, string, string];
  /** Egyptian hieroglyph, from Unikemet. */
  km?: { g?: string; desc?: string; func?: string };
  uh?: UnihanRecord;
}

/** A page of 256 code points. */
export interface UnicodePage {
  page: number;
  /** Values most of the page's characters share; a character's own values override them. */
  defaults: Partial<CharRecord>;
  /** Characters by offset in the page, 0–255. */
  chars: Record<string, CharRecord>;
}
