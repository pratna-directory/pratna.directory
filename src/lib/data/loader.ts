import fs from "fs";
import path from "path";
import {
  PratnakoshaEntry,
  StoredEntry,
  TransliterationSatellite,
  TranslationSatellite,
} from "@/types/pratnakosha";
import { pruneBlanks } from "./prune";
import { isPublished, prepareEntry } from "./prepare";

const REGISTERS_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "registers");
const TRANSLIT_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "satellites", "transliterations");
const TRANS_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "satellites", "translations");

function parseEntry(content: string): PratnakoshaEntry {
  return prepareEntry(JSON.parse(content) as StoredEntry);
}

/**
 * Every entry readers can see. Entries set to `"published": false` are left out everywhere: in
 * search, the Index, links, the sitemap and their own page.
 */
export function getAllEntries(): PratnakoshaEntry[] {
  return getAllEntriesIncludingUnpublished().filter(isPublished);
}

/** Every entry file, including unpublished ones. For the admin page and checks only. */
export function getAllEntriesIncludingUnpublished(): PratnakoshaEntry[] {
  if (!fs.existsSync(REGISTERS_DIR)) {
    return [];
  }

  const files = fs.readdirSync(REGISTERS_DIR).filter((f) => f.endsWith(".json"));
  const entries: PratnakoshaEntry[] = [];

  for (const file of files) {
    try {
      const fullPath = path.join(REGISTERS_DIR, file);
      const content = fs.readFileSync(fullPath, "utf-8");
      entries.push(parseEntry(content));
    } catch (err) {
      console.error(`Failed to parse register entry: ${file}`, err);
    }
  }

  return entries.sort((a, b) => a.slug.localeCompare(b.slug));
}

/**
 * Retrieve a specific register entry by its canonical ASCII slug.
 */
export function getEntryBySlug(slug: string): PratnakoshaEntry | null {
  const normalizedSlug = slug.toLowerCase().trim();
  const filePath = path.join(/* turbopackIgnore: true */ REGISTERS_DIR, `${normalizedSlug}.json`);

  if (!fs.existsSync(/* turbopackIgnore: true */ filePath)) {
    // Try to find if a variant misspelling or alias matches
    const all = getAllEntries();
    const matched = all.find(
      (e) =>
        e.slug === normalizedSlug ||
        e.headword.latin_script.toLowerCase() === normalizedSlug ||
        e.headword.target_script.text === slug ||
        e.headword.orthography.common_misspellings.includes(slug)
    );
    return matched || null;
  }

  try {
    const content = fs.readFileSync(/* turbopackIgnore: true */ filePath, "utf-8");
    const entry = parseEntry(content);
    return isPublished(entry) ? entry : null;
  } catch (err) {
    console.error(`Error reading register entry ${normalizedSlug}:`, err);
    return null;
  }
}

/**
 * Retrieve the transliteration satellite for a given entry slug.
 */
export function getTransliterationSatellite(
  slug: string
): TransliterationSatellite | null {
  const normalizedSlug = slug.toLowerCase().trim();
  const filePath = path.join(/* turbopackIgnore: true */ TRANSLIT_DIR, `${normalizedSlug}.translit.json`);

  if (!fs.existsSync(/* turbopackIgnore: true */ filePath)) {
    return null;
  }

  try {
    const content = fs.readFileSync(/* turbopackIgnore: true */ filePath, "utf-8");
    const satellite = pruneBlanks(JSON.parse(content) as TransliterationSatellite);
    return satellite.representations?.length ? satellite : null;
  } catch (err) {
    console.error(`Error reading translit satellite ${normalizedSlug}:`, err);
    return null;
  }
}

/**
 * Retrieve the translation satellite for a given entry slug.
 */
export function getTranslationSatellite(
  slug: string
): TranslationSatellite | null {
  const normalizedSlug = slug.toLowerCase().trim();
  const filePath = path.join(/* turbopackIgnore: true */ TRANS_DIR, `${normalizedSlug}.trans.json`);

  if (!fs.existsSync(/* turbopackIgnore: true */ filePath)) {
    return null;
  }

  try {
    const content = fs.readFileSync(/* turbopackIgnore: true */ filePath, "utf-8");
    const satellite = pruneBlanks(JSON.parse(content) as TranslationSatellite);
    return satellite.families?.length ? satellite : null;
  } catch (err) {
    console.error(`Error reading translation satellite ${normalizedSlug}:`, err);
    return null;
  }
}
