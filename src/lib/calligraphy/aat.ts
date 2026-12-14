/**
 * Shaping for the Apple (AAT) fonts, whose layout is in `mort`, `kern` and `feat` tables. HarfBuzz as built for the
 * web doesn't run them, so CalliPro's own engine does (vendor/diwan/FontEngineJS.js, Emscripten): it takes the
 * characters in visual order, and gives back glyph numbers, widths and kerning.
 */
import fs from "node:fs";
import path from "node:path";

/** One of a font's `feat` features, as the engine lists them. */
export interface AatFeature {
  name: string;
  /** The feature's type number. */
  type: number;
  exclusive: boolean;
  settings: Array<{ name: string; /** The selector. */ value: number; selected: boolean }>;
}

/**
 * A glyph of a shaped line (ligature-swallowed ones left out): its number, its width, and its kerning. As in CalliPro,
 * the kerning moves the pen before the glyph is placed, and the vertical kerning (for marks) builds up along the line.
 */
export interface AatGlyph {
  glyph: number;
  width: number;
  kern: number;
  vertical: number;
}

interface Emscripten {
  _malloc(size: number): number;
  _free(pointer: number): void;
  HEAPU8: Uint8Array;
  cwrap(name: string, returns: string, args: string[]): (...args: Array<number | string>) => number;
  setValue(pointer: number, value: number, type: string): void;
  getValue(pointer: number, type: string): number;
  Pointer_stringify(pointer: number): string;
}

interface Engine {
  module: Emscripten;
  fonts: Map<string, { id: number; upem: number; features: AatFeature[] }>;
}

const globals = globalThis as { __diwanEngine?: Engine };

function engine(): Engine {
  if (globals.__diwanEngine) return globals.__diwanEngine;
  // The engine is a script that makes its own global `Module`; it's given a quiet one, and loaded as it is (not bundled).
  const scope = globalThis as { Module?: unknown };
  const before = scope.Module;
  scope.Module = { print() {}, printErr() {} };
  // Through process rather than an import, so the bundler leaves the file for Node to load at run time.
  const load = process.getBuiltinModule("node:module").createRequire(path.join(/* turbopackIgnore: true */ process.cwd(), "package.json"));
  const emscripten = load(path.join(/* turbopackIgnore: true */ process.cwd(), "vendor", "diwan", "FontEngineJS.js")) as Emscripten;
  scope.Module = before;
  globals.__diwanEngine = { module: emscripten, fonts: new Map() };
  return globals.__diwanEngine;
}

/** Hidden, as CalliPro hides them: they do nothing a reader would choose, or are done by other settings. */
const HIDDEN = new Set(["Features Enabled", "Cursive Connections", "Number Type", "Diacritics Manual Level", "Diacritics Alternatives", "Diacritics Control"]);

/** The engine looks fonts up by their Diwan names: diwan-naskh-mishafi is "Diwan Naskh Mishafi". */
const engineName = (file: string) => file.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");

function loadFont(file: string) {
  const { module, fonts } = engine();
  const known = fonts.get(file);
  if (known) return known;
  const data = fs.readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), "src", "fonts", "calligraphy", `${file}.ttf`));
  // The engine keeps pointing into the font, so its copy stays for good.
  const pointer = module._malloc(data.length);
  module.HEAPU8.set(data, pointer);
  const id = module.cwrap("loadFont", "number", ["string", "number"])(engineName(file), pointer);
  const upem = module.cwrap("getFontUnitsPerEm", "number", ["number"])(id);
  const buffer = module._malloc(65536);
  module.setValue(buffer, 0, "i8");
  let features: AatFeature[] = [];
  if (module.cwrap("getAllFeaturesInfo", "number", ["number", "number"])(id, buffer) > 0) {
    const json = module.Pointer_stringify(buffer).replace(/^:/, "");
    features = (JSON.parse(json) as Array<{ name: string; value: string; exclusive: string; settings: Array<Record<string, string>> }>).map((feature) => ({
      name: String(feature.name),
      type: Number(feature.value),
      exclusive: feature.exclusive === "1",
      settings: feature.settings.map((setting) => ({ name: setting.name, value: Number(setting.value), selected: setting.selected === "1" })),
    }));
  }
  module._free(buffer);
  const loaded = { id, upem, features };
  fonts.set(file, loaded);
  return loaded;
}

/** The features a reader can choose among, and the font's units per em. */
export function aatInfo(file: string): { features: AatFeature[]; upem: number } {
  const { features, upem } = loadFont(file);
  return { features: features.filter((feature) => !HIDDEN.has(feature.name) && feature.settings.length > 1), upem };
}

/**
 * A line of Arabic shaped, as glyphs from left to right. `runs` are (feature type, selector) pairs applied to the whole
 * line; a non-exclusive feature is switched off by its selector plus one.
 */
export function shapeAat(file: string, text: string, runs: Array<[number, number]> = [], rtl = true): { glyphs: AatGlyph[]; upem: number } {
  const { module } = engine();
  const font = loadFont(file);
  // The engine wants the line in visual order, which for Arabic is the characters reversed (numbers and Latin stay as they are).
  const codes = [...text].map((char) => char.codePointAt(0)!).filter((code) => code <= 0xffff);
  if (rtl) codes.reverse();
  const count = codes.length;
  if (!count) return { glyphs: [], upem: font.upem };
  const bytes = 2 * count;
  const [chars, glyphs, kern, vertical, widths] = [0, 1, 2, 3, 4].map(() => module._malloc(bytes));
  const run = module._malloc(12 * Math.max(1, runs.length));
  codes.forEach((code, index) => {
    module.setValue(chars + 2 * index, code, "i16");
    module.setValue(glyphs + 2 * index, code, "i16");
    for (const pointer of [kern, vertical, widths]) module.setValue(pointer + 2 * index, 0, "i16");
  });
  runs.forEach(([type, selector], index) => {
    module.setValue(run + 12 * index, type, "i16");
    module.setValue(run + 12 * index + 2, selector, "i16");
    module.setValue(run + 12 * index + 4, 0, "i32");
    module.setValue(run + 12 * index + 8, count, "i32");
  });
  module.cwrap("processGlyphArrayEX", "number", Array(9).fill("number"))(font.id, chars, glyphs, count, kern, vertical, widths, run, runs.length);
  const out: AatGlyph[] = [];
  for (let index = 0; index < count; index++) {
    const glyph = module.getValue(glyphs + 2 * index, "i16");
    if (glyph < 0) continue;
    out.push({ glyph, width: module.getValue(widths + 2 * index, "i16"), kern: module.getValue(kern + 2 * index, "i16"), vertical: module.getValue(vertical + 2 * index, "i16") });
  }
  for (const pointer of [chars, glyphs, kern, vertical, widths, run]) module._free(pointer);
  return { glyphs: out, upem: font.upem };
}
