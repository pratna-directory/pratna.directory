/**
 * প্রত্নশাস্ত্র's search: the index read from content-search/ (built by `npm run search-index`), each work's on
 * first use and kept in memory while the server runs, and a query matched against every passage of every version
 * in the works it names.
 * A passage matches when every word of the query is in it (inside a word, unless /word), and none of the words
 * after a minus; Sanskrit and Pali versions are matched against the query folded as Sanskrit (fold.ts). Results
 * are passages, in the library's order of works and each work's reading order. Server only.
 */
import fs from "node:fs";
import path from "node:path";
import { foldQuery } from "./fold.ts";
import { readPacked, runtimePath } from "./packed.ts";
import type { SearchMeta } from "./search-build.ts";
import { parseQuery, WORK_CODES, type ParsedQuery } from "./search-codes.ts";
import type { Bilingual } from "./types.ts";

interface Loaded {
  meta: SearchMeta;
  chapter: Int32Array;
  passage: Int32Array;
  version: Uint8Array;
  number: string[];
  folded: string[];
}

// Out of sight of the build's tracing (see runtimePath): next.config.ts sends the index to the search alone.
const INDEX = runtimePath("content-search");
const cache = new Map<string, Loaded>();

function load(slug: string): Loaded | null {
  const cached = cache.get(slug);
  if (cached) return cached;
  // The index alone, never the chapters: reading them here would send all of them with the search, past the
  // host's size limit. `npm run dev` and `npm run build` build the index first.
  // The passages are packed (packed.ts), a fifth of the size; unpacking the largest, the Tipiṭaka's, takes 0.1 s.
  const tsv = readPacked(path.join(INDEX, `${slug}.tsv.br`));
  if (tsv === null) return null;
  const meta: SearchMeta = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ INDEX, `${slug}.json`), "utf8"));
  const lines = tsv.split("\n");
  const loaded: Loaded = {
    meta,
    chapter: new Int32Array(lines.length),
    passage: new Int32Array(lines.length),
    version: new Uint8Array(lines.length),
    number: new Array(lines.length),
    folded: new Array(lines.length),
  };
  lines.forEach((line, index) => {
    const [chapter, passage, version, number, folded] = line.split("\t");
    loaded.chapter[index] = Number(chapter);
    loaded.passage[index] = Number(passage);
    loaded.version[index] = Number(version);
    loaded.number[index] = number;
    loaded.folded[index] = ` ${folded} `;
  });
  cache.set(slug, loaded);
  return loaded;
}

export interface SearchHit {
  slug: string;
  work: Bilingual;
  /** The chapter's address under the work, its name and its part. */
  ref: string[];
  chapter: Bilingual;
  section: Bilingual;
  /** The passage: its place in the chapter, and its citation, as the reader shows it. */
  passage: number;
  number: string;
  label: Bilingual;
  href: string;
  /** The versions it matched in, the first shown. */
  versions: string[];
}

export interface SearchResponse {
  total: number;
  works: Array<{ slug: string; code: string; title: Bilingual; count: number }>;
  hits: SearchHit[];
  /** The versions of the works with hits, for showing their text. */
  versionInfo: Record<string, SearchMeta["versions"]>;
  unknown: string[];
  error?: "empty" | "short";
}

/** What a passage without a number is cited as, after its chapter (চর্যা ১ · ব্যাখ্যা); see search-build.ts. */
const UNNUMBERED: Record<string, Bilingual> = {
  commentary: { bn: "ব্যাখ্যা", en: "commentary" },
  closing: { bn: "সমাপ্তি", en: "closing" },
};
const unnumbered = (chapter: SearchMeta["chapters"][number], kind: string): Bilingual => {
  const of = (text: string, word: string | undefined) => [text.trim().replace(/[:.]$/, ""), word].filter(Boolean).join(" · ");
  const cited = { bn: of(chapter.cite.bn, UNNUMBERED[kind]?.bn), en: of(chapter.cite.en, UNNUMBERED[kind]?.en) };
  // With no citation and no kind to name, the chapter's own name.
  return cited.en ? cited : chapter.label;
};

const joined = (prefix: string, n: string) => (!prefix ? n : /[: ]$/.test(prefix) ? `${prefix}${n}` : `${prefix}.${n}`);
const toBn = (text: string) => text.replace(/\d/g, (digit) => "০১২৩৪৫৬৭৮৯"[Number(digit)]);

/** Every work searched, in the library's order of codes. */
function worksOf(parsed: ParsedQuery): string[] {
  const all = WORK_CODES.map((each) => each.slug);
  return parsed.works ? all.filter((slug) => parsed.works!.includes(slug)) : all;
}

export function search(query: string, offset = 0, limit = 30): SearchResponse {
  const parsed = parseQuery(query);
  const response: SearchResponse = { total: 0, works: [], hits: [], versionInfo: {}, unknown: parsed.unknown };
  const terms = parsed.terms.map((term) => ({ ...foldQuery(term.text, parsed.word), negate: term.negate }));
  const positive = terms.filter((term) => !term.negate);
  if (!positive.length) return { ...response, error: "empty" };
  if (positive.every((term) => term.indic.trim().length < 2 && term.plain.trim().length < 2)) return { ...response, error: "short" };

  for (const slug of worksOf(parsed)) {
    const index = load(slug);
    if (!index) continue;
    const { meta } = index;
    // The versions searched: by language, and original or translation.
    const versionOk = meta.versions.map(
      (version) => (!parsed.langs.length || parsed.langs.includes(version.lang)) && (!parsed.kind || version.kind === parsed.kind)
    );
    if (!versionOk.some(Boolean)) continue;
    // The chapters searched: the parts named for this work, or all of it.
    const parts = parsed.parts.filter((part) => part.slug === slug);
    const chapterOk = parts.length
      ? meta.chapters.map((chapter) =>
          parts.some(
            (part) =>
              (part.section !== undefined && chapter.sectionId.toLowerCase() === part.section) ||
              (part.within !== undefined && chapter.within === part.within) ||
              (part.khila === true && chapter.khila === true)
          )
        )
      : null;
    let count = 0;
    let last = -1;
    let lastHit: SearchHit | null = null;
    const length = index.folded.length;
    for (let at = 0; at < length; at++) {
      const v = index.version[at];
      if (!versionOk[v]) continue;
      const c = index.chapter[at];
      if (chapterOk && !chapterOk[c]) continue;
      const text = index.folded[at];
      const plain = meta.versions[v].fold === "plain";
      let ok = true;
      for (const term of terms) {
        const found = text.includes(plain ? term.plain : term.indic);
        if (found === term.negate) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const key = c * 100000 + index.passage[at];
      if (key === last) {
        // Another version of the same passage.
        if (lastHit && !lastHit.versions.includes(meta.versions[v].id)) lastHit.versions.push(meta.versions[v].id);
        continue;
      }
      last = key;
      lastHit = null;
      const position = response.total + count;
      count++;
      if (position >= offset && position < offset + limit) {
        const chapter = meta.chapters[c];
        const stored = index.number[at];
        // No number of its own (a commentary, a closing title): cited by its chapter and kind, and reached by its
        // place in the chapter (#s5), the reader's anchor for it.
        const bare = stored.startsWith("~") || stored === "";
        const number = bare ? "" : stored;
        lastHit = {
          slug,
          work: meta.title,
          ref: chapter.ref,
          chapter: chapter.label,
          section: chapter.section,
          passage: index.passage[at],
          number,
          label: number ? { bn: joined(chapter.cite.bn, toBn(number)), en: joined(chapter.cite.en, number) } : unnumbered(chapter, stored.slice(1)),
          href: `/shastra/${slug}/${chapter.ref.join("/")}${number ? `#p${number}` : `#s${index.passage[at]}`}`,
          versions: [meta.versions[v].id],
        };
        response.hits.push(lastHit);
      }
    }
    if (count) {
      response.works.push({ slug, code: WORK_CODES.find((each) => each.slug === slug)!.code, title: meta.title, count });
      response.versionInfo[slug] = meta.versions;
    }
    response.total += count;
  }
  return response;
}
