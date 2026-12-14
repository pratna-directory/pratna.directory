/**
 * The homepage's verse and character of the day are picked from short lists, kept in data/today so the homepage
 * needn't read whole chapters or the Unicode tables as it's drawn: `node scripts/build-today.mts` writes them, from
 * the built texts in content/shastra and the Unicode pages in public/unicode. Run it again after either changes,
 * or to change the lists below.
 */
import fs from "node:fs";
import path from "node:path";
import { iastToDeva } from "../src/lib/shastra/iast.ts";
import { devaToBeng } from "../src/lib/shastra/indic.ts";

interface Bilingual {
  bn: string;
  en: string;
}

/**
 * A verse: where it is (the work, the chapter's address, the segment's place), which version is the original and
 * which are its translations, and how it's cited. `lines` keeps only the first lines of a long segment; `skip`
 * drops a translation's first lines (the Dhammapada's Bengali opens with the homage).
 */
interface VerseSpec {
  work: string;
  ref: string[];
  segment: number;
  original: string;
  /** Sanskrit or Pali, stored in Devanagari or romanised, shown in Bengali script as the reader shows it. */
  indic?: "deva" | "iast";
  bn?: { id: string; skip?: number; sentences?: number };
  en?: { id: string; lines?: number; sentences?: number };
  lines?: number;
  sentences?: number;
  cite: Bilingual;
}

const VERSES: VerseSpec[] = [
  { work: "caryapada", ref: ["1"], segment: 0, original: "cp", bn: { id: "bn-gomes" }, cite: { bn: "চর্যাপদ ১, লুইপাদ", en: "Caryāpada 1, Luipāda" } },
  { work: "rigveda", ref: ["1", "1"], segment: 0, original: "sa", indic: "deva", cite: { bn: "ঋগ্বেদ ১.১.১", en: "Ṛgveda 1.1.1" } },
  { work: "tirukkural", ref: ["1"], segment: 0, original: "ta", en: { id: "en" }, cite: { bn: "তিরুক্কুরল় ১", en: "Tirukkuṟaḷ 1" } },
  { work: "tanakh", ref: ["gen-1"], segment: 0, original: "he", en: { id: "en-1917" }, cite: { bn: "আদিপুস্তক ১:১", en: "Genesis 1:1" } },
  { work: "mahabharata", ref: ["6", "24"], segment: 51, original: "sa", indic: "deva", cite: { bn: "ভগবদ্গীতা ২.৪৭", en: "Bhagavad Gītā 2.47" } },
  { work: "analects", ref: ["1"], segment: 0, original: "lzh", en: { id: "en-lyall" }, cite: { bn: "লুনইউ ১.১", en: "Analects 1.1" } },
  { work: "tipitaka", ref: ["dhp-1-20"], segment: 1, original: "pi", indic: "iast", bn: { id: "bn", skip: 1, sentences: 1 }, cite: { bn: "ধম্মপদ ১", en: "Dhammapada 1" } },
  { work: "new-testament", ref: ["john-1"], segment: 0, original: "grc", en: { id: "en-nrsvue" }, cite: { bn: "যোহন ১:১", en: "John 1:1" } },
  { work: "mulamadhyamakakarika", ref: ["24"], segment: 17, original: "sa", indic: "deva", cite: { bn: "মূলমধ্যমককারিকা ২৪.১৮", en: "Mūlamadhyamakakārikā 24.18" } },
  { work: "quran", ref: ["1"], segment: 0, original: "ar", en: { id: "en-pickthall" }, cite: { bn: "কুরআন ১:১", en: "Quran 1:1" } },
  { work: "guru-granth-sahib", ref: ["1"], segment: 0, original: "pa", en: { id: "en" }, cite: { bn: "গুরু গ্রন্থ সাহিব ১", en: "Guru Granth Sahib 1" } },
  { work: "daodejing", ref: ["1"], segment: 0, original: "lzh", sentences: 2, en: { id: "en", sentences: 2 }, cite: { bn: "দাও দে জিং ১", en: "Daodejing 1" } },
  { work: "rigveda", ref: ["3", "62"], segment: 9, original: "sa", indic: "deva", cite: { bn: "ঋগ্বেদ ৩.৬২.১০", en: "Ṛgveda 3.62.10" } },
  { work: "enuma-elish", ref: ["1"], segment: 0, original: "akk", en: { id: "en" }, cite: { bn: "এনুমা এলিশ ১.১", en: "Enūma eliš 1.1" } },
];

/** A character, with its script's name in Bengali; its Unicode name and script come from the Unicode pages. */
const CHARACTERS: Array<{ cp: number; script: Bilingual }> = [
  { cp: 0x0985, script: { bn: "বাংলা", en: "Bengali" } },
  { cp: 0x53e4, script: { bn: "হান", en: "Han" } },
  { cp: 0x11005, script: { bn: "ব্রাহ্মী", en: "Brahmi" } },
  { cp: 0x1202d, script: { bn: "কীলক", en: "Cuneiform" } },
  { cp: 0x05d0, script: { bn: "হিব্রু", en: "Hebrew" } },
  { cp: 0x0950, script: { bn: "দেবনাগরী", en: "Devanagari" } },
  { cp: 0x0bb4, script: { bn: "তামিল", en: "Tamil" } },
  { cp: 0x10a00, script: { bn: "খরোষ্ঠী", en: "Kharoshthi" } },
  { cp: 0x0639, script: { bn: "আরবি", en: "Arabic" } },
  { cp: 0x0f00, script: { bn: "তিব্বতি", en: "Tibetan" } },
  { cp: 0x03a9, script: { bn: "গ্রিক", en: "Greek" } },
  { cp: 0x11103, script: { bn: "চাকমা", en: "Chakma" } },
  { cp: 0x0a74, script: { bn: "গুরুমুখী", en: "Gurmukhi" } },
  { cp: 0xa800, script: { bn: "সিলেটি নাগরী", en: "Syloti Nagri" } },
  { cp: 0x10b00, script: { bn: "আবেস্তা", en: "Avestan" } },
  { cp: 0x1c5a, script: { bn: "অলচিকি", en: "Ol Chiki" } },
  { cp: 0x09f3, script: { bn: "বাংলা", en: "Bengali" } },
  { cp: 0x16a0, script: { bn: "রুনিক", en: "Runic" } },
];

const SHASTRA = path.join("content", "shastra");
const UNICODE = path.join("public", "unicode", "pages");
const OUT = path.join("data", "today");

/** The markup kept as plain lines: notes (<sup>…</sup>, and footnotes set after a break in <i>) dropped. */
function plain(html: string): string {
  return html
    .replace(/<br><i><sup>[\s\S]*$/, "")
    .replace(/<sup>[\s\S]*?<\/sup>/g, "")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

const firstLines = (text: string, lines?: number, skip = 0) => text.split("\n").slice(skip, lines === undefined ? undefined : skip + lines).join("\n");
/** The first sentences, ending at a full stop (। in Bengali, 。 in Chinese). Numbering such as "1. " at the start goes. */
function firstSentences(text: string, count?: number): string {
  if (!count) return text;
  const body = text.replace(/^\d+\.\s*/, "");
  const sentences = body.match(/[^。।.]+[。।.]/g) ?? [body];
  return sentences.slice(0, count).join(body.includes("。") ? "" : " ").trim();
}

const verses = VERSES.map((spec) => {
  const work = JSON.parse(fs.readFileSync(path.join(SHASTRA, spec.work, "work.json"), "utf8"));
  const chapter = JSON.parse(fs.readFileSync(path.join(SHASTRA, spec.work, "chapters", `${spec.ref.join("-")}.json`), "utf8"));
  const segment = chapter.segments[spec.segment];
  const version = work.versions.find((each: { id: string }) => each.id === spec.original);
  if (!segment?.[spec.original] || !version) throw new Error(`${spec.work} ${spec.ref.join("/")}: no ${spec.original} at ${spec.segment}`);
  let original = firstSentences(firstLines(plain(segment[spec.original]), spec.lines), spec.sentences);
  // Line by line, so the lines stay; the Pali's full stop is a daṇḍa in Bengali script.
  if (spec.indic === "iast") original = original.split("\n").map((line) => iastToDeva(line.toLowerCase()).replace(/\.$/, "।")).join("\n");
  if (spec.indic) original = devaToBeng(original);
  const number = chapter.numbers?.[spec.segment] ?? String(spec.segment + 1);
  const translation = (each: { id: string; skip?: number; lines?: number; sentences?: number } | undefined) => {
    if (!each) return undefined;
    if (!segment[each.id]) throw new Error(`${spec.work}: no ${each.id}`);
    return firstSentences(firstLines(plain(segment[each.id]), each.lines, each.skip), each.sentences);
  };
  return {
    work: work.title,
    cite: spec.cite,
    href: `/shastra/${spec.work}/${spec.ref.join("/")}#p${number}`,
    // In Bengali script once shown as the reader shows it, so the font is Bengali's.
    original: { text: original, lang: spec.indic === "iast" ? "pi" : spec.indic ? "sa" : version.lang, script: spec.indic ? "Beng" : version.script, dir: version.direction },
    ...(spec.bn && { bn: translation(spec.bn) }),
    ...(spec.en && { en: translation(spec.en) }),
  };
});

const pages = new Map<number, { defaults: Record<string, string>; chars: Record<string, Record<string, string>> }>();
const characters = CHARACTERS.map(({ cp, script }) => {
  const page = cp >> 8;
  if (!pages.has(page)) pages.set(page, JSON.parse(fs.readFileSync(path.join(UNICODE, `${page.toString(16).toUpperCase().padStart(4, "0")}.json`), "utf8")));
  const { defaults, chars } = pages.get(page)!;
  const record = chars[String(cp & 0xff)];
  if (!record) throw new Error(`U+${cp.toString(16)}: not in the Unicode pages`);
  const name = record.n ?? `CJK UNIFIED IDEOGRAPH-${cp.toString(16).toUpperCase()}`;
  return { cp, char: String.fromCodePoint(cp), name, unicodeScript: record.s ?? defaults.s, script };
});

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "verses.json"), `${JSON.stringify(verses, null, 2)}\n`);
fs.writeFileSync(path.join(OUT, "characters.json"), `${JSON.stringify(characters, null, 2)}\n`);
console.log(`data/today: ${verses.length} verses, ${characters.length} characters`);
