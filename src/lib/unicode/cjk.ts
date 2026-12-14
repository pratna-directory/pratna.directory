/**
 * Chinese characters for learners: the Kangxi radical-stroke index, school and proficiency lists (HSK, TOCFL,
 * Jōyō, JLPT), spoken frequency, how a character is put together (IDS), and Anki export.
 * The data comes from public/unicode/cjk, built by scripts/build-unicode.mts.
 */

import { fill, UL, type Label } from "./labels.ts";

export type SchemaId = "hsk" | "tocfl" | "joyo" | "jlpt" | "zipf";
export const SCHEMA_IDS: SchemaId[] = ["hsk", "tocfl", "joyo", "jlpt", "zipf"];

export interface CjkWord {
  /** The word. */
  w: string;
  /** Pinyin, for a Chinese word. */
  p?: string;
  /** Kana reading, for a Japanese word. */
  r?: string;
  /** Meaning. */
  m?: string;
  /** The list and level that teaches it, such as "HSK 1" or "N5". */
  lvl?: string;
}

export interface CjkRecord {
  pinyin?: string;
  definition?: string;
  hsk?: number | string;
  tocfl?: string;
  /** Japanese school grade 1–6, 8 for the rest of the Jōyō list, 9 and 10 for name kanji (Jinmeiyō). */
  joyo?: number;
  jlpt?: string;
  /** Zipf frequency in spoken Chinese, from about 1 (rare) to 7 (everywhere). */
  zipf?: number;
  /** Ideographic Description Sequence: how the character is put together. */
  ids?: string;
  words?: CjkWord[];
  kanji?: { m?: string; on?: string; kun?: string };
}

export interface RadicalSummary {
  num: number;
  char: string;
  name: string;
  /** Characters filed under it. */
  total: number;
  /** Strokes in the radical itself. */
  strokes: number;
}

export interface TierSummary {
  tier: string;
  cps: number[];
  /** Words in the tier's vocabulary file. */
  words: number;
}

export interface CjkIndex {
  radicals: RadicalSummary[];
  schemas: Record<SchemaId, TierSummary[]>;
  /** Pages (code point >> 8) with learner records, and with stroke order. */
  charPages: number[];
  strokePages: number[];
}

/** Characters under one radical, by strokes beyond the radical. */
export type RadicalGroups = Array<{ s: number; cps: number[] }>;

/** Stroke outlines and their centre lines, in Make Me a Hanzi's 1024-unit box, y upwards. */
export interface StrokeData {
  s: string[];
  m: number[][][];
}

// --- Labels -----------------------------------------------------------------------------------

/** The lists' names, from data/unicode-labels.json. */
export const SCHEMA_LABELS: Record<SchemaId | "kangxi", Label> = {
  kangxi: UL.lists.kangxi,
  hsk: UL.lists.hsk,
  tocfl: UL.lists.tocfl,
  joyo: UL.lists.joyo,
  jlpt: UL.lists.jlpt,
  zipf: UL.lists.zipf,
};

const ZIPF_BANDS = [
  { min: 5.5, label: UL.lists.zipf_core },
  { min: 4.5, label: UL.lists.zipf_common },
  { min: 3.5, label: UL.lists.zipf_general },
  { min: -Infinity, label: UL.lists.zipf_low },
];

/** Which of the four frequency bands a Zipf value falls in, 0 being the most common. */
export function zipfBand(zipf: number): number {
  return ZIPF_BANDS.findIndex((band) => zipf >= band.min);
}

export function zipfLabel(zipf: number): { bn: string; en: string } {
  const { bn, en } = ZIPF_BANDS[zipfBand(zipf)].label;
  return { bn, en };
}

export function joyoLabel(grade: number): { bn: string; en: string } {
  if (grade >= 1 && grade <= 6) return fill(UL.lists.joyo_grade, { n: grade });
  if (grade === 8) return fill(UL.lists.joyo_secondary, {});
  if (grade === 9) return fill(UL.lists.jinmeiyo, {});
  if (grade === 10) return fill(UL.lists.jinmeiyo_variant, {});
  return fill(UL.lists.joyo_grade, { n: grade });
}

/** A tier's name as a list shows it: "Band 1", "Grade 3", "N5", "Core (> 5.5)". */
export function tierLabel(schema: SchemaId, tier: string): { bn: string; en: string } {
  if (schema === "hsk") return fill(UL.lists.band, { tier });
  if (schema === "joyo") {
    const grade = tier.match(/^Grade (\d)$/);
    if (grade) return fill(UL.lists.grade, { n: grade[1] });
    return { bn: UL.lists.secondary.bn, en: tier };
  }
  if (schema === "zipf") {
    const index = ["Core", "Common", "General", "Low"].findIndex((name) => tier.startsWith(name));
    const range = tier.match(/\((.*)\)/)?.[1] ?? "";
    if (index >= 0) return { bn: `${ZIPF_BANDS[index].label.bn} (${range})`, en: tier };
  }
  return { bn: tier, en: tier };
}

/** The badges for a character: one per list that teaches it. */
export function levelBadges(record: CjkRecord): Array<{ schema: SchemaId; bn: string; en: string }> {
  const badges: Array<{ schema: SchemaId; bn: string; en: string }> = [];
  if (record.hsk) badges.push({ schema: "hsk", bn: `HSK ${record.hsk}`, en: `HSK ${record.hsk}` });
  if (record.tocfl) badges.push({ schema: "tocfl", bn: `TOCFL ${record.tocfl}`, en: `TOCFL ${record.tocfl}` });
  if (record.joyo) badges.push({ schema: "joyo", ...joyoLabel(record.joyo) });
  if (record.jlpt) badges.push({ schema: "jlpt", bn: `JLPT ${record.jlpt}`, en: `JLPT ${record.jlpt}` });
  if (typeof record.zipf === "number") {
    const band = zipfLabel(record.zipf);
    badges.push({ schema: "zipf", bn: `Zipf ${record.zipf} · ${band.bn}`, en: `Zipf ${record.zipf} · ${band.en}` });
  }
  return badges;
}

/** The tier of a list that holds a character, or -1. */
export function tierOf(index: CjkIndex, schema: SchemaId, cp: number): number {
  return index.schemas[schema].findIndex((tier) => tier.cps.includes(cp));
}

/**
 * The Japanese lists are drawn with the Japanese font, TOCFL with traditional Chinese, the rest with simplified
 * Chinese, so a character looks the way that list teaches it.
 */
export function fontFor(schema: SchemaId | "kangxi"): "Hans" | "Hant" | "Jpan" {
  if (schema === "joyo" || schema === "jlpt") return "Jpan";
  if (schema === "tocfl") return "Hant";
  return "Hans";
}

// --- Radical and strokes from Unihan -----------------------------------------------------------

/**
 * Unihan's radical-stroke value ("72.0", "120'.3", or several separated by spaces): the Kangxi radical, whether
 * the radical is in its simplified form, and the strokes beyond it. The first value is the main one.
 */
export function radicalOf(rs: string | undefined): { radical: number; simplified: boolean; residual: number } | null {
  const first = rs?.trim().split(/\s+/)[0];
  const match = first?.match(/^(\d+)('*)\.(-?\d+)$/);
  if (!match) return null;
  const radical = Number(match[1]);
  if (radical < 1 || radical > 214) return null;
  return { radical, simplified: match[2].length > 0, residual: Number(match[3]) };
}

// --- Ideographic Description Sequences ---------------------------------------------------------

/** Each description character, with how many parts it takes and what it means. */
const ARITY: Record<string, number> = { "⿲": 3, "⿳": 3, "⿾": 1, "⿿": 1, "〾": 1 };
/** Each description character, with how many parts it takes, and its name from data/unicode-labels.json. */
export const IDS_OPERATORS: Record<string, { arity: number; bn: string; en: string }> = Object.fromEntries(
  Object.entries(UL.ids as Record<string, Label>).map(([op, { bn, en }]) => [op, { arity: ARITY[op] ?? 2, bn, en }])
);

export type IdsNode =
  | { kind: "op"; op: string; parts: IdsNode[] }
  | { kind: "char"; char: string }
  /** A component Unicode doesn't encode, which the source numbers in braces, such as {22}. */
  | { kind: "unencoded"; label: string };

/** The pieces of a description: description characters, characters, and {n} for unencoded components. */
export function tokenizeIds(ids: string): string[] {
  return ids.match(/\{[^}]*\}|[\s\S]/gu)?.filter((token) => token.trim()) ?? [];
}

/** A description as a tree, or null where it doesn't read as one. */
export function parseIds(ids: string): IdsNode | null {
  const tokens = tokenizeIds(ids);
  let position = 0;
  const read = (): IdsNode | null => {
    const token = tokens[position++];
    if (token === undefined) return null;
    const operator = IDS_OPERATORS[token];
    if (operator) {
      const parts: IdsNode[] = [];
      for (let each = 0; each < operator.arity; each += 1) {
        const part = read();
        if (!part) return null;
        parts.push(part);
      }
      return { kind: "op", op: token, parts };
    }
    if (token.startsWith("{")) return { kind: "unencoded", label: token };
    return { kind: "char", char: token };
  };
  const tree = read();
  return tree && position === tokens.length ? tree : null;
}

/** Whether a character's description is just itself: it isn't made of smaller parts. */
export const isAtomic = (char: string, ids: string | undefined) => !ids || ids === char;

// --- Words ------------------------------------------------------------------------------------

export const isHan = (cp: number) =>
  (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0x20000 && cp <= 0x3347f);

/** A word's reading: pinyin for Chinese, kana for Japanese. */
export const readingOf = (word: CjkWord) => word.p ?? word.r ?? "";

/** Words whose spelling, reading or meaning has the text, ignoring case and tone marks. */
export function filterWords(words: CjkWord[], text: string): CjkWord[] {
  const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const query = fold(text.trim());
  if (!query) return words;
  return words.filter((word) => [word.w, word.p, word.r, word.m].some((value) => value && fold(value).includes(query)));
}

// --- Anki -------------------------------------------------------------------------------------

/** A field for a tab-separated file: no tabs or line breaks inside it. */
const field = (value: string | undefined) => (value ?? "").replace(/[\t\r\n]+/g, " ").trim();

/** An Anki tag for a tier, such as hsk_1 or joyo_grade_3. */
export const ankiTag = (schema: SchemaId, tier: string) =>
  `${schema}_${tier}`
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "_")
    .replace(/^_+|_+$/g, "");

/**
 * A deck Anki imports as it is: one note per character, then one per word, with columns Expression, Reading,
 * Definition, Details and Tags.
 */
export function ankiDeck(
  schema: SchemaId,
  tier: string,
  characters: Array<{ cp: number; record: CjkRecord | undefined }>,
  words: CjkWord[]
): string {
  const tag = ankiTag(schema, tier);
  const lines = ["#separator:tab", "#html:true", "#tags column:5", "Expression\tReading\tDefinition\tDetails\tTags"];
  for (const { cp, record } of characters) {
    if (!record) continue;
    const kanji = record.kanji;
    const reading = schema === "joyo" || schema === "jlpt"
      ? [kanji?.on, kanji?.kun].filter(Boolean).join(" / ") || record.pinyin
      : record.pinyin || [kanji?.on, kanji?.kun].filter(Boolean).join(" / ");
    const definition = schema === "joyo" || schema === "jlpt" ? kanji?.m || record.definition : record.definition || kanji?.m;
    const details = [
      !isAtomic(String.fromCodePoint(cp), record.ids) && `IDS ${record.ids}`,
      ...levelBadges(record).map((badge) => badge.en),
    ]
      .filter(Boolean)
      .join("; ");
    lines.push([String.fromCodePoint(cp), reading, definition, details, tag].map(field).join("\t"));
  }
  const seen = new Set<string>();
  for (const word of words) {
    if (seen.has(word.w)) continue;
    seen.add(word.w);
    lines.push([word.w, readingOf(word), word.m, word.lvl ? `Word, ${word.lvl}` : "Word", `${tag} word`].map(field).join("\t"));
  }
  return `${lines.join("\n")}\n`;
}

// --- Addresses --------------------------------------------------------------------------------

/** What the study page shows: a radical's characters, or a tier of a list. */
export type StudyTarget = { radical: number } | { schema: SchemaId; tier: string };
export type StudyView = "grid" | "deck" | "vocab";

const hexOf = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;

/** The study page's address for a radical or a tier, opened at a character: /lipi/han?radical=72&cp=U+65E5. */
export function studyHref(target: StudyTarget, cp?: number, view: StudyView = "grid"): string {
  const params = new URLSearchParams();
  if ("radical" in target) params.set("radical", String(target.radical));
  else {
    params.set("list", target.schema);
    params.set("tier", target.tier);
    if (view !== "grid") params.set("view", view);
  }
  if (cp !== undefined) params.set("cp", hexOf(cp));
  return `/lipi/han?${params.toString()}`;
}

/** Reads a study page address back. Anything it doesn't recognise is left out. */
export function readStudyParams(search: string): { target: StudyTarget | null; cp: number | null; view: StudyView } {
  const params = new URLSearchParams(search);
  const radical = Number(params.get("radical"));
  const list = params.get("list") as SchemaId | null;
  const tier = params.get("tier");
  const target: StudyTarget | null =
    Number.isInteger(radical) && radical >= 1 && radical <= 214
      ? { radical }
      : list && SCHEMA_IDS.includes(list)
        ? { schema: list, tier: tier ?? "" }
        : null;
  // A "+" typed into an address reads back as a space.
  const hex = params.get("cp")?.match(/^(?:U[+ ])?([0-9A-F]{4,6})$/i)?.[1];
  const cp = hex ? parseInt(hex, 16) : null;
  const view = params.get("view");
  return {
    target,
    cp: cp !== null && cp <= 0x10ffff ? cp : null,
    view: view === "deck" || view === "vocab" ? view : "grid",
  };
}
