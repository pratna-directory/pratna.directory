/**
 * Builds public/unicode/cuneiform/context.json, the model by which the Cuneify page reads a sign by its neighbours
 * (src/lib/cuneiform/context.ts), and measures it.
 *
 *   node scripts/build-cuneify-context.mts
 *
 * What it learns from: every manuscript line of eBL's editions (Gilgameš, Enūma eliš, the Theodicy, the Dialogue of
 * Pessimism), whose tokens give each sign with the reading its editors gave it, each word Akkadian or Sumerian as
 * eBL marks it; and ETCSL's Sumerian composites as built (the Bilgames poems, A Man and His God). Its sources, not in
 * the repository, are in assets/books; run it after `node scripts/build-cuneify-data.mts`.
 *
 * How it's measured: every tenth line is kept out; a model learned from the rest reads those lines' signs, and each
 * reading is checked against the editors'. Beside it, the reading each sign most often has (what the page gives
 * without the model). β and the context's weight are chosen on those lines too, from a few settings.
 */
import fs from "node:fs";
import path from "node:path";
import { lookup, segmentsOf, signByName, toCuneiform, type CuneifyData, type Lang } from "../src/lib/cuneiform/cuneify.ts";
import { EDGE, NUMBER, kindOf, modelKey, readSegments, type ContextModel, type LangModel } from "../src/lib/cuneiform/context.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const BOOKS = path.join(ROOT, "assets", "books");
const OUT = path.join(ROOT, "public", "unicode", "cuneiform", "context.json");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "unicode", "cuneiform", "signs.json"), "utf8")) as CuneifyData;

/**
 * A sign, or several read as one (gilgameš₂, {id₂}), with its editors' reading; null where a word's run of signs
 * breaks (a sign that can't be read, a compound named by its signs).
 */
type Item = { sign: string; reading: string } | null;
/** A line: its words, each Akkadian or Sumerian. */
type Line = Array<{ lang: Lang; items: Item[] }>;
/**
 * The lines of one verse of a text: all its manuscripts' copies, kept together, so lines kept out to measure the model
 * aren't another copy of a line it learned from.
 */
type Verse = Line[];

const SUBSCRIPTS = "₀₁₂₃₄₅₆₇₈₉";
const indexOf = (subIndex: number | null | undefined) => (subIndex === null || subIndex === undefined ? "ₓ" : subIndex === 1 ? "" : String(subIndex).replace(/\d/g, (d) => SUBSCRIPTS[Number(d)]));

interface Token {
  type: string;
  name?: string;
  subIndex?: number | null;
  sign?: { value?: string } | null;
  parts?: Token[];
  tokens?: Token[];
  language?: string;
}

/** The sign or signs a reading is, or null. */
function signOf(reading: string, named?: string | null): string | null {
  return (named ? (signByName(data, named) ?? lookup(data, named).options[0]) : lookup(data, reading).options[0]) ?? null;
}

/** A word's signs and readings, from eBL's tokens. */
function eblItems(word: Token): Item[] {
  const items: Item[] = [];
  const visit = (part: Token, determinative: boolean) => {
    switch (part.type) {
      case "Reading":
      case "Logogram": {
        const bare = part.type === "Reading" ? part.name!.toLowerCase() : part.name!;
        const reading = `${bare}${indexOf(part.subIndex)}`;
        const sign = signOf(`${bare.toLowerCase()}${part.subIndex && part.subIndex > 1 ? part.subIndex : part.subIndex === null ? "x" : ""}`, part.subIndex === null ? part.sign?.value : null);
        items.push(sign ? { sign, reading: determinative ? `{${reading.toLowerCase()}}` : reading } : null);
        return;
      }
      case "Number": {
        const sign = signOf(part.name!);
        items.push(sign ? { sign, reading: NUMBER } : null);
        return;
      }
      case "Determinative":
        for (const inner of part.parts ?? []) visit(inner, true);
        return;
      case "Variant":
        if (part.tokens?.[0]) visit(part.tokens[0], determinative);
        return;
      case "CompoundGrapheme":
      case "Grapheme":
      case "UnclearSign":
      case "UnidentifiedSign":
      case "UnknownNumberOfSigns":
        items.push(null);
        return;
      default:
        for (const inner of part.parts ?? []) visit(inner, determinative);
    }
  };
  for (const part of word.parts ?? []) visit(part, false);
  return items;
}

const langOf = (word: Token): Lang | null => (word.language === "AKKADIAN" ? "akk" : word.language === "SUMERIAN" || word.language === "EMESAL" ? "sux" : null);

function eblLine(content: Token[]): Line {
  return content.filter((token) => token.parts && langOf(token)).map((word) => ({ lang: langOf(word)!, items: eblItems(word) }));
}

/** Every manuscript line of eBL's editions in assets/books, by verse. */
function eblVerses(): Verse[] {
  const verses: Verse[] = [];
  const corpus = (file: string) => {
    const chapter = JSON.parse(fs.readFileSync(file, "utf8")) as { lines: Array<{ variants: Array<{ manuscripts: Array<{ line?: { content?: Token[] } }> }> }> };
    for (const line of chapter.lines) verses.push(line.variants.flatMap((variant) => variant.manuscripts.filter((each) => each.line?.content).map((each) => eblLine(each.line!.content!))));
  };
  const texts = (file: string) => {
    const tablet = JSON.parse(fs.readFileSync(file, "utf8")) as { lines: Array<{ variants: Array<{ manuscripts: Array<{ atfTokens: Token[] }> }> }> };
    for (const line of tablet.lines) verses.push(line.variants.flatMap((variant) => variant.manuscripts.map((each) => eblLine(each.atfTokens))));
  };
  const gilgamesh = path.join(BOOKS, "Gilgamesh");
  for (const folder of ["01 - Standard Babylonian (eBL JSON)", "02 - Early & Peripheral Recensions (eBL JSON)"]) {
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(path.join(dir, entry.name));
        else if (entry.name.endsWith(".json")) corpus(path.join(dir, entry.name));
      }
    };
    if (fs.existsSync(path.join(gilgamesh, folder))) walk(path.join(gilgamesh, folder));
  }
  const enuma = path.join(BOOKS, "Enuma Elish", "01 - eBL Scholarly Edition", "Originals");
  if (fs.existsSync(enuma)) for (const file of fs.readdirSync(enuma).filter((name) => name.startsWith("Tablet"))) texts(path.join(enuma, file));
  for (const folder of ["01 - Babylonian Theodicy", "02 - Dialogue of Pessimism"]) {
    const file = path.join(BOOKS, "Mesopotamian Wisdom", folder, "Originals", "eBL Standard Babylonian text.json");
    if (fs.existsSync(file)) texts(file);
  }
  return verses;
}

/** ETCSL's composite lines as built (content/shastra), read sign by sign: a verse each. */
function etcslVerses(): Verse[] {
  const lines: Line[] = [];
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
          lines.push(
            line.map((word) => ({
              lang: "sux" as const,
              items: word.map((each): Item => {
                if (each.status !== "ok" || !each.sign) return null;
                if (/^\d/.test(each.reading)) return { sign: each.sign, reading: NUMBER };
                const reading = each.reading.replace(/[[\]]/g, "").replace(/\(.*\)$/, "");
                return { sign: each.sign, reading: each.determinative ? `{${reading}}` : reading };
              }),
            }))
          );
      }
    }
  }
  return lines.map((line) => [line]);
}

/** Runs of a word's signs, apart where a sign breaks the run. */
const runsOf = (items: Item[]) => {
  const runs: Array<Array<{ sign: string; reading: string }>> = [[]];
  for (const item of items) if (item) runs.at(-1)!.push(item);
  else runs.push([]);
  return runs.filter((run) => run.length);
};

function emptyModel(): LangModel {
  return { uni: {}, total: 0, big: {}, first: {}, kinds: {}, kindFirst: {}, kindTotal: {}, signs: {} };
}

function learn(lines: Line[]): Record<Lang, LangModel> {
  const models = { akk: emptyModel(), sux: emptyModel() };
  const bump = (record: Record<string, number>, key: string) => (record[key] = (record[key] ?? 0) + 1);
  for (const line of lines)
    for (const word of line)
      for (const run of runsOf(word.items)) {
        const m = models[word.lang];
        const readings = [EDGE, ...run.map((each) => (each.reading === NUMBER || each.reading.startsWith("{") ? each.reading : modelKey(each.reading))), EDGE];
        readings.forEach((reading, at) => {
          bump(m.uni, reading);
          m.total++;
          bump(m.kindTotal, kindOf(reading));
          if (at > 0) {
            bump(m.big, `${readings[at - 1]}\t${reading}`);
            bump(m.first, readings[at - 1]);
            bump(m.kinds, `${kindOf(readings[at - 1])}\t${kindOf(reading)}`);
            bump(m.kindFirst, kindOf(readings[at - 1]));
          }
        });
        for (const each of run) if (each.reading !== NUMBER) (m.signs[each.sign] ??= {})[each.reading] = (m.signs[each.sign][each.reading] ?? 0) + 1;
      }
  return models;
}

/**
 * How often held-out lines' signs are read as their editors read them: by the commonest reading of each sign alone,
 * by the model one sign at a time (no run of signs read as one), and by the model with runs. A sign is read right
 * when it's read as part of the same run as the editors' (alone, or the same signs together) with the same reading.
 * Numbers, which the page reads by rule, aren't counted.
 */
function measure(model: ContextModel, lines: Line[]) {
  const blank = () => ({ signs: 0, alone: 0, oneByOne: 0, runs: 0, inRuns: 0, inRunsAlone: 0, inRunsOneByOne: 0, inRunsRuns: 0 });
  const result = { akk: blank(), sux: blank() };
  const keyOf = (reading: string) => (reading.startsWith("{") ? reading : modelKey(reading));
  for (const line of lines)
    for (const word of line)
      for (const run of runsOf(word.items)) {
        const signs = run.flatMap((each) => [...each.sign]);
        // Each sign's run in the editors' reading: where it starts, how long, and its reading.
        const gold: Array<{ start: number; length: number; reading: string }> = [];
        for (const each of run) {
          const start = gold.length;
          for (let k = 0; k < [...each.sign].length; k++) gold.push({ start, length: [...each.sign].length, reading: each.reading });
        }
        const byStart = segmentsOf(data, signs, word.lang, model, "model");
        const single = byStart.map((segments) => segments.filter((segment) => segment.length === 1));
        const pathOf = (segmentsByStart: typeof byStart) => {
          const at: Array<{ start: number; length: number; reading: string }> = [];
          for (const segment of readSegments(model, word.lang, signs.length, segmentsByStart).best)
            for (let k = 0; k < segment.length; k++) at[segment.start + k] = { start: segment.start, length: segment.length, reading: segment.reading };
          return at;
        };
        const runs = pathOf(byStart);
        const oneByOne = pathOf(single);
        const r = result[word.lang];
        signs.forEach((_, i) => {
          if (gold[i].reading === NUMBER) return;
          const right = (guess?: { start: number; length: number; reading: string }) => Boolean(guess && guess.start === gold[i].start && guess.length === gold[i].length && keyOf(guess.reading) === keyOf(gold[i].reading));
          const top = single[i][0];
          const alone = right(top && { start: i, length: 1, reading: [...single[i]].sort((a, b) => b.count - a.count)[0].reading });
          r.signs++;
          if (alone) r.alone++;
          if (right(oneByOne[i])) r.oneByOne++;
          if (right(runs[i])) r.runs++;
          if (gold[i].length > 1) {
            r.inRuns++;
            if (alone) r.inRunsAlone++;
            if (right(oneByOne[i])) r.inRunsOneByOne++;
            if (right(runs[i])) r.inRunsRuns++;
          }
        });
      }
  return result;
}

const percent = (part: number, whole: number) => `${((100 * part) / Math.max(whole, 1)).toFixed(1)}%`;

const verses = [...eblVerses(), ...etcslVerses()];
const lines = verses.flat();
const test = verses.filter((_, at) => at % 10 === 7).flat();
const train = verses.filter((_, at) => at % 10 !== 7).flat();
const trained = learn(train);
const beta = 1;
const weight = 1;
const result = measure({ ...trained, beta, weight }, test);
for (const lang of ["akk", "sux"] as const) {
  const r = result[lang];
  console.log(
    `${lang === "akk" ? "Akkadian" : "Sumerian"}: ${r.signs} held-out signs read as the editors read them: commonest alone ${percent(r.alone, r.signs)}, ` +
      `by neighbours one sign at a time ${percent(r.oneByOne, r.signs)}, with runs of signs read as one ${percent(r.runs, r.signs)}; ` +
      `of the ${r.inRuns} signs the editors read in runs: ${percent(r.inRunsAlone, r.inRuns)}, ${percent(r.inRunsOneByOne, r.inRuns)}, ${percent(r.inRunsRuns, r.inRuns)}`
  );
}

// The model the page uses: learned from every line, pairs seen once left out to keep it small.
const all = learn(lines);
for (const m of Object.values(all))
  for (const [pair, count] of Object.entries(m.big))
    if (count < 2) delete m.big[pair];
const model: ContextModel = { ...all, beta, weight };
fs.writeFileSync(OUT, JSON.stringify(model) + "\n");
console.log(`${path.relative(ROOT, OUT)}: β ${beta}, weight ${weight}; ${lines.length} lines; ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
