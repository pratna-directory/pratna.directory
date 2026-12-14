/**
 * প্রত্নশাস্ত্র's search index for one work, built from content/shastra: a description of its chapters and
 * versions, and one line per passage per version, "chapter, passage, version, number, folded text", tab-separated,
 * in reading order. A passage without a number of its own is given its next one if it's a speaker's line, which
 * introduces it, or else its kind after a ~ (~commentary, ~closing), which the search cites with the chapter. `npm run search-index` writes these to content-search/ (built, not committed); the search
 * reads them (search-index.ts). Server and build only.
 */
import fs from "node:fs";
import path from "node:path";
import { foldIndic, foldPlain, foldRoman } from "./fold.ts";
import { searchText } from "./markup.ts";
import type { Bilingual, ShastraChapter, ShastraVersion, ShastraWork } from "./types.ts";

export type FoldKind = "indic" | "roman" | "plain";

export interface SearchVersion {
  id: string;
  label: Bilingual;
  lang: string;
  script: string;
  direction: "ltr" | "rtl";
  sanskrit?: boolean;
  romanized?: boolean;
  padapatha?: boolean;
  /** The original text (or another form of it in its language), or a translation, as the reader counts them. */
  kind: "original" | "translation";
  /** How its text is folded, and so which fold of a query it's matched against. */
  fold: FoldKind;
}

export interface SearchChapter {
  ref: string[];
  label: Bilingual;
  section: Bilingual;
  sectionId: string;
  /** What a passage's number is cited after, as the reader shows it. */
  cite: Bilingual;
  within?: string;
  khila?: boolean;
}

export interface SearchMeta {
  slug: string;
  title: Bilingual;
  chapters: SearchChapter[];
  versions: SearchVersion[];
}

const toBn = (text: string) => text.replace(/\d/g, (digit) => "০১২৩৪৫৬৭৮৯"[Number(digit)]);

export const foldKind = (version: ShastraVersion): FoldKind => (version.sanskrit ? (version.romanized ? "roman" : "indic") : "plain");

export function foldFor(kind: FoldKind, text: string): string {
  return kind === "indic" ? foldIndic(text) : kind === "roman" ? foldRoman(text) : foldPlain(text);
}

/** A passage's number in the index (see above). */
function numberOf(chapter: ShastraChapter, at: number): string {
  const { numbers, kinds } = chapter;
  if (!numbers) return String(at + 1);
  if (numbers[at]) return numbers[at]!;
  const kind = kinds?.[at] ?? "";
  if (kind === "speaker") {
    const next = numbers.slice(at + 1).find(Boolean);
    if (next) return next;
  }
  return `~${kind}`;
}

/** The index of one work: its description, and its lines. */
export function indexWork(dir: string, slug: string): { meta: SearchMeta; lines: string[] } {
  const work = JSON.parse(fs.readFileSync(path.join(dir, slug, "work.json"), "utf8")) as ShastraWork;
  const originalLang = work.versions.find((version) => version.original)?.lang;
  const versions: SearchVersion[] = work.versions.map((version) => ({
    id: version.id,
    label: version.label,
    lang: version.lang,
    script: version.script,
    direction: version.direction,
    ...(version.sanskrit ? { sanskrit: true } : {}),
    ...(version.romanized ? { romanized: true } : {}),
    ...(version.padapatha ? { padapatha: true } : {}),
    kind: version.original || version.lang === originalLang ? "original" : "translation",
    fold: foldKind(version),
  }));
  const khila = new Set(work.khila?.flatMap((each) => each.sections) ?? []);
  const chapters: SearchChapter[] = [];
  const lines: string[] = [];
  for (const section of work.sections) {
    for (const ref of section.chapters) {
      const file = path.join(/* turbopackIgnore: true */ dir, slug, "chapters", `${ref.ref.join("-")}.json`);
      if (!fs.existsSync(/* turbopackIgnore: true */ file)) continue;
      const chapter = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8")) as ShastraChapter;
      // The citation the reader puts before a passage's number (see the chapter page).
      const own = chapter.cite ?? (chapter.ref.every((part) => /^\d+$/.test(part)) ? chapter.ref.join(".") : "");
      const cite = typeof own === "string" ? { bn: toBn(own), en: own } : own;
      const index = chapters.length;
      chapters.push({
        ref: chapter.ref,
        label: chapter.label,
        section: chapter.section,
        sectionId: section.id,
        cite,
        ...(chapter.within ? { within: chapter.within.id } : {}),
        ...(khila.has(section.id) ? { khila: true } : {}),
      });
      chapter.segments.forEach((segment, at) => {
        const number = numberOf(chapter, at);
        versions.forEach((version, v) => {
          const text = segment[version.id];
          if (!text) return;
          const folded = foldFor(version.fold, searchText(text)).trim();
          if (folded) lines.push(`${index}\t${at}\t${v}\t${number}\t${folded}`);
        });
      });
    }
  }
  return { meta: { slug, title: work.title, chapters, versions }, lines };
}
