/**
 * Reads the works in content/shastra, which `npm run shastra` writes. Server only. The live site reads the chapters
 * packed (content-packed, written by `npm run build`; see packed.ts), since only those are sent to its functions;
 * `npm run dev` reads them plain, as just built.
 */
import fs from "node:fs";
import path from "node:path";
import { PACKED_DIR, readPacked, runtimePath } from "./packed.ts";
import type { ShastraChapter, ShastraChapterRef, ShastraWork } from "./types";

// Out of sight of the build's tracing (see runtimePath): next.config.ts sends the work.json files and the packed
// chapters to the functions that read them, and the plain chapters to none.
const DIR = runtimePath("content", "shastra");

export function getWorks(): ShastraWork[] {
  if (!fs.existsSync(DIR)) return [];
  return fs
    .readdirSync(DIR)
    .filter((slug) => fs.existsSync(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ DIR, slug, "work.json")))
    .map((slug) => JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ DIR, slug, "work.json"), "utf8")) as ShastraWork)
    .filter((work) => !work.unlisted)
    .sort((a, b) => a.period - b.period); // in the order they were written
}

export function getWork(slug: string): ShastraWork | null {
  return getWorks().find((work) => work.slug === slug) ?? null;
}

/** Every chapter of a work, in reading order. */
export function chapterRefs(work: ShastraWork): ShastraChapterRef[] {
  return work.sections.flatMap((section) => section.chapters);
}

export function getChapter(work: ShastraWork, ref: string[]): ShastraChapter | null {
  if (!chapterRefs(work).some((chapter) => chapter.ref.join("/") === ref.join("/"))) return null;
  const name = `${ref.join("-")}.json`;
  const file = path.join(/* turbopackIgnore: true */ DIR, work.slug, "chapters", name);
  const text = (process.env.NODE_ENV === "production" ? readPacked(path.join(/* turbopackIgnore: true */ PACKED_DIR, work.slug, `${name}.br`)) : null) ?? (fs.existsSync(/* turbopackIgnore: true */ file) ? fs.readFileSync(/* turbopackIgnore: true */ file, "utf8") : null);
  return text === null ? null : (JSON.parse(text) as ShastraChapter);
}

/** The chapters before and after one, for stepping through the work. */
export function neighbours(work: ShastraWork, ref: string[]): { previous?: ShastraChapterRef; next?: ShastraChapterRef } {
  const all = chapterRefs(work);
  const at = all.findIndex((chapter) => chapter.ref.join("/") === ref.join("/"));
  return { previous: at > 0 ? all[at - 1] : undefined, next: at >= 0 && at < all.length - 1 ? all[at + 1] : undefined };
}

export const chapterHref = (work: ShastraWork, ref: string[]) => `/shastra/${work.slug}/${ref.join("/")}`;

const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";
const named = new WeakMap<ShastraWork, Map<string, { bn: string; en: string }>>();
/**
 * A chapter's name for going to it (the jump menu, previous and next): its name in the contents, and where that
 * name isn't its own in its part (the Caryāpada's songs, named by their poets: twelve are Kāhnupāda's), its number
 * before it, as the contents list shows it (১০ · কাহ্নুপাদ).
 */
export function chapterNavLabel(work: ShastraWork, chapter: ShastraChapterRef): { bn: string; en: string } {
  let names = named.get(work);
  if (!names) {
    names = new Map();
    for (const section of work.sections) {
      const counts = new Map<string, number>();
      for (const each of section.chapters) counts.set(each.label.bn, (counts.get(each.label.bn) ?? 0) + 1);
      // Where any name repeats, every numbered chapter of the section is numbered, so the menu reads as one list
      // (the Caryāpada's songs, named by poet: ১ · লুইপাদ as well as ৯ · কাহ্নুপাদ); not one whose name already has its number.
      const repeats = [...counts.values()].some((count) => count > 1);
      for (const each of section.chapters) {
        const bn = String(each.number).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)]);
        const has = (text: string, number: string) => new RegExp(`(^|[^0-9০-৯])${number}([^0-9০-৯]|$)`).test(text);
        const numbered = repeats && each.number !== undefined && !has(each.label.bn, bn) && !has(each.label.en, String(each.number));
        names.set(each.ref.join("/"), numbered ? { bn: `${bn} · ${each.label.bn}`, en: `${each.number} · ${each.label.en}` } : each.label);
      }
    }
    named.set(work, names);
  }
  return names.get(chapter.ref.join("/")) ?? chapter.label;
}
