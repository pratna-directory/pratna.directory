import type { CharRecord, NamedRange, ReservedRange, UnicodeMeta, UnicodePage } from "./types.ts";

export const MAX_CODE_POINT = 0x10ffff;

/** "U+0995", with at least four hex digits. */
export function formatCodePoint(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
}

/**
 * A code point from what someone typed: U+0995, 0995, 0x995, &#2453;, &#x995;, ক, a decimal
 * number after #, or the character itself. Null if it isn't one.
 */
export function parseCodePoint(input: string): number | null {
  const text = input.trim();
  if (!text) return null;
  // A single character stands for itself, even a digit.
  if ([...text].length === 1) return text.codePointAt(0) ?? null;
  const prefixed = text.match(/^(?:[Uu]\+|0x|\\u\{|\\u|\\U|&#x)([0-9a-fA-F]{1,8})\}?;?$/);
  const bare = text.match(/^([0-9a-fA-F]{2,6})$/);
  const decimal = text.match(/^(?:#|&#)(\d{1,7});?$/);
  const cp = prefixed ? parseInt(prefixed[1], 16) : bare ? parseInt(bare[1], 16) : decimal ? parseInt(decimal[1], 10) : null;
  return cp !== null && cp <= MAX_CODE_POINT ? cp : null;
}

/** The plane a code point is in, with its usual name. */
export function planeOf(cp: number): { id: number; name: string } {
  const id = cp >> 16;
  const names: Record<number, string> = {
    0: "Basic Multilingual Plane",
    1: "Supplementary Multilingual Plane",
    2: "Supplementary Ideographic Plane",
    3: "Tertiary Ideographic Plane",
    14: "Supplementary Special-purpose Plane",
    15: "Supplementary Private Use Area-A",
    16: "Supplementary Private Use Area-B",
  };
  return { id, name: names[id] ?? "Unassigned plane" };
}

export const PLANES = [0, 1, 2, 3, 14, 15, 16].map((id) => planeOf(id << 16));

/** The bytes of UTF-8, as hex. */
export function utf8(cp: number): string[] {
  const bytes: number[] = [];
  if (cp < 0x80) bytes.push(cp);
  else if (cp < 0x800) bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
  else if (cp < 0x10000) bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  else bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  return bytes.map((byte) => byte.toString(16).toUpperCase().padStart(2, "0"));
}

/** The code units of UTF-16, as hex: two, a surrogate pair, above U+FFFF. */
export function utf16(cp: number): string[] {
  const units = cp < 0x10000 ? [cp] : [0xd800 + ((cp - 0x10000) >> 10), 0xdc00 + ((cp - 0x10000) & 0x3ff)];
  return units.map((unit) => unit.toString(16).toUpperCase().padStart(4, "0"));
}

/** Every way to write the character in code, for the inspector's copy buttons. */
export function encodings(cp: number, entity?: string) {
  const hex = cp.toString(16).toUpperCase();
  const units = utf16(cp);
  return {
    utf8: utf8(cp).join(" "),
    utf16: units.join(" "),
    utf32: hex.padStart(8, "0"),
    htmlDecimal: `&#${cp};`,
    htmlHex: `&#x${hex};`,
    htmlEntity: entity ? `&${entity};` : "",
    css: `\\${hex}`,
    javascript: cp < 0x10000 ? `\\u${hex.padStart(4, "0")}` : `\\u{${hex}}`,
    python: cp < 0x100 ? `\\x${hex.padStart(2, "0").toLowerCase()}` : cp < 0x10000 ? `\\u${hex.padStart(4, "0")}` : `\\U${hex.padStart(8, "0")}`,
    url: utf8(cp).map((byte) => `%${byte}`).join(""),
  };
}

// Hangul syllable names, by the algorithm in the Unicode Standard, section 3.12.
const HANGUL_BASE = 0xac00;
const JAMO_L = ["G", "GG", "N", "D", "DD", "R", "M", "B", "BB", "S", "SS", "", "J", "JJ", "C", "K", "T", "P", "H"];
const JAMO_V = ["A", "AE", "YA", "YAE", "EO", "E", "YEO", "YE", "O", "WA", "WAE", "OE", "YO", "U", "WEO", "WE", "WI", "YU", "EU", "YI", "I"];
const JAMO_T = ["", "G", "GG", "GS", "N", "NJ", "NH", "D", "L", "LG", "LM", "LB", "LS", "LT", "LP", "LH", "M", "B", "BS", "S", "SS", "NG", "J", "C", "K", "T", "P", "H"];

export function hangulSyllableName(cp: number): string {
  const index = cp - HANGUL_BASE;
  const l = Math.floor(index / (21 * 28));
  const v = Math.floor((index % (21 * 28)) / 28);
  const t = index % 28;
  return `HANGUL SYLLABLE ${JAMO_L[l]}${JAMO_V[v]}${JAMO_T[t]}`;
}

const inRange = <T extends { start: number; end: number }>(ranges: T[], cp: number) => ranges.find((range) => cp >= range.start && cp <= range.end);

/** A character's name: its own, or the one its range's rule gives. Empty for unassigned code points. */
export function characterName(cp: number, record: CharRecord | undefined, namedRanges: NamedRange[]): string {
  if (record?.n) return record.n;
  const range = inRange(namedRanges, cp);
  if (!range) return "";
  return range.hangul ? hangulSyllableName(cp) : `${range.prefix}${cp.toString(16).toUpperCase().padStart(4, "0")}`;
}

/** Private use or surrogate, which have no characters of their own. */
export function reservedRangeOf(cp: number, reserved: ReservedRange[]): ReservedRange | undefined {
  return inRange(reserved, cp);
}

/** Noncharacters: U+FDD0–U+FDEF, and the last two code points of every plane. */
export function isNoncharacter(cp: number): boolean {
  return (cp >= 0xfdd0 && cp <= 0xfdef) || (cp & 0xfffe) === 0xfffe;
}

/** A character's full record: the page's shared values, then its own. Undefined if unassigned. */
export function recordIn(page: UnicodePage | undefined, cp: number): CharRecord | undefined {
  const own = page?.chars[String(cp & 0xff)];
  return own ? { ...page!.defaults, ...own } : undefined;
}

/** The block a code point is in. */
export function blockOf(cp: number, meta: Pick<UnicodeMeta, "blocks">) {
  return inRange(meta.blocks, cp);
}

/** The code points of a block shown on one page of the grid: up to 256, starting at `start`. */
export function gridRange(start: number, blockEnd: number): number[] {
  const end = Math.min(blockEnd, start + 255);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

/** What to draw in a grid cell for a character that can't be shown alone, such as a control or a space. */
export function cellText(cp: number, record: CharRecord | undefined): { text: string; stand_in: boolean } {
  const gc = record?.g;
  const abbreviation = record?.al?.find(([, type]) => type === "abbreviation")?.[0];
  if (gc === "Cc" || gc === "Cf" || gc === "Zl" || gc === "Zp" || (gc === "Zs" && cp !== 0x20) || cp === 0x20) {
    return { text: abbreviation ?? (cp === 0x20 ? "SP" : formatCodePoint(cp).slice(2)), stand_in: true };
  }
  const char = String.fromCodePoint(cp);
  // A combining mark shows on a dotted circle, as the Unicode charts draw it.
  if (gc === "Mn" || gc === "Mc" || gc === "Me") return { text: `◌${char}`, stand_in: false };
  return { text: char, stand_in: false };
}
