/** Searching characters by name, alias, Mandarin reading or Han definition. */

export interface SearchHit {
  cp: number;
  /** What matched: the name or alias, or the reading and definition. */
  label: string;
  /** A Unicode name, written in capitals, or a Han reading and meaning. */
  kind?: "name" | "han";
}

export type NameRows = Array<[number, string]>;
/** Code point, Mandarin, definition, and the school grade level that teaches it, or 0. */
export type HanRows = Array<[number, string, string, number?]>;

/** Lower case, without accents, so "zhong" finds zhōng. */
export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export interface SearchIndex {
  names: Array<[number, string, string]>; // cp, label, folded
  han: Array<[number, string, string, string, number]>; // cp, label, folded reading, folded definition, grade (99 if none)
}

export function buildSearchIndex(names: NameRows, han: HanRows): SearchIndex {
  return {
    names: names.map(([cp, name]) => [cp, name, fold(name)]),
    han: han.map(([cp, reading, definition, grade]) => [
      cp,
      [reading, definition].filter(Boolean).join(" · "),
      fold(reading),
      fold(definition),
      grade || 99,
    ]),
  };
}

/**
 * Characters whose name has a word beginning with every word of the query, best first: an exact name, then names
 * that start with the query, then shorter names. Han readings and definitions come after names.
 */
export function searchCharacters(query: string, index: SearchIndex, limit = 150): SearchHit[] {
  const folded = fold(query).trim();
  const words = folded.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  // Each word typed has to begin a word of the name: "beng ka" finds BENGALI LETTER KA, not KHA.
  const has = (text: string) => {
    const parts = text.split(/[\s\-;,()]+/);
    return words.every((word) => parts.some((part) => part.startsWith(word)));
  };

  const named = index.names
    .filter(([, , text]) => has(text))
    .map(([cp, label, text]) => ({ cp, label, kind: "name" as const, rank: text === folded ? 0 : text.startsWith(folded) ? 1 : 2, length: text.length }))
    .sort((a, b) => a.rank - b.rank || a.length - b.length || a.cp - b.cp);

  const readingWords = new Set(words);
  const hanHits = index.han
    .filter(([, , reading, definition]) => reading.split(/\s+/).some((each) => readingWords.has(each)) || has(definition))
    .map(([cp, label, reading, , grade]) => ({
      cp,
      label,
      kind: "han" as const,
      rank: reading.split(/\s+/).some((each) => readingWords.has(each)) ? 0 : 1,
      grade,
    }))
    // A reading before a meaning, then characters taught earliest in school, which are the common ones.
    .sort((a, b) => a.rank - b.rank || a.grade - b.grade || a.cp - b.cp);

  const seen = new Set<number>();
  const hits: SearchHit[] = [];
  for (const { cp, label, kind } of [...named, ...hanHits]) {
    if (seen.has(cp)) continue;
    seen.add(cp);
    hits.push({ cp, label, kind });
    if (hits.length >= limit) break;
  }
  return hits;
}
