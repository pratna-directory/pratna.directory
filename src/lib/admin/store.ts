import fs from "node:fs";
import path from "node:path";
import type { CheckContext } from "@/lib/data/checks";
import { isPublished } from "@/lib/data/prepare";
import { contentHash, nextStamp, stampTime, type Stamp } from "@/lib/data/stamp";
import { dataFiles, fingerprint, WriteError, type DataFiles } from "./files";

export { fingerprint };

/**
 * Reading and writing entry files for the admin page. On your computer that's the files
 * themselves. On the live site, which can't change its files, saves wait until you push them to
 * GitHub from the admin page. See ./files.ts.
 */

const REGISTERS = "data/registers";
const TEMPLATE = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "templates", "register.template.json");
export const SLUG = /^[a-z0-9-]+$/;

/* eslint-disable @typescript-eslint/no-explicit-any -- entry files are edited as plain JSON */
export type RawEntry = Record<string, any>;

const entryPath = (slug: string) => `${REGISTERS}/${slug}.json`;
const satellitePaths = (slug: string) => [
  `data/satellites/transliterations/${slug}.translit.json`,
  `data/satellites/translations/${slug}.trans.json`,
];

export async function readEntryFile(slug: string, files: DataFiles = dataFiles()): Promise<{ entry: RawEntry; base: string } | null> {
  if (!SLUG.test(slug)) return null;
  const [text] = await files.read([entryPath(slug)]);
  return text === null ? null : { entry: JSON.parse(text), base: fingerprint(text) };
}

/** Every entry file, unparsed ones left out. */
export async function readAllEntryFiles(files: DataFiles = dataFiles()): Promise<RawEntry[]> {
  return (await files.readFolder(REGISTERS))
    .filter((file) => file.name.endsWith(".json"))
    .flatMap((file) => {
      try {
        return [JSON.parse(file.text)];
      } catch {
        return [];
      }
    });
}

export function contextFor(entries: RawEntry[], extraSlug?: string): CheckContext {
  return {
    slugs: new Set([...entries.map((entry) => entry.slug), ...(extraSlug ? [extraSlug] : [])]),
    publishedSlugs: new Set(entries.filter(isPublished).map((entry) => entry.slug)),
  };
}

export async function checkContext(extraSlug?: string, files: DataFiles = dataFiles()): Promise<CheckContext> {
  return contextFor(await readAllEntryFiles(files), extraSlug);
}

/** A new entry: the template with its slug set, unpublished until you publish it. */
export function newEntry(slug: string): RawEntry {
  const template: RawEntry = JSON.parse(fs.readFileSync(TEMPLATE, "utf8"));
  // Spread into a new object so these come first, in the template's order.
  return { ...template, slug, status: "draft", published: false };
}

export type WriteResult =
  | { ok: true; entry: RawEntry; base: string; changed: boolean; staged: boolean }
  | { ok: false; reason: "exists" | "missing" | "conflict" | "read_only" | "github" | "failed" };

/**
 * Dates the entry as `npm run stamp` would, then saves it. Refuses if the file changed since it
 * was opened, so an edit made elsewhere meanwhile is never overwritten. `staged` says the save is
 * waiting to be pushed to GitHub.
 */
export async function writeEntryFile(entry: RawEntry, base: string | null, files: DataFiles = dataFiles()): Promise<WriteResult> {
  const file = entryPath(entry.slug);
  const staged = files.where === "staged";
  let texts: Array<string | null>;
  try {
    texts = await files.read([file, ...satellitePaths(entry.slug)]);
  } catch (error) {
    return { ok: false, reason: error instanceof WriteError && error.reason === "github" ? "github" : "failed" };
  }
  const [current, ...satelliteTexts] = texts;
  const exists = current !== null;
  if (base === null && exists) return { ok: false, reason: "exists" };
  if (base !== null && !exists) return { ok: false, reason: "missing" };
  if (base !== null && fingerprint(current!) !== base) return { ok: false, reason: "conflict" };

  const satellites = satelliteTexts.filter((text): text is string => text !== null).map((text) => JSON.parse(text));
  const editorial = { ...(entry.editorial ?? {}) };
  const stamp = nextStamp(editorial as Stamp, contentHash(entry, satellites), stampTime());
  if (stamp) Object.assign(editorial, stamp);
  const stamped = { ...entry, editorial };

  // Saving without a change leaves the file as it is, in its own layout.
  if (exists && !stamp && JSON.stringify(JSON.parse(current!)) === JSON.stringify(stamped)) {
    return { ok: true, entry: stamped, base: fingerprint(current!), changed: false, staged };
  }
  const text = `${JSON.stringify(stamped, null, 2)}\n`;
  const name = entry.headword?.latin_script || entry.slug;
  try {
    await files.write([{ path: file, text }], `${exists ? "Edit" : "Add"} ${name}`);
  } catch (error) {
    return { ok: false, reason: error instanceof WriteError ? error.reason : "failed" };
  }
  return { ok: true, entry: stamped, base: fingerprint(text), changed: true, staged };
}
