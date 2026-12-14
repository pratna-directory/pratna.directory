import fs from "node:fs";
import path from "node:path";
import type { LanguageInfo } from "@/lib/reference/languages";
import type { TermGroups } from "@/lib/reference/validate";
import { bnPeriod, bnTerm } from "@/lib/i18n/terms";
import { dataFiles, WriteError, type DataFiles } from "./files";
import { fingerprint } from "./files";
import type { RawEntry } from "./store";

/**
 * Reading and writing data/languages.json and data/terms.json for the admin page, and finding
 * which languages are in use and which English names still lack a Bengali one. Like entries, the
 * two tables are read and saved through ./files.ts: the files on disk, or on the live site,
 * GitHub with saves waiting to be pushed.
 */

const DATA = path.join(/* turbopackIgnore: true */ process.cwd(), "data");
const LANGUAGES_FILE = "data/languages.json";
const TERMS_FILE = "data/terms.json";

export interface ReferenceFiles {
  languages: Record<string, LanguageInfo>;
  terms: TermGroups;
  /** Fingerprints of both files as read, to notice a change before saving. */
  base: string;
}

async function readBoth(files: DataFiles) {
  const [languages, terms] = await files.read([LANGUAGES_FILE, TERMS_FILE]);
  if (languages === null || terms === null) throw new WriteError("failed", "languages.json or terms.json is missing");
  return { languages, terms };
}

export async function readReference(files: DataFiles = dataFiles()): Promise<ReferenceFiles> {
  const { languages, terms } = await readBoth(files);
  return { languages: JSON.parse(languages), terms: JSON.parse(terms), base: fingerprint(languages + terms) };
}

export type ReferenceWrite =
  | { ok: true; base: string; staged: boolean }
  | { ok: false; reason: "conflict" | "read_only" | "github" | "failed" };

export async function writeReference(
  languages: Record<string, LanguageInfo>,
  terms: TermGroups,
  base: string,
  files: DataFiles = dataFiles()
): Promise<ReferenceWrite> {
  const languagesText = `${JSON.stringify(languages, null, 2)}\n`;
  const termsText = `${JSON.stringify(terms, null, 2)}\n`;
  try {
    const current = await readBoth(files);
    if (fingerprint(current.languages + current.terms) !== base) return { ok: false, reason: "conflict" };
    await files.write(
      [
        { path: LANGUAGES_FILE, text: languagesText },
        { path: TERMS_FILE, text: termsText },
      ],
      "Edit languages and terms"
    );
    return { ok: true, base: fingerprint(languagesText + termsText), staged: files.where === "staged" };
  } catch (error) {
    return { ok: false, reason: error instanceof WriteError ? error.reason : "failed" };
  }
}

/** Every plain value under a value, with the key it sits under. */
function* walk(value: unknown, key = ""): Generator<[string, unknown]> {
  if (Array.isArray(value)) for (const item of value) yield* walk(item, key);
  else if (value && typeof value === "object") {
    for (const [childKey, child] of Object.entries(value)) yield* walk(child, childKey);
  } else yield [key, value];
}

/** How many entries use each language code. */
export function languageUsage(entries: RawEntry[]): Record<string, string[]> {
  const usage: Record<string, string[]> = {};
  for (const entry of entries) {
    const codes = new Set<string>();
    for (const [key, value] of walk(entry)) {
      if ((key === "lang" || key === "lang_iso") && typeof value === "string" && value) codes.add(value);
    }
    for (const code of codes) (usage[code] ??= []).push(entry.slug);
  }
  return usage;
}

export interface MissingTerm {
  english: string;
  group: string;
  /** Entries that use it. */
  slugs: string[];
}

/**
 * English names the site shows that have no Bengali name yet, so Bengali mode shows English.
 * Transliteration standards are left out: most are proper names, such as IAST or Hepburn, which
 * Bengali text keeps as they are.
 */
export function missingTerms(languages: Record<string, LanguageInfo>, entries: RawEntry[]): MissingTerm[] {
  const found = new Map<string, MissingTerm>();
  const add = (english: unknown, group: string, slug: string) => {
    if (typeof english !== "string" || !english.trim() || !/[A-Za-z]/.test(english)) return;
    const translated = group === "periods" ? bnPeriod(english) !== english : bnTerm(english) !== english;
    if (translated) return;
    const item = found.get(english) ?? { english, group, slugs: [] };
    if (slug && !item.slugs.includes(slug)) item.slugs.push(slug);
    found.set(english, item);
  };

  for (const language of Object.values(languages)) for (const step of language.family) add(step, "language_families", "");
  for (const entry of entries) {
    for (const [key, value] of walk(entry)) {
      if (key === "language") add(value, "language_stages", entry.slug);
      if (key === "period" || key === "era" || key === "century_ce") add(value, "periods", entry.slug);
      if (key === "linguistic_phylum" && typeof value === "string") {
        for (const step of value.split("->")) add(step.trim(), "language_families", entry.slug);
      }
    }
  }
  for (const folder of ["transliterations", "translations"]) {
    const dir = path.join(DATA, "satellites", folder);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      const slug = file.split(".")[0];
      const satellite = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      for (const [key, value] of walk(satellite)) {
        if (key === "language_name" || key === "lang_name") add(value, "language_stages", slug);
        if (key === "family_name") add(value, "language_families", slug);
      }
    }
  }
  return [...found.values()].sort((a, b) => a.group.localeCompare(b.group) || a.english.localeCompare(b.english));
}

export interface LanguageOption {
  language: string;
  lang_iso: string;
  script_iso: string;
}

/**
 * Language names to pick from for a stage, with the code and script each usually goes with: the
 * names stages already use, most frequent pairing first, then each language in the table.
 */
export function stageLanguageOptions(
  languages: Record<string, LanguageInfo>,
  entries: RawEntry[]
): LanguageOption[] {
  const counts = new Map<string, Map<string, number>>();
  const visit = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") {
      const node = value as Record<string, unknown>;
      if (typeof node.language === "string" && node.language && typeof node.lang_iso === "string" && node.lang_iso) {
        const pairing = `${node.lang_iso}|${typeof node.script_iso === "string" ? node.script_iso : ""}`;
        const forName = counts.get(node.language) ?? new Map<string, number>();
        forName.set(pairing, (forName.get(pairing) ?? 0) + 1);
        counts.set(node.language, forName);
      }
      Object.values(node).forEach(visit);
    }
  };
  for (const entry of entries) visit(entry.etymological_trajectories);

  const options = new Map<string, LanguageOption>();
  const scriptFor = new Map<string, string>();
  for (const [language, pairings] of counts) {
    const [pairing] = [...pairings].sort((a, b) => b[1] - a[1])[0];
    const [lang_iso, script_iso] = pairing.split("|");
    options.set(language, { language, lang_iso, script_iso });
    if (script_iso && !scriptFor.has(lang_iso)) scriptFor.set(lang_iso, script_iso);
  }
  for (const [code, language] of Object.entries(languages)) {
    if (!options.has(language.en)) {
      options.set(language.en, { language: language.en, lang_iso: code, script_iso: scriptFor.get(code) ?? (language.reconstructed ? "Latn" : "") });
    }
  }
  return [...options.values()].sort((a, b) => a.language.localeCompare(b.language));
}
