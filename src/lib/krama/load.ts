/**
 * Reads প্রত্নক্রম's files in data/krama. Server only: the pages are all built ahead, so this runs at build time
 * (and on each request under `npm run dev`, so an edited file shows on reload). A file the checks turn away is left
 * out here; `npm test` names it (checks.test.ts).
 */
import fs from "node:fs";
import path from "node:path";
import { compileContent, type RawContent } from "./checks.ts";
import type { BannedTerms, Bilingual, CompiledEvent, KramaContent } from "./types.ts";

export const KRAMA_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "krama");

const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(path.join(KRAMA_DIR, file), "utf8"));

const readFolder = (folder: string) =>
  fs
    .readdirSync(path.join(KRAMA_DIR, folder))
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => ({ file: `data/krama/${folder}/${name}`, data: readJson(path.join(folder, name)) }));

/** The files as they are, for the checks. */
export function readRawContent(): RawContent {
  return { domains: readJson("domains.json"), epochs: readJson("epochs.json"), sources: readFolder("sources"), events: readFolder("events") };
}

export const readBannedTerms = (): BannedTerms => readJson("banned-terms.json") as BannedTerms;

let cached: KramaContent | null = null;

/** Everything, each event with what its date gives, in date order. */
export function getKrama(): KramaContent {
  if (cached && process.env.NODE_ENV === "production") return cached;
  cached = compileContent(readRawContent()).content;
  return cached;
}

export const getEvent = (id: string) => getKrama().events.find((event) => event.id === id);
export const getEpoch = (id: string) => getKrama().epochs.find((epoch) => epoch.id === id);
export const getDomain = (id: string) => getKrama().domains.find((domain) => domain.id === id);
export const getSource = (id: string) => getKrama().sources.find((source) => source.id === id);

export const allTags = (): string[] => [...new Set(getKrama().events.flatMap((event) => event.tags))].sort();

/** The events before and after one, in date order. */
export function neighbours(id: string): { prev?: CompiledEvent; next?: CompiledEvent } {
  const { events } = getKrama();
  const index = events.findIndex((event) => event.id === id);
  return { prev: index > 0 ? events[index - 1] : undefined, next: index >= 0 ? events[index + 1] : undefined };
}

/** An event's short reference: its own, or its primary source's title. */
export const sourceLineOf = (event: CompiledEvent): Bilingual => event.sourceLine ?? getSource(event.sources[0])?.title ?? { en: event.sources[0], bn: event.sources[0] };
