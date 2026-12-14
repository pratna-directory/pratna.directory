/**
 * প্রত্নক্রম's checks, run by `npm test` on every file in data/krama (checks.test.ts). Errors are a file the pages
 * can't show, or a word the register doesn't use; warnings are for an editor to look at.
 *
 * The register's policy: no evaluative words (data/krama/banned-terms.json), short records (8 words to a headline,
 * 3 sentences to a record), every record sourced, contested figures from two sources at least, and the English and
 * Bengali saying the same thing, down to the figures. No file access here, so the tests can run it on any data.
 */
import { compareDatePoints, bnDigitsToAscii, granularityOf, toIso, toSortKey, validateDatePoint } from "./dates.ts";
import { EVIDENCE_BASES, SOURCE_KINDS } from "./types.ts";
import type { BannedTerms, Bilingual, CompiledEvent, DatePoint, Domain, Epoch, KramaContent, KramaEvent, Source } from "./types.ts";

export type IssueLevel = "error" | "warning" | "info";

export interface Issue {
  level: IssueLevel;
  /** Such as "banned-term" or "parity-numbers". */
  rule: string;
  /** The file, from the repository's root. */
  file?: string;
  id?: string;
  /** Such as "record.bn". */
  field?: string;
  message: string;
}

/** The files as read, each with its path. */
export interface RawContent {
  domains: unknown;
  epochs: unknown;
  sources: Array<{ file: string; data: unknown }>;
  events: Array<{ file: string; data: unknown }>;
}

export const LIMITS = {
  headlineWords: 8,
  recordSentences: 3,
  /** A Bengali record outside these fractions of the English's length has probably lost or gained a detail. */
  minBnToEnLengthRatio: 0.6,
  maxBnToEnLengthRatio: 1.6,
  /** Smaller numbers are left out of the figures' check (times of day, counts written as words). */
  parityMinNumber: 100,
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ---------- the files' shapes ----------

type Record_ = Record<string, unknown>;
const isObject = (value: unknown): value is Record_ => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

/** Checks one file's fields, gathering every problem rather than stopping at the first. */
class Shape {
  problems: Array<{ field: string; message: string }> = [];

  fail(field: string, message: string) {
    this.problems.push({ field, message });
  }

  /** No fields but these: a misspelt optional field would otherwise be dropped without a word. */
  only(value: Record_, at: string, keys: string[]) {
    for (const key of Object.keys(value)) if (!keys.includes(key)) this.fail(at ? `${at}.${key}` : key, "unknown field");
  }

  object(value: unknown, at: string): value is Record_ {
    if (isObject(value)) return true;
    this.fail(at, "must be an object");
    return false;
  }

  text(value: unknown, at: string): value is string {
    if (isText(value)) return true;
    this.fail(at, "must be non-empty text");
    return false;
  }

  slug(value: unknown, at: string) {
    if (this.text(value, at) && !SLUG.test(value)) this.fail(at, "must be lowercase kebab-case");
  }

  bilingual(value: unknown, at: string) {
    if (!this.object(value, at)) return;
    this.only(value, at, ["en", "bn"]);
    this.text(value.en, `${at}.en`);
    this.text(value.bn, `${at}.bn`);
  }

  bilingualList(value: unknown, at: string) {
    if (!this.object(value, at)) return;
    this.only(value, at, ["en", "bn"]);
    for (const lang of ["en", "bn"] as const) {
      const list = value[lang];
      if (!Array.isArray(list) || !list.length) this.fail(`${at}.${lang}`, "must be a non-empty list");
      else list.forEach((item, index) => this.text(item, `${at}.${lang}.${index}`));
    }
  }

  integer(value: unknown, at: string) {
    if (!Number.isInteger(value)) this.fail(at, "must be a whole number");
  }

  date(value: unknown, at: string) {
    if (!this.object(value, at)) return;
    this.only(value, at, ["year", "month", "day"]);
    this.integer(value.year, `${at}.year`);
    if (value.month !== undefined) this.integer(value.month, `${at}.month`);
    if (value.day !== undefined) this.integer(value.day, `${at}.day`);
    const problem = validateDatePoint(value as unknown as DatePoint);
    if (problem) this.fail(at, problem);
  }

  oneOf(value: unknown, at: string, options: readonly string[]) {
    if (typeof value !== "string" || !options.includes(value)) this.fail(at, `must be one of ${options.join(", ")}`);
  }
}

function checkEvent(value: unknown): Shape {
  const shape = new Shape();
  if (!shape.object(value, "")) return shape;
  shape.only(value, "", ["id", "date", "domain", "tags", "headline", "record", "sources", "sourceLine", "excerpt", "outcomes", "disputed"]);
  shape.slug(value.id, "id");
  if (shape.object(value.date, "date")) {
    const date = value.date;
    shape.only(date, "date", ["start", "end", "approx", "display"]);
    shape.date(date.start, "date.start");
    if (date.end !== undefined) {
      shape.date(date.end, "date.end");
      if (isObject(date.start) && isObject(date.end) && compareDatePoints(date.end as unknown as DatePoint, date.start as unknown as DatePoint) < 0) shape.fail("date.end", "end is before start");
    }
    if (date.approx !== undefined && typeof date.approx !== "boolean") shape.fail("date.approx", "must be true or false");
    shape.bilingual(date.display, "date.display");
  }
  shape.text(value.domain, "domain");
  for (const [key, list] of [["tags", value.tags], ["sources", value.sources]] as const) {
    if (!Array.isArray(list) || !list.length) shape.fail(key, "must be a non-empty list");
    else list.forEach((item, index) => shape.slug(item, `${key}.${index}`));
  }
  shape.bilingual(value.headline, "headline");
  shape.bilingual(value.record, "record");
  if (value.sourceLine !== undefined) shape.bilingual(value.sourceLine, "sourceLine");
  if (value.excerpt !== undefined && shape.object(value.excerpt, "excerpt")) {
    shape.only(value.excerpt, "excerpt", ["text", "language"]);
    shape.bilingual(value.excerpt.text, "excerpt.text");
    if (value.excerpt.language !== undefined) shape.bilingual(value.excerpt.language, "excerpt.language");
  }
  if (value.outcomes !== undefined) shape.bilingualList(value.outcomes, "outcomes");
  if (value.disputed !== undefined && shape.object(value.disputed, "disputed")) {
    const disputed = value.disputed;
    shape.only(disputed, "disputed", ["metric", "claims"]);
    shape.bilingual(disputed.metric, "disputed.metric");
    if (!Array.isArray(disputed.claims) || disputed.claims.length < 2) shape.fail("disputed.claims", "must list two claims at least");
    else
      disputed.claims.forEach((claim, index) => {
        const at = `disputed.claims.${index}`;
        if (!shape.object(claim, at)) return;
        shape.only(claim, at, ["source", "figure"]);
        shape.bilingual(claim.source, `${at}.source`);
        shape.bilingual(claim.figure, `${at}.figure`);
      });
  }
  return shape;
}

function checkSource(value: unknown): Shape {
  const shape = new Shape();
  if (!shape.object(value, "")) return shape;
  shape.only(value, "", ["id", "kind", "title", "authority", "repository", "catalogNumber", "verified", "verificationNote", "url", "citation"]);
  shape.slug(value.id, "id");
  shape.oneOf(value.kind, "kind", SOURCE_KINDS);
  shape.bilingual(value.title, "title");
  for (const key of ["authority", "repository", "citation"] as const) if (value[key] !== undefined) shape.bilingual(value[key], key);
  for (const key of ["catalogNumber", "verificationNote"] as const) if (value[key] !== undefined) shape.text(value[key], key);
  if (typeof value.verified !== "boolean") shape.fail("verified", "must be true or false");
  if (value.url !== undefined && shape.text(value.url, "url") && !/^https?:\/\/\S+$/.test(value.url)) shape.fail("url", "must be a web address");
  return shape;
}

function checkEpoch(value: unknown, index: number): Shape {
  const shape = new Shape();
  const at = String(index);
  if (!shape.object(value, at)) return shape;
  shape.only(value, at, ["id", "startYear", "endYear", "title", "period", "evidence"]);
  shape.slug(value.id, `${at}.id`);
  shape.integer(value.startYear, `${at}.startYear`);
  shape.integer(value.endYear, `${at}.endYear`);
  if (typeof value.startYear === "number" && typeof value.endYear === "number" && value.endYear <= value.startYear) shape.fail(`${at}.endYear`, "must be after startYear");
  shape.bilingual(value.title, `${at}.title`);
  shape.bilingual(value.period, `${at}.period`);
  if (shape.object(value.evidence, `${at}.evidence`)) {
    shape.only(value.evidence, `${at}.evidence`, ["basis", "text"]);
    shape.oneOf(value.evidence.basis, `${at}.evidence.basis`, EVIDENCE_BASES);
    shape.bilingual(value.evidence.text, `${at}.evidence.text`);
  }
  return shape;
}

function checkDomain(value: unknown, index: number): Shape {
  const shape = new Shape();
  const at = String(index);
  if (!shape.object(value, at)) return shape;
  shape.only(value, at, ["id", "label", "short"]);
  if (shape.text(value.id, `${at}.id`) && !/^[a-z]+(?:_[a-z]+)*$/.test(value.id)) shape.fail(`${at}.id`, "must be lowercase snake_case");
  shape.bilingual(value.label, `${at}.label`);
  shape.bilingual(value.short, `${at}.short`);
  return shape;
}

// ---------- across files ----------

export const findEpoch = (epochs: Epoch[], sortKey: number): Epoch | undefined => epochs.find((epoch) => sortKey >= epoch.startYear && sortKey < epoch.endYear);

/**
 * The files checked and put together: each event with what its date gives, in date order. A file with a problem in
 * its shape is left out, with its problems among the issues.
 */
export function compileContent(raw: RawContent): { content: KramaContent; issues: Issue[] } {
  const issues: Issue[] = [];
  const shaped = (shape: Shape, file: string, id?: string) => {
    for (const problem of shape.problems) issues.push({ level: "error", rule: "schema", file, id, field: problem.field || undefined, message: problem.message });
    return !shape.problems.length;
  };
  const list = (value: unknown, file: string) => {
    if (Array.isArray(value)) return value;
    issues.push({ level: "error", rule: "schema", file, message: "must be a list" });
    return [];
  };

  const epochs = list(raw.epochs, "data/krama/epochs.json").filter((epoch, index) => shaped(checkEpoch(epoch, index), "data/krama/epochs.json")) as Epoch[];
  const domains = list(raw.domains, "data/krama/domains.json").filter((domain, index) => shaped(checkDomain(domain, index), "data/krama/domains.json")) as Domain[];

  const seenEpochs = new Set<string>();
  epochs.forEach((epoch, index) => {
    if (seenEpochs.has(epoch.id)) issues.push({ level: "error", rule: "duplicate-id", file: "data/krama/epochs.json", id: epoch.id, message: "duplicate epoch id" });
    seenEpochs.add(epoch.id);
    const before = epochs[index - 1];
    if (before && epoch.startYear !== before.endYear)
      issues.push({ level: "error", rule: "epoch-contiguity", file: "data/krama/epochs.json", id: epoch.id, message: `starts at ${epoch.startYear} but "${before.id}" ends at ${before.endYear}; bands must be contiguous` });
  });
  const domainIds = new Set<string>();
  for (const domain of domains) {
    if (domainIds.has(domain.id)) issues.push({ level: "error", rule: "duplicate-id", file: "data/krama/domains.json", id: domain.id, message: "duplicate domain id" });
    domainIds.add(domain.id);
  }

  const fileName = (file: string) => file.split("/").pop()!.replace(/\.json$/, "");
  const sources: Source[] = [];
  for (const { file, data } of raw.sources) {
    const id = isObject(data) && typeof data.id === "string" ? data.id : undefined;
    if (!shaped(checkSource(data), file, id)) continue;
    const source = data as unknown as Source;
    if (source.id !== fileName(file)) issues.push({ level: "error", rule: "filename", file, id: source.id, message: `id must equal the file name (${fileName(file)})` });
    if (sources.some((each) => each.id === source.id)) issues.push({ level: "error", rule: "duplicate-id", file, id: source.id, message: "duplicate source id" });
    sources.push(source);
  }
  const sourceIds = new Set(sources.map((source) => source.id));

  const events: CompiledEvent[] = [];
  for (const { file, data } of raw.events) {
    const id = isObject(data) && typeof data.id === "string" ? data.id : undefined;
    if (!shaped(checkEvent(data), file, id)) continue;
    const event = data as unknown as KramaEvent;
    const fail = (rule: string, message: string, field?: string) => issues.push({ level: "error", rule, file, id: event.id, field, message });
    if (event.id !== fileName(file)) fail("filename", `id must equal the file name (${fileName(file)})`);
    if (events.some((each) => each.id === event.id)) fail("duplicate-id", "duplicate event id");
    if (!domainIds.has(event.domain)) fail("unknown-domain", `unknown domain "${event.domain}"`, "domain");
    event.sources.forEach((source, index) => {
      if (!sourceIds.has(source)) fail("unknown-source", `unknown source "${source}"`, `sources.${index}`);
    });
    if (new Set(event.sources).size !== event.sources.length) fail("duplicate-source", "a source is listed more than once", "sources");
    if (new Set(event.tags).size !== event.tags.length) fail("duplicate-tag", "a tag is listed more than once", "tags");
    const sortKey = toSortKey(event.date.start);
    const epoch = findEpoch(epochs, sortKey);
    if (!epoch) fail("outside-epochs", `date ${sortKey} falls outside every epoch band`, "date.start");
    events.push({
      ...event,
      sortKey,
      granularity: granularityOf(event.date.start, Boolean(event.date.approx), Boolean(event.date.end)),
      iso: toIso(event.date.start),
      epochId: epoch?.id ?? "",
    });
  }
  events.sort((a, b) => a.sortKey - b.sortKey || a.id.localeCompare(b.id));
  sources.sort((a, b) => a.id.localeCompare(b.id));
  return { content: { domains, epochs, sources, events }, issues };
}

// ---------- the register's style ----------

export const countWords = (text: string): number => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

const EN_ABBREVIATIONS = new Set([
  "c", "ca", "approx", "no", "nos", "vol", "vols", "art", "sec", "para", "pp", "p", "ed", "eds",
  "mr", "mrs", "ms", "dr", "prof", "sk", "st", "mt", "ft", "gen", "lt", "maj", "col", "capt", "brig",
  "cmdr", "adm", "sgt", "gov", "govt", "hon", "jr", "sr", "vs", "etc", "e.g", "i.e", "u.s", "u.k", "u.n",
]);

/** English sentences, not counting the stops of abbreviations ("Lt.", "Maj. Gen.") and initials ("A.A.K."). */
export function countEnSentences(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  let count = 0;
  const stop = /([.!?])(["'”’)]*)(\s+|$)/g;
  let match: RegExpExecArray | null;
  while ((match = stop.exec(trimmed))) {
    const end = match.index + match[0].length;
    const last = (trimmed.slice(0, match.index).split(/\s+/).pop() ?? "").toLowerCase();
    if (end < trimmed.length) {
      if (match[1] === "." && (EN_ABBREVIATIONS.has(last) || /^(?:[a-z]\.)*[a-z]$/.test(last))) continue;
      const next = trimmed.slice(end, end + 1);
      if (next && !/[A-Z0-9"“(]/.test(next)) continue;
    }
    count++;
  }
  // Without a stop at the end, the rest is a sentence too.
  if (!/[.!?]["'”’)]*\s*$/.test(trimmed)) count++;
  return count;
}

/** Bengali sentences, which end with the dari (।), ? or !. */
export const countBnSentences = (text: string): number => text.trim().split(/[।?!]+/).filter((part) => part.trim().length > 0).length;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The text without the allowed proper names (such as "Agartala Conspiracy Case"). */
export function stripAllowed(text: string, allowed: string[] = []): string {
  return allowed.reduce((out, phrase) => out.replace(new RegExp(escapeRegExp(phrase), "giu"), " "), text);
}

/** The banned words in a text: English as whole words in any case, Bengali anywhere, since Bengali joins its endings on. */
export function findBannedTerms(text: string, terms: string[], lang: "en" | "bn"): string[] {
  return terms.filter((term) => (lang === "en" ? new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`, "iu").test(text) : text.includes(term)));
}

const BN_UNITS: Record<string, number> = { কোটি: 10_000_000, লক্ষ: 100_000, লাখ: 100_000, হাজার: 1_000, সহস্র: 1_000 };
const BN_GROUP = String.raw`(\d+(?:\.\d+)?)\s*(কোটি|লক্ষ|লাখ|হাজার|সহস্র)[\p{L}\p{M}]*`;

/** Figures in the Indian system as one number: "২ কোটি ২০ লক্ষ" → "22000000". Takes ASCII digits. */
export function collapseIndianNumbers(text: string): string {
  return text.replace(new RegExp(`${BN_GROUP}(?:\\s+${BN_GROUP})*`, "gu"), (match) => {
    let total = 0;
    for (const group of match.matchAll(new RegExp(BN_GROUP, "gu"))) total += parseFloat(group[1]) * BN_UNITS[group[2]];
    return String(Math.round(total));
  });
}

const MULTIPLIERS: Array<[RegExp, number]> = [
  [/^\s*(?:হাজার|সহস্র)/, 1_000],
  [/^\s*(?:লক্ষ|লাখ)/, 100_000],
  [/^\s*কোটি/, 10_000_000],
  [/^\s*thousand\b/i, 1_000],
  [/^\s*million\b/i, 1_000_000],
];

/**
 * The figures in a text from `min` up, in either language's digits, without thousands separators, with their
 * multipliers applied ("৬৬ সহস্রাধিক" → 66000, "1.5 million" → 1500000). Numbers written as words aren't read.
 */
export function extractNumbers(text: string, min = LIMITS.parityMinNumber): string[] {
  const plain = collapseIndianNumbers(bnDigitsToAscii(text).replace(/(\d)[,٬](?=\d{2,3}(?!\d))/g, "$1"));
  const out: string[] = [];
  for (const match of plain.matchAll(/\d+(?:\.\d+)?/g)) {
    let value = parseFloat(match[0]);
    const after = plain.slice(match.index! + match[0].length);
    const multiplier = MULTIPLIERS.find(([pattern]) => pattern.test(after));
    if (multiplier) value = Math.round(value * multiplier[1]);
    if (value >= min) out.push(String(value));
  }
  return out;
}

const missingFrom = (from: string[], other: string[]) => from.filter((figure) => !other.includes(figure));

/** One event against the register's style. */
export function lintEvent(event: CompiledEvent, banned: BannedTerms): Issue[] {
  const issues: Issue[] = [];
  const file = `data/krama/events/${event.id}.json`;
  const add = (level: IssueLevel, rule: string, field: string, message: string) => issues.push({ level, rule, file, id: event.id, field, message });

  // The words, in what the register writes itself: not in excerpts, which quote their source.
  const written: Array<{ field: string; value: Bilingual }> = [
    { field: "headline", value: event.headline },
    { field: "record", value: event.record },
    ...(event.outcomes?.en.flatMap((en, index) => (event.outcomes!.bn[index] ? [{ field: `outcomes.${index}`, value: { en, bn: event.outcomes!.bn[index] } }] : [])) ?? []),
    ...(event.disputed ? [{ field: "disputed.metric", value: event.disputed.metric }] : []),
  ];
  for (const { field, value } of written)
    for (const lang of ["en", "bn"] as const) {
      const hits = findBannedTerms(stripAllowed(value[lang], banned.allow?.[lang]), banned[lang], lang);
      if (hits.length) add("error", "banned-term", `${field}.${lang}`, `evaluative term(s): ${hits.map((hit) => `"${hit}"`).join(", ")}`);
    }

  // Length.
  for (const lang of ["en", "bn"] as const) {
    const words = countWords(event.headline[lang]);
    if (words > LIMITS.headlineWords) add("warning", "headline-length", `headline.${lang}`, `${words} words (limit ${LIMITS.headlineWords})`);
  }
  const enSentences = countEnSentences(event.record.en);
  const bnSentences = countBnSentences(event.record.bn);
  if (enSentences > LIMITS.recordSentences) add("warning", "record-length", "record.en", `${enSentences} sentences (limit ${LIMITS.recordSentences})`);
  if (bnSentences > LIMITS.recordSentences) add("warning", "record-length", "record.bn", `${bnSentences} sentences (limit ${LIMITS.recordSentences})`);

  // The two languages: the figures of headline and record together, since a translation may move one between them.
  const en = [...new Set(extractNumbers(`${event.headline.en} ${event.record.en}`))];
  const bn = [...new Set(extractNumbers(`${event.headline.bn} ${event.record.bn}`))];
  const onlyEn = missingFrom(en, bn);
  const onlyBn = missingFrom(bn, en);
  if (onlyEn.length || onlyBn.length) {
    const parts = [...(onlyEn.length ? [`only in English: ${onlyEn.join(", ")}`] : []), ...(onlyBn.length ? [`only in Bengali: ${onlyBn.join(", ")}`] : [])];
    add("warning", "parity-numbers", "headline+record", `figures differ between languages (${parts.join("; ")})`);
  }
  const ratio = event.record.bn.length / event.record.en.length;
  if (ratio < LIMITS.minBnToEnLengthRatio || ratio > LIMITS.maxBnToEnLengthRatio)
    add("warning", "parity-length", "record", `Bengali record is ${Math.round(ratio * 100)}% the length of the English; check for omitted or added detail`);
  if (enSentences !== bnSentences) add("info", "parity-sentences", "record", `English has ${enSentences} sentence(s), Bengali has ${bnSentences}`);
  if (event.outcomes && event.outcomes.en.length !== event.outcomes.bn.length)
    add("warning", "parity-outcomes", "outcomes", `${event.outcomes.en.length} English vs ${event.outcomes.bn.length} Bengali outcomes`);

  // Sourcing.
  if (event.disputed && new Set(event.disputed.claims.map((claim) => claim.source.en.trim().toLowerCase())).size < 2)
    add("error", "disputed-sources", "disputed.claims", "disputed figures must come from at least two distinct sources");
  return issues;
}

/** Every event against the register's style, and the sources for housekeeping. */
export function lintContent(content: KramaContent, banned: BannedTerms): Issue[] {
  const issues = content.events.flatMap((event) => lintEvent(event, banned));
  const cited = new Set(content.events.flatMap((event) => event.sources));
  for (const source of content.sources) {
    const file = `data/krama/sources/${source.id}.json`;
    if (!cited.has(source.id)) issues.push({ level: "warning", rule: "unused-source", file, id: source.id, message: "no event cites this source" });
    if (source.url?.startsWith("http://")) issues.push({ level: "warning", rule: "insecure-url", file, id: source.id, field: "url", message: "use an https:// URL if the host supports it" });
    if (source.title.en.includes(";"))
      issues.push({ level: "info", rule: "composite-source", file, id: source.id, field: "title", message: "title names more than one document; consider splitting into separate source records" });
    if (!source.verified)
      issues.push({
        level: "info",
        rule: "unverified-source",
        file,
        id: source.id,
        message: source.catalogNumber ? `not yet verified (including catalog number ${source.catalogNumber})` : "not yet verified against the holding repository",
      });
  }
  return issues;
}
