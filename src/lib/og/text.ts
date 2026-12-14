/**
 * Text for the link-preview images, shaped by HarfBuzz and drawn as outlines. Bengali needs a real shaping
 * engine: vowel signs such as ি and ে move in front of their consonant, ো splits around it, and conjuncts
 * such as প্র join. resvg's own text layout gets these wrong, so the cards hand it finished outlines instead
 * of text. Each piece of text is split into runs by which font has its characters, so the IPA symbols Tiro
 * Bangla lacks come from the IPA font.
 */
import fs from "node:fs";
import path from "node:path";
import type { Font } from "harfbuzzjs";

export type FontName = "bengali" | "ipa";
export type Anchor = "start" | "middle" | "end";

export interface TextSpec {
  text: string;
  x: number;
  /** The baseline. */
  y: number;
  size: number;
  color: string;
  /** The font tried first; the other fills in characters it lacks. */
  font?: FontName;
  anchor?: Anchor;
}

/** Draws a line of text as SVG outlines, and says how wide it came out. */
export type Shape = (spec: TextSpec) => { svg: string; width: number };

const FILES: Record<FontName, string> = { bengali: "TiroBangla-Regular.ttf", ipa: "NotoSerifIPA.ttf" };

interface LoadedFont {
  font: Font;
  upem: number;
  has: Set<number>;
  paths: Map<number, string>;
}

let shaper: Promise<Shape> | null = null;

/** The shaper, loaded once: HarfBuzz's WebAssembly and the two fonts. */
export function getShaper(fontFolder = path.join(/* turbopackIgnore: true */ process.cwd(), "src", "fonts", "og")): Promise<Shape> {
  shaper ??= (async () => {
    const hb = await import("harfbuzzjs");
    const fonts = {} as Record<FontName, LoadedFont>;
    for (const name of Object.keys(FILES) as FontName[]) {
      const data = fs.readFileSync(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ fontFolder, FILES[name]));
      const face = new hb.Face(new hb.Blob(new Uint8Array(data)));
      fonts[name] = { font: new hb.Font(face), upem: face.upem, has: new Set(face.collectUnicodes()), paths: new Map() };
    }

    /** Splits text into runs by font: the preferred one where it has the character, the other where it doesn't. */
    const runs = (text: string, first: FontName): Array<[FontName, string]> => {
      const second: FontName = first === "bengali" ? "ipa" : "bengali";
      const out: Array<[FontName, string]> = [];
      for (const char of text) {
        const cp = char.codePointAt(0)!;
        const previous = out[out.length - 1];
        // Spaces and combining marks stay with what's before them, so a mark is shaped with its letter.
        const follows = previous && (/\s/u.test(char) || /\p{M}/u.test(char));
        const name = follows ? previous[0] : fonts[first].has.has(cp) || !fonts[second].has.has(cp) ? first : second;
        if (previous && previous[0] === name) previous[1] += char;
        else out.push([name, char]);
      }
      return out;
    };

    return ({ text, x, y, size, color, font = "bengali", anchor = "start" }) => {
      const glyphs: string[] = [];
      let pen = 0;
      for (const [name, run] of runs(text, font)) {
        const { font: hbFont, upem, paths } = fonts[name];
        const scale = size / upem;
        const buffer = new hb.Buffer();
        buffer.addText(run);
        buffer.guessSegmentProperties();
        hb.shape(hbFont, buffer);
        const infos = buffer.getGlyphInfos();
        const positions = buffer.getGlyphPositions();
        infos.forEach((info, index) => {
          const position = positions[index];
          const glyph = info.codepoint;
          if (!paths.has(glyph)) paths.set(glyph, hbFont.glyphToPath(glyph));
          const d = paths.get(glyph)!;
          if (d) {
            const gx = pen + position.xOffset * scale;
            const gy = -position.yOffset * scale;
            glyphs.push(`<path transform="translate(${round(gx)} ${round(gy)}) scale(${round(scale, 5)} ${round(-scale, 5)})" d="${d}"/>`);
          }
          pen += position.xAdvance * scale;
        });
      }
      const left = anchor === "end" ? x - pen : anchor === "middle" ? x - pen / 2 : x;
      return { svg: `<g transform="translate(${round(left)} ${round(y)})" fill="${color}">${glyphs.join("")}</g>`, width: pen };
    };
  })();
  return shaper;
}

const round = (value: number, places = 2) => Number(value.toFixed(places));
