/**
 * The link-preview images, as SVG: the site's own, and one per entry, like the card GitHub draws for a
 * repository. An entry's card shows the word itself (its spelling, sound, kind, origin and how much is known
 * about it) but never its meaning, which is what the page is for. src/lib/og/render.ts turns them into PNG.
 */
import type { ConfidenceTier } from "@/types/pratnakosha";
import {
  LEFT,
  LOGOTYPE_HEIGHT,
  LOGOTYPE_PATHS,
  LOGOTYPE_WIDTH,
  PRATNA_PATHS,
  PRATNA_WIDTH,
  SHASTRA_LOGOTYPE_PATHS,
  SHASTRA_LOGOTYPE_WIDTH,
  SIDE,
  STROKE_WIDTH,
  STROKES_WRITTEN,
  TOP,
  strokesFor,
} from "../../components/brand/marks.ts";
import type { Shape, TextSpec } from "./text.ts";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const GROUND = "#FDFCF7";
const ACCENT = "#4B0101";
const INK = "#1C1917";
const MUTED = "#78716C";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const bnDigits = (value: number | string) => String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)]);

/** The glyph 古, its top left at (x, y), `height` tall: written strokes solid, the rest as dashed ghosts. */
export function glyphSvg({ x, y, height, color, strokes = 5 }: { x: number; y: number; height: number; color: string; strokes?: number }): string {
  const scale = height / (SIDE * 2);
  const paths = strokesFor("display")
    .map((stroke) =>
      stroke.order < strokes
        ? `<path d="${stroke.d}" stroke-width="${STROKE_WIDTH.display}"/>`
        : `<path d="${stroke.d}" stroke-width="1.5" stroke-dasharray="3 4" opacity="0.55"/>`
    )
    .join("");
  return `<g transform="translate(${x - LEFT * scale} ${y - TOP * scale}) scale(${scale})" fill="none" stroke="${color}">${paths}</g>`;
}

/** The logotype প্রত্নকোষ, its top left at (x, y), `height` tall. */
export function logotypeSvg({ x, y, height, color }: { x: number; y: number; height: number; color: string }): string {
  const scale = height / LOGOTYPE_HEIGHT;
  const paths = LOGOTYPE_PATHS.map((d) => `<path d="${d}"/>`).join("");
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="${color}" fill-rule="evenodd">${paths}</g>`;
}

export const logotypeWidth = (height: number) => (height * LOGOTYPE_WIDTH) / LOGOTYPE_HEIGHT;

/** প্রত্নশাস্ত্র's logotype, its top left at (x, y), `height` tall: each of its glyphs set at its own x. */
export function shastraLogotypeSvg({ x, y, height, color }: { x: number; y: number; height: number; color: string }): string {
  const scale = height / LOGOTYPE_HEIGHT;
  const paths = SHASTRA_LOGOTYPE_PATHS.map(({ d, x: at }) => `<path transform="translate(${at} 0)" d="${d}"/>`).join("");
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="${color}" fill-rule="evenodd">${paths}</g>`;
}

export const shastraLogotypeWidth = (height: number) => (height * SHASTRA_LOGOTYPE_WIDTH) / LOGOTYPE_HEIGHT;

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">` +
  `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${GROUND}"/>${body}</svg>`;

/** The site's card: the glyph and the umbrella's name, প্রত্ন, side by side, nothing else. */
export function siteCard(): string {
  const glyphHeight = 300;
  const glyphWidth = glyphHeight / 2;
  const logoHeight = 180;
  const gap = 64;
  const scale = logoHeight / LOGOTYPE_HEIGHT;
  const total = glyphWidth + gap + PRATNA_WIDTH * scale;
  const x = (CARD_WIDTH - total) / 2;
  const name = PRATNA_PATHS.map((d) => `<path d="${d}"/>`).join("");
  return svg(
    glyphSvg({ x, y: (CARD_HEIGHT - glyphHeight) / 2, height: glyphHeight, color: ACCENT }) +
      `<g transform="translate(${x + glyphWidth + gap} ${(CARD_HEIGHT - logoHeight) / 2}) scale(${scale})" fill="${ACCENT}" fill-rule="evenodd">${name}</g>`
  );
}

/** What an entry's card says. Language names come already in Bengali. */
export interface EntryCardData {
  /** The name in Bengali script. */
  headword: string;
  /** Its plain Roman spelling, such as "Ahana". */
  latin: string;
  ipa?: string;
  /** Such as নামবাচক বিশেষ্য and স্ত্রীলিঙ্গ. */
  facts: string[];
  /** The language it comes from, and the word there in Roman letters: সংস্কৃত, ahanā. */
  source?: { language: string; form?: string };
  /** The languages its main line of descent passes through, oldest first. */
  path: string[];
  /** Counts worth showing, already worded: ৩ দল, ১ উদ্ধৃতি. */
  stats: string[];
  confidence?: { tier: ConfidenceTier; label: string; score: number };
  /** The site's address, shown small, if it has one. */
  host?: string;
}

/** Letters as a reader counts them: a conjunct or a letter with its vowel sign is one. */
export function graphemes(text: string): number {
  return [...new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(text)].length;
}

/** The headword's size: as large as fits beside the glyph, smaller for a long name. */
export function headwordSize(text: string): number {
  return Math.round(Math.min(168, Math.max(84, 760 / (graphemes(text) * 0.72))));
}

/**
 * A line of descent that fits: all of it if it does, otherwise the first languages and the last, with an
 * ellipsis where middle ones were left out, as few as possible. Consecutive repeats are merged first.
 */
export function shortPath(path: string[], fits: (items: string[]) => boolean): string[] {
  const merged = path.filter((language, index) => language && language !== path[index - 1]);
  if (fits(merged)) return merged;
  for (let keep = merged.length - 1; keep >= 2; keep -= 1) {
    const head = merged.slice(0, Math.ceil(keep / 2));
    const tail = merged.slice(merged.length - Math.floor(keep / 2));
    const candidate = [...head, "…", ...tail];
    if (fits(candidate)) return candidate;
  }
  return [merged[0], "…", merged[merged.length - 1]];
}

/** The widest a line may run on the left, clear of the glyph on the right. */
const TEXT_WIDTH = 820;

export function entryCard(data: EntryCardData, shape: Shape): string {
  const x = 80;
  const parts: string[] = [];
  /** Draws a line, shrinking it to fit the text column if it's too wide at its size. */
  const line = (spec: TextSpec, maxWidth = TEXT_WIDTH) => {
    let drawn = shape(spec);
    if (drawn.width > maxWidth) drawn = shape({ ...spec, size: (spec.size * maxWidth) / drawn.width });
    parts.push(drawn.svg);
    return drawn.width;
  };

  // The site, small, top left; its address top right.
  parts.push(logotypeSvg({ x, y: 56, height: 40, color: ACCENT }));
  if (data.host) parts.push(shape({ text: data.host, x: CARD_WIDTH - x, y: 88, size: 26, color: MUTED, anchor: "end" }).svg);

  // The name, its Roman spelling and its sound.
  const size = headwordSize(data.headword);
  const baseline = 150 + size * 0.95;
  line({ text: data.headword, x, y: baseline, size, color: ACCENT });
  const second = baseline + 70;
  const latinWidth = line({ text: data.latin, x, y: second, size: 44, color: INK }, TEXT_WIDTH / 2);
  if (data.ipa) line({ text: data.ipa, x: x + latinWidth + 28, y: second, size: 36, color: MUTED, font: "ipa" }, TEXT_WIDTH - latinWidth - 28);

  // What kind of word it is, and where it comes from.
  const facts = [...data.facts];
  if (data.source) facts.push(`উৎস: ${data.source.language}${data.source.form ? ` ${data.source.form}` : ""}`);
  if (facts.length) line({ text: facts.join("  ·  "), x, y: second + 70, size: 32, color: INK });
  const pathLine = (items: string[]): TextSpec => ({ text: items.join(" › "), x, y: second + 120, size: 28, color: MUTED });
  const path = shortPath(data.path, (items) => shape(pathLine(items)).width <= TEXT_WIDTH);
  if (path.length > 1) line(pathLine(path));

  // Counts along the bottom, like a repository's stars and forks.
  if (data.stats.length) line({ text: data.stats.join("   ·   "), x, y: CARD_HEIGHT - 62, size: 28, color: INK });

  // The glyph, written as far as the evidence goes, with how sure the dictionary is.
  const glyphHeight = 280;
  const glyphX = CARD_WIDTH - x - glyphHeight / 2;
  parts.push(glyphSvg({ x: glyphX, y: 150, height: glyphHeight, color: ACCENT, strokes: data.confidence ? STROKES_WRITTEN[data.confidence.tier] : 5 }));
  if (data.confidence) {
    const label = `${data.confidence.label} ${bnDigits(data.confidence.score)}%`;
    parts.push(shape({ text: label, x: glyphX + glyphHeight / 4, y: 150 + glyphHeight + 56, size: 30, color: ACCENT, anchor: "middle" }).svg);
  }

  // A band of the accent along the foot.
  parts.push(`<rect y="${CARD_HEIGHT - 12}" width="${CARD_WIDTH}" height="12" fill="${ACCENT}"/>`);
  return svg(parts.join(""));
}

/** প্রত্নশাস্ত্র's card, as the site's is: the glyph and its logotype, side by side, nothing else. */
export function shastraCard(): string {
  const glyphHeight = 300;
  const glyphWidth = glyphHeight / 2;
  const logoHeight = 138;
  const gap = 64;
  const total = glyphWidth + gap + shastraLogotypeWidth(logoHeight);
  const x = (CARD_WIDTH - total) / 2;
  return svg(
    glyphSvg({ x, y: (CARD_HEIGHT - glyphHeight) / 2, height: glyphHeight, color: ACCENT }) +
      shastraLogotypeSvg({ x: x + glyphWidth + gap, y: (CARD_HEIGHT - logoHeight) / 2, height: logoHeight, color: ACCENT })
  );
}

/** What a work's card in প্রত্নশাস্ত্র says. */
export interface WorkCardData {
  /** Its name in Bengali, and in English. */
  title: string;
  english: string;
  author?: string;
  date?: string;
  /** The shelves it stands on, outermost first: বেদ, ঋগ্বেদ. */
  shelf: string[];
  /** Counts worth showing, already worded: ২৯০টি পদ, ১৪টি সংস্করণ. */
  stats: string[];
  host?: string;
}

/**
 * A work's card, laid out as an entry's: প্রত্নশাস্ত্র small at the top left and the site's address at the right;
 * the work's name, its English name, who made it and when, the shelves it stands on; its counts along the bottom,
 * and the glyph on the right. Its chapters share it.
 */
export function workCard(data: WorkCardData, shape: Shape): string {
  const x = 80;
  const parts: string[] = [];
  const line = (spec: TextSpec, maxWidth = TEXT_WIDTH) => {
    let drawn = shape(spec);
    if (drawn.width > maxWidth) drawn = shape({ ...spec, size: (spec.size * maxWidth) / drawn.width });
    parts.push(drawn.svg);
    return drawn.width;
  };
  parts.push(shastraLogotypeSvg({ x, y: 56, height: 40, color: ACCENT }));
  if (data.host) parts.push(shape({ text: data.host, x: CARD_WIDTH - x, y: 88, size: 26, color: MUTED, anchor: "end" }).svg);

  // The name: as large as fits, smaller for a long one, which is then shrunk to the column if it must be.
  const size = Math.round(Math.min(120, Math.max(64, 700 / (graphemes(data.title) * 0.6))));
  const baseline = 150 + size * 0.95;
  line({ text: data.title, x, y: baseline, size, color: ACCENT });
  const second = baseline + 64;
  line({ text: data.english, x, y: second, size: 40, color: INK });
  const made = [data.author, data.date].filter(Boolean).join("  ·  ");
  if (made) line({ text: made, x, y: second + 62, size: 30, color: INK });
  if (data.shelf.length) line({ text: data.shelf.join(" › "), x, y: second + 110, size: 28, color: MUTED });

  if (data.stats.length) line({ text: data.stats.join("   ·   "), x, y: CARD_HEIGHT - 62, size: 28, color: INK });
  const glyphHeight = 280;
  parts.push(glyphSvg({ x: CARD_WIDTH - x - glyphHeight / 2, y: 150, height: glyphHeight, color: ACCENT }));
  parts.push(`<rect y="${CARD_HEIGHT - 12}" width="${CARD_WIDTH}" height="12" fill="${ACCENT}"/>`);
  return svg(parts.join(""));
}

/** What the Unicode section's card says: its name, what it holds, and its parts. */
export interface SectionCardData {
  title: string;
  lines: string[];
  parts: string[];
  host?: string;
}

/**
 * A section's card, as a work's: প্রত্নকোষ small at the top left, the section's name large, a line or two on what
 * it holds, its parts along the bottom, the glyph on the right. The Unicode section's, which can't carry the
 * Unicode logo: that is the Consortium's mark, kept to the top bar's link.
 */
export function sectionCard(data: SectionCardData, shape: Shape): string {
  const x = 80;
  const parts: string[] = [];
  const line = (spec: TextSpec, maxWidth = TEXT_WIDTH) => {
    let drawn = shape(spec);
    if (drawn.width > maxWidth) drawn = shape({ ...spec, size: (spec.size * maxWidth) / drawn.width });
    parts.push(drawn.svg);
  };
  parts.push(logotypeSvg({ x, y: 56, height: 40, color: ACCENT }));
  if (data.host) parts.push(shape({ text: data.host, x: CARD_WIDTH - x, y: 88, size: 26, color: MUTED, anchor: "end" }).svg);
  const size = 120;
  const baseline = 150 + size * 0.95;
  line({ text: data.title, x, y: baseline, size, color: ACCENT });
  data.lines.forEach((text, at) => line({ text, x, y: baseline + 70 + at * 52, size: 36, color: INK }));
  if (data.parts.length) line({ text: data.parts.join("   ·   "), x, y: CARD_HEIGHT - 62, size: 28, color: INK });
  const glyphHeight = 280;
  parts.push(glyphSvg({ x: CARD_WIDTH - x - glyphHeight / 2, y: 150, height: glyphHeight, color: ACCENT }));
  parts.push(`<rect y="${CARD_HEIGHT - 12}" width="${CARD_WIDTH}" height="12" fill="${ACCENT}"/>`);
  return svg(parts.join(""));
}
