import type { UnicodeMeta, UnicodePage } from "./types";
import type { HanRows, NameRows } from "./search";
import type { CjkIndex, CjkRecord, CjkWord, RadicalGroups, SchemaId, StrokeData } from "./cjk";

/**
 * Fetches the files in public/unicode as the pages need them, each once: the grid and inspector
 * only ever load the few kilobytes of the pages on screen.
 */
const cache = new Map<string, Promise<unknown>>();

function fetchJson<T>(url: string): Promise<T> {
  if (!cache.has(url)) {
    const request = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      return response.json();
    });
    // A failed request can be tried again later.
    request.catch(() => cache.delete(url));
    cache.set(url, request);
  }
  return cache.get(url) as Promise<T>;
}

export const loadMeta = () => fetchJson<UnicodeMeta>("/unicode/meta.json");

/** The page of 256 code points holding `cp`, or undefined where none are assigned. */
export function loadPage(meta: UnicodeMeta, cp: number): Promise<UnicodePage | undefined> {
  const page = cp >> 8;
  if (!meta.pages.includes(page)) return Promise.resolve(undefined);
  return fetchJson<UnicodePage>(`/unicode/pages/${page.toString(16).toUpperCase().padStart(4, "0")}.json`);
}

export const loadSearch = () =>
  Promise.all([fetchJson<NameRows>("/unicode/search/names.json"), fetchJson<HanRows>("/unicode/search/han.json")]);

// --- Chinese characters for learners --------------------------------------------------------

const page4 = (cp: number) => (cp >> 8).toString(16).toUpperCase().padStart(4, "0");

export const loadCjkIndex = () => fetchJson<CjkIndex>("/unicode/cjk/index.json");

export const loadRadical = (radical: number) => fetchJson<RadicalGroups>(`/unicode/cjk/radicals/${radical}.json`);

/** The learner record for a character, or undefined where no list teaches it. */
export async function loadCjkRecord(index: CjkIndex, cp: number): Promise<CjkRecord | undefined> {
  if (!index.charPages.includes(cp >> 8)) return undefined;
  const page = await fetchJson<Record<string, CjkRecord>>(`/unicode/cjk/chars/${page4(cp)}.json`);
  return page[cp];
}

/** Learner records for many characters at once, a page at a time. */
export async function loadCjkRecords(index: CjkIndex, cps: number[]): Promise<Map<number, CjkRecord>> {
  const pages = [...new Set(cps.map((cp) => cp >> 8))].filter((page) => index.charPages.includes(page));
  const loaded = await Promise.all(
    pages.map((page) => fetchJson<Record<string, CjkRecord>>(`/unicode/cjk/chars/${page4(page << 8)}.json`))
  );
  const records = new Map<number, CjkRecord>();
  for (const page of loaded) for (const [cp, record] of Object.entries(page)) records.set(Number(cp), record);
  return records;
}

export async function loadStrokes(index: CjkIndex, cp: number): Promise<StrokeData | undefined> {
  if (!index.strokePages.includes(cp >> 8)) return undefined;
  const page = await fetchJson<Record<string, StrokeData>>(`/unicode/cjk/strokes/${page4(cp)}.json`);
  return page[cp];
}

export const loadVocabulary = (schema: SchemaId, tier: number) => fetchJson<CjkWord[]>(`/unicode/cjk/vocab/${schema}-${tier}.json`);

// --- Cuneiform ------------------------------------------------------------------------------------------------

/** The Cuneify page's data: readings and signs, counts, names (scripts/build-cuneify-data.mts). */
export const loadCuneify = () => fetchJson<import("../cuneiform/cuneify").CuneifyData>("/unicode/cuneiform/signs.json");

/** Which signs each hand's font has, as ranges of code points (scripts/build-cuneiform-fonts.py). */
export const loadHands = () => fetchJson<Record<string, Array<[number, number]>>>("/unicode/cuneiform/hands.json");

/** The model that reads a cuneiform sign by its neighbours (scripts/build-cuneify-context.mts). */
export const loadContext = () => fetchJson<import("../cuneiform/context").ContextModel>("/unicode/cuneiform/context.json");
