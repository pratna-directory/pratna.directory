// Builds public/unicode from the Unicode data in vendor/unicode, for the Unicode pages.
//   node scripts/build-unicode.mts [source folder]
//
// The source folder holds the Unicode Character Database files (ucd/UnicodeData.txt,
// ucd/PropertyValueAliases.txt, ucd/DerivedAge.txt) and JSON already extracted from the UCD,
// Unihan, Unikemet, the names list, the security data and the emoji data. See src/app/unicode/credits.
//
// It writes:
//   meta.json             blocks, ranges named by rule, property value names, versions, HTML entities
//   pages/XXXX.json       every assigned character in a page of 256 code points (XXXX = code point >> 8, in hex)
//   search/names.json     [code point, name] for every name and alias, for search
//   search/han.json       [code point, Mandarin, definition, grade level or 0] for CJK ideographs, for search
//   cjk/index.json        the 214 radicals, and the HSK, TOCFL, Jōyō, JLPT and frequency lists, tier by tier
//   cjk/radicals/N.json   radical N's characters, by strokes beyond the radical
//   cjk/chars/XXXX.json   learner records (readings, meanings, levels, IDS, words), by page of 256 code points
//   cjk/strokes/XXXX.json stroke order, by page
//   cjk/vocab/S-N.json    the vocabulary of list S's tier N
import fs from "node:fs";
import path from "node:path";
import type { CharRecord, NamedRange, ReservedRange, UnicodeMeta, UnicodePage } from "../src/lib/unicode/types.ts";
import type { CjkIndex, CjkRecord, CjkWord, RadicalGroups, RadicalSummary, SchemaId, StrokeData } from "../src/lib/unicode/cjk.ts";

const SOURCE = process.argv[2] ?? "vendor/unicode";
const OUT = "public/unicode";

const read = (file: string) => fs.readFileSync(path.join(SOURCE, file), "utf8");
const json = <T,>(file: string): T => JSON.parse(read(file));
const hex = (cp: number) => cp.toString(16).toUpperCase().padStart(4, "0");

// --- Property value names ---------------------------------------------------------------------
// "gc ; Lu ; Uppercase_Letter", and for ccc "ccc; 0; NR ; Not_Reordered".
const aliases: Record<string, Record<string, string>> = {};
for (const line of read("ucd/PropertyValueAliases.txt").split("\n")) {
  const clean = line.split("#")[0].trim();
  if (!clean) continue;
  const fields = clean.split(";").map((field) => field.trim());
  const [property] = fields;
  const wanted = ["gc", "bc", "ea", "lb", "sc", "InSC", "InPC", "jt", "jg", "ccc"];
  if (!wanted.includes(property)) continue;
  const short = fields[1];
  const long = property === "ccc" ? fields[3] : fields[2];
  (aliases[property] ??= {})[short] = long;
}
// Script names in the extracted data are long ("Old_Persian"); records store the ISO 15924 code.
const scriptCode: Record<string, string> = {};
for (const [short, long] of Object.entries(aliases.sc)) {
  scriptCode[long] = short;
  scriptCode[long.replace(/_/g, " ")] = short;
}

// --- UnicodeData.txt --------------------------------------------------------------------------
const records = new Map<number, CharRecord>();
const namedRanges: NamedRange[] = [];
const reservedRanges: ReservedRange[] = [];
let rangeStart: { cp: number; label: string; fields: string[] } | null = null;

const recordFrom = (fields: string[], named: boolean): CharRecord => {
  const [, name, gc, ccc, bidi, decomposition, , , numeric, mirrored, , , upper, lower, title] = fields;
  const record: CharRecord = { g: gc, b: bidi };
  if (named) record.n = name;
  if (ccc !== "0") record.c = Number(ccc);
  if (decomposition) record.d = decomposition;
  if (numeric) record.v = numeric;
  if (mirrored === "Y") record.m = 1;
  if (upper) record.u = upper;
  if (lower) record.l = lower;
  if (title && title !== upper) record.t = title;
  return record;
};

for (const line of read("ucd/UnicodeData.txt").split("\n")) {
  if (!line.trim()) continue;
  const fields = line.split(";");
  const cp = parseInt(fields[0], 16);
  const range = fields[1].match(/^<(.+), (First|Last)>$/);
  if (!range) {
    records.set(cp, recordFrom(fields, true));
    continue;
  }
  if (range[2] === "First") {
    rangeStart = { cp, label: range[1], fields };
    continue;
  }
  const start = rangeStart!.cp;
  const label = rangeStart!.label;
  const gc = fields[2];
  if (gc === "Co" || gc === "Cs") {
    reservedRanges.push({ start, end: cp, gc, label });
  } else {
    const hangul = label === "Hangul Syllable";
    const prefix = hangul
      ? undefined
      : label.startsWith("CJK Ideograph")
        ? "CJK UNIFIED IDEOGRAPH-"
        : `${label.replace(/ Supplement$/, "").toUpperCase()}-`;
    namedRanges.push(hangul ? { start, end: cp, hangul: true } : { start, end: cp, prefix });
    for (let each = start; each <= cp; each += 1) records.set(each, recordFrom(rangeStart!.fields, false));
  }
  rangeStart = null;
}

// --- Range properties: script, age, width, line break, Indic categories -------------------------
type Ranges = Array<[number, number, string]>;
const core = json<{
  scripts: Ranges;
  age: Ranges;
  eaw: Ranges;
  lb: Ranges;
  indic_pos: Ranges;
  indic_syl: Ranges;
  arabic_shaping: Record<string, [string, string]>;
  bidi_mirroring: Record<string, number>;
  name_aliases: Record<string, Array<[string, string]>>;
}>("core-props.json");

const lookup = (ranges: Ranges) => {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  return (cp: number) => {
    let low = 0;
    let high = sorted.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const [start, end, value] = sorted[middle];
      if (cp < start) high = middle - 1;
      else if (cp > end) low = middle + 1;
      else return value;
    }
    return undefined;
  };
};
const scriptOf = lookup(core.scripts);
const ageOf = lookup(core.age);
const widthOf = lookup(core.eaw);
const breakOf = lookup(core.lb);
const indicPositionOf = lookup(core.indic_pos);
const indicSyllableOf = lookup(core.indic_syl);

const security = json<{ confusables: Record<string, [string, string]>; id_status: Ranges }>("security.json");
const allowedOf = lookup(security.id_status);
const namesList = json<Record<string, { a?: string[]; n?: string[]; x?: string[] }>>("nameslist.json");
const emoji = json<Record<string, [string, string, string]>>("emoji.json");
const kemet = json<Record<string, { g?: string; desc?: string; func?: string }>>("unikemet.json");
const unihan = { ...json<Record<string, Record<string, string>>>("unihan-bmp.json"), ...json<Record<string, Record<string, string>>>("unihan-ext.json") };
const entities = json<Record<string, string>>("html-entities.json");

for (const [cp, record] of records) {
  const key = String(cp);
  const script = scriptOf(cp);
  if (script) record.s = scriptCode[script] ?? script;
  const age = ageOf(cp);
  if (age) record.a = age;
  const width = widthOf(cp);
  if (width) record.e = width;
  const lineBreak = breakOf(cp);
  if (lineBreak) record.lb = lineBreak;
  const indicPosition = indicPositionOf(cp);
  if (indicPosition) record.ip = indicPosition;
  const indicSyllable = indicSyllableOf(cp);
  if (indicSyllable) record.is = indicSyllable;
  const joining = core.arabic_shaping[key];
  if (joining) [record.jt, record.jg] = joining;
  const mirror = core.bidi_mirroring[key];
  if (mirror !== undefined) record.mg = hex(mirror);
  if (core.name_aliases[key]) record.al = core.name_aliases[key];
  if (namesList[key]) record.nl = namesList[key];
  if (security.confusables[key]) record.cf = security.confusables[key];
  if (allowedOf(cp) === "Allowed") record.id = 1;
  if (emoji[key]) record.em = emoji[key];
  if (kemet[key]) record.km = kemet[key];
  if (unihan[key]) record.uh = unihan[key];
}

// --- Pages ------------------------------------------------------------------------------------
// Values most characters on a page share are stored once, as the page's defaults.
const SHARED: Array<keyof CharRecord> = ["g", "b", "s", "a", "e", "lb"];
const byPage = new Map<number, Array<[number, CharRecord]>>();
for (const [cp, record] of [...records].sort((a, b) => a[0] - b[0])) {
  const page = cp >> 8;
  if (!byPage.has(page)) byPage.set(page, []);
  byPage.get(page)!.push([cp, record]);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "pages"), { recursive: true });
fs.mkdirSync(path.join(OUT, "search"), { recursive: true });

let pageBytes = 0;
for (const [page, entries] of byPage) {
  const defaults: Partial<CharRecord> = {};
  for (const field of SHARED) {
    const counts = new Map<string, number>();
    for (const [, record] of entries) {
      const value = record[field];
      if (typeof value === "string") counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    const [top] = [...counts].sort((a, b) => b[1] - a[1]);
    if (top && top[1] > 1) (defaults as Record<string, string>)[field] = top[0];
  }
  const chars: Record<string, CharRecord> = {};
  for (const [cp, record] of entries) {
    const own: Record<string, unknown> = { ...record };
    for (const field of SHARED) if (own[field] === defaults[field]) delete own[field];
    chars[String(cp & 0xff)] = own as CharRecord;
  }
  const body: UnicodePage = { page, defaults, chars };
  const text = JSON.stringify(body);
  pageBytes += text.length;
  fs.writeFileSync(path.join(OUT, "pages", `${page.toString(16).toUpperCase().padStart(4, "0")}.json`), text);
}

// --- Search -----------------------------------------------------------------------------------
const names: Array<[number, string]> = [];
// Han rows end with the grade level, 1–8 for characters taught in school, so common ones rank first.
const han: Array<[number, string, string, number]> = [];
for (const [cp, record] of [...records].sort((a, b) => a[0] - b[0])) {
  if (record.n && !record.n.startsWith("<")) names.push([cp, record.n]);
  for (const [alias] of record.al ?? []) names.push([cp, alias]);
  for (const alias of record.nl?.a ?? []) names.push([cp, alias.toUpperCase()]);
  if (record.uh && (record.uh.m || record.uh.d)) han.push([cp, record.uh.m ?? "", record.uh.d ?? "", Number(record.uh.gr ?? 0)]);
}
fs.writeFileSync(path.join(OUT, "search", "names.json"), JSON.stringify(names));
fs.writeFileSync(path.join(OUT, "search", "han.json"), JSON.stringify(han));

// --- Meta -------------------------------------------------------------------------------------
const version = read("ucd/DerivedAge.txt").match(/DerivedAge-([\d.]+)\.txt/)?.[1] ?? "";
const numeric = (value: string) => value.split(".").map(Number);
const versions = [...new Set(core.age.map(([, , age]) => age))].sort((a, b) => {
  const [aMajor, aMinor] = numeric(a);
  const [bMajor, bMinor] = numeric(b);
  return aMajor - bMajor || aMinor - bMinor;
});
const meta: UnicodeMeta = {
  version,
  blocks: json("blocks.json"),
  pages: [...byPage.keys()].sort((a, b) => a - b),
  namedRanges,
  reservedRanges,
  versions,
  aliases,
  entities,
};
fs.writeFileSync(path.join(OUT, "meta.json"), JSON.stringify(meta));

// --- Chinese characters for learners ------------------------------------------------------------
// rsindex.json: the Kangxi radical-stroke index. cjk-pedagogy.json: learner records, the HSK, TOCFL, Jōyō, JLPT
// and frequency lists, and the HSK and JLPT vocabulary. cjk-strokes.json: stroke order, as Make Me a Hanzi has it.
const CJK = path.join(OUT, "cjk");
for (const folder of ["radicals", "chars", "strokes", "vocab"]) fs.mkdirSync(path.join(CJK, folder), { recursive: true });
const pageName = (page: number) => `${page.toString(16).toUpperCase().padStart(4, "0")}.json`;

const rsIndex = json<Array<{ num: number; char: string; name: string; total: number; groups: RadicalGroups }>>("rsindex.json");
const radicals: RadicalSummary[] = rsIndex.map(({ num, char, name, total, groups }) => {
  fs.writeFileSync(path.join(CJK, "radicals", `${num}.json`), JSON.stringify(groups));
  return { num, char, name, total, strokes: Number(unihan[String(char.codePointAt(0))]?.s ?? 0) };
});

const pedagogy = json<{
  schemas: Record<SchemaId, Record<string, number[]>>;
  characters: Record<string, CjkRecord & { cp: number; char: string; tocfl?: string | null }>;
  tierVocab: Partial<Record<SchemaId, Record<string, CjkWord[]>>>;
}>("cjk-pedagogy.json");

const charsByPage = new Map<number, Record<string, CjkRecord>>();
for (const { cp, ...withChar } of Object.values(pedagogy.characters)) {
  const rest: Partial<typeof withChar> = { ...withChar };
  delete rest.char;
  const record = Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== null && value !== "")) as CjkRecord;
  if (!charsByPage.has(cp >> 8)) charsByPage.set(cp >> 8, {});
  charsByPage.get(cp >> 8)![String(cp)] = record;
}
for (const [page, chars] of charsByPage) fs.writeFileSync(path.join(CJK, "chars", pageName(page)), JSON.stringify(chars));

// Every tier gets a vocabulary file: HSK and JLPT have their own lists, the others gather the words their characters list.
const schemas = {} as CjkIndex["schemas"];
for (const schema of Object.keys(pedagogy.schemas) as SchemaId[]) {
  schemas[schema] = Object.entries(pedagogy.schemas[schema]).map(([tier, cps], position) => {
    let words = pedagogy.tierVocab[schema]?.[tier];
    if (!words) {
      const seen = new Set<string>();
      words = cps.flatMap((cp) => pedagogy.characters[String(cp)]?.words ?? []).filter((word) => !seen.has(word.w) && seen.add(word.w));
    }
    fs.writeFileSync(path.join(CJK, "vocab", `${schema}-${position}.json`), JSON.stringify(words));
    return { tier, cps, words: words.length };
  });
}

const strokes = json<Record<string, StrokeData>>("cjk-strokes.json");
const strokesByPage = new Map<number, Record<string, StrokeData>>();
for (const [cp, data] of Object.entries(strokes)) {
  const page = Number(cp) >> 8;
  if (!strokesByPage.has(page)) strokesByPage.set(page, {});
  strokesByPage.get(page)![cp] = data;
}
for (const [page, chars] of strokesByPage) fs.writeFileSync(path.join(CJK, "strokes", pageName(page)), JSON.stringify(chars));

const cjkIndex: CjkIndex = {
  radicals,
  schemas,
  charPages: [...charsByPage.keys()].sort((a, b) => a - b),
  strokePages: [...strokesByPage.keys()].sort((a, b) => a - b),
};
fs.writeFileSync(path.join(CJK, "index.json"), JSON.stringify(cjkIndex));
console.log(
  `CJK: ${radicals.length} radicals, ${Object.keys(pedagogy.characters).length} learner records on ${charsByPage.size} pages, ` +
    `${Object.keys(strokes).length} stroke orders on ${strokesByPage.size} pages.`
);

console.log(
  `Unicode ${version}: ${records.size} characters on ${byPage.size} pages (${Math.round(pageBytes / 1024 / 1024)} MB), ` +
    `${names.length} names and ${han.length} Han readings for search.`
);
