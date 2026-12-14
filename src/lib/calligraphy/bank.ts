/**
 * The hand-set glyph bank: Thuluth's 1,156 glyphs, grouped by the letter they are a form of, to be picked one by
 * one and set on a canvas, as calligraphers compose a panel. The groups are CalliPro's (data/lipi/calligraphy).
 */
import fs from "node:fs";
import path from "node:path";
import bank from "../../../data/lipi/calligraphy/thuluth-hs.json" with { type: "json" };

export interface BankGroup {
  id: string;
  name: { ar: string; en: string; bn: string; letters: string };
  kind: "marks" | "letter" | "ligature";
  count: number;
}

export interface BankGlyph {
  id: number;
  /** The outline, in font units, y up. */
  d: string;
  /** Its bounding box in font units. */
  x: number;
  y: number;
  width: number;
  height: number;
  advance: number;
}

export const BANK_GROUPS: BankGroup[] = bank.groups.map((group) => ({
  id: group.id,
  name: group.name,
  kind: group.kind as BankGroup["kind"],
  count: group.glyphs.length,
}));

const FILE = path.join(/* turbopackIgnore: true */ process.cwd(), "src", "fonts", "calligraphy", `${bank.font}-glyphs.ttf`);

/** Whether the bank's font is set up (src/fonts/calligraphy). */
export const hasBank = () => fs.existsSync(FILE);

let opened: Promise<{ font: import("harfbuzzjs").Font; upem: number }> | null = null;
const cache = new Map<number, BankGlyph>();

function open() {
  opened ??= (async () => {
    const hb = await import("harfbuzzjs");
    const face = new hb.Face(new hb.Blob(new Uint8Array(fs.readFileSync(FILE))));
    return { font: new hb.Font(face), upem: face.upem };
  })();
  return opened;
}

/** One group's glyphs with their outlines, or undefined for a group that isn't there. */
export async function bankGroup(id: string): Promise<{ upem: number; glyphs: BankGlyph[] } | undefined> {
  const group = bank.groups.find((candidate) => candidate.id === id);
  if (!group) return undefined;
  const { font, upem } = await open();
  const glyphs = group.glyphs.map((glyph) => {
    let known = cache.get(glyph);
    if (!known) {
      const extents = font.glyphExtents(glyph);
      known = {
        id: glyph,
        d: font.glyphToPath(glyph),
        x: extents?.xBearing ?? 0,
        // HarfBuzz gives the top edge as yBearing and a negative height.
        y: (extents?.yBearing ?? 0) + (extents?.height ?? 0),
        width: extents?.width ?? 0,
        height: Math.abs(extents?.height ?? 0),
        advance: font.glyphHAdvance(glyph),
      };
      cache.set(glyph, known);
    }
    return known;
  });
  return { upem, glyphs };
}
