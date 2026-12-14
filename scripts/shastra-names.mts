/**
 * প্রত্নশাস্ত্র's names, to edit by hand: data/shastra-names/<work>.json holds each work's titles, its sections' and
 * its named chapters' names, in Bengali, English and the original's script where it has one. Run after the
 * texts are built (`npm run shastra` runs it): it adds the names of anything new to the files, keeping every
 * name already there as it is, then writes the files' names into content/shastra, so an edit shows on the next
 * run without rebuilding the texts. A chapter whose name is only a word and its number (অধ্যায় ২৩, Chapter 23)
 * (or any name ending in its number) isn't listed, unless it has a name in the original's script.
 */
import fs from "node:fs";
import path from "node:path";
import type { Bilingual, ShastraChapter, ShastraWork } from "../src/lib/shastra/types.ts";

const ROOT = process.cwd();
const CONTENT = path.join(ROOT, "content", "shastra");
const NAMES = path.join(ROOT, "data", "shastra-names");

interface Name {
  bn: string;
  en: string;
  /** The name in the original's script, where there is one. */
  original?: string;
}
interface WorkNames {
  title: Name;
  originalTitles: Array<{ text: string; bn: string; en: string }>;
  sections: Record<string, Name>;
  chapters: Record<string, Name>;
}

// A name and a number (সূক্ত ১, লেবীয় পুস্তক ১, Khila 5.22): the number's what tells it apart, and the name is its
// section's or a word for a chapter, both listed elsewhere.
const formulaic = (label: Bilingual) => /[০-৯0-9]$/u.test(label.bn) && /\d$/.test(label.en);
const read = <T,>(file: string): T => JSON.parse(fs.readFileSync(file, "utf8")) as T;
const write = (file: string, value: unknown, pretty = false) => fs.writeFileSync(file, (pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value)) + "\n");

fs.mkdirSync(NAMES, { recursive: true });
let added = 0;
let changed = 0;
for (const slug of fs.readdirSync(CONTENT).filter((name) => fs.existsSync(path.join(CONTENT, name, "work.json")))) {
  const work = read<ShastraWork>(path.join(CONTENT, slug, "work.json"));
  // The names as built.
  const built: WorkNames = {
    title: { ...work.title },
    originalTitles: work.originalTitles.map((title) => ({ text: title.text, bn: title.label.bn, en: title.label.en })),
    sections: Object.fromEntries(work.sections.map((section) => [section.id, { ...section.title, ...(section.original ? { original: section.original.text } : {}) }])),
    chapters: Object.fromEntries(
      work.sections.flatMap((section) =>
        section.chapters
          .filter((chapter) => chapter.original || !formulaic(chapter.label))
          .map((chapter) => [chapter.ref.join("/"), { ...chapter.label, ...(chapter.original ? { original: chapter.original.text } : {}) }])
      )
    ),
  };
  // The file's names win; anything new is added.
  const file = path.join(NAMES, `${slug}.json`);
  const saved: Partial<WorkNames> = fs.existsSync(file) ? read<WorkNames>(file) : {};
  const names: WorkNames = {
    title: saved.title ?? built.title,
    originalTitles: saved.originalTitles?.length === built.originalTitles.length ? saved.originalTitles : built.originalTitles,
    sections: { ...built.sections, ...saved.sections },
    chapters: { ...built.chapters, ...saved.chapters },
  };
  added += Object.keys(names.sections).length + Object.keys(names.chapters).length - Object.keys(saved.sections ?? {}).length - Object.keys(saved.chapters ?? {}).length;
  write(file, names, true);

  // The names into the built work and its chapters.
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const before = JSON.stringify(work);
  work.title = { bn: names.title.bn, en: names.title.en };
  work.originalTitles = work.originalTitles.map((title, i) => ({ ...title, text: names.originalTitles[i]?.text ?? title.text, label: { bn: names.originalTitles[i]?.bn ?? title.label.bn, en: names.originalTitles[i]?.en ?? title.label.en } }));
  for (const section of work.sections) {
    const name = names.sections[section.id];
    if (name) {
      section.title = { bn: name.bn, en: name.en };
      if (section.original && name.original) section.original = { ...section.original, text: name.original };
    }
    for (const ref of section.chapters) {
      const key = ref.ref.join("/");
      const chapterName = names.chapters[key];
      const chapterFile = path.join(CONTENT, slug, "chapters", `${ref.ref.join("-")}.json`);
      if (!chapterName && !name) continue;
      // The contents' name before this run, which a page's own heading may carry after a prefix of its own.
      const was = { ...ref.label };
      if (chapterName) {
        ref.label = { bn: chapterName.bn, en: chapterName.en };
        if (ref.original && chapterName.original) ref.original = { ...ref.original, text: chapterName.original };
      }
      if (!fs.existsSync(chapterFile)) continue;
      const chapter = read<ShastraChapter>(chapterFile);
      const next = { ...chapter };
      if (chapterName) {
        // A page heading that is the contents' name after a prefix (চর্যা ২৩ · ভুসুকুপাদ, where the contents, which
        // number the songs themselves, say ভুসুকুপাদ) keeps its prefix; any other takes the name as it is.
        const prefixed = chapter.label.bn !== was.bn && chapter.label.bn.endsWith(was.bn) && chapter.label.en.endsWith(was.en);
        next.label = prefixed
          ? { bn: chapter.label.bn.slice(0, chapter.label.bn.length - was.bn.length) + chapterName.bn, en: chapter.label.en.slice(0, chapter.label.en.length - was.en.length) + chapterName.en }
          : { bn: chapterName.bn, en: chapterName.en };
        if (next.heading && chapterName.original && ref.original) next.heading = { ...next.heading, text: chapterName.original };
      }
      if (name) next.section = { bn: name.bn, en: name.en };
      if (!same(next, chapter)) {
        write(chapterFile, next);
        changed++;
      }
    }
  }
  if (JSON.stringify(work) !== before) {
    write(path.join(CONTENT, slug, "work.json"), work);
    changed++;
  }
}
console.log(`shastra names: ${added} new names listed in data/shastra-names, ${changed} built files updated`);
