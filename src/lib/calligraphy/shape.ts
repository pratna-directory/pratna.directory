/**
 * Arabic text shaped and drawn as SVG outlines, so the file needs no font. The layout font decides which glyphs and
 * where; the outlines come from its twin, which numbers its glyphs the same. OpenType fonts are shaped by HarfBuzz,
 * Apple (AAT) ones by CalliPro's engine (aat.ts).
 */
import fs from "node:fs";
import path from "node:path";
import type { Face, Font } from "harfbuzzjs";
import { aatInfo, shapeAat, type AatFeature } from "./aat.ts";
import { CALLIGRAPHY_FONTS, fontById } from "./fonts.ts";

export interface ShapeOptions {
  text: string;
  fontId: string;
  size?: number;
  color?: string;
  /** OpenType features: a tag to turn on, or `tag=0` to turn it off, e.g. ["liga", "calt=0"]. */
  features?: string[];
  /** AAT features as (type, selector) pairs, for the Apple fonts. */
  aat?: Array<[number, number]>;
  /** Whether the vowel marks (harakat) stay. */
  tashkeel?: boolean;
  lineHeight?: number;
  padding?: number;
  align?: "start" | "middle" | "end";
  background?: string;
}

export interface Shaped {
  svg: string;
  width: number;
  height: number;
  /** The glyph numbers of each line, left to right as drawn. */
  glyphs: number[][];
}

/** What a font lets a reader choose: OpenType feature tags, or AAT features with their settings. */
export type FontInfo = { kind: "ot"; features: string[] } | { kind: "aat"; features: AatFeature[] };

interface Loaded {
  /** For OpenType fonts, the layout; the Apple ones are laid out by aat.ts. */
  layout?: Font;
  face?: Face;
  outlines: Font;
  upem: number;
  paths: Map<number, string>;
}

const FOLDER = path.join(/* turbopackIgnore: true */ process.cwd(), "src", "fonts", "calligraphy");
let hbPromise: Promise<typeof import("harfbuzzjs")> | null = null;
const loaded = new Map<string, Loaded>();

const hbModule = () => (hbPromise ??= import("harfbuzzjs"));

async function load(fontId: string): Promise<Loaded> {
  const known = loaded.get(fontId);
  if (known) return known;
  const entry = fontById(fontId);
  if (!entry) throw new Error(`Unknown calligraphy font: ${fontId}`);
  const hb = await hbModule();
  const open = (file: string) => new hb.Face(new hb.Blob(new Uint8Array(fs.readFileSync(path.join(FOLDER, file)))));
  const outlineFace = open(entry.single ? `${entry.file}.ttf` : `${entry.file}-glyphs.ttf`);
  const result: Loaded = { outlines: new hb.Font(outlineFace), upem: outlineFace.upem, paths: new Map() };
  if (!entry.aat) {
    const face = entry.single ? outlineFace : open(`${entry.file}.ttf`);
    result.face = face;
    result.layout = new hb.Font(face);
    result.upem = face.upem;
  }
  loaded.set(fontId, result);
  return result;
}

/** Arabic vowel and recitation marks: the combining marks in U+0610–061A, U+064B–065F, U+0670, U+06D6–06ED. */
const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۤۧۨ-ۭ]/gu;
export const stripTashkeel = (text: string) => text.replace(TASHKEEL, "");

const round = (value: number, places = 2) => Number(value.toFixed(places));
const escapeAttr = (value: string) => value.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);

/** What a font offers: the features of its GSUB and GPOS, or its AAT features and their settings. */
export async function infoOf(fontId: string): Promise<FontInfo> {
  const entry = fontById(fontId);
  if (entry?.aat) return { kind: "aat", features: aatInfo(entry.file).features };
  const { face } = await load(fontId);
  return { kind: "ot", features: [...new Set([...face!.getTableFeatureTags("GSUB"), ...face!.getTableFeatureTags("GPOS")])].sort() };
}

/** A stretch of a line that reads one way. */
export interface Run {
  text: string;
  rtl: boolean;
}

// Digits (Western and Arabic-Indic) and Latin letters read left to right even inside Arabic, with the separators that
// join them into one number or phrase; everything else reads right to left.
const LTR = "A-Za-z\\u00c0-\\u024f0-9\\u0660-\\u0669\\u06f0-\\u06f9";
const LTR_RUN = new RegExp(`[${LTR}]+(?:[ .,:/%\\u066b\\u066c-]+[${LTR}]+)*`, "g");

/**
 * A line cut into runs that read one way, in the order they sit on the page from left to right. The line's own
 * direction is right to left, so the run that comes first in reading sits furthest right.
 */
export function visualRuns(line: string): Run[] {
  const runs: Run[] = [];
  let last = 0;
  for (const match of line.matchAll(LTR_RUN)) {
    if (match.index > last) runs.push({ text: line.slice(last, match.index), rtl: true });
    runs.push({ text: match[0], rtl: false });
    last = match.index + match[0].length;
  }
  if (last < line.length) runs.push({ text: line.slice(last), rtl: true });
  return runs.reverse();
}

interface Placed {
  glyph: number;
  /** Where its origin falls, from the line's left edge, in font units. */
  x: number;
  y: number;
  advance: number;
}

export async function shapeText(options: ShapeOptions): Promise<Shaped> {
  const { fontId, size = 100, color = "#000", aat = [], tashkeel = true, lineHeight = 1.5, padding = 20, align = "middle", background } = options;
  const entry = fontById(fontId);
  if (!entry) throw new Error(`Unknown calligraphy font: ${fontId}`);
  // Left out, the features are the font's own defaults; given, they are exactly what was chosen.
  const features = options.features ?? (entry.defaultOff ?? []).map((tag) => `${tag}=0`);
  const hb = await hbModule();
  const font = await load(fontId);
  const scale = size / font.upem;
  const parsed = features.map((feature) => hb.Feature.fromString(feature)).filter((feature): feature is InstanceType<typeof hb.Feature> => !!feature);
  const source = tashkeel ? options.text : stripTashkeel(options.text);

  /** A line's glyphs from left to right, with their positions in font units. */
  const layOut = (line: string): Placed[] => {
    const placed: Placed[] = [];
    let pen = 0;
    let lift = 0;
    for (const run of visualRuns(line)) {
      if (entry.aat) {
        // The layout font and the outlines may count in different units per em (Naskh Mishafi: 2048 and 1000).
        const shaped = shapeAat(entry.file, run.text, aat, run.rtl);
        const factor = font.upem / shaped.upem;
        for (const { glyph, width, kern, vertical } of shaped.glyphs) {
          pen -= kern * factor;
          lift += vertical * factor;
          placed.push({ glyph, x: pen, y: lift, advance: width * factor });
          pen += width * factor;
        }
        continue;
      }
      const buffer = new hb.Buffer();
      buffer.addText(run.text);
      buffer.setDirection(run.rtl ? hb.Direction.RTL : hb.Direction.LTR);
      const latin = /[A-Za-z\u00c0-\u024f]/.test(run.text);
      buffer.setScript(latin ? "Latn" : "Arab");
      buffer.setLanguage(latin ? "en" : (entry.lang ?? "ar"));
      hb.shape(font.layout!, buffer, parsed);
      const infos = buffer.getGlyphInfos();
      const positions = buffer.getGlyphPositions();
      // Either way HarfBuzz hands the glyphs back in the order they sit on the page, so the pen walks right.
      infos.forEach((info, index) => {
        const position = positions[index];
        // A space the font can't find (Sana's Windows cmap is broken where its Mac one has it) is a gap, not a box.
        if (info.codepoint === 0 && /\s/.test(run.text[info.cluster] ?? "")) {
          pen += font.upem / 4;
          return;
        }
        placed.push({ glyph: info.codepoint, x: pen + position.xOffset, y: position.yOffset, advance: position.xAdvance });
        pen += position.xAdvance;
      });
    }
    return placed;
  };

  const lines = source.split(/\r?\n/).map((line) => {
    const placed = layOut(line);
    const parts: string[] = [];
    // Where the ink falls, in pixels from the baseline and the line's start: Nastaliq reaches well past its advance and its line box.
    let left = 0;
    let right = placed.length ? (placed[placed.length - 1].x + placed[placed.length - 1].advance) * scale : 0;
    let top = 0;
    let bottom = 0;
    for (const { glyph, x, y } of placed) {
      if (!font.paths.has(glyph)) font.paths.set(glyph, font.outlines.glyphToPath(glyph));
      const d = font.paths.get(glyph)!;
      if (!d) continue;
      parts.push(`<path transform="translate(${round(x * scale)} ${round(-y * scale)}) scale(${round(scale, 5)} ${round(-scale, 5)})" d="${d}"/>`);
      const box = font.outlines.glyphExtents(glyph);
      if (!box) continue;
      left = Math.min(left, (x + box.xBearing) * scale);
      right = Math.max(right, (x + box.xBearing + box.width) * scale);
      top = Math.max(top, (y + box.yBearing) * scale);
      bottom = Math.min(bottom, (y + box.yBearing + box.height) * scale);
    }
    return { parts, ids: placed.map((glyph) => glyph.glyph), left, ink: right - left, top, bottom };
  });

  const ascent = Math.max(size * 0.6, ...lines.map((line) => line.top));
  const descent = Math.max(size * 0.3, ...lines.map((line) => -line.bottom));
  const step = Math.max(size * lineHeight, ascent + descent);
  const inner = Math.max(0, ...lines.map((line) => line.ink));
  const width = inner + padding * 2;
  const height = padding * 2 + ascent + descent + step * (lines.length - 1);
  const body = lines
    .map((line, index) => {
      // Arabic's natural start is the right edge: "start" and "end" are on the reader's side.
      const edge = align === "start" ? padding + inner - line.ink : align === "end" ? padding : padding + (inner - line.ink) / 2;
      return `<g transform="translate(${round(edge - line.left)} ${round(padding + ascent + step * index)})">${line.parts.join("")}</g>`;
    })
    .join("");
  const rect = background ? `<rect width="100%" height="100%" fill="${escapeAttr(background)}"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(width)} ${round(height)}" width="${round(width)}" height="${round(height)}" direction="rtl">${rect}<g fill="${escapeAttr(color)}">${body}</g></svg>`;
  return { svg, width, height, glyphs: lines.map((line) => line.ids) };
}

export const FONT_IDS = CALLIGRAPHY_FONTS.map((font) => font.id);
