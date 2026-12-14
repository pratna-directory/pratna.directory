/**
 * A matched passage's text, cut to the words around the first match, with the matching words marked, for the
 * search's results. Read from the chapter in content/shastra, so the text is shown as written, not as folded.
 * Server only.
 */
import { foldQuery } from "./fold.ts";
import { foldFor, foldKind } from "./search-build.ts";
import { getChapter, getWork } from "./load.ts";
import { searchText } from "./markup.ts";
import { parseQuery } from "./search-codes.ts";

export interface Snippet {
  words: Array<{ t: string; hit: boolean }>;
  before: boolean;
  after: boolean;
}

const BEFORE = 12;
const LENGTH = 34;

/**
 * Which words match: a single word wherever it's in one, and a phrase only where its words run in order, the first
 * ending as the phrase's first word does and the last starting as its last does. Words that are only punctuation
 * (a daṇḍa, a dash) are passed over, as the search passes over them.
 */
export function markHits(folded: string[], terms: string[][]): boolean[] {
  const hits = folded.map(() => false);
  const words = folded.map((word, index) => ({ word, index })).filter((each) => each.word.length > 0);
  for (const parts of terms) {
    if (parts.length === 1) {
      words.forEach((each) => {
        if (each.word.includes(parts[0])) hits[each.index] = true;
      });
      continue;
    }
    for (let at = 0; at + parts.length <= words.length; at++) {
      const run = words.slice(at, at + parts.length);
      const ok = run.every(({ word }, offset) =>
        offset === 0 ? word.endsWith(parts[0]) : offset === parts.length - 1 ? word.startsWith(parts[offset]) : word === parts[offset]
      );
      if (ok) run.forEach((each) => (hits[each.index] = true));
    }
  }
  return hits;
}

export function snippet(query: string, slug: string, ref: string[], passage: number, versionId: string): Snippet | null {
  const work = getWork(slug);
  const chapter = work && getChapter(work, ref);
  const version = work?.versions.find((each) => each.id === versionId);
  const text = chapter?.segments[passage]?.[versionId];
  if (!work || !chapter || !version || !text) return null;
  const kind = foldKind(version);
  // The query's words and phrases, each as its words folded as this version is.
  const terms = parseQuery(query)
    .terms.filter((term) => !term.negate)
    .map((term) =>
      term.text
        .split(/\s+/)
        .flatMap((word) => {
          const folded = foldQuery(word);
          return (kind === "plain" ? folded.plain : folded.indic).split(" ");
        })
        .filter(Boolean)
    )
    .filter((parts) => parts.length > 0);
  const words = searchText(text).split(/\s+/).filter(Boolean);
  // A word can fold to more than one (earth— to earth), so each is joined back for matching.
  let hits = markHits(
    words.map((word) => foldFor(kind, word).trim().replace(/\s+/g, "")),
    terms
  );
  // Where a phrase runs across a mark the words keep (a hyphen), mark its words one by one rather than none.
  if (!hits.includes(true)) hits = markHits(words.map((word) => foldFor(kind, word).trim()), terms.flat().map((part) => [part]));
  const first = Math.max(0, hits.indexOf(true));
  const start = Math.max(0, Math.min(first - BEFORE, words.length - LENGTH));
  const end = Math.min(words.length, start + LENGTH);
  return {
    words: words.slice(start, end).map((word, index) => ({ t: word, hit: hits[start + index] })),
    before: start > 0,
    after: end < words.length,
  };
}
