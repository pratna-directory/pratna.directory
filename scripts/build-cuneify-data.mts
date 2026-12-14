/**
 * Builds public/unicode/cuneiform/signs.json, the data of src/lib/cuneiform/cuneify.ts, from Andrew Senior's
 * Cuneify in assets/cuneify (its copy of the ORACC Global Sign List, its counts of Oracc's Akkadian readings, its
 * number signs) and Unicode's sign names in public/unicode/pages. Sumerian readings are counted from the ETCSL texts
 * already built (content/shastra/bilgames, man-and-his-god), read sign by sign with the same algorithm.
 *
 *   node scripts/build-cuneify-data.mts
 *
 * Run after `npm run unicode` (the names) and after rebuilding those works.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { toCuneiform, toSubscript, type CuneifyData } from "../src/lib/cuneiform/cuneify.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const SOURCE = path.join(ROOT, "assets", "cuneify");
const OUT = path.join(ROOT, "public", "unicode", "cuneiform", "signs.json");

const context = vm.createContext({});
for (const file of ["textnorm.js", "signlist_alt.js", "sign_counts_akk.js", "cuneify_lib.js"]) vm.runInContext(fs.readFileSync(path.join(SOURCE, file), "utf8"), context, { filename: file });
const signlist = vm.runInContext("signlist", context) as Record<string, string[]>;
const signCounts = vm.runInContext("sign_counts", context) as Record<string, Record<string, number>>;
const numbers = vm.runInContext("number_maps", context) as Record<string, Record<string, string>>;

const CUNEIFORM = /^[\u{12000}-\u{1254F}]+$/u;
const display = (reading: string) => reading.replace(/ŋ/g, "ĝ").replace(/Ŋ/g, "Ĝ");

// How often a sign is read so, by reading in lower case (a and A together), as Cuneify's counts give it.
const byReading = new Map<string, Map<string, number>>();
for (const [sign, readings] of Object.entries(signCounts))
  for (const [reading, count] of Object.entries(readings)) {
    const key = reading.toLowerCase();
    if (!byReading.has(key)) byReading.set(key, new Map());
    byReading.get(key)!.set(sign, (byReading.get(key)!.get(sign) ?? 0) + count);
  }

// Each reading's signs, likeliest first (the first of the likeliest where counts tie, as Cuneify lists them).
const readings: Record<string, string[]> = {};
const unencoded: string[] = [];
for (const [key, signs] of Object.entries(signlist)) {
  const options = [...new Set(signs.filter((sign) => CUNEIFORM.test(sign)))];
  if (!options.length) {
    if (signs.includes("X")) unencoded.push(key);
    continue;
  }
  const seen = byReading.get(toSubscript(key).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]));
  readings[key] = options.map((sign, at) => ({ sign, at, count: seen?.get(sign) ?? 0 })).sort((a, b) => b.count - a.count || a.at - b.at).map((each) => each.sign);
}

// Each sign's readings in Oracc's Akkadian, likeliest first; d, m and f, which are only ever determinatives, as such.
const akk: CuneifyData["akk"] = {};
for (const [sign, counts] of Object.entries(signCounts))
  akk[sign] = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([reading, count]) => [["d", "m", "f"].includes(reading) ? `{${reading}}` : display(reading), count]);

// Unicode's names, as Assyriologists write them: KA×BAD, AŠ₂, GA₂×ZIZ₂.
const names: Record<string, string> = {};
for (let page = 0x120; page <= 0x125; page++) {
  const file = path.join(ROOT, "public", "unicode", "pages", `${page.toString(16).toUpperCase().padStart(4, "0")}.json`);
  if (!fs.existsSync(file)) throw new Error(`${file}: build public/unicode first`);
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as { chars: Record<string, { n?: string }> };
  for (const [offset, record] of Object.entries(data.chars)) {
    if (!record.n) continue;
    const cp = (page << 8) + Number(offset);
    const name = record.n
      .replace(/^CUNEIFORM (?:SIGN|NUMERIC SIGN|PUNCTUATION SIGN) /, "")
      .replace(/ TIMES /g, "×")
      .replace(/ PLUS /g, "+")
      .replace(/ OVER /g, "&")
      .replace(/ CROSSING /g, "%")
      .replace(/ GUNU\b/g, "@g")
      .replace(/ TENU\b/g, "@t")
      .replace(/ SHESHIG\b/g, "@š")
      .replace(/ INVERTED\b/g, "@v")
      .replace(/SH/g, "Š")
      .replace(/([A-ZŠ])(\d+)\b/g, (_, letter: string, index: string) => letter + toSubscript(index));
    names[String.fromCodePoint(cp)] = name;
  }
}

const data: CuneifyData = { readings, unencoded, numbers, akk, sux: {}, names };

// Sumerian: ETCSL's composites, as built, read sign by sign. The transliteration there writes determinatives raised
// (<sup>d</sup>), notes in italics and each line's number before it.
const sux = new Map<string, Map<string, number>>();
for (const work of ["bilgames", "man-and-his-god"]) {
  const dir = path.join(ROOT, "content", "shastra", work, "chapters");
  for (const file of fs.readdirSync(dir)) {
    const chapter = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as { segments: Array<Record<string, string>> };
    for (const segment of chapter.segments) {
      if (!segment.sux) continue;
      const text = segment.sux
        .replace(/<i>[\s\S]*?<\/i>/g, " ")
        .replace(/<sup>\?<\/sup>/g, "")
        .replace(/<sup>([^<]*)<\/sup>/g, "{$1}")
        .replace(/<br>/g, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/^\s*[\dA-Za-z·]*\.\s/gm, "");
      for (const line of toCuneiform(data, text))
        for (const word of line)
          for (const each of word) {
            if (each.status !== "ok" || !each.sign || /^\d/.test(each.reading)) continue;
            const reading = each.determinative ? `{${each.reading.replace(/[[\]]/g, "")}}` : each.reading.replace(/[[\]]/g, "");
            if (!sux.has(each.sign)) sux.set(each.sign, new Map());
            sux.get(each.sign)!.set(reading, (sux.get(each.sign)!.get(reading) ?? 0) + 1);
          }
    }
  }
}
for (const [sign, counts] of sux) data.sux[sign] = [...counts].sort((a, b) => b[1] - a[1]);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(data) + "\n");
console.log(`${path.relative(ROOT, OUT)}: ${Object.keys(readings).length} readings (${unencoded.length} of signs Unicode lacks), ${Object.keys(akk).length} signs counted in Akkadian, ${sux.size} in Sumerian, ${Object.keys(names).length} names; ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
