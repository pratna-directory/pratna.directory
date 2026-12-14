/**
 * Builds content/shastra from the sources in assets/books, for প্রত্নশাস্ত্র. Run with `npm run shastra` after
 * changing a source. The sources stay where they are; the site reads only what this writes.
 *
 * The Guide for the Perplexed: three Sefaria exports (the Judeo-Arabic original, Ibn Tibbon's Hebrew and
 * Friedländer's English), each Part › Chapter › paragraph. They line up paragraph by paragraph; the English
 * only lacks the closing line of each Part, which becomes a segment with no English.
 */
import { QURAN_NAMES_BN, quranNameEn } from "../src/lib/shastra/quran-names.ts";
import { robinsonToGreek } from "../src/lib/shastra/robinson-greek.ts";
import fs from "node:fs";
import path from "node:path";
import { iastToDeva, romanToDeva } from "../src/lib/shastra/iast.ts";
import { devaToBeng, withVaMode } from "../src/lib/shastra/indic.ts";
import { cleanMarkup } from "../src/lib/shastra/markup.ts";
import { tamilTo } from "../src/lib/shastra/translit.ts";
import { PTS_BOOKS, alignBook, readPts, textOfRows } from "./tipitaka-pts.mts";
import { SC_BOOKS, readScBook } from "./suttacentral.mts";
import { alignBengaliBook, bengaliJataka, bengaliPatimokkha, paliWordsOf, withoutPaliLines, withoutQuotedPali } from "./tipitaka-bn.mts";
import { loadCuneify } from "./cuneify.mts";
import { type Bab, type SunnahItem, arabicWords, addMissing, fillIhadisArabic, fillIhadisGaps, ihadisArabic, readHadithJson, ihadisNumbers, readIhadisKitabs, hadithArabic, hadithBengali, hadithEnglish, plainTitle, readApiBook, readSunnahBook, readThaqalayn, ihadisBengali, sunnahBabs, thaqalaynChapters, within } from "./hadith.mts";
import { mergeEditions, readGretil, type EditionRow } from "./nagarjuna.mts";
import { atindraLines, coupletsOf, placeGlosses, readAtindra, readGomes, readNandy, readParikrama, readSong, readTengyur, translationCouplets, type AtindraSong, type ParikramaSong, type TranslatedSong } from "./caryapada.mts";
import { aksharamukha } from "../src/lib/shastra/aksharamukha.ts";
import { SEPTUAGINT_BOOKS, hebrewChapters, placeByNumber, readBrenton, readRahlfs, readSwete, wordRecall } from "./septuagint.mts";
import { readUsfm, readZText, swordBooks, withNotes } from "./usfm.mts";
import { readFeature, readSlots, readTypes } from "./textfabric.mts";
import { hebrewToSamaritan } from "../src/lib/shastra/gimeltra.ts";
import { placeEnglish, readCab, readEnglish, readTitus as readGeldner, type GeldnerChapter } from "./avesta.mts";
import { avestanScript } from "../src/lib/shastra/avestan.ts";
import { leggeFourBook, leggeLiji, leggePoems, leggeShu, leggeYi, uvaAnnals } from "./confucian-classics.mts";
import { NOTES, NOTE_MARK, alignByLikeness, alignRows, alongside, forkeYangZhu, gilesAnalects, gilesLiezi, gilesZhuangzi, jenningsAnalects, lieziNames, lyallAnalects, ollMengzi, placeByLikeness } from "./chinese-translations.mts";
import type { Bilingual, SegmentKind, ShastraChapter, ShastraChapterRef, ShastraInner, ShastraShelf, ShastraSection, ShastraSegment, ShastraVersion, ShastraWork } from "../src/lib/shastra/types.ts";

const ROOT = process.cwd();
// Outside data/, which the server functions bundle: these texts are read only while building static pages.
const OUT = path.join(ROOT, "content", "shastra");
/**
 * The works to build: all of them with no arguments, or only those named (`npm run shastra -- daodejing`), which
 * leaves the rest as they are. Built afresh in full, so a work that was dropped or moved (as the khila into their
 * works) leaves nothing behind.
 */
const ONLY = process.argv.slice(2);
const want = (slug: string) => ONLY.length === 0 || ONLY.includes(slug);
// A full build starts afresh, but keeps the Talmuds and Gilgameš where their sources (not in the repository) aren't here.
if (ONLY.length === 0 && fs.existsSync(OUT)) {
  const keep = [
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Jewish Canon", "Talmud")) ? [] : ["bavli", "yerushalmi"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Gilgamesh")) ? [] : ["gilgamesh-sb", "gilgamesh-ob", "gilgamesh-mb", "gilgamesh-na", "bilgames"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Enuma Elish")) ? [] : ["enuma-elish"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Nagarjuna")) ? [] : ["mulamadhyamakakarika", "vigrahavyavartani", "ratnavali", "suhrllekha", "yuktisastika", "sunyatasaptati"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Mesopotamian Wisdom")) ? [] : ["babylonian-theodicy", "dialogue-of-pessimism", "man-and-his-god"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Caryapada")) ? [] : ["caryapada"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Avesta")) ? [] : ["avesta-yasna", "avesta-visperad", "avesta-videvdad", "avesta-yashts", "avesta-khorda", "avesta-fragments"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Classical Persian")) ? [] : ["shahnameh", "divan-hafez", "rubaiyat-khayyam", "rumi", "saadi", "haft-awrang", "naser-khosrow", "rudaki"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Dead Sea Scrolls")) ? [] : ["dead-sea-scrolls"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Zohar")) ? [] : ["zohar", "zohar-chadash", "tikkunei-zohar"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Qiraat")) ? [] : ["quran"]),
    ...(fs.existsSync(path.join(ROOT, "assets", "books", "Hadith")) ? [] : ["muwatta", "bukhari", "muslim", "ibn-majah", "abu-dawud", "tirmidhi", "nasai", "nawawi-40", "al-kafi", "man-la-yahduruhu-al-faqih", "tahdhib-al-ahkam", "al-istibsar", "darimi", "al-adab-al-mufrad", "shamail-muhammadiyya", "riyad-as-salihin", "mishkat-al-masabih", "bulugh-al-maram", "musnad-ahmad", "nahj-al-balagha"]),
  ];
  for (const entry of fs.readdirSync(OUT)) if (!keep.includes(entry)) fs.rmSync(path.join(OUT, entry), { recursive: true, force: true });
}
const bnDigits = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

type SefariaText = Record<string, unknown>;
const readSefaria = (file: string) => JSON.parse(fs.readFileSync(file, "utf8")) as { text: SefariaText };

function writeJson(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value) + "\n");
}

function buildGuide() {
  const slug = "guide-for-the-perplexed";
  const dir = path.join(ROOT, "assets", "books", "The Guide for the Perplexed");
  const sources: Array<[ShastraVersion, string]> = [
    [
      {
        id: "jrb",
        lang: "jrb",
        script: "Hebr",
        direction: "rtl",
        label: { bn: "জুডিও-আরবি", en: "Judeo-Arabic" },
        edition: { bn: "মূল পাঠ, প্যারিস সংস্করণ, ১৮৫৬", en: "The original, Paris edition, 1856" },
        source: "https://www.nli.org.il/he/books/NNL_ALEPH001771769/NLI",
        license: { bn: "লাইসেন্স অজানা", en: "Licence unknown" },
        original: true,
      },
      "Guide for the Perplexed - Original Judeo-Arabic - Paris 1856.json",
    ],
    [
      {
        id: "he",
        lang: "he",
        script: "Hebr",
        direction: "rtl",
        label: { bn: "হিব্রু", en: "Hebrew" },
        edition: { bn: "শমুয়েল ইবন তিব্বোনের অনুবাদ", en: "Samuel ibn Tibbon's translation" },
        source: "http://mobile.tora.ws/",
        license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
      },
      "Guide for the Perplexed - Hebrew - Ibn Tibon.json",
    ],
    [
      {
        id: "en",
        lang: "en",
        script: "Latn",
        direction: "ltr",
        label: { bn: "ইংরেজি", en: "English" },
        edition: { bn: "এম. ফ্রিডল্যান্ডারের অনুবাদ, ১৯০৩", en: "M. Friedländer's translation, 1903" },
        source: "http://www.sacred-texts.com/jud/gfp/",
        license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
      },
      "Guide for the Perplexed - English - Friedlander 1903.json",
    ],
  ];
  const texts = sources.map(([version, file]) => [version.id, readSefaria(path.join(dir, file)).text] as const);

  const chapters: ShastraChapter[] = [];
  /** Segments from each version's list of paragraphs, aligned by position; an empty paragraph counts as missing. */
  const align = (pick: (text: SefariaText) => unknown): ShastraSegment[] => {
    const lists = texts.map(([id, text]) => [id, (pick(text) as string[] | undefined) ?? []] as const);
    const length = Math.max(...lists.map(([, list]) => list.length));
    return Array.from({ length }, (_, index) => {
      const segment: ShastraSegment = {};
      for (const [id, list] of lists) {
        const clean = list[index] ? cleanMarkup(list[index]) : "";
        if (clean) segment[id] = clean;
      }
      return segment;
    }).filter((segment) => Object.keys(segment).length > 0);
  };
  const add = (ref: string[], label: ShastraChapter["label"], section: ShastraChapter["section"], segments: ShastraSegment[], number?: number) => {
    chapters.push({ ref, label, section, segments });
    return { ref, label, segments: segments.length, ...(number ? { number } : {}) } satisfies ShastraChapterRef;
  };

  const front: Array<[string, string, ShastraChapter["label"]]> = [
    ["letter", "Letter to R Joseph son of Judah", { bn: "শিষ্য ইউসুফ ইবনে ইয়াহুদার প্রতি পত্র", en: "Letter to Joseph son of Judah" }],
    ["prefatory", "Prefatory Remarks", { bn: "মুখবন্ধ", en: "Prefatory remarks" }],
  ];
  const frontTitle = { bn: "সূচনা", en: "Opening" };
  const sections: ShastraSection[] = [
    { id: "front", title: frontTitle, chapters: front.map(([id, key, label]) => add([id], label, frontTitle, align((text) => text[key]))) },
  ];
  for (const part of [1, 2, 3]) {
    const key = `Part ${part}`;
    const title = { bn: `খণ্ড ${bnDigits(part)}`, en: `Part ${part}` };
    const refs: ShastraChapterRef[] = [add([String(part), "intro"], { bn: "ভূমিকা", en: "Introduction" }, title, align((text) => (text[key] as SefariaText).Introduction))];
    const count = Math.max(...texts.map(([, text]) => ((text[key] as SefariaText)[""] as unknown[]).length));
    for (let chapter = 1; chapter <= count; chapter++) {
      refs.push(
        add(
          [String(part), String(chapter)],
          { bn: `অধ্যায় ${bnDigits(chapter)}`, en: `Chapter ${chapter}` },
          title,
          align((text) => ((text[key] as SefariaText)[""] as unknown[][])[chapter - 1]),
          chapter
        )
      );
    }
    sections.push({ id: String(part), title, chapters: refs });
  }

  const work: ShastraWork = {
    slug,
    title: { bn: "দালালাতুল হায়িরীন", en: "The Guide for the Perplexed" },
    originalTitles: [
      { text: "דלאלהֵ אלחאירין", lang: "jrb", script: "Hebr", label: { bn: "জুডিও-আরবি", en: "Judeo-Arabic" } },
      { text: "دلالة الحائرين", lang: "ar", script: "Arab", label: { bn: "আরবি হরফে", en: "In Arabic script" } },
      { text: "מורה נבוכים", lang: "he", script: "Hebr", label: { bn: "হিব্রু অনুবাদে", en: "In Hebrew translation" } },
    ],
    author: { bn: "মূসা ইবনে মাইমুন (রাম্বাম)", en: "Moses Maimonides (Rambam)" },
    date: { bn: "আনুমানিক ১১৯০ খ্রিস্টাব্দ", en: "ca. 1190 CE" },
    period: 1190,
    about: {
      bn: "মাইমুনের (মাইমোনিডিস) দর্শনের বই। মিশরের ফুসতাতে বসে আরবি ভাষায়, হিব্রু হরফে লেখা, এক শিষ্যকে লেখা চিঠির আকারে। বিষয়: তাওরাতের কথা আর অ্যারিস্টটলের দর্শন কীভাবে একসঙ্গে বোঝা যায়। ১২০৪ সালে শমুয়েল ইবন তিব্বোন এটা হিব্রুতে অনুবাদ করেন, আর সেই অনুবাদের নাম মোরে নেভুখিমেই বইটা সবচেয়ে বেশি পরিচিত।",
      en: "Maimonides' philosophical work, written in Fustat in Arabic, in Hebrew letters, as a letter to a pupil: how the words of the Torah and Aristotle's philosophy can be understood together. Samuel ibn Tibbon translated it into Hebrew in 1204, and it is best known by that translation's name, Moreh Nevukhim.",
    },
    segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
    versions: sources.map(([version]) => version),
    sections,
  };

  fs.rmSync(path.join(OUT, slug), { recursive: true, force: true });
  writeJson(path.join(OUT, slug, "work.json"), work);
  for (const chapter of chapters) writeJson(path.join(OUT, slug, "chapters", `${chapter.ref.join("-")}.json`), chapter);
  const missing = chapters.flatMap((chapter) =>
    chapter.segments.flatMap((segment, index) => {
      const lacking = work.versions.filter((version) => !segment[version.id]).map((version) => version.id);
      return lacking.length ? [`${chapter.ref.join(".")}:${index + 1} lacks ${lacking.join(", ")}`] : [];
    })
  );
  console.log(`${slug}: ${chapters.length} chapters, ${chapters.reduce((sum, chapter) => sum + chapter.segments.length, 0)} segments`);
  if (missing.length) console.log(`  segments missing a version:\n  ${missing.join("\n  ")}`);
}

/**
 * The Sanskrit epics: John D. Smith's electronic texts of the Critical Editions, one file per book. Every line
 * starts with its number: book, chapter and verse, then the quarter-verse (pāda) the line begins with. A lowercase
 * letter is a line of verse, a capital a line of prose, and a space a speaker's line such as जनमेजय उवाच. In
 * longer metres a semicolon divides the two pādas of a line.
 *
 * Each verse becomes one segment, its lines joined with breaks and closed with dandas, as printed editions set
 * them; prose lines of one number are joined into one passage; a speaker's line is a segment of its own.
 */
interface EpicSource {
  slug: string;
  dir: string;
  files: RegExp;
  bookDigits: number;
  books: Array<[bn: string, en: string]>;
  chapterName: [bn: string, en: string];
  version: ShastraVersion;
  work: Omit<ShastraWork, "slug" | "versions" | "sections" | "segmentName">;
  /** Corrections to the source, each with why. */
  fixes?: Array<[from: RegExp, to: string]>;
  /** Texts of their own inside the epic: a book's chapters from and to, and each chapter's name there. */
  inner?: Array<Omit<ShastraInner, "from" | "to"> & { book: number; from: number; to: number; names: Bilingual[] }>;
}

function buildEpic(source: EpicSource) {
  const line = new RegExp(`^(\\d{${source.bookDigits}})(\\d{3})(\\d{3})(.)\\s?(.*)$`);
  const files = fs.readdirSync(source.dir).filter((file) => source.files.test(file)).sort();
  const chapters = new Map<string, ShastraChapter>();
  const sections: ShastraSection[] = [];

  for (const file of files) {
    let current: { key: string; kind: "verse" | "prose"; lines: string[] } | null = null;
    let chapter: ShastraChapter | null = null;
    const close = () => {
      if (!current || !chapter) return;
      const text =
        current.kind === "verse"
          ? current.lines.map((text, index, all) => `${text}\u00a0${index === all.length - 1 ? "॥" : "।"}`).join("<br>")
          : `${current.lines.join(" ")}\u00a0॥`;
      chapter.segments.push({ sa: text });
      chapter.numbers!.push(String(Number(current.key)));
      chapter.kinds!.push(current.kind);
      current = null;
    };
    for (const raw of fs.readFileSync(path.join(source.dir, file), "utf8").split(/\r?\n/)) {
      if (!raw.trim() || raw.startsWith("%")) continue;
      const match = raw.match(line);
      if (!match) throw new Error(`${file}: unexpected line ${raw.slice(0, 40)}`);
      const [, book, chapterNumber, verse, mark] = match;
      let text = match[5].trim().replace(/\s*;\s*/g, " ");
      for (const [from, to] of source.fixes ?? []) text = text.replace(from, to);
      const bookIndex = Number(book);
      const id = `${bookIndex}-${Number(chapterNumber)}`;
      if (!chapter || chapter.ref.join("-") !== id) {
        close();
        const section = source.books[bookIndex - 1];
        if (!section) throw new Error(`${file}: no name for book ${bookIndex}`);
        chapter = {
          ref: [String(bookIndex), String(Number(chapterNumber))],
          label: { bn: `${source.chapterName[0]} ${bnDigits(Number(chapterNumber))}`, en: `${source.chapterName[1]} ${Number(chapterNumber)}` },
          section: { bn: section[0], en: section[1] },
          segments: [],
          numbers: [],
          kinds: [],
        };
        chapters.set(id, chapter);
      }
      if (mark === " ") {
        close();
        chapter.segments.push({ sa: text });
        chapter.numbers!.push(null);
        chapter.kinds!.push("speaker");
        continue;
      }
      const kind = mark === mark.toUpperCase() ? "prose" : "verse";
      if (!current || current.key !== verse || current.kind !== kind) {
        close();
        current = { key: verse, kind, lines: [] };
      }
      current.lines.push(text);
    }
    close();
  }

  for (const inner of source.inner ?? []) {
    for (let number = inner.from; number <= inner.to; number++) {
      const chapter = chapters.get(`${inner.book}-${number}`);
      if (!chapter) throw new Error(`${inner.id}: no chapter ${inner.book}.${number}`);
      chapter.within = { id: inner.id, title: inner.title, number: number - inner.from + 1, name: inner.names[number - inner.from] };
    }
  }

  for (const chapter of chapters.values()) {
    const book = Number(chapter.ref[0]);
    let section = sections.find((each) => each.id === String(book));
    if (!section) {
      const [bn, en] = source.books[book - 1];
      section = { id: String(book), title: { bn, en }, chapters: [] };
      sections.push(section);
    }
    section.chapters.push({
      ref: chapter.ref,
      label: chapter.label,
      number: Number(chapter.ref[1]),
      segments: chapter.segments.length,
      ...(chapter.within ? { within: chapter.within } : {}),
    });
  }

  const work: ShastraWork = {
    slug: source.slug,
    ...source.work,
    segmentName: { bn: "শ্লোক", en: "Verse" },
    versions: [source.version],
    sections,
    ...(source.inner
      ? {
          inner: source.inner.map(({ id, title, about, book, from, to }) => ({ id, title, about, from: [String(book), String(from)], to: [String(book), String(to)] })),
        }
      : {}),
  };
  fs.rmSync(path.join(OUT, source.slug), { recursive: true, force: true });
  writeJson(path.join(OUT, source.slug, "work.json"), work);
  for (const chapter of chapters.values()) writeJson(path.join(OUT, source.slug, "chapters", `${chapter.ref.join("-")}.json`), chapter);
  const verses = [...chapters.values()].reduce((sum, chapter) => sum + chapter.kinds!.filter((kind) => kind !== "speaker").length, 0);
  console.log(`${source.slug}: ${sections.length} books, ${chapters.size} chapters, ${verses} verses and passages`);
}

const sanskrit = (edition: ShastraVersion["edition"], source: string, license: ShastraVersion["license"]): ShastraVersion => ({
  id: "sa",
  lang: "sa",
  script: "Deva",
  direction: "ltr",
  label: { bn: "সংস্কৃত", en: "Sanskrit" },
  edition,
  source,
  license,
  original: true,
  sanskrit: true,
});

if (ONLY.length === 0) buildGuide();

if (ONLY.length === 0) buildEpic({
  slug: "mahabharata",
  dir: path.join(ROOT, "assets", "books", "The Mahābhārata", "BORI Edition [Critical]", "txt"),
  files: /^MBh(0[1-9]|1[0-8])\.txt$/,
  bookDigits: 2,
  books: [
    ["আদিপর্ব", "Ādiparvan"],
    ["সভাপর্ব", "Sabhāparvan"],
    ["আরণ্যকপর্ব", "Āraṇyakaparvan"],
    ["বিরাটপর্ব", "Virāṭaparvan"],
    ["উদ্যোগপর্ব", "Udyogaparvan"],
    ["ভীষ্মপর্ব", "Bhīṣmaparvan"],
    ["দ্রোণপর্ব", "Droṇaparvan"],
    ["কর্ণপর্ব", "Karṇaparvan"],
    ["শল্যপর্ব", "Śalyaparvan"],
    ["সৌপ্তিকপর্ব", "Sauptikaparvan"],
    ["স্ত্রীপর্ব", "Strīparvan"],
    ["শান্তিপর্ব", "Śāntiparvan"],
    ["অনুশাসনপর্ব", "Anuśāsanaparvan"],
    ["আশ্বমেধিকপর্ব", "Āśvamedhikaparvan"],
    ["আশ্রমবাসিকপর্ব", "Āśramavāsikaparvan"],
    ["মৌসলপর্ব", "Mausalaparvan"],
    ["মহাপ্রস্থানিকপর্ব", "Mahāprasthānikaparvan"],
    ["স্বর্গারোহণপর্ব", "Svargārohaṇaparvan"],
  ],
  chapterName: ["অধ্যায়", "Chapter"],
  version: sanskrit(
    { bn: "ক্রিটিক্যাল এডিশন, ভাণ্ডারকর ওরিয়েন্টাল রিসার্চ ইনস্টিটিউট, পুনে, ১৯৩৩–৬৬", en: "Critical Edition, Bhandarkar Oriental Research Institute, Pune, 1933–66" },
    "https://bombay.indology.info/mahabharata/statement.html",
    { bn: "© ভাণ্ডারকর ওরিয়েন্টাল রিসার্চ ইনস্টিটিউট", en: "© Bhandarkar Oriental Research Institute" }
  ),
  // 7.68.4c has a Roman ṃ in the middle of Devanagari, a slip for the anusvara.
  fixes: [[/ṃ/g, "ं"]],
  inner: [
    {
      id: "gita",
      title: { bn: "শ্রীমদ্ভগৱদ্গীতা", en: "The Bhagavad Gītā" },
      about: {
        bn: "ভীষ্মপর্বের তেইশ থেকে চল্লিশ অধ্যায়: কুরুক্ষেত্রের যুদ্ধের আগে অর্জুনকে কৃষ্ণের উপদেশ, আঠারো অধ্যায়ে। অধ্যায়ের নামগুলো প্রচলিত পাঠের পুষ্পিকা থেকে; ক্রিটিক্যাল এডিশনে পুষ্পিকা নেই।",
        en: "Chapters 23 to 40 of the Bhīṣmaparvan: Kṛṣṇa's teaching to Arjuna before the battle of Kurukṣetra, in eighteen chapters. The chapter names come from the colophons of the received text; the Critical Edition has none.",
      },
      book: 6,
      from: 23,
      to: 40,
      names: [
        ["অর্জুনৱিষাদযোগ", "Arjunaviṣādayoga"],
        ["সাংখ্যযোগ", "Sāṃkhyayoga"],
        ["কর্মযোগ", "Karmayoga"],
        ["জ্ঞানকর্মসন্ন্যাসযোগ", "Jñānakarmasaṃnyāsayoga"],
        ["কর্মসন্ন্যাসযোগ", "Karmasaṃnyāsayoga"],
        ["ধ্যানযোগ", "Dhyānayoga"],
        ["জ্ঞানৱিজ্ঞানযোগ", "Jñānavijñānayoga"],
        ["অক্ষরব্রহ্মযোগ", "Akṣarabrahmayoga"],
        ["রাজৱিদ্যারাজগুহ্যযোগ", "Rājavidyārājaguhyayoga"],
        ["ৱিভূতিযোগ", "Vibhūtiyoga"],
        ["ৱিশ্বরূপদর্শনযোগ", "Viśvarūpadarśanayoga"],
        ["ভক্তিযোগ", "Bhaktiyoga"],
        ["ক্ষেত্রক্ষেত্রজ্ঞৱিভাগযোগ", "Kṣetrakṣetrajñavibhāgayoga"],
        ["গুণত্রয়ৱিভাগযোগ", "Guṇatrayavibhāgayoga"],
        ["পুরুষোত্তমযোগ", "Puruṣottamayoga"],
        ["দৈৱাসুরসম্পদ্ৱিভাগযোগ", "Daivāsurasampadvibhāgayoga"],
        ["শ্রদ্ধাত্রয়ৱিভাগযোগ", "Śraddhātrayavibhāgayoga"],
        ["মোক্ষসন্ন্যাসযোগ", "Mokṣasaṃnyāsayoga"],
      ].map(([bn, en]) => ({ bn, en })),
    },
  ],
  work: {
    // The Sanskrit title, in Bengali script, is the Bengali heading too: a Bengali form of it would only repeat it.
    title: { bn: "মহাভারতম্", en: "The Mahābhārata" },
    originalTitles: [{ text: "মহাভারতম্", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
    author: { bn: "ব্যাস, ঐতিহ্য অনুসারে", en: "Vyāsa, by tradition" },
    date: { bn: "আনুমানিক খ্রিস্টপূর্ব ৪০০ থেকে ৪০০ খ্রিস্টাব্দ, কয়েক শতক ধরে", en: "Composed over several centuries, ca. 400 BCE to 400 CE" },
    period: -400,
    about: {
      bn: "কুরু বংশের দুই শাখা, কৌরব আর পাণ্ডবদের যুদ্ধের মহাকাব্য। এর ভেতরে আছে ভগবদ্গীতা, অসংখ্য উপকাহিনি, আর ধর্ম, রাজনীতি ও মোক্ষ নিয়ে লম্বা উপদেশ। এখানকার পাঠ পুনের ভাণ্ডারকর ইনস্টিটিউটের ক্রিটিক্যাল এডিশন থেকে। মুনেও তোকুনাগা এটা কম্পিউটারে তোলেন, জন স্মিথ সংশোধন করেন। পরে যোগ হওয়া যেসব অংশ ক্রিটিক্যাল এডিশন মূল পাঠ থেকে আলাদা করে রেখেছে, সেগুলো এখানে নেই। আঠারো পর্বের পরে আছে এর খিল (পরিশিষ্ট), হরিবংশ, আলাদা করে চিহ্নিত।",
      en: "The epic of the war between the two branches of the Kuru line, the Kauravas and the Pāṇḍavas, holding within it the Bhagavad Gītā, countless tales, and long teachings on dharma, statecraft and liberation. The text here is the Critical Edition of the Bhandarkar Oriental Research Institute, Pune, as typed by Muneo Tokunaga and corrected by John D. Smith. The later additions, which the Critical Edition sets apart from its text, aren't included. After the eighteen parvans comes its khila, the Harivaṃśa, marked as such.",
    },
  },
});

if (ONLY.length === 0) buildEpic({
  slug: "ramayana",
  dir: path.join(ROOT, "assets", "books", "The Rāmāyaṇa", "txt"),
  files: /^Ram0[1-7]\.txt$/,
  bookDigits: 1,
  books: [
    ["বালকাণ্ড", "Bālakāṇḍa"],
    ["অযোধ্যাকাণ্ড", "Ayodhyākāṇḍa"],
    ["অরণ্যকাণ্ড", "Araṇyakāṇḍa"],
    ["কিষ্কিন্ধাকাণ্ড", "Kiṣkindhākāṇḍa"],
    ["সুন্দরকাণ্ড", "Sundarakāṇḍa"],
    ["যুদ্ধকাণ্ড", "Yuddhakāṇḍa"],
    ["উত্তরকাণ্ড", "Uttarakāṇḍa"],
  ],
  chapterName: ["সর্গ", "Sarga"],
  version: sanskrit(
    { bn: "ক্রিটিক্যাল এডিশন, ওরিয়েন্টাল ইনস্টিটিউট, বরোদা, ১৯৬০–৭৫", en: "Critical Edition, Oriental Institute, Baroda, 1960–75" },
    "https://bombay.indology.info/ramayana/statement.html",
    { bn: "ইলেকট্রনিক পাঠ: মুনেও তোকুনাগা ও জন স্মিথ", en: "Electronic text: Muneo Tokunaga and John D. Smith" }
  ),
  work: {
    title: { bn: "রামায়ণম্", en: "The Rāmāyaṇa" },
    originalTitles: [{ text: "রামায়ণম্", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
    author: { bn: "বাল্মীকি, ঐতিহ্য অনুসারে", en: "Vālmīki, by tradition" },
    date: { bn: "আনুমানিক খ্রিস্টপূর্ব ৫০০ থেকে ২০০ খ্রিস্টাব্দ, কয়েক শতক ধরে", en: "Composed over several centuries, ca. 500 BCE to 200 CE" },
    period: -500,
    about: {
      bn: "অযোধ্যার রাজকুমার রামের কাহিনি: বনবাস, রাবণের সীতাকে চুরি করে নিয়ে যাওয়া, লঙ্কার যুদ্ধ আর ঘরে ফেরা। এখানকার পাঠ বরোদার ওরিয়েন্টাল ইনস্টিটিউটের ক্রিটিক্যাল এডিশন থেকে। মুনেও তোকুনাগা এটা কম্পিউটারে তোলেন, জন স্মিথ সংশোধন করেন।",
      en: "The story of Rāma, prince of Ayodhyā: his exile, Sītā's abduction by Rāvaṇa, the war in Laṅkā and the return. The text here is the Critical Edition of the Oriental Institute, Baroda, as typed by Muneo Tokunaga and corrected by John D. Smith.",
    },
  },
});

/**
 * The Ṛgveda, with its accents, from rigveda.json: one entry per ṛk, keyed MM.SSS.RR, holding the saṃhitā text
 * and the padapāṭha. Each sūkta is a chapter and each maṇḍala a section. The saṃhitā is set out in its two
 * half-verses, as the danda divides it; the padapāṭha, whose dandas part words, stays one line. The entries
 * numbered 00 are the anukramaṇī's notes on a sūkta, unaccented and unspaced, and are left out.
 */
/**
 * A field of the Anukramaṇī, as the WSC 2023 data writes it, as a fact to show: "agniḥ", or by verses,
 * "(1-3)vāyuḥ,(4-6)indravāyū"; a pair joined by a hyphen (indraḥ-marutaḥ) addressed together. Bengali gets the names
 * in Bengali script (from the Devanagari), English in IAST, and verse ranges in each one's digits.
 */
function anukramaniFact(iast: string, devanagari: string): Bilingual {
  const parts = (text: string) => [...text.matchAll(/(?:\(([^)]*)\))?([^,(]+)/g)].map((match) => ({ verses: match[1] ?? "", name: match[2].trim() }));
  const en = parts(iast);
  const bn = parts(devanagari);
  const together = (names: string[], and: string) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}` : names[0]);
  const verses = (range: string, digits: (text: string) => string) => digits(range.replace(/-/g, "–").replace(/,/g, ", "));
  return {
    bn: bn.map((part) => `${part.verses ? `${verses(part.verses, bnDigits)}: ` : ""}${together(part.name.split("-").map((name) => devaToBeng(name)), "ও")}`).join("; "),
    en: en.map((part) => `${part.verses ? `${verses(part.verses, (text) => text)}: ` : ""}${together(part.name.split("-"), "and")}`).join("; "),
  };
}

function buildRigveda() {
  const slug = "rigveda";
  const file = path.join(ROOT, "assets", "books", "The Vedas", "Ṛgveda", "rigveda-samhita (GitHub)", "rigveda.json");
  // Each sūkta's seer, deity and metre: Kātyāyana's Sarvānukramaṇī, as the WSC 2023 data has it (University of
  // Hyderabad). Its verse counts are the source's in every sūkta, and VedaWeb's (van Nooten and Holland) verse by verse.
  const anukramaniFile = path.join(ROOT, "assets", "books", "The Vedas", "Ṛgveda", "Anukramaṇī (WSC2023, VedaWeb)", "rigveda_anukramani_by_hymn.json");
  type Field = { iast: string; devanagari: string };
  const anukramani = new Map(
    (fs.existsSync(anukramaniFile) ? (JSON.parse(fs.readFileSync(anukramaniFile, "utf8")) as Array<{ mandala: number; sukta: number; verses_count: number; rishi: Field; devata: Field; chandas: Field }>) : []).map((hymn) => [`${hymn.mandala}-${hymn.sukta}`, hymn])
  );
  const source = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, { samh_dev_acc: string; pada_dev_acc: string; is_khanda?: boolean }>;
  const chapters = new Map<string, ShastraChapter>();
  for (const [key, entry] of Object.entries(source).sort(([a], [b]) => a.localeCompare(b))) {
    if (entry.is_khanda || !entry.samh_dev_acc) continue;
    const [mandala, sukta, rk] = key.split(".").map(Number);
    // The source adds ten later verses to 1.191 (17–26: prayers such as one to the Narmadā). The Ṛgveda's last
    // sūkta of Maṇḍala 1 has sixteen, as VedaWeb and every edition give it, so these are left out.
    if (mandala === 1 && sukta === 191 && rk > 16) continue;
    const id = `${mandala}-${sukta}`;
    let chapter = chapters.get(id);
    if (!chapter) {
      chapter = {
        ref: [String(mandala), String(sukta)],
        label: { bn: `সূক্ত ${bnDigits(sukta)}`, en: `Sūkta ${sukta}` },
        section: { bn: `মণ্ডল ${bnDigits(mandala)}`, en: `Maṇḍala ${mandala}` },
        segments: [],
        numbers: [],
        kinds: [],
      };
      const hymn = anukramani.get(id);
      if (hymn)
        chapter.facts = [
          { label: { bn: "ঋষি", en: "Seer (ṛṣi)" }, value: anukramaniFact(hymn.rishi.iast, hymn.rishi.devanagari) },
          { label: { bn: "দেবতা", en: "Deity (devatā)" }, value: anukramaniFact(hymn.devata.iast, hymn.devata.devanagari) },
          { label: { bn: "ছন্দ", en: "Metre (chandas)" }, value: anukramaniFact(hymn.chandas.iast, hymn.chandas.devanagari) },
        ];
      chapters.set(id, chapter);
    }
    // A no-break space ties each danda to the word before it, so a narrow column never starts a line with one.
    const halves = entry.samh_dev_acc.replace(/\s*॥\s*$/, "").split(/\s*।\s*/);
    const samhita = halves.map((half, index) => `${half}\u00a0${index === halves.length - 1 ? "॥" : "।"}`).join("<br>");
    chapter.segments.push({ sa: samhita, pada: entry.pada_dev_acc.trim().replace(/ ([।॥])/g, "\u00a0$1") });
    chapter.numbers!.push(String(rk));
    chapter.kinds!.push("verse");
  }

  const sections: ShastraSection[] = [];
  for (const chapter of chapters.values()) {
    const mandala = chapter.ref[0];
    let section = sections.find((each) => each.id === mandala);
    if (!section) {
      section = { id: mandala, title: chapter.section, chapters: [] };
      sections.push(section);
    }
    section.chapters.push({ ref: chapter.ref, label: chapter.label, number: Number(chapter.ref[1]), segments: chapter.segments.length });
  }

  const from = "https://github.com/deeplearningforsanskrit/rigveda-samhita";
  const license = { bn: "উৎসে লাইসেন্সের উল্লেখ নেই", en: "No licence stated at the source" };
  const work: ShastraWork = {
    slug,
    // The Sanskrit title in Bengali script, as for the epics.
    title: { bn: "ঋগ্ৱেদসংহিতা", en: "The Ṛgveda Saṃhitā" },
    originalTitles: [{ text: "ঋগ্ৱেদসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
    author: { bn: "নানা ঋষি-বংশ, ঐতিহ্য অনুসারে প্রতিটি সূক্তের নিজস্ব ঋষি", en: "Many families of seers; by tradition, each sūkta has its own ṛṣi" },
    date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১৫০০ থেকে ১০০০", en: "Ca. 1500–1000 BCE" },
    period: -1500,
    about: {
      bn: "বৈদিক সাহিত্যের সবচেয়ে পুরোনো বই। অগ্নি, ইন্দ্র, সোম, বরুণ, উষা আর অন্য দেবতাদের উদ্দেশে লেখা এক হাজারেরও বেশি সূক্ত, দশটা মণ্ডলে সাজানো। এখানে শাকল শাখার পাঠ, স্বরচিহ্নসহ। বেদে কোন অক্ষর উঁচু সুরে পড়তে হবে, তা চিহ্ন দিয়ে বোঝানো থাকে: উঁচু স্বরের (উদাত্ত) আগের অক্ষরের নিচে দাগ (॒), পরের অক্ষরের ওপরে দাগ (॑), আর উঁচু স্বরের অক্ষরে কোনো চিহ্ন নেই। পাশে পদপাঠ, যেখানে সন্ধি ভেঙে প্রতিটা শব্দ আলাদা করে লেখা। শেষে আছে ঋগ্বেদের খিল, শাকল সংহিতার বাইরের পরের যুগের সূক্ত, আলাদা করে চিহ্নিত। রোমান হরফে (IAST) উঁচু স্বর দেখানো হয় অক্ষরের ওপর ডানদিকে হেলানো দাগে (á), আর স্বাধীন স্বরিত বাঁদিকে হেলানো দাগে (à)। প্রতিটা সূক্তের শুরুতে লেখা আছে তার ঋষি, দেবতা আর ছন্দ, কাত্যায়নের সর্বানুক্রমণী থেকে।",
      en: "The oldest work of Vedic literature: more than a thousand hymns to Agni, Indra, Soma, Varuṇa, Uṣas and other gods, arranged in ten maṇḍalas. The text is the Śākala recension, with its accents: a stroke below the anudātta before an udātta (॒), a stroke above the svarita after it (॑), and the udātta itself left unmarked. Beside it is the padapāṭha, which undoes the sandhi and writes each word apart. After it come the Ṛgveda's khila, later hymns outside the Śākala saṃhitā, marked as such. In Roman letters (IAST) the udātta is shown with an acute (á) and an independent svarita with a grave (à). At the head of each sūkta are its seer, deity and metre, from Kātyāyana's Sarvānukramaṇī.",
    },
    segmentName: { bn: "ঋক্", en: "Verse" },
    versions: [
      {
        ...sanskrit({ bn: "শাকল শাখা, স্বরচিহ্নসহ", en: "Śākala recension, with accents" }, from, license),
        label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" },
      },
      {
        ...sanskrit({ bn: "পদপাঠ, স্বরচিহ্নসহ", en: "Padapāṭha, with accents" }, from, license),
        id: "pada",
        label: { bn: "পদপাঠ", en: "Padapāṭha" },
        original: false,
        padapatha: true,
      },
    ],
    sections,
  };
  fs.rmSync(path.join(OUT, slug), { recursive: true, force: true });
  writeJson(path.join(OUT, slug, "work.json"), work);
  for (const chapter of chapters.values()) writeJson(path.join(OUT, slug, "chapters", `${chapter.ref.join("-")}.json`), chapter);
  const verses = [...chapters.values()].reduce((sum, chapter) => sum + chapter.segments.length, 0);
  console.log(`${slug}: ${sections.length} maṇḍalas, ${chapters.size} sūktas, ${verses} verses`);
  // Where the Anukramaṇī counts a sūkta's verses otherwise than the text, say so.
  for (const chapter of chapters.values()) {
    const hymn = anukramani.get(chapter.ref.join("-"));
    if (anukramani.size && (!hymn || hymn.verses_count !== chapter.segments.length)) console.log(`  rigveda ${chapter.ref.join(".")}: ${chapter.segments.length} verses, Anukramaṇī ${hymn?.verses_count ?? "none"}`);
  }
}

if (ONLY.length === 0) buildRigveda();

/**
 * A translation's footnotes, where its text carries their marks (noteMark in scripts/chinese-translations.mts): each
 * mark made a superscript, and the notes of a row put in a row of their own after it, as a notes version of that
 * translation, shown with it as the Caryāpada's footnotes are.
 */
function withFootnotes(work: ShastraWork, chapters: ShastraChapter[]) {
  // Only marks made for notes: a source may have characters of its own in that private use plane.
  const hasMark = { test: (text: string) => [...text.matchAll(NOTE_MARK)].some(([mark]) => NOTES.has(mark)) };
  const marked = work.versions.filter((version) => !version.comments && chapters.some((chapter) => chapter.segments.some((segment) => hasMark.test(segment[version.id] ?? ""))));
  if (!marked.length) return;
  const notesOf = (id: string) => `${id}-notes`;
  work.versions = work.versions.flatMap((version) =>
    marked.includes(version)
      ? [
          version,
          {
            ...version,
            id: notesOf(version.id),
            label: { bn: `${version.label.bn}: পাদটীকা`, en: `${version.label.en}: footnotes` },
            comments: "notes" as const,
            annotates: [version.id],
            hidden: undefined,
            original: undefined,
          },
        ]
      : [version]
  );
  for (const chapter of chapters) {
    const at: number[] = [];
    const segments: ShastraSegment[] = [];
    chapter.segments.forEach((segment, index) => {
      const row: ShastraSegment = {};
      for (const version of marked) {
        const text = segment[version.id];
        if (!text || !hasMark.test(text)) continue;
        row[notesOf(version.id)] = [...text.matchAll(NOTE_MARK)].filter(([mark]) => NOTES.has(mark)).map(([mark]) => `<sup>${NOTES.get(mark)!.label}</sup> ${NOTES.get(mark)!.text}`).join("<br>");
        segment[version.id] = text.replace(NOTE_MARK, (mark) => (NOTES.has(mark) ? `<sup>${NOTES.get(mark)!.label}</sup>` : mark));
      }
      segments.push(segment);
      at.push(index);
      if (Object.keys(row).length) {
        segments.push(row);
        at.push(-1);
      }
    });
    if (segments.length === chapter.segments.length) continue;
    chapter.segments = segments;
    chapter.numbers = at.map((index) => (index < 0 ? null : chapter.numbers ? chapter.numbers[index] : String(index + 1)));
    chapter.kinds = at.map((index) => (index < 0 ? "commentary" : (chapter.kinds?.[index] ?? "paragraph")));
    for (const key of ["variants", "pages", "titles"] as const) {
      const old = chapter[key] as unknown[] | undefined;
      if (old) (chapter as unknown as Record<string, unknown[]>)[key] = at.map((index) => (index < 0 ? null : old[index]));
    }
  }
}

/** Writes a work and its chapters, replacing whatever was there. */
function writeWork(work: ShastraWork, chapters: ShastraChapter[]) {
  withFootnotes(work, chapters);
  fs.rmSync(path.join(OUT, work.slug), { recursive: true, force: true });
  writeJson(path.join(OUT, work.slug, "work.json"), work);
  for (const chapter of chapters) writeJson(path.join(OUT, work.slug, "chapters", `${chapter.ref.join("-")}.json`), chapter);
  const verses = chapters.reduce((sum, chapter) => sum + chapter.kinds!.filter((kind) => kind !== "speaker" && kind !== "commentary").length, 0);
  console.log(`${work.slug}: ${work.sections.length} sections, ${chapters.length} chapters, ${verses} verses`);
}

/** The work's sections, in the chapters' order, each chapter listed under the section `sectionOf` gives it. */
function sectionsOf(chapters: ShastraChapter[], sectionOf: (chapter: ShastraChapter) => string): ShastraSection[] {
  const sections: ShastraSection[] = [];
  for (const chapter of chapters) {
    const id = sectionOf(chapter);
    let section = sections.find((each) => each.id === id);
    if (!section) {
      section = { id, title: chapter.section, chapters: [] };
      sections.push(section);
    }
    const number = Number(chapter.ref.at(-1));
    section.chapters.push({
      ref: chapter.ref,
      label: chapter.label,
      ...(Number.isInteger(number) ? { number } : {}),
      segments: chapter.segments.length,
      ...(chapter.levels ? { levels: chapter.levels } : {}),
    });
  }
  return sections;
}

/**
 * Sections with their names in the original's script, taken from their first chapter's heading (a Tanakh book's
 * בראשית), with `trim` taking off what the heading adds to the name (the Mishnah's משנה before its tractates).
 */
function withOriginals(sections: ShastraSection[], chapters: ShastraChapter[], trim: (text: string) => string = (text) => text): ShastraSection[] {
  return sections.map((section) => {
    const heading = chapters.find((chapter) => chapter.ref[0] === section.id)?.heading;
    return heading ? { ...section, original: { text: trim(heading.text), lang: heading.lang, script: heading.script } } : section;
  });
}

/**
 * A text's lines joined with line breaks, each danda tied to the word before it. With `dandas`, as for epic
 * verse, every line but the last is closed with a danda; otherwise lines keep the dandas their source gives
 * them and no more. With `close`, the last line ends with a double danda.
 */
const joinLines = (lines: string[], { dandas, close }: { dandas: boolean; close: boolean }) =>
  lines
    .map((line) => line.trim().replace(/[|]/g, "।").replace(/ (?=[।॥])/g, "\u00a0"))
    .filter(Boolean)
    .map((line, index, all) => {
      if (index === all.length - 1) return close ? `${line.replace(/[\s।॥/]+$/, "")}\u00a0॥` : line;
      return dandas ? `${line.replace(/[\s।॥/]+$/, "")}\u00a0।` : line;
    })
    .join("<br>");

const VEDAS = path.join(ROOT, "assets", "books", "The Vedas");
const vaidhikaLicense = { bn: "© বৈদিক ধর্ম, সর্বস্বত্ব সংরক্ষিত", en: "© Vaidhika Dharma, all rights reserved" };

interface VaidhikaPage {
  url: string;
  blocks: Array<{ label: string | null; mantras: Array<{ cite: string; lines: Array<{ text: string }> }> }>;
}
const readVaidhika = (dir: string, file: string) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as VaidhikaPage;

/** One saṃhitā from Vaidhika Dharma, whose chapters are given by `chapters`: each a page and where it goes. */
function buildVaidhika(options: {
  dir: string;
  chapters: Array<{ file: string; ref: string[]; label: Bilingual; section: Bilingual; cite?: string }>;
  /** Corrections to the source, each with why. */
  fix: (text: string) => string;
  /** Prose in lines of the source's layout, rather than verse: no double danda is added at the end. */
  prose?: boolean;
  segmentName?: Bilingual;
  work: Omit<ShastraWork, "sections" | "segmentName">;
}) {
  const chapters: ShastraChapter[] = options.chapters.map(({ file, ref, label, section, cite }) => {
    const mantras = readVaidhika(options.dir, file).blocks.flatMap((block) => block.mantras);
    return {
      ref,
      label,
      section,
      ...(cite ? { cite } : {}),
      segments: mantras.map((mantra) => ({ sa: joinLines(mantra.lines.map((line) => options.fix(line.text)), { dandas: false, close: !options.prose }) })),
      // The cite is "VS-M 1.31" or "SV 1.586": the number is what follows the last dot.
      numbers: mantras.map((mantra) => mantra.cite.split(".").at(-1)!),
      kinds: mantras.map(() => (options.prose ? ("prose" as const) : ("verse" as const))),
    };
  });
  const work: ShastraWork = {
    ...options.work,
    segmentName: options.segmentName ?? { bn: "মন্ত্র", en: "Mantra" },
    sections: sectionsOf(chapters, (chapter) => (chapter.ref.length === 1 ? "adhyaya" : chapter.ref[0])),
  };
  writeWork(work, chapters);
}

const ordinal = (n: number) => String(n).padStart(2, "0");
const adhyayas = (prefix: string) =>
  Array.from({ length: 40 }, (_, index) => ({
    file: `${prefix}${ordinal(index + 1)}.json`,
    ref: [String(index + 1)],
    label: { bn: `অধ্যায় ${bnDigits(index + 1)}`, en: `Adhyāya ${index + 1}` },
    section: { bn: "অধ্যায়", en: "Adhyāyas" },
    cite: String(index + 1),
  }));
const yajurAbout = (recension: Bilingual): Bilingual => ({
  bn: `যজ্ঞের মন্ত্রের সংকলন। যজুর্বেদের অধ্বর্যু পুরোহিত যজ্ঞের প্রতিটা কাজের সঙ্গে যে গদ্য আর পদ্য মন্ত্র বলেন, সেগুলো এখানে। শুক্ল যজুর্বেদে মন্ত্র আর তাদের ব্যাখ্যা (ব্রাহ্মণ) আলাদা রাখা হয়, তাই এই সংহিতায় শুধু মন্ত্র, চল্লিশটা অধ্যায়ে; শেষ অধ্যায়টা ঈশোপনিষদ্। এটা ${recension.bn} পাঠ, স্বরচিহ্নসহ, ঋগ্বেদের মতো করে লেখা: উঁচু স্বরের (উদাত্ত) আগের অক্ষরের নিচে দাগ, পরের অক্ষরের ওপরে দাগ। ᳪ চিহ্নটা এই বেদের নিজস্ব অনুস্বার; শ, ষ, স-এর আগে এর উচ্চারণ ‘গুং’।`,
  en: `The mantras of the sacrifice: the prose formulas and verses the Yajurveda's adhvaryu priest speaks with each act of the rite. The White Yajurveda keeps the mantras apart from their explanation (the Brāhmaṇa), so this saṃhitā holds the mantras alone, in forty adhyāyas; the last is the Īśa Upaniṣad. This is the ${recension.en} text with its accents, marked as in the Ṛgveda: a stroke below the anudātta before an udātta, a stroke above the svarita after it. The sign ᳪ is this Veda's own anusvāra, said "guṃ" before a sibilant.`,
});

function buildYajurveda() {
  buildVaidhika({
    dir: path.join(VEDAS, "Yajurveda", "Vājasaneyi Mādhyandina", "Vaidhika Dharma"),
    chapters: adhyayas("chapter-"),
    // Where the source's font lacked the Yajurveda's anusvāra sign (ᳪ), it has a Latin j or k; a stray ¬ is a slip;
    // and some visargas and dandas are ASCII.
    fix: (text) => text.replace(/[jk]/g, "ᳪ").replace(/¬/g, "").replace(/:/g, "ः").replace(/\|/g, "।"),
    work: {
      slug: "yajurveda-madhyandina",
      title: { bn: "শুক্লযজুর্ৱেদসংহিতা (মাধ্যন্দিন)", en: "The White Yajurveda Saṃhitā (Mādhyandina)" },
      originalTitles: [{ text: "ৱাজসনেয়িসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "ঐতিহ্য অনুসারে যাজ্ঞবল্ক্য, যিনি সূর্যের কাছে এই বেদ পান", en: "By tradition, Yājñavalkya, who received this Veda from the Sun" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১১০০ থেকে ৮০০", en: "Ca. 1100–800 BCE" },
      period: -1000,
      about: yajurAbout({ bn: "মাধ্যন্দিন শাখার", en: "Mādhyandina recension's" }),
      versions: [{ ...sanskrit({ bn: "মাধ্যন্দিন শাখা, স্বরচিহ্নসহ", en: "Mādhyandina recension, with accents" }, "https://vaidhikadharma.org/madhyandina-samhita/", vaidhikaLicense), label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" } }],
    },
  });
  buildVaidhika({
    dir: path.join(VEDAS, "Yajurveda", "Vājasaneyi Kāṇva", "Vaidhika Dharma"),
    chapters: adhyayas("chapter-"),
    // The source's font put ृ for the Yajurveda's anusvāra sign (ᳪ): after an accent or a vowel sign, where no
    // vowel can follow, and after a consonant at a word's end before a sibilant, h or r, where that sign is said.
    fix: (text) => text.replace(/(?<=[॒॑\u093e-\u094c])ृ/g, "ᳪ").replace(/(?<=[क-ह])ृ(?= [शषसहर])/g, "ᳪ").replace(/\|/g, "।"),
    work: {
      slug: "yajurveda-kanva",
      title: { bn: "শুক্লযজুর্ৱেদসংহিতা (কাণ্ৱ)", en: "The White Yajurveda Saṃhitā (Kāṇva)" },
      originalTitles: [{ text: "কাণ্ৱসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "ঐতিহ্য অনুসারে যাজ্ঞবল্ক্য, যিনি সূর্যের কাছে এই বেদ পান", en: "By tradition, Yājñavalkya, who received this Veda from the Sun" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১১০০ থেকে ৮০০", en: "Ca. 1100–800 BCE" },
      period: -1000,
      about: yajurAbout({ bn: "কাণ্ব শাখার", en: "Kāṇva recension's" }),
      versions: [{ ...sanskrit({ bn: "কাণ্ব শাখা, স্বরচিহ্নসহ", en: "Kāṇva recension, with accents" }, "https://vaidhikadharma.org/kanva-samhita/", vaidhikaLicense), label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" } }],
    },
  });
}

function buildSamaveda() {
  const purva = { bn: "পূর্বার্চিক", en: "Pūrvārcika" };
  const uttara = { bn: "উত্তরার্চিক", en: "Uttarārcika" };
  const prapathaka = (part: string, n: number, section: Bilingual) => ({
    file: `${part === "1" ? "purvarcika" : "uttararcika"}__prapathaka-${n}.json`,
    ref: [part, String(n)],
    label: { bn: `প্রপাঠক ${bnDigits(n)}`, en: `Prapāṭhaka ${n}` },
    section,
    cite: part,
  });
  buildVaidhika({
    dir: path.join(VEDAS, "Sāmaveda", "Kauthuma", "Vaidhika Dharma"),
    chapters: [
      ...[1, 2, 3, 4, 5, 6].map((n) => prapathaka("1", n, purva)),
      { file: "aranya.json", ref: ["1", "aranyaka"], label: { bn: "আরণ্যককাণ্ড", en: "Āraṇyaka Kāṇḍa" }, section: purva, cite: "1" },
      { file: "mahanamni.json", ref: ["1", "mahanamni"], label: { bn: "মহানাম্নী আর্চিক", en: "Mahānāmnī Ārcika" }, section: purva, cite: "1" },
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => prapathaka("2", n, uttara)),
    ],
    fix: (text) => text,
    work: {
      slug: "samaveda-kauthuma",
      title: { bn: "সামৱেদসংহিতা (কৌথুম)", en: "The Sāmaveda Saṃhitā (Kauthuma)" },
      originalTitles: [{ text: "সামৱেদসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "নানা ঋষি; প্রায় সব মন্ত্রই ঋগ্বেদ থেকে নেওয়া", en: "Many seers; nearly every verse is taken from the Ṛgveda" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১২০০ থেকে ১০০০", en: "Ca. 1200–1000 BCE" },
      period: -1200,
      about: {
        bn: "গানের বেদ। সোমযজ্ঞে উদ্গাতা পুরোহিত যে ঋক্‌গুলো সুর করে গান করেন, তাদের সংকলন; প্রায় সবই ঋগ্বেদ থেকে নেওয়া। প্রথম ভাগ পূর্বার্চিকে প্রতিটা সুরের জন্য একটা করে ঋক্। দ্বিতীয় ভাগ উত্তরার্চিকে যজ্ঞে গাওয়ার জন্য তিনটে করে ঋকের দল। সামবেদের সুর লেখা হয় অক্ষরের ওপরে সংখ্যা দিয়ে: ১ মানে উঁচু (উদাত্ত), ২ স্বরিত, ৩ নিচু (অনুদাত্ত), সঙ্গে র, উ, ক-এর মতো কিছু অক্ষর। এই সংখ্যাগুলো দেবনাগরী হরফের চিহ্ন, তাই বাংলা হরফের পাঠেও এগুলো দেবনাগরী ফন্ট থেকে আসে। রোমান হরফে (IAST) এগুলো ছোট সংখ্যা হয়ে অক্ষরের পরে বসে।",
        en: "The Veda of song: the verses the udgātṛ priest sings to melodies at the soma sacrifice, nearly all taken from the Ṛgveda. The Pūrvārcika gives one verse for each melody; the Uttarārcika groups verses in threes, as they're sung in the rite. The Sāmaveda marks its accents with numerals above the syllables: 1 for the udātta, 2 for the svarita, 3 for the anudātta, with letters such as r, u and k. These numerals are Devanagari signs, so in Bengali script they come from a Devanagari font; in IAST they follow the syllable as small figures.",
      },
      versions: [{ ...sanskrit({ bn: "কৌথুম শাখা, স্বরচিহ্নসহ", en: "Kauthuma recension, with accents" }, "https://vaidhikadharma.org/kauthuma-samhita/", vaidhikaLicense), label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" } }],
    },
  });
}

/**
 * The Atharvaveda (Śaunaka) from GRETIL's accented text, in IAST: one line per half-verse, such as
 * "(AVŚ_1,3.4a) vidmā́ śarásya pitáraṃ … |", or "(AVŚ_11,4[6].1a)" with another edition’s number. Each half-verse becomes Devanagari with the Ṛgveda's accent marks
 * (src/lib/shastra/iast.ts). The other numbering in {…} and […], and notes in […], are dropped.
 */
function buildAtharvaveda() {
  const file = path.join(VEDAS, "Atharvaveda", "Śaunaka", "GRETIL", "avs_acu.htm");
  const text = fs.readFileSync(file, "utf8").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ");
  const chapters = new Map<string, ShastraChapter>();
  const verses = new Map<string, string[]>();
  for (const raw of text.split(/\r?\n/)) {
    const match = raw.match(/^\(AVŚ_(\d+),(\d+)(?:\[[^\]]*\])?\.(\d+)(?:\[[^\]]*\])?[a-z]*\)\s*(.*)$/);
    if (!match) continue;
    const [, book, hymn, verse] = match;
    const line = match[4].replace(/\{[^}]*\}/g, "").replace(/\[[^\]]*\]/g, "").replace(/\|\|\s*\d+\s*\|\|/g, "").replace(/[|\s]+$/, "").trim();
    const id = `${book}-${hymn}`;
    if (!chapters.has(id)) {
      chapters.set(id, {
        ref: [book, hymn],
        label: { bn: `সূক্ত ${bnDigits(hymn)}`, en: `Sūkta ${hymn}` },
        section: { bn: `কাণ্ড ${bnDigits(book)}`, en: `Kāṇḍa ${book}` },
        segments: [],
        numbers: [],
        kinds: [],
      });
      verses.set(id, []);
    }
    const chapter = chapters.get(id)!;
    if (chapter.numbers!.at(-1) !== verse) {
      chapter.numbers!.push(verse);
      chapter.kinds!.push("verse");
      chapter.segments.push({ sa: "" });
    }
    const segment = chapter.segments.at(-1)!;
    // Each half-verse is converted on its own, since the accent marks run from the start of one.
    segment.sa = segment.sa ? `${segment.sa.replace(/\u00a0॥$/, "")}\u00a0।<br>${iastToDeva(line, true)}\u00a0॥` : `${iastToDeva(line, true)}\u00a0॥`;
  }
  const list = [...chapters.values()];
  writeWork(
    {
      slug: "atharvaveda-shaunaka",
      title: { bn: "অথর্ৱৱেদসংহিতা (শৌনক)", en: "The Atharvaveda Saṃhitā (Śaunaka)" },
      originalTitles: [{ text: "অথর্ৱৱেদসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "ঐতিহ্য অনুসারে অথর্বা ও অঙ্গিরা ঋষির বংশ", en: "By tradition, the families of the seers Atharvan and Aṅgiras" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১২০০ থেকে ১০০০", en: "Ca. 1200–1000 BCE" },
      period: -1150,
      about: {
        bn: "রোজকার জীবনের বেদ। এতে আছে রোগ সারানো, শত্রু ঠেকানো, ভালোবাসা, বিয়ে, ঘর, ফসল আর লম্বা আয়ুর মন্ত্র, আবার সৃষ্টি আর ব্রহ্ম নিয়ে গভীর সূক্তও। সব মিলিয়ে কুড়িটা কাণ্ড। এখানে শৌনক শাখার পাঠ, GRETIL-এর রোমান হরফের স্বরসহ পাঠ থেকে দেবনাগরীতে আনা, ঋগ্বেদের মতো স্বরচিহ্ন দিয়ে। পনেরো নম্বর কাণ্ডের ব্রাত্যসূক্ত গদ্যে লেখা।",
        en: "The Veda of everyday life: charms for healing, warding off enemies, love, marriage, the house, the harvest and long life, beside deep hymns on creation and brahman, in twenty books. This is the Śaunaka recension, brought into Devanagari from GRETIL's accented Roman text, with the accents marked as in the Ṛgveda. Book 15, on the Vrātya, is prose.",
      },
      segmentName: { bn: "মন্ত্র", en: "Mantra" },
      versions: [
        {
          ...sanskrit(
            { bn: "শৌনক শাখা, স্বরচিহ্নসহ; রথ ও হুইটনির সংস্করণ (১৮৫৬) মিলিয়ে", en: "Śaunaka recension, with accents; collated with the edition of Roth and Whitney (1856)" },
            "https://gretil.sub.uni-goettingen.de/gretil/corpustei/transformations/html/sa_atharvaveda-zaunaka.htm",
            { bn: "GRETIL: শুধু রেফারেন্সের জন্য; কপিরাইট মূল সংস্করণের শর্তে", en: "GRETIL: for reference only, on the source edition's terms" }
          ),
          label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" },
        },
      ],
      sections: sectionsOf(list, (chapter) => chapter.ref[0]),
    },
    list
  );
}

/**
 * Adds a khila to a work already written: its chapters after the work's own, in sections of their own, with its
 * text under its own version (it comes from its own edition), and the khila named in work.json, so the contents
 * set it apart and the reader marks it. The chapters' text is given under "sa" and moved to the version's id.
 */
function appendKhila(slug: string, khila: { title: Bilingual; about: Bilingual; version: ShastraVersion; chapters: ShastraChapter[] }) {
  const file = path.join(OUT, slug, "work.json");
  const work = JSON.parse(fs.readFileSync(file, "utf8")) as ShastraWork;
  const chapters = khila.chapters.map((chapter) => ({
    ...chapter,
    segments: chapter.segments.map((segment) => ({ [khila.version.id]: segment.sa })),
  }));
  const sections = sectionsOf(chapters, (chapter) => chapter.ref[0]);
  work.sections.push(...sections);
  work.versions.push(khila.version);
  work.khila = [...(work.khila ?? []), { title: khila.title, about: khila.about, sections: sections.map((section) => section.id) }];
  writeJson(file, work);
  for (const chapter of chapters) writeJson(path.join(OUT, slug, "chapters", `${chapter.ref.join("-")}.json`), chapter);
  const verses = chapters.reduce((sum, chapter) => sum + chapter.kinds!.filter((kind) => kind !== "speaker").length, 0);
  console.log(`${slug}: khila ${khila.title.en}, ${sections.length} sections, ${chapters.length} chapters, ${verses} verses`);
}

/**
 * The Harivaṃśa, the Mahābhārata's khila (appendix), from GRETIL's TEI of the Critical Edition, in IAST: each
 * <lg xml:id="HV_5.12"> is adhyāya 5, verse 12, its <l>s the lines. Passages the edition sets apart (the starred
 * <l>s outside any <lg>) are left out, as for the Mahābhārata. The speaker milestones become speaker lines. It goes
 * after the Mahābhārata's eighteen parvans, as its three parvans hv1–hv3, cited as HV adhyāya.verse.
 */
function buildHarivamsha() {
  const file = path.join(ROOT, "assets", "books", "The Mahābhārata", "Harivaṃśa [Khila]", "GRETIL", "TEI", "sa_harivaMza.xml");
  const body = fs.readFileSync(file, "utf8").split("<body>")[1];
  const parvans: Array<[from: number, bn: string, en: string]> = [
    [1, "হরিবংশপর্ব", "Harivaṃśaparvan"],
    [46, "বিষ্ণুপর্ব", "Viṣṇuparvan"],
    [114, "ভবিষ্যপর্ব", "Bhaviṣyaparvan"],
  ];
  const parvanOf = (adhyaya: number) => parvans.findLastIndex(([from]) => adhyaya >= from);
  const chapters = new Map<number, ShastraChapter>();
  let speaker: string | null = null;
  for (const match of body.matchAll(/<milestone unit="speaker" n="([^"]+)"\/>|<lg xml:id="HV_(\d+)\.(\d+)">([\s\S]*?)<\/lg>/g)) {
    if (match[1]) {
      speaker = match[1];
      continue;
    }
    // HV_0.0 is the opening invocation, put before the first adhyāya; one id has a stray zero (HV_09.1).
    const adhyaya = Math.max(1, Number(match[2]));
    const parvan = parvanOf(adhyaya);
    if (!chapters.has(adhyaya)) {
      chapters.set(adhyaya, {
        ref: [`hv${parvan + 1}`, String(adhyaya)],
        label: { bn: `অধ্যায় ${bnDigits(adhyaya)}`, en: `Adhyāya ${adhyaya}` },
        section: { bn: `${parvans[parvan][1]} (হরিবংশ)`, en: `${parvans[parvan][2]} (Harivaṃśa)` },
        cite: { bn: `হরিবংশ ${bnDigits(adhyaya)}`, en: `HV ${adhyaya}` },
        segments: [],
        numbers: [],
        kinds: [],
      });
    }
    const chapter = chapters.get(adhyaya)!;
    if (speaker) {
      chapter.segments.push({ sa: iastToDeva(speaker) });
      chapter.numbers!.push(null);
      chapter.kinds!.push("speaker");
      speaker = null;
    }
    const lines = [...match[4].matchAll(/<l>([\s\S]*?)<\/l>/g)].map((line) => iastToDeva(line[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/[\s/|]+$/, "").trim()));
    chapter.segments.push({ sa: joinLines(lines, { dandas: true, close: true }) });
    chapter.numbers!.push(String(Number(match[3])));
    chapter.kinds!.push("verse");
  }
  appendKhila("mahabharata", {
    title: { bn: "হরিবংশ", en: "The Harivaṃśa" },
    about: {
      bn: "মহাভারতের খিল বা পরিশিষ্ট, তিন পর্বে। এতে হরির, মানে কৃষ্ণের, বংশের কথা। শুরু সৃষ্টি আর পুরোনো রাজবংশের বিবরণে, তারপর কৃষ্ণের জন্ম, বৃন্দাবনে ছেলেবেলা, কংসবধ, দ্বারকা, আর শেষে ভবিষ্যতের কথা। লেখা হয়েছিল আনুমানিক খ্রিস্টীয় প্রথম থেকে তৃতীয় শতকে। পাঠ পুনের ভাণ্ডারকর ইনস্টিটিউটের ক্রিটিক্যাল এডিশন থেকে (পি. এল. বৈদ্য, ১৯৬৯–৭১), GRETIL-এর রোমান হরফের পাঠ থেকে দেবনাগরীতে আনা। রেফারেন্স হরিবংশের অধ্যায় আর শ্লোকের নম্বরে।",
      en: "The khila, or appendix, of the Mahābhārata, in three parvans: the lineage of Hari, that is Kṛṣṇa. It opens with creation and the ancient dynasties, then tells of Kṛṣṇa's birth, his boyhood in Vṛndāvana, the killing of Kaṃsa and Dvārakā, and closes with the ages to come; it was composed around the 1st to 3rd century CE. The text is the Critical Edition of the Bhandarkar Oriental Research Institute, Pune (P. L. Vaidya, 1969–71), brought into Devanagari from GRETIL's Roman text, and cited by the Harivaṃśa's own adhyāya and verse.",
    },
    version: {
      ...sanskrit(
        { bn: "হরিবংশ, ক্রিটিক্যাল এডিশন, ভাণ্ডারকর ওরিয়েন্টাল রিসার্চ ইনস্টিটিউট, পুনে, ১৯৬৯–৭১", en: "Harivaṃśa, Critical Edition, Bhandarkar Oriental Research Institute, Pune, 1969–71" },
        "https://gretil.sub.uni-goettingen.de/gretil/corpustei/transformations/html/sa_harivaMza.htm",
        { bn: "© ভাণ্ডারকর ওরিয়েন্টাল রিসার্চ ইনস্টিটিউট; GRETIL: শুধু রেফারেন্সের জন্য", en: "© Bhandarkar Oriental Research Institute; GRETIL: for reference only" }
      ),
      id: "hv",
      label: { bn: "সংস্কৃত (হরিবংশ)", en: "Sanskrit (Harivaṃśa)" },
    },
    chapters: [...chapters.entries()].sort(([a], [b]) => a - b).map(([, chapter]) => chapter),
  });
}

if (ONLY.length === 0) buildYajurveda();
if (ONLY.length === 0) buildSamaveda();
if (ONLY.length === 0) buildAtharvaveda();
if (ONLY.length === 0) buildHarivamsha();

const titusLicense = { bn: "© TITUS প্রকল্প; অনুমতি ছাড়া আবার প্রকাশ করা যাবে না", en: "© TITUS Project; no republication without permission" };
const blackYajurAbout = (recension: Bilingual, source: Bilingual): Bilingual => ({
  bn: `কৃষ্ণ যজুর্বেদের সংহিতা। এখানে যজ্ঞের মন্ত্র আর তাদের ব্যাখ্যা (ব্রাহ্মণ) একসঙ্গে মেশানো, শুক্ল যজুর্বেদে যা আলাদা রাখা হয়। আছে গদ্য আর পদ্য মন্ত্র, আর যজ্ঞের প্রতিটা কাজের মানে কী আর তা কোথা থেকে এল, তা নিয়ে লম্বা আলোচনা। ${recension.bn} ${source.bn}`,
  en: `A saṃhitā of the Black Yajurveda, where the mantras of the sacrifice and their explanation (the Brāhmaṇa) are woven together, as the White Yajurveda keeps them apart: prose formulas, verses, and long discussions of what each act of the rite means and where it comes from. ${recension.en} ${source.en}`,
});
const titusSource: Bilingual = {
  bn: "পাঠ TITUS-এর রোমান হরফের পাঠ থেকে দেবনাগরীতে আনা, স্বর ঋগ্বেদের মতো চিহ্নে। পাণ্ডুলিপিতে যেখানে স্বরচিহ্ন নেই, এখানেও নেই।",
  en: "The text is brought into Devanagari from TITUS's Roman text, with its accents written in the Ṛgveda's marks; where the manuscripts have no accents, neither does the text here.",
};

/** Black Yajurveda: the Taittirīya from Vaidhika Dharma, in Devanagari with its accents. */
function buildTaittiriya() {
  const dir = path.join(VEDAS, "Yajurveda", "Taittirīya", "Vaidhika Dharma");
  const files = fs.readdirSync(dir).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  buildVaidhika({
    dir,
    chapters: files.map((file) => {
      const [, kanda, prapathaka] = file.match(/kanda-(\d+)__prapathaka-(\d+)/)!;
      return {
        file,
        ref: [kanda, prapathaka],
        label: { bn: `প্রপাঠক ${bnDigits(prapathaka)}`, en: `Prapāṭhaka ${prapathaka}` },
        section: { bn: `কাণ্ড ${bnDigits(kanda)}`, en: `Kāṇḍa ${kanda}` },
      };
    }),
    // An anuvāka is prose set out in lines of the source's layout, with the number of each fifty words (pañcāśat)
    // at the head of its line and the anuvāka's index line at the end, as recitation texts print it.
    prose: true,
    segmentName: { bn: "অনুবাক", en: "Anuvāka" },
    fix: (text) => text,
    work: {
      slug: "yajurveda-taittiriya",
      title: { bn: "কৃষ্ণযজুর্ৱেদসংহিতা (তৈত্তিরীয়)", en: "The Black Yajurveda Saṃhitā (Taittirīya)" },
      originalTitles: [{ text: "তৈত্তিরীয়সংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "ঐতিহ্য অনুসারে বৈশম্পায়নের শিষ্যরা, যাঁরা তিত্তির পাখি হয়ে এই বেদ নেন", en: "By tradition, Vaiśampāyana's pupils, in the form of tittiri birds" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১১০০ থেকে ৯০০", en: "Ca. 1100–900 BCE" },
      period: -1050,
      about: blackYajurAbout(
        { bn: "এটা তৈত্তিরীয় শাখার সংহিতা, সাতটা কাণ্ডে। দক্ষিণ ভারতে আজও এই যজুর্বেদই সবচেয়ে বেশি পড়া হয়।", en: "This is the Taittirīya recension, in seven kāṇḍas, the Yajurveda most recited in South India to this day." },
        {
          bn: "স্বরচিহ্ন ঋগ্বেদের মতো। ᳚ চিহ্নটা লম্বা স্বরিত; বাংলা ফন্টে এই চিহ্ন নেই, তাই বাংলা হরফে সাধারণ স্বরিতের দাগে দেখানো। পুরোনো রীতি মেনে প্রতি পঞ্চাশটা শব্দের শুরুতে তার নম্বর, আর প্রতিটা অনুবাকের শেষে তার সূচির লাইন।",
          en: "The accents are marked as in the Ṛgveda; ᳚ is the long svarita, shown in Bengali script as the plain svarita stroke, since Bengali fonts lack it. Each fifty words (pañcāśat) is numbered at its head, and each anuvāka ends with its index line, in the old way of reciting.",
        }
      ),
      versions: [{ ...sanskrit({ bn: "তৈত্তিরীয় শাখা, স্বরচিহ্নসহ", en: "Taittirīya recension, with accents" }, "https://vaidhikadharma.org/taittiriya-samhita/", vaidhikaLicense), label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" } }],
    },
  });
}

interface TitusUnit {
  /** The level names above the unit and their values, such as { Kanda: "1", Prapathaka: "2" }. */
  at: Record<string, string>;
  number: string;
  pieces: string[];
}

/**
 * TITUS's numbered pages of one text, read as units (an anuvāka, a section), each with the levels above it and
 * the text of its pādas. Each piece of text follows a level marker such as <span id=h6><!Level 6>Pada: a<A ...>,
 * up to the next marker. TITUS's apparatus is dropped: footnotes ({FN …}), cross-references ((4.13:37.22)),
 * quotation marks (<M … M>), the editor's brackets and asterisks; TEXABBR, where the edition abbreviates, becomes
 * the abbreviation sign ॰.
 */
function readTitus(dir: string, unitLevel: string, textLevel: string): TitusUnit[] {
  const units: TitusUnit[] = [];
  const at: Record<string, string> = {};
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".htm")).sort()) {
    // The page without its footer (the next-part link and the copyright note), which would join its last pāda.
    const html = fs.readFileSync(path.join(dir, file), "utf8").split(/<DIV ALIGN=RIGHT>|<HR>/)[0];
    const parts = html.split(/<span id=h\d+><!X?Level \d+>/);
    for (const part of parts.slice(1)) {
      const marker = part.match(/^([A-Za-z ]+?)\s*:\s*([^<]*)/);
      if (!marker) continue;
      const [, level, value] = marker;
      if (level === textLevel) {
        // The pāda, up to its footnotes (an ioc12 span opening with FN, after a * in the text). In the few where the
        // footnote sits inside a word ({FN …}), the text goes on after it, so that one is cut out below instead.
        let body = part.replace(/^[\s\S]*?<\/sPAN>/i, "");
        if (!body.includes("{FN")) body = body.replace(/<span id=ioc12>[\s\S]*$/, "");
        const text = body
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/&lt;M|M&gt;|&lt;|&gt;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/\{FN[\s\S]*?p\s*\.\s*\d+/g, " ")
          .replace(/\(\d+\.\d+[^)]*\)/g, " ")
          .replace(/TEXABBR/g, " ॰")
          // Slips in TITUS's Kāṭhaka: a capital I for i (anakti), a mangled ā (āhutir) and a stray brace.
          .replace(/naktI/g, "nakti")
          .replace(/žHhutir/g, "āhutir")
          .replace(/[{}]/g, " ")
          .replace(/[[\]*]/g, " ")
          .replace(/ʰ/g, "h")
          .replace(/ŀ/g, "l")
          .replace(/\\/g, "/")
          .replace(/\s+/g, " ")
          .trim();
        units.at(-1)?.pieces.push(text);
      } else if (level === unitLevel) {
        units.push({ at: { ...at }, number: value.trim(), pieces: [] });
      } else if (level !== "Page" && level !== "Line") at[level] = value.trim();
    }
  }
  return units;
}

/**
 * A unit's pādas as Devanagari, accented in the Ṛgveda's marks: TITUS's / and \ (a pause, and the end of a
 * formula) become a danda and // a double one; a line ends at each double danda.
 */
function titusText(pieces: string[]) {
  return iastToDeva(pieces.join(" "), true)
    .replace(/ (?=[।॥])/g, "\u00a0")
    .replace(/॥ */g, "॥<br>")
    .replace(/(<br>)+$/, "");
}

/** The characters left in built text that aren't Devanagari, Vedic signs or spacing, to catch apparatus. */
function strays(chapters: ShastraChapter[]) {
  const found = new Map<string, number>();
  for (const chapter of chapters)
    for (const segment of chapter.segments)
      for (const char of Object.values(segment).join("").replace(/<br>/g, ""))
        if (!/[\u0900-\u097F\u1CD0-\u1CFF\uA8E0-\uA8FF\s\u00a0\u200c\u200d]/.test(char)) found.set(char, (found.get(char) ?? 0) + 1);
  return [...found].map(([char, count]) => `${char} ×${count}`).join(", ");
}

function buildTitusSamhita(options: {
  dir: string;
  unitLevel: string;
  textLevel: string;
  chapterOf: (unit: TitusUnit) => Pick<ShastraChapter, "ref" | "label" | "section"> & { cite?: string };
  segmentName: Bilingual;
  work: Omit<ShastraWork, "sections" | "segmentName">;
}) {
  const chapters = new Map<string, ShastraChapter>();
  for (const unit of readTitus(options.dir, options.unitLevel, options.textLevel)) {
    const place = options.chapterOf(unit);
    const id = place.ref.join("-");
    if (!chapters.has(id)) chapters.set(id, { ...place, segments: [], numbers: [], kinds: [] });
    const chapter = chapters.get(id)!;
    chapter.segments.push({ sa: titusText(unit.pieces) });
    chapter.numbers!.push(unit.number);
    chapter.kinds!.push("prose");
  }
  const list = [...chapters.values()];
  const left = strays(list);
  if (left) console.log(`  ${options.work.slug}: characters left from the source: ${left}`);
  writeWork(
    { ...options.work, segmentName: options.segmentName, sections: sectionsOf(list, (chapter) => (chapter.ref.length === 1 ? "adhyaya" : chapter.ref[0])) },
    list
  );
}

function buildBlackYajurveda() {
  buildTaittiriya();
  const yajurveda = path.join(VEDAS, "Yajurveda");
  const anuvaka = { bn: "অনুবাক", en: "Anuvāka" };
  buildTitusSamhita({
    dir: path.join(yajurveda, "Maitrāyaṇī", "TITUS"),
    unitLevel: "Anuvaka",
    textLevel: "Pada",
    chapterOf: (unit) => ({
      ref: [unit.at.Kanda, unit.at.Prapathaka],
      label: { bn: `প্রপাঠক ${bnDigits(unit.at.Prapathaka)}`, en: `Prapāṭhaka ${unit.at.Prapathaka}` },
      section: { bn: `কাণ্ড ${bnDigits(unit.at.Kanda)}`, en: `Kāṇḍa ${unit.at.Kanda}` },
    }),
    segmentName: anuvaka,
    work: {
      slug: "yajurveda-maitrayani",
      title: { bn: "কৃষ্ণযজুর্ৱেদসংহিতা (মৈত্রায়ণী)", en: "The Black Yajurveda Saṃhitā (Maitrāyaṇī)" },
      originalTitles: [{ text: "মৈত্রায়ণীসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "মৈত্রায়ণীয় শাখার ঐতিহ্য", en: "The tradition of the Maitrāyaṇīya school" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১২০০ থেকে ১০০০", en: "Ca. 1200–1000 BCE" },
      period: -1100,
      about: blackYajurAbout({ bn: "এটা মৈত্রায়ণী শাখার সংহিতা, চারটে কাণ্ডে, যজুর্বেদের সবচেয়ে পুরোনো সংহিতাগুলোর একটা।", en: "This is the Maitrāyaṇī recension, in four kāṇḍas, among the oldest saṃhitās of the Yajurveda." }, titusSource),
      versions: [
        {
          ...sanskrit({ bn: "লেওপোল্ড ফন শ্রোয়েডারের সংস্করণ, লাইপজিগ, ১৮৮১–৮৬; মাকোতো ফুশিমির ইলেকট্রনিক পাঠ", en: "Edition by Leopold von Schroeder, Leipzig, 1881–86; electronic text by Makoto Fushimi" }, "https://titus.uni-frankfurt.de/texte/etcs/ind/aind/ved/yvs/ms/ms.htm", titusLicense),
          label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" },
        },
      ],
    },
  });
  const kathakaSection = (unit: TitusUnit) => (unit.at.Text === "KS-V" ? { id: "2", bn: "অশ্বমেধ", en: "Aśvamedha" } : { id: "1", bn: "স্থানক", en: "Sthānakas" });
  buildTitusSamhita({
    dir: path.join(yajurveda, "Kāṭhaka", "TITUS"),
    unitLevel: "Anuvaka",
    textLevel: "Pada",
    chapterOf: (unit) => {
      const section = kathakaSection(unit);
      return {
        ref: [section.id, unit.at.Sthanaka],
        label: { bn: `স্থানক ${bnDigits(unit.at.Sthanaka)}`, en: `Sthānaka ${unit.at.Sthanaka}` },
        section: { bn: section.bn, en: section.en },
        // Cited by sthānaka and anuvāka, such as KS 5.3; the Aśvamedha's sthānakas are numbered on their own.
        cite: unit.at.Sthanaka,
      };
    },
    segmentName: anuvaka,
    work: {
      slug: "yajurveda-kathaka",
      title: { bn: "কৃষ্ণযজুর্ৱেদসংহিতা (কাঠক)", en: "The Black Yajurveda Saṃhitā (Kāṭhaka)" },
      originalTitles: [{ text: "কাঠকসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "কঠ শাখার ঐতিহ্য", en: "The tradition of the Kaṭha school" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১২০০ থেকে ১০০০", en: "Ca. 1200–1000 BCE" },
      period: -1100,
      about: blackYajurAbout(
        { bn: "এটা কঠ শাখার সংহিতা: চল্লিশটা অংশ (স্থানক), তিনটে বইয়ে (ইঠিমিকা, মধ্যমিকা, ওরিমিকা), সঙ্গে অশ্বমেধ নিয়ে পঞ্চম বই।", en: "This is the Kaṭha recension: forty sthānakas in three granthas (Iṭhimikā, Madhyamikā, Orimikā), with the fifth grantha, on the Aśvamedha." },
        titusSource
      ),
      versions: [
        {
          ...sanskrit({ bn: "লেওপোল্ড ফন শ্রোয়েডারের সংস্করণ, লাইপজিগ, ১৯০০–১০; মাকোতো ফুশিমির ইলেকট্রনিক পাঠ", en: "Edition by Leopold von Schroeder, Leipzig, 1900–10; electronic text by Makoto Fushimi" }, "https://titus.uni-frankfurt.de/texte/etcs/ind/aind/ved/yvs/ks/ks.htm", titusLicense),
          label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" },
        },
      ],
    },
  });
  buildTitusSamhita({
    dir: path.join(yajurveda, "Kapiṣṭhala-Kaṭha", "TITUS"),
    unitLevel: "Section",
    textLevel: "Verse",
    chapterOf: (unit) => ({
      ref: [unit.at.Adhyaya],
      label: { bn: `অধ্যায় ${bnDigits(unit.at.Adhyaya)}`, en: `Adhyāya ${unit.at.Adhyaya}` },
      section: { bn: "অধ্যায়", en: "Adhyāyas" },
    }),
    segmentName: { bn: "খণ্ড", en: "Section" },
    work: {
      slug: "yajurveda-kapishthala",
      title: { bn: "কৃষ্ণযজুর্ৱেদসংহিতা (কপিষ্ঠল-কঠ)", en: "The Black Yajurveda Saṃhitā (Kapiṣṭhala-Kaṭha)" },
      originalTitles: [{ text: "কপিষ্ঠলকঠসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "কপিষ্ঠল-কঠ শাখার ঐতিহ্য", en: "The tradition of the Kapiṣṭhala-Kaṭha school" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১২০০ থেকে ১০০০", en: "Ca. 1200–1000 BCE" },
      period: -1100,
      about: blackYajurAbout(
        {
          bn: "এটা কঠ শাখারই একটা উপশাখার সংহিতা, যার কিছুটাই শুধু টিকে আছে: আটচল্লিশটা অধ্যায়ের মধ্যে এখানে ঊনত্রিশটা (১–৮, ২৫–৩১, ৩৪–৪৭)। পাণ্ডুলিপিতে অল্প কয়েক জায়গাতেই স্বরচিহ্ন আছে।",
          en: "This is the saṃhitā of a branch of the Kaṭha school, which survives only in part: of its forty-eight adhyāyas, twenty-nine are here (1–8, 25–31, 34–47). Its manuscript marks accents in only a few places.",
        },
        titusSource
      ),
      versions: [
        {
          ...sanskrit({ bn: "রঘু বীরের সংস্করণ, লাহোর, ১৯৩২; মাকোতো ফুশিমির ইলেকট্রনিক পাঠ", en: "Edition by Raghu Vira, Lahore, 1932; electronic text by Makoto Fushimi" }, "https://titus.uni-frankfurt.de/texte/etcs/ind/aind/ved/yvs/kaps/kaps.htm", titusLicense),
          label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" },
        },
      ],
    },
  });
}

if (ONLY.length === 0) buildBlackYajurveda();

/**
 * The Ṛgveda's khila (apocryphal hymns), from GRETIL's text of Scheftelowitz's edition: one line per half-verse,
 * such as "RvKh_1,1.2a:   udyann.adya.vi.no.bhaja./". The words, and the members of compounds, are divided by dots
 * with their vowel sandhi undone, so the text is shown so divided, a word to each dot, rather than joined into a
 * saṃhitā that no source gives. Dropped: the edition's page numbers and notes in (…), verse numbers after a danda,
 * the braces that mark a doubtful passage, and lines that only say where a verse is found ("= vs. 5 des Ms.").
 * A % before a verse number marks a verse the edition gives as another manuscript's version of the verse with that
 * number (the Śrīsūkta's 16–19 and 23–30); those are numbered with a star, such as 16*.
 */
function buildRigvedaKhila() {
  const file = path.join(VEDAS, "Ṛgveda", "GRETIL", "rvkhilau.htm");
  const text = fs.readFileSync(file, "utf8").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ");
  const chapters = new Map<string, ShastraChapter>();
  for (const raw of text.split(/\r?\n/)) {
    const match = raw.match(/^RvKh_(\d+),(\d+)\.(%?)(\d+)[a-z]*(?:-[0-9a-z]*)?:\s*(.*)$/);
    if (!match || match[5].trim().startsWith("=")) continue;
    const [, book, hymn, other, number] = match;
    const verse = other ? `${number}*` : number;
    const line = match[5]
      .replace(/RvKh_\(.*$/, "")
      .replace(/\([^)]*\)/g, " ")
      .replace(/(\/{1,2})\s*\d+/g, "$1")
      // Brackets that open on one line and close on another mark a doubtful passage, like the braces.
      .replace(/[{}()]/g, " ")
      .replace(/-{2,}/g, " … ")
      .replace(/\|/g, "/")
      .replace(/\./g, " ")
      .replace(/[/\s]+$/, "")
      .trim();
    if (!line) continue;
    const id = `${book}-${hymn}`;
    if (!chapters.has(id)) {
      chapters.set(id, {
        ref: [`kh${book}`, hymn],
        label: { bn: `খিল ${bnDigits(book)}.${bnDigits(hymn)}`, en: `Khila ${book}.${hymn}` },
        section: { bn: `খিল, অধ্যায় ${bnDigits(book)}`, en: `Khila, Adhyāya ${book}` },
        cite: { bn: `খিল ${bnDigits(book)}.${bnDigits(hymn)}`, en: `Kh ${book}.${hymn}` },
        segments: [],
        numbers: [],
        kinds: [],
      });
    }
    const chapter = chapters.get(id)!;
    const deva = iastToDeva(line, false, false);
    if (chapter.numbers!.at(-1) === verse) {
      const segment = chapter.segments.at(-1)!;
      segment.sa = `${segment.sa.replace(/\u00a0॥$/, "")}\u00a0।<br>${deva}\u00a0॥`;
    } else {
      chapter.segments.push({ sa: `${deva}\u00a0॥` });
      chapter.numbers!.push(verse);
      chapter.kinds!.push("verse");
    }
  }
  const list = [...chapters.values()];
  const left = strays(list);
  if (left) console.log(`  rigveda khila: characters left from the source: ${left}`);
  appendKhila("rigveda", {
    title: { bn: "ঋগ্বেদের খিল", en: "The Ṛgveda's Khila" },
    about: {
      bn: "ঋগ্বেদের খিল বা পরিশিষ্ট, পাঁচটা অধ্যায়ে। এগুলো শাকল সংহিতার বাইরের সূক্ত, কাশ্মীরের পাণ্ডুলিপিতে ঋগ্বেদের সূক্তগুলোর ফাঁকে ফাঁকে পাওয়া যায়। যেমন শ্রীসূক্ত (খিল ২.৬), আর ১.১৯১-এর পরের সাপের মন্ত্র (খিল ২.১), যা কোনো কোনো ঋগ্বেদের বইয়ে ওই সূক্তেরই শেষে জোড়া থাকে। পাঠ শেফটেলোভিৎসের সংস্করণ (১৯০৬) থেকে, GRETIL-এর রোমান হরফের পাঠ থেকে দেবনাগরীতে আনা। সেই পাঠে প্রতিটা শব্দ, এমনকি সমাসের অংশও, আলাদা করে লেখা আর সন্ধি খোলা, তাই এখানেও শব্দগুলো আলাদা। স্বরচিহ্ন নেই। তারাচিহ্ন দেওয়া ঋক্ (যেমন ১৬*) অন্য পাণ্ডুলিপিতে সেই ঋকের পাঠ।",
      en: "The khila, or supplement, of the Ṛgveda, in five adhyāyas: hymns outside the Śākala saṃhitā, found among the Ṛgveda's hymns in the Kashmir manuscript, such as the Śrīsūkta (Khila 2.6) and the snake charm after 1.191 (Khila 2.1), which some Ṛgveda texts join to the end of that hymn. The text is Scheftelowitz's edition (1906), brought into Devanagari from GRETIL's Roman text. That text writes every word apart, even the members of compounds, with the vowel sandhi undone, so the words stand apart here too; it has no accents. A starred verse (16*) is another manuscript's version of that verse.",
    },
    version: {
      ...sanskrit(
        { bn: "খিল, জে. শেফটেলোভিৎসের সংস্করণ, ব্রেসলাউ, ১৯০৬; মুনেও তোকুনাগার ইলেকট্রনিক পাঠ; শব্দ আলাদা করে লেখা", en: "Khila, edition by J. Scheftelowitz, Breslau, 1906; electronic text by Muneo Tokunaga; words written apart" },
        "https://gretil.sub.uni-goettingen.de/gretil/corpustei/transformations/html/sa_RgvedakhilAni.htm",
        { bn: "GRETIL: শুধু রেফারেন্সের জন্য; কপিরাইট মূল সংস্করণের শর্তে", en: "GRETIL: for reference only, on the source edition's terms" }
      ),
      id: "khila",
      label: { bn: "খিল (শব্দ আলাদা করে)", en: "Khila (words divided)" },
      original: false,
    },
    chapters: list,
  });
}

if (ONLY.length === 0) buildRigvedaKhila();

/**
 * The Atharvaveda's Paippalāda saṃhitā, from GRETIL's TEI of Dipak Bhattacharya's edition (Asiatic Society,
 * Calcutta), in IAST: each <lg xml:id="PS_1.2.3"> is kāṇḍa 1, hymn 2, verse 3, its <l>s the lines, which carry
 * their own dandas. The editor's <sic> and <corr> are read as the text; notes and the anuvāka trailers are left
 * out. Its Odisha manuscripts have no accents, so neither has the text.
 */
function buildPaippalada() {
  const file = path.join(VEDAS, "Atharvaveda", "Paippalāda", "GRETIL", "TEI", "sa_paippalAdasaMhitA.xml");
  const body = fs.readFileSync(file, "utf8").split(/<body[^>]*>/)[1].replace(/<note[\s\S]*?<\/note>/g, "").replace(/<trailer[\s\S]*?<\/trailer>/g, "");
  const chapters = new Map<string, ShastraChapter>();
  // Lines are read by their own ids (PS_1.2.3a), since a prose hymn has its lines without an <lg> around them;
  // the lines of one verse are gathered into one segment.
  const verses = new Map<string, { kanda: string; hymn: string; verse: string; lines: string[] }>();
  for (const match of body.matchAll(/<l xml:id="PS_(\d+)\.(\d+)\.(\d+)[a-z]*"[^>]*>([\s\S]*?)<\/l>/g)) {
    const [, kanda, hymn, verse, inner] = match;
    const key = `${kanda}.${hymn}.${verse}`;
    if (!verses.has(key)) verses.set(key, { kanda, hymn, verse, lines: [] });
    // (…) is a refrain the edition abbreviates, kept as …; a hyphen joins a repeated word (diśo-diśaḥ), which
    // Devanagari writes as one; + marks the editor's emendation, and ⟨ ⟩ [ ] * ? his other signs.
    // Some notes sit after the text without a <note> around them ("Bhatt. …", "see 17.27.4b"); ü is u after a
    // vowel without forming a diphthong (titaünā, तितउना), kept apart with a zero-width space, taken out below.
    const text = inner
      .replace(/<[^>]+>/g, " ")
      .replace(/\s\[?(Bhatt\.|see)\s.*$/, "")
      .replace(/ü/g, "\u200bu")
      .replace(/\(…\)/g, "…")
      .replace(/-/g, "")
      .replace(/[+⟨⟩[\]*?·()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    verses.get(key)!.lines.push(iastToDeva(text).replace(/\u200b/g, ""));
  }
  for (const { kanda, hymn, verse, lines } of verses.values()) {
    const id = `${kanda}-${hymn}`;
    if (!chapters.has(id)) {
      chapters.set(id, {
        ref: [kanda, hymn],
        label: { bn: `সূক্ত ${bnDigits(hymn)}`, en: `Sūkta ${hymn}` },
        section: { bn: `কাণ্ড ${bnDigits(kanda)}`, en: `Kāṇḍa ${kanda}` },
        segments: [],
        numbers: [],
        kinds: [],
      });
    }
    const chapter = chapters.get(id)!;
    chapter.segments.push({ sa: joinLines(lines, { dandas: false, close: false }) });
    chapter.numbers!.push(verse);
    chapter.kinds!.push("verse");
  }
  const list = [...chapters.values()];
  const left = strays(list);
  if (left) console.log(`  atharvaveda-paippalada: characters left from the source: ${left}`);
  writeWork(
    {
      slug: "atharvaveda-paippalada",
      title: { bn: "অথর্ৱৱেদসংহিতা (পৈপ্পলাদ)", en: "The Atharvaveda Saṃhitā (Paippalāda)" },
      originalTitles: [{ text: "পৈপ্পলাদসংহিতা", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "ঐতিহ্য অনুসারে পিপ্পলাদ ঋষির শাখা", en: "By tradition, the school of the seer Pippalāda" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১২০০ থেকে ১০০০", en: "Ca. 1200–1000 BCE" },
      period: -1150,
      about: {
        bn: "অথর্ববেদের আরেকটা শাখা, কুড়িটা কাণ্ডে। এটা শৌনক শাখার চেয়ে বড়, আর অনেক জায়গায় পুরোনো পাঠ ধরে রেখেছে। একসময় কাশ্মীরের মাত্র একটা পাণ্ডুলিপি থেকে এর কথা জানা ছিল। পরে ওড়িশায় এর পাণ্ডুলিপি পাওয়া যায়; সেখানে এর পাঠের ঐতিহ্য আজও চলছে। এখানকার পাঠ দীপক ভট্টাচার্যের সংস্করণ থেকে (এশিয়াটিক সোসাইটি, কলকাতা), যা ওড়িশার পাণ্ডুলিপি ধরে তৈরি। সেই পাণ্ডুলিপিতে স্বরচিহ্ন নেই। GRETIL-এর রোমান হরফের পাঠ থেকে দেবনাগরীতে আনা।",
        en: "The other recension of the Atharvaveda, in twenty kāṇḍas, larger than the Śaunaka and in many places keeping an older text. It was long known only from a single manuscript from Kashmir; later a living tradition and manuscripts of it were found in Odisha. The text is Dipak Bhattacharya's edition (Asiatic Society, Calcutta), from the Odisha manuscripts, which have no accents, brought into Devanagari from GRETIL's Roman text.",
      },
      segmentName: { bn: "মন্ত্র", en: "Mantra" },
      versions: [
        {
          ...sanskrit(
            { bn: "পৈপ্পলাদ শাখা; দীপক ভট্টাচার্যের সংস্করণ, এশিয়াটিক সোসাইটি, কলকাতা, ১৯৯৭–২০১৬", en: "Paippalāda recension; edition by Dipak Bhattacharya, Asiatic Society, Calcutta, 1997–2016" },
            "https://gretil.sub.uni-goettingen.de/gretil/corpustei/transformations/html/sa_paippalAdasaMhitA.htm",
            { bn: "GRETIL: শুধু রেফারেন্সের জন্য; কপিরাইট মূল সংস্করণের শর্তে", en: "GRETIL: for reference only, on the source edition's terms" }
          ),
          label: { bn: "সংহিতাপাঠ", en: "Saṃhitāpāṭha" },
        },
      ],
      sections: sectionsOf(list, (chapter) => chapter.ref[0]),
    },
    list
  );
}

if (ONLY.length === 0) buildPaippalada();

/**
 * The Vedas on the library's shelves: the four Vedas in their traditional order, the Yajurveda parted into Black
 * and White, and each work a recension there, named as such (Taittirīya Saṃhitā). Shelf names are Bengali words,
 * so they write ব; the works' own Sanskrit titles keep ৱ.
 */
function shelveVedas() {
  const veda: ShastraShelf = { id: "veda", title: { bn: "বেদ", en: "The Vedas" }, order: 1 };
  const rig: ShastraShelf = { id: "rigveda", title: { bn: "ঋগ্বেদ", en: "Ṛgveda" }, order: 1 };
  const yajur: ShastraShelf = { id: "yajurveda", title: { bn: "যজুর্বেদ", en: "Yajurveda" }, order: 2 };
  const black: ShastraShelf = { id: "krishna", title: { bn: "কৃষ্ণ যজুর্বেদ", en: "Black Yajurveda" }, order: 1 };
  const white: ShastraShelf = { id: "shukla", title: { bn: "শুক্ল যজুর্বেদ", en: "White Yajurveda" }, order: 2 };
  const sama: ShastraShelf = { id: "samaveda", title: { bn: "সামবেদ", en: "Sāmaveda" }, order: 3 };
  const atharva: ShastraShelf = { id: "atharvaveda", title: { bn: "অথর্ববেদ", en: "Atharvaveda" }, order: 4 };
  const shelves: Record<string, [ShastraShelf[], bn: string, en: string]> = {
    rigveda: [[veda, rig], "শাকল সংহিতা", "Śākala Saṃhitā"],
    "yajurveda-taittiriya": [[veda, yajur, black], "তৈত্তিরীয় সংহিতা", "Taittirīya Saṃhitā"],
    "yajurveda-maitrayani": [[veda, yajur, black], "মৈত্রায়ণী সংহিতা", "Maitrāyaṇī Saṃhitā"],
    "yajurveda-kathaka": [[veda, yajur, black], "কাঠক সংহিতা", "Kāṭhaka Saṃhitā"],
    "yajurveda-kapishthala": [[veda, yajur, black], "কপিষ্ঠল-কঠ সংহিতা", "Kapiṣṭhala-Kaṭha Saṃhitā"],
    "yajurveda-madhyandina": [[veda, yajur, white], "বাজসনেয়ী সংহিতা, মাধ্যন্দিন", "Vājasaneyi Saṃhitā, Mādhyandina"],
    "yajurveda-kanva": [[veda, yajur, white], "বাজসনেয়ী সংহিতা, কাণ্ব", "Vājasaneyi Saṃhitā, Kāṇva"],
    "samaveda-kauthuma": [[veda, sama], "কৌথুম সংহিতা", "Kauthuma Saṃhitā"],
    "atharvaveda-shaunaka": [[veda, atharva], "শৌনক সংহিতা", "Śaunaka Saṃhitā"],
    "atharvaveda-paippalada": [[veda, atharva], "পৈপ্পলাদ সংহিতা", "Paippalāda Saṃhitā"],
  };
  for (const [slug, [shelf, bn, en]] of Object.entries(shelves)) {
    const file = path.join(OUT, slug, "work.json");
    const work = JSON.parse(fs.readFileSync(file, "utf8")) as ShastraWork;
    writeJson(file, { ...work, shelf, shelfTitle: { bn, en } });
  }
}

if (ONLY.length === 0) shelveVedas();

/**
 * The New Testament in Greek: the SBL Greek New Testament (Holmes, 2010), from its JSON, one file per book and
 * chapter. Each book is a section, each chapter a chapter, each verse a segment, cited as in English Bibles
 * (Matt 5:3), with the Bengali Bible's book names. The signs that point into the edition's apparatus (⸀ ⸁ ⸂ ⸃
 * ⸄ ⸅, with their numbers), which isn't included, are dropped; [ ], which marks doubtful words in the text itself,
 * is kept. The double brackets and the verses the edition leaves out are handled below.
 */
/**
 * The New Revised Standard Version, Updated Edition (2021), from Sefaria's exports (assets/books/NRSVue): the
 * Tanakh's books, the deuterocanonical books and the New Testament, each a chapter's verses in order. The exports
 * leave out the verses the translation omits rather than leaving their places empty (Matthew 17's twenty-first
 * entry is its 22), so its verses are laid on another text's by `nrsvueOnto`.
 */
const NRSVUE = path.join(ROOT, "assets", "books", "NRSVue");
function readNrsvue(...parts: string[]): string[][] | null {
  const file = path.join(NRSVUE, ...parts, "English", "New Revised Standard Version Updated Edition.json");
  if (!fs.existsSync(file)) return null;
  const text = (JSON.parse(fs.readFileSync(file, "utf8")) as { text: string[][] }).text;
  const book = parts.at(-1)!;
  for (const fix of NRSVUE_FIXES.filter((each) => each.book === book)) {
    const chapter = text[fix.chapter - 1];
    const entry = chapter[fix.verse - 1];
    if (fix.insert !== undefined) chapter.splice(fix.verse, 0, fix.insert);
    else {
      const at = entry.indexOf(fix.split!);
      if (at < 0) throw new Error(`NRSVue ${book} ${fix.chapter}:${fix.verse}: no "${fix.split}"`);
      chapter.splice(fix.verse - 1, 1, entry.slice(0, at).replace(/<br>$/, "").trim(), `${fix.prefix ?? ""}${entry.slice(at).replace(/^<br>/, "")}`);
    }
  }
  return text.map(splitRunTogether);
}

/**
 * Where Sefaria's export of NRSVue runs verses together and has lost the next one's number, or a verse: split at
 * the words that begin the next (with what was lost before them), or put in after the verse, as NRSVue reads.
 */
const NRSVUE_FIXES: Array<{ book: string; chapter: number; verse: number; split?: string; prefix?: string; insert?: string }> = [
  // Joshua 15:36 ran into 15:35, and lost its first town.
  { book: "Joshua", chapter: 15, verse: 35, split: "<br>Adithaim", prefix: "Shaaraim, " },
  // Joshua 18:22 is missing.
  { book: "Joshua", chapter: 18, verse: 21, insert: "Beth-arabah, Zemaraim, Bethel," },
  // 2 Corinthians 6:6 ran into 6:5, and lost its first words.
  { book: "2 Corinthians", chapter: 6, verse: 5, split: "knowledge, patience", prefix: "by purity, " },
];

/**
 * A chapter of Sefaria's export of NRSVue with the verses it runs together set apart again: where an entry goes on
 * with the next verse's number written before its first word (Joshua 12:8's "…Jebusites): 9the king of Jericho"),
 * the entry is split there; a pair the translation itself gives as one ("7,8For the doubter", James 1:7–8) is the
 * first number's, the second left empty. Numbers in the notes don't count.
 */
function splitRunTogether(chapter: string[]): string[] {
  const out: string[] = [];
  for (const entry of chapter) {
    // The notes and note markers blanked out, the same length, so numbers in them aren't taken for verses.
    let masked = entry.replace(/<sup[^>]*>[\s\S]*?<\/sup>/g, (match) => " ".repeat(match.length));
    for (;;) {
      const start = masked.indexOf('<i class="footnote">');
      if (start < 0) break;
      let depth = 0;
      let end = start;
      const tags = /<i\b[^>]*>|<\/i>/g;
      tags.lastIndex = start;
      let match: RegExpExecArray | null;
      while ((match = tags.exec(masked))) {
        depth += match[0] === "</i>" ? -1 : 1;
        end = tags.lastIndex;
        if (!depth) break;
      }
      masked = masked.slice(0, start) + " ".repeat(end - start) + masked.slice(end);
    }
    const cuts: Array<{ at: number; skip: number; extra: number }> = [];
    let last = out.length + 1;
    for (const match of masked.matchAll(/(^|[\s:;,.!?”’)\]—>])(\d{1,3})(?:[,–-](\d{1,3}))?(?=[A-Za-z“‘(<])/g)) {
      const number = Number(match[2]);
      if (number <= last || number > last + 20) continue;
      const to = match[3] ? Number(match[3]) : number;
      cuts.push({ at: match.index! + match[1].length, skip: match[0].length - match[1].length, extra: to - number });
      last = to;
    }
    let from = 0;
    let extra = 0;
    for (const cut of cuts) {
      out.push(entry.slice(from, cut.at).trim(), ...Array(extra).fill(""));
      from = cut.at + cut.skip;
      extra = cut.extra;
    }
    out.push(entry.slice(from).trim(), ...Array(extra).fill(""));
  }
  return out;
}
const NRSVUE_LICENSE = { bn: "© ন্যাশনাল কাউন্সিল অব দ্য চার্চেস অব ক্রাইস্ট ইন দ্য ইউএসএ", en: "© National Council of the Churches of Christ in the USA" };
const nrsvueVersion = (edition: Bilingual, hidden = false): ShastraVersion => ({
  id: "en-nrsvue",
  lang: "en",
  script: "Latn",
  direction: "ltr",
  label: { bn: "ইংরেজি (NRSVue)", en: "English (NRSVue)" },
  edition,
  source: "https://nrsvue.org/",
  license: NRSVUE_LICENSE,
  ...(hidden ? { hidden } : {}),
});

/**
 * A chapter of NRSVue laid on another text's verse numbers: one to one onto the first of the lists of numbers it
 * has as many verses as (so its omissions fall where that text has no verse), or onto 1, 2, 3… where it has as many
 * as the highest number; one verse more than that (Acts 19:41, which SBLGNT has in 19:40) goes with the last.
 * Otherwise none, said so: Sefaria's export runs some verses together (James 1, 2 Corinthians 6).
 */
function nrsvueOnto(verses: string[], lists: string[][], where: string, quiet = false): Map<string, string> {
  const own = verses.map((verse) => sefariaVerse(verse));
  const sorted = lists.map((numbers) => [...numbers].sort((a, b) => Number(a) - Number(b)));
  const fits = sorted.find((numbers) => numbers.length === own.length);
  if (fits) return new Map(fits.map((number, at) => [number, own[at]]));
  const highest = Number(sorted[0].at(-1) ?? 0);
  if (own.length === highest || own.length === highest + 1) {
    const placed = new Map(own.slice(0, highest).map((verse, at) => [String(at + 1), verse]));
    if (own.length > highest) placed.set(String(highest), `${placed.get(String(highest))}<br>${own[highest]}`);
    return placed;
  }
  if (!quiet) console.log(`NRSVue ${where}: ${own.length} verses for ${sorted[0].length} (up to ${highest}); left out`);
  return new Map();
}

/** The New Testament's verses NRSVue leaves out, as later additions, keeping their numbers empty. */
const NRSVUE_OMITS = new Set(["matt 17:21", "matt 18:11", "matt 23:14", "mark 7:16", "mark 9:44", "mark 9:46", "mark 11:26", "mark 15:28", "luke 17:36", "luke 23:17", "john 5:4", "acts 8:37", "acts 15:34", "acts 24:7", "acts 28:29", "rom 16:24"]);

function buildNewTestament() {
  const dir = path.join(ROOT, "assets", "books", "New Testament", "JSON");
  const catalog = JSON.parse(fs.readFileSync(path.join(dir, "books.json"), "utf8")) as Array<{ id: string; name: string; greek_title: string; path: string }>;
  const bengali = [
    "মথি", "মার্ক", "লূক", "যোহন", "প্রেরিত", "রোমীয়", "১ করিন্থীয়", "২ করিন্থীয়", "গালাতীয়", "ইফিষীয়", "ফিলিপীয়", "কলসীয়",
    "১ থিষলনীকীয়", "২ থিষলনীকীয়", "১ তীমথিয়", "২ তীমথিয়", "তীত", "ফিলীমন", "ইব্রীয়", "যাকোব", "১ পিতর", "২ পিতর", "১ যোহন",
    "২ যোহন", "৩ যোহন", "যিহূদা", "প্রকাশিত বাক্য",
  ];
  if (catalog.length !== bengali.length) throw new Error(`New Testament: ${catalog.length} books, ${bengali.length} names`);
  const chapters: ShastraChapter[] = [];
  catalog.forEach((entry, index) => {
    const book = JSON.parse(fs.readFileSync(path.join(dir, entry.path.replace(/^JSON[\\/]/, "")), "utf8")) as { chapters: Array<{ id: number; verses: Array<{ id: number; text: string }> }> };
    const id = entry.id.toLowerCase();
    for (const chapter of book.chapters) {
      chapters.push({
        ref: [id, String(chapter.id)],
        label: { bn: `${bengali[index]} ${bnDigits(chapter.id)}`, en: `${entry.name} ${chapter.id}` },
        section: { bn: bengali[index], en: entry.name },
        cite: { bn: `${bengali[index]} ${bnDigits(chapter.id)}:`, en: `${entry.id} ${chapter.id}:` },
        heading: { text: entry.greek_title, lang: "grc", script: "Grek" },
        segments: chapter.verses.map((verse) => ({ grc: verse.text.replace(/[⸀⸁⸂⸃⸄⸅]\d*/g, "").replace(/\s+/g, " ").trim() })),
        numbers: chapter.verses.map((verse) => String(verse.id)),
        kinds: chapter.verses.map(() => "verse" as const),
      });
    }
  });
  // SBLGNT's double brackets (⟦ ⟧) mark passages it prints but judges later additions: Mark 16:9–20, John 7:53–8:11.
  // Whole verses inside them lose the marks and are noted as such, for the reader to set apart; a passage that opens
  // and closes inside one verse (Mark 16:8's shorter ending) keeps single brackets.
  let bracketed = false;
  for (const chapter of chapters) {
    const variants = chapter.segments.map((segment) => {
      const text = segment.grc.replace(/⟦([^⟦⟧]*)⟧/g, "[$1]");
      const marked = bracketed || text.includes("⟦");
      if (text.includes("⟦")) bracketed = true;
      if (text.includes("⟧")) bracketed = false;
      segment.grc = text.replace(/[⟦⟧]/g, "").replace(/\s+/g, " ").trim();
      return marked ? ("bracketed" as const) : null;
    });
    if (variants.some(Boolean)) chapter.variants = variants;
  }

  // The verses SBLGNT leaves out (Matthew 17:21, Acts 8:37, Romans 16:25–27…), from Scrivener's 1894 Textus
  // Receptus, set in their place and noted as such: found by Maurice Robinson's electronic text (public domain,
  // unaccented), and taken accented from accented.json beside it (scripts/fetch-tr-accented.py) where it has them. A verse SBLGNT already has whole inside the verse before or after it (a closing ἀμήν aside) is
  // only numbered differently there (Acts 19:41, 2 Corinthians 13:14), and isn't added; a verse that repeats one
  // further off (Mark 9:44 and 9:46, as 9:48) still is.
  const trDir = path.join(ROOT, "assets", "books", "New Testament", "Textus Receptus (Scrivener 1894)", "textonly");
  const trFiles = ["MT", "MR", "LU", "JOH", "AC", "RO", "1CO", "2CO", "GA", "EPH", "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS", "1PE", "2PE", "1JO", "2JO", "3JO", "JUDE", "RE"];
  const plainGreek = (text: string) =>
    ` ${text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ς/g, "σ").replace(/[^\p{L}]+/gu, " ").replace(/ αμην$/, "").trim()} `;
  const accentedFile = path.join(trDir, "..", "accented.json");
  const accented: Record<string, string> = fs.existsSync(accentedFile) ? JSON.parse(fs.readFileSync(accentedFile, "utf8")).verses : {};
  let added = 0;
  catalog.forEach((entry, index) => {
    const id = entry.id.toLowerCase();
    const verses = new Map<string, string>();
    let key = "";
    for (const line of fs.readFileSync(path.join(trDir, `${trFiles[index]}.SCV`), "latin1").split(/\r?\n/)) {
      const start = line.match(/^\s+(\d+):(\d+)\s+(.*)$/);
      if (start) {
        key = `${start[1]}:${start[2]}`;
        verses.set(key, start[3]);
      } else if (key && line.trim() && !/^\s*\[/.test(line)) verses.set(key, `${verses.get(key)} ${line.trim()}`);
    }
    for (const [verse, raw] of verses) {
      const [c, n] = verse.split(":");
      const chapter = chapters.find((each) => each.ref[0] === id && each.ref[1] === c);
      if (!chapter || chapter.numbers!.includes(n)) continue;
      const greek = (accented[`${id} ${verse}`]?.replace(/’/g, "ʼ") ?? robinsonToGreek(raw.replace(/\[[^\]]*\]/g, ""))).replace(/\s+/g, " ").trim();
      const whole = plainGreek(greek);
      const near = [String(Number(n) - 1), String(Number(n) + 1)]
        .map((each) => chapter.numbers!.indexOf(each))
        .filter((each) => each >= 0)
        .some((each) => plainGreek(chapter.segments[each].grc).includes(whole));
      if (near) continue;
      const at = chapter.numbers!.findIndex((each) => Number(each) > Number(n));
      const position = at === -1 ? chapter.numbers!.length : at;
      chapter.variants ??= chapter.segments.map(() => null);
      chapter.segments.splice(position, 0, { grc: greek });
      chapter.numbers!.splice(position, 0, n);
      chapter.kinds!.splice(position, 0, "verse");
      chapter.variants.splice(position, 0, "later");
      added++;
    }
  });
  console.log(`new-testament: ${added} verses from the Textus Receptus`);

  // NRSVue beside the Greek, laid on SBLGNT's own verses (it omits about what SBLGNT omits), or on all of them.
  const nrsvue = new Map(catalog.map((entry) => [entry.id.toLowerCase(), readNrsvue("New Testament", entry.name)]));
  for (const chapter of chapters) {
    const english = nrsvue.get(chapter.ref[0])?.[Number(chapter.ref[1]) - 1];
    if (!english) continue;
    const numbers = chapter.numbers as string[];
    const own = numbers.filter((_, at) => chapter.variants?.[at] !== "later");
    const kept = numbers.filter((number) => !NRSVUE_OMITS.has(`${chapter.ref[0]} ${chapter.ref[1]}:${number}`));
    const placed = nrsvueOnto(english, [own, kept, numbers], chapter.label.en);
    chapter.segments.forEach((segment, at) => {
      const text = placed.get(numbers[at]);
      if (text) segment["en-nrsvue"] = text;
    });
  }
  writeWork(
    {
      slug: "new-testament",
      title: { bn: "নূতন নিয়ম", en: "The New Testament" },
      originalTitles: [{ text: "Ἡ Καινὴ Διαθήκη", lang: "grc", script: "Grek", label: { bn: "গ্রিক", en: "Greek" } }],
      author: { bn: "নানা লেখক; ঐতিহ্য অনুসারে প্রেরিতরা ও তাঁদের সঙ্গীরা", en: "Many writers; by tradition, the apostles and their companions" },
      date: { bn: "আনুমানিক ৫০ থেকে ১২০ খ্রিস্টাব্দ", en: "Ca. 50–120 CE" },
      period: 50,
      about: {
        bn: "খ্রিস্টানদের বাইবেলের দ্বিতীয় অংশ, সাতাশটা বই: যিশুর জীবন নিয়ে চারটে সুসমাচার, প্রেরিতদের কার্যবিবরণ, পৌল আর অন্যদের চিঠি, আর প্রকাশিত বাক্য। এখানে মূল গ্রিক পাঠ (কয়নে গ্রিক), সোসাইটি অব বিবলিক্যাল লিটারেচারের সংস্করণ (মাইকেল হোমস, ২০১০), নানা পাণ্ডুলিপি মিলিয়ে তৈরি। পাশে ইংরেজি অনুবাদ নিউ রিভাইজড স্ট্যান্ডার্ড ভার্শনের হালনাগাদ সংস্করণ (NRSVue, ২০২১), টীকাসহ। বইয়ের নাম বাংলা বাইবেলের মতো। এই সংস্করণ যে অংশগুলো জোড়া বন্ধনীতে রাখে, কারণ সেগুলো পরে যোগ হয়েছে (মার্ক ১৬:৯–২০, যোহন ৭:৫৩–৮:১১), সেগুলো আলাদা করে দেখানো। আর যে পদগুলো এই সংস্করণে নেই (মথি ১৭:২১, প্রেরিত ৮:৩৭ ইত্যাদি), সেগুলো প্রচলিত পুরোনো পাঠ (টেক্সটাস রিসেপটাস, স্ক্রিভেনার ১৮৯৪) থেকে নিজের জায়গায় বসানো, চিহ্ন দিয়ে। পাঠক চাইলে এগুলো লুকিয়ে রাখতে পারেন।",
        en: "The books of the second part of the Christian Bible, twenty-seven of them: the four Gospels of the life of Jesus, the Acts of the Apostles, the letters of Paul and others, and Revelation. Here in the original Koine Greek, in the Society of Biblical Literature's edition (Michael W. Holmes, 2010), made from the manuscripts, with the New Revised Standard Version, Updated Edition (NRSVue, 2021) beside it, with its notes. The books are named as the Bengali Bible names them. The passages SBLGNT keeps in double brackets as later additions (Mark 16:9–20, John 7:53–8:11) are set apart; the verses it leaves out (Matthew 17:21, Acts 8:37 and others) are filled in from the Textus Receptus (Scrivener 1894), marked, and can be hidden.",
      },
      segmentName: { bn: "পদ", en: "Verse" },
      versions: [
        {
          id: "grc",
          lang: "grc",
          script: "Grek",
          direction: "ltr",
          label: { bn: "গ্রিক", en: "Greek" },
          edition: { bn: "SBL গ্রিক নূতন নিয়ম, মাইকেল ডব্লিউ. হোমস সম্পাদিত, ২০১০", en: "SBL Greek New Testament, edited by Michael W. Holmes, 2010" },
          source: "https://github.com/Faithlife/SBLGNT",
          license: { bn: "© সোসাইটি অব বিবলিক্যাল লিটারেচার ও লোগোস বাইবেল সফটওয়্যার; CC BY 4.0", en: "© Society of Biblical Literature and Logos Bible Software; CC BY 4.0" },
          original: true,
        },
        nrsvueVersion({ bn: "নিউ রিভাইজড স্ট্যান্ডার্ড ভার্শন, আপডেটেড এডিশন (২০২১), টীকাসহ", en: "New Revised Standard Version, Updated Edition (2021), with its notes" }),
      ],
      sections: withOriginals(sectionsOf(chapters, (chapter) => chapter.ref[0]), chapters),
    },
    chapters
  );
}

const QIRAAT = path.join(ROOT, "assets", "books", "Qiraat");

/**
 * The eight riwāyāt the King Fahd Complex prints, each with its version id, its name in quran-meta's boundary table,
 * and its names: Ḥafṣ and Šuʿba from ʿĀṣim, Warš and Qālūn from Nāfiʿ, ad-Dūrī and as-Sūsī from Abū ʿAmr, al-Bazzī
 * and Qunbul from Ibn Kaṯīr.
 */
const RIWAYAT = [
  { id: "hafs", meta: "Hafs", bn: "হাফস আন আসিম", en: "Ḥafṣ from ʿĀṣim", version: 18 },
  { id: "shuba", meta: "Shuba", bn: "শুবা আন আসিম", en: "Šuʿba from ʿĀṣim", version: 8 },
  { id: "warsh", meta: "Warsh", bn: "ওয়ারশ আন নাফি", en: "Warš from Nāfiʿ", version: 10 },
  { id: "qalun", meta: "Qalun", bn: "কালুন আন নাফি", en: "Qālūn from Nāfiʿ", version: 10 },
  { id: "duri", meta: "Douri", bn: "দুরি আন আবি আমর", en: "ad-Dūrī from Abū ʿAmr", version: 9 },
  { id: "susi", meta: "Sousi", bn: "সুসি আন আবি আমর", en: "as-Sūsī from Abū ʿAmr", version: 9 },
  { id: "bazzi", meta: "Bazzi", bn: "বাযযি আন ইবনে কাসির", en: "al-Bazzī from Ibn Kaṯīr", version: 7 },
  { id: "qunbul", meta: "Qunbul", bn: "কুনবুল আন ইবনে কাসির", en: "Qunbul from Ibn Kaṯīr", version: 7 },
] as const;

/**
 * Each riwāya's text laid on Ḥafṣ's āyahs, by sūra: a map from the Ḥafṣ āyah (or "bismillah", for the line before a
 * sūra) to that riwāya's words there. The riwāyāt count āyahs differently (Warš joins الم to the next āyah, splits
 * al-Fātiḥa's last, and doesn't count its bismillah), so each keeps its own āyah-end numbers, which its font draws,
 * and its words are spread over Ḥafṣ's: between two places where both begin an āyah, Ḥafṣ's āyahs take as many of
 * them as they have words, the last taking the rest. Where the riwāyāt begin their āyahs comes from quran-meta's
 * table of boundaries relative to Ḥafṣ, checked against the text's own count; where they disagree (al-Bazzī and
 * Qunbul in al-Jinn), from counting words.
 */
function riwayatOnHafs(): Map<string, Map<number, Map<string, string>>> {
  type Ayah = { sura_no?: number; sora?: number; aya_text: string };
  const read = (id: string) => {
    const bySurah = new Map<number, string[]>();
    for (const ayah of JSON.parse(fs.readFileSync(path.join(QIRAAT, "riwayat", `${id}.json`), "utf8")) as Ayah[]) {
      const surah = ayah.sura_no ?? ayah.sora!;
      bySurah.set(surah, [...(bySurah.get(surah) ?? []), ayah.aya_text.replace(/\s+/g, " ").trim()]);
    }
    return bySurah;
  };
  const map = JSON.parse(fs.readFileSync(path.join(QIRAAT, "ayah-boundaries.json"), "utf8")) as {
    hafsAyahCounts: number[];
    ayahBoundaryDiffs: Record<string, Record<string, [number[], Array<[number, number]>]>>;
  };
  // An āyah's words, each with the marks and the āyah number that stand apart after it.
  const wordsOf = (text: string) => {
    const words: string[] = [];
    for (const token of text.split(" ")) {
      if (/[ء-يٮ-ۓ]/.test(token) || !words.length) words.push(token);
      else words[words.length - 1] += ` ${token}`;
    }
    return words;
  };
  const hafs = read("hafs");
  const result = new Map<string, Map<number, Map<string, string>>>();
  for (const riwaya of RIWAYAT) {
    const texts = read(riwaya.id);
    const bySurah = new Map<number, Map<string, string>>();
    for (let surah = 1; surah <= 114; surah++) {
      const own = texts.get(surah)!;
      const hafsWords = hafs.get(surah)!.map(wordsOf);
      const rows = new Map<string, string>();
      // Where each of the riwāya's āyahs begins, as a Ḥafṣ āyah and a word in it.
      const diff = riwaya.meta === "Hafs" ? undefined : map.ayahBoundaryDiffs[riwaya.meta][surah];
      let starts: Array<[number, number]> = hafsWords.map((_, at) => [at + 1, 0]);
      if (diff) starts = [...starts.filter(([ayah]) => !diff[0].includes(ayah)), ...diff[1]].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      if (starts.length !== own.length) {
        // By words: each āyah's first word, counted through the sūra, found in Ḥafṣ's.
        const firsts = hafsWords.reduce<number[]>((all, words, at) => [...all, (all[at - 1] ?? 0) + (hafsWords[at - 1]?.length ?? 0)], []);
        let count = 0;
        starts = own.map((text) => {
          const ayah = firsts.findLastIndex((first) => first <= count);
          const start: [number, number] = [ayah + 1, count - firsts[ayah]];
          count += wordsOf(text).length;
          return start;
        });
        console.log(`quran: ${riwaya.id} ${surah} has ${own.length} āyahs, not as quran-meta has them; placed by words`);
      }
      // The places where both begin an āyah, and between them the words spread over Ḥafṣ's āyahs.
      const shared = starts.flatMap(([ayah, word], at) => (word === 0 ? [{ ayah, at }] : []));
      shared.forEach(({ ayah, at }, index) => {
        const next = shared[index + 1] ?? { ayah: hafsWords.length + 1, at: own.length };
        const words = own.slice(at, next.at).flatMap(wordsOf);
        for (let row = ayah; row < next.ayah; row++) {
          const take = row === next.ayah - 1 ? words.length : hafsWords[row - 1].length;
          const placed = words.splice(0, take);
          if (placed.length) rows.set(String(row), placed.join(" "));
        }
      });
      bySurah.set(surah, rows);
    }
    // The bismillah before a sūra, in the riwāyāt that count it as al-Fātiḥa's first āyah, without its number.
    const fatiha = texts.get(1)![0];
    if (fatiha.startsWith(hafs.get(1)![0].split(" ")[0])) {
      const bismillah = fatiha.replace(/\s*[٠-٩]+$/, "");
      for (let surah = 2; surah <= 114; surah++) if (surah !== 9) bySurah.get(surah)!.set("bismillah", bismillah);
    }
    result.set(riwaya.id, bySurah);
  }
  return result;
}

/**
 * nquran.com's notes on the ten readings (al-qirāʾāt al-ʿašr aṣ-ṣuġrā), by sūra and Ḥafṣ āyah: for each word that is
 * read differently, who reads it how, "ورش عن نافع: قرأ بتغليظ اللام", as the site sets them out, line by line.
 */
function qiraatNotes(): Map<number, Map<number, string>> {
  const data = JSON.parse(fs.readFileSync(path.join(QIRAAT, "nquran-10-qiraat.json"), "utf8")) as { surahs: Record<string, Record<string, { raw_text?: string }>> };
  const readers = new Set(
    "باقي الرواة|كل الرواة|نافع|قالون|ورش|ابن كثير|البزي|قنبل|أبو عمرو|أبي عمرو|الدوري|السوسي|ابن عامر|هشام|ابن ذكوان|عاصم|شعبة|حفص|حمزة|خلف|خلاد|الكسائي|أبو الحارث|أبو جعفر|أبي جعفر|ابن وردان|ابن جماز|يعقوب|رويس|روح|خلف العاشر|إسحاق|إدريس".split("|")
  );
  const notes = new Map<number, Map<number, string>>();
  for (const [surah, ayahs] of Object.entries(data.surahs)) {
    const bySurah = new Map<number, string>();
    for (const [ayah, { raw_text }] of Object.entries(ayahs)) {
      const blocks: string[] = [];
      for (const block of (raw_text ?? "").split(/في قوله تعالى\n\{[^}]*\} - رقم الآية: \d+\n/)) {
        const lines = block.split("\n").map((line) => line.trim()).filter((line) => line && line !== ".");
        if (lines[0] !== "في قوله تعالى" || !lines[1]) continue;
        const groups: Array<{ who: string[]; how: string[] }> = [];
        let joining = false;
        for (const line of lines.slice(2)) {
          const group = groups.at(-1);
          if (line === "عن") joining = true;
          else if (readers.has(line)) {
            if (joining && group && !group.how.length) group.who[group.who.length - 1] += ` عن ${line}`;
            else if (group && !group.how.length) group.who.push(line);
            else groups.push({ who: [line], how: [] });
            joining = false;
          } else if (group) group.how.push(line);
          else groups.push({ who: [], how: [line] });
        }
        const said = groups.map(({ who, how }) => (who.length ? `${who.join("، ")}: ${how.join(" ")}` : how.join(" ")));
        blocks.push([`<b>${lines[1].replace(/^\{|\}$/g, "")}</b>`, ...said].join("<br>"));
      }
      if (blocks.length) bySurah.set(Number(ayah), blocks.join("<br><br>"));
    }
    notes.set(Number(surah), bySurah);
  }
  return notes;
}

/** Corpus Coranicum's names for those it gives a reading to, where they're in German, in English. */
function coranicumReader(name: string): string {
  const places: Record<string, string> = { Hedschas: "the Hijaz", "dem Hedschas": "the Hijaz", "dem Ḥiǧāz": "the Ḥiǧāz", Irak: "Iraq", "dem Irak": "Iraq", Syrien: "Syria", Mekka: "Mecca", Madina: "Medina", Jemen: "Yemen", "dem Jemen": "Yemen", Nordarabien: "northern Arabia", "dem Oman": "Oman" };
  const place = (text: string) => text.replace(/^(.*?)(;.*)?$/, (_, head: string) => places[head.trim()] ?? head.trim());
  const fixed: Record<string, string> = {
    "unbenannt (ohne nähere Angaben)": "unnamed",
    Referenztext: "the reference text (Cairo, 1924)",
    "grammatisch möglich": "grammatically possible",
    "grammatisch korrekte Lesart": "a grammatically correct reading",
    "akzeptable Lesart": "an acceptable reading",
    "inakzeptable Lesart": "an unacceptable reading",
    "allgemein übliche Lesart": "the common reading",
    "der Prophet": "the Prophet",
    "Einige Koranexegeten": "some exegetes",
    "Einige Koranleser": "some readers",
    "Einige Leute": "some people",
    "Einige aus dem Stamm Asad": "some of the tribe of Asad",
    "einige (Grammatiker?, Koranleser?)": "some (grammarians? readers?)",
    "einige [Leser, Überlieferer, Gelehrte,..?]": "some (readers, transmitters, scholars?)",
    "In einigen, nicht näher bezeichneten Kodizes": "some codices, unnamed",
    "nach nicht näher bezeichneten Kodizes": "unnamed codices",
    "nicht näher bezeichneter Korankodex": "an unnamed codex",
    "Nach einigen Textvarianten": "some textual variants",
    "Lesart der Beduinen": "the reading of the Bedouin",
    "Lesart eines Beduinen": "the reading of a Bedouin",
    "Lesart der Leute": "the reading of the people",
    "Lesart nicht näher spezifizierter Leute (qaum „Volk; Leute“)": "the reading of some people (qaum)",
    "Mehrheit der Leser": "most readers",
    "Mehrheit der Leute aus Madina": "most of the people of Medina",
    "Mutter von Sufyān b. ʿUyaina": "the mother of Sufyān b. ʿUyaina",
    "al-Ḫalīl im Kitāb al-ʿAin": "al-Ḫalīl, in the Kitāb al-ʿAin",
    "Koranleser der Städte (ʾamṣār \"Heerlager\")": "the readers of the garrison cities (ʾamṣār)",
    "Wortform der Anṣār": "the word as the Anṣār say it",
    "jemenitische Wortform": "the word as it is said in Yemen",
    "Mögliche Wortfom": "a possible form of the word",
    "zitierter Korantext": "the Qurʾān as quoted",
    Prophetengefährten: "the Prophet's companions",
    "al-muṣḥaf (ohne nähere Angabe)": "al-muṣḥaf (unspecified)",
    "Ohne Angabe": "unspecified",
    "keine Angabe": "unspecified",
    "Mehrheitslesart Kufa": "the reading of most in Kufa",
  };
  const trimmed = name.trim();
  if (fixed[trimmed]) return fixed[trimmed];
  const patterns: Array<[RegExp, (rest: string) => string]> = [
    [/^Anhänger des (.*)$/, (rest) => `the followers of ${rest}`],
    [/^Gefährten des (.*)$/, (rest) => `the companions of ${rest}`],
    [/^Kodizes des (.*)$/, (rest) => `the codices of ${rest}`],
    [/^Kodex de[rs] (.*)$/, (rest) => `the codex of ${rest}`],
    [/^Korankodex der Leute (?:aus|von) (.*)$/, (rest) => `the codex of the people of ${place(rest)}`],
    [/^Koranleser (?:in|im) (.*)$/, (rest) => `the readers of ${place(rest)}`],
    [/^Lesart erwähnt von: (.*)$/, (rest) => `a reading mentioned by ${rest}`],
    [/^Lesart der Leute aus (.*)$/, (rest) => `the reading of the people of ${place(rest)}`],
    [/^Lesart aus (.*?)(?:; einige Koranleser aus .*)?$/, (rest) => `the reading of ${place(rest)}`],
    [/^Leute aus (.*)$/, (rest) => `the people of ${place(rest)}`],
    [/^Textvariante de[rs] (.*)$/, (rest) => `a textual variant of ${rest}`],
    [/^Wortform des Stammes (.*)$/, (rest) => `the word as the tribe of ${rest} says it`],
    [/^Wortform der Leute aus (.*)$/, (rest) => `the word as the people of ${place(rest)} say it`],
    [/^Wortform aus (.*)$/, (rest) => `the word as it is said in ${place(rest)}`],
  ];
  for (const [pattern, english] of patterns) {
    const match = trimmed.match(pattern);
    if (match) return english(match[1].trim());
  }
  return trimmed;
}

/**
 * Corpus Coranicum's variant readings, by sūra and āyah: each reading's words in transliteration, after those it's
 * given to, one to a line, in the order of the words they change.
 */
function coranicumVariants(): Map<number, Map<number, string>> {
  const xml = fs.readFileSync(path.join(QIRAAT, "corpus-coranicum", "allvariants.xml"), "utf8");
  const found: Array<{ surah: number; ayah: number; word: number; line: string }> = [];
  for (const [, item] of xml.matchAll(/<item xml:id="variant_\d+">([\s\S]*?)<\/item>/g)) {
    const who = [...item.matchAll(/<persName[^>]*>([^<]*)<\/persName>/g)].map(([, name]) => coranicumReader(name));
    const words = [...item.matchAll(/<w n="(\d+):(\d+):(\d+)">([^<]*)/g)];
    if (!words.length) continue;
    const [, surah, ayah, word] = words[0].map(Number);
    const reading = words.map(([, , , , text]) => text.trim()).filter(Boolean).join(" ");
    found.push({ surah, ayah, word, line: `${[...new Set(who)].join(", ")}: <i>${reading}</i>` });
  }
  const variants = new Map<number, Map<number, string>>();
  found.sort((a, b) => a.surah - b.surah || a.ayah - b.ayah || a.word - b.word);
  for (const { surah, ayah, line } of found) {
    const bySurah = variants.get(surah) ?? new Map<number, string>();
    variants.set(surah, bySurah);
    bySurah.set(ayah, bySurah.has(ayah) ? `${bySurah.get(ayah)}<br>${line}` : line);
  }
  return variants;
}

/**
 * The Quran, from the Quran collection's per-sūra JSON: the Arabic in Uthmani orthography (Ḥafṣ from ʿĀṣim, Tanzil)
 * beside Saheeh International's English, and, to switch on, the modern (Imlāʾī) Arabic and the English of
 * Pickthall and Yusuf Ali. Āyahs are cited sūra:āyah (2:255). The bismillah, which the Arabic files put inside the
 * first āyah of every sūra but the first and the ninth, is set apart as an unnumbered line before it, as printed
 * copies do, with each translation's own wording of it from 1:1. Saheeh International's notes are kept after their
 * āyah, its markers raised; the verse numbers it writes into its text are dropped. In the menus, the qirāʾāt from
 * assets/books/Qiraat (kept out of git): the eight riwāyāt laid on Ḥafṣ's āyahs (riwayatOnHafs), each in its
 * font, nquran.com's notes on the ten readings (qiraatNotes) and Corpus Coranicum's variants (coranicumVariants).
 */
function buildQuran() {
  const dir = path.join(ROOT, "assets", "books", "Quran");
  const read = <T>(file: string) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as T;
  type Chapter = { verses: Array<{ id: number; text?: string; translation?: string; footnotes?: string }> };
  const surahs = read<Array<{ id: number; name: string; transliteration: string; translation: string; type: string; total_verses: number }>>("Metadata/chapters.json");
  const editions = [
    { id: "ar", folder: "Arabic/uthmani" },
    { id: "ar-simple", folder: "Arabic/simple" },
    { id: "en", folder: "English/en-saheeh" },
    { id: "en-pickthall", folder: "English/en-pickthall" },
    { id: "en-yusufali", folder: "English/en-yusuf-ali" },
  ];
  const chapterOf = (folder: string, n: number) => read<Chapter>(`${folder}/chapters/${String(n).padStart(3, "0")}.json`);
  // Saheeh International: "(1) In the name of Allāh,[2] …", with its notes apart, "[2]- Allāh is …".
  const saheeh = (verse: Chapter["verses"][number], withNotes: boolean) => {
    const text = (verse.translation ?? "").replace(/^\(\d+\)\s*/, "").replace(/\[(\d+)\]/g, "<sup>$1</sup>");
    if (!withNotes || !verse.footnotes) return withNotes ? text : text.replace(/<sup>\d+<\/sup>/g, "");
    const notes = verse.footnotes
      .split(/\n+/)
      .map((note) => note.trim())
      .filter(Boolean)
      .map((note) => `<i>${note.replace(/^\[(\d+)\]-?\s*/, "<sup>$1</sup> ")}</i>`);
    return [text, ...notes].join("<br>");
  };
  const textOf = (id: string, verse: Chapter["verses"][number], withNotes = true) =>
    id === "en" ? saheeh(verse, withNotes) : (verse.text ?? verse.translation ?? "").replace(/\s+/g, " ").trim();
  // Each edition's bismillah: the first āyah of al-Fātiḥa.
  const bismillah = Object.fromEntries(editions.map((edition) => [edition.id, textOf(edition.id, chapterOf(edition.folder, 1).verses[0], false)]));

  const chapters: ShastraChapter[] = surahs.map((surah) => {
    const texts = Object.fromEntries(editions.map((edition) => [edition.id, chapterOf(edition.folder, surah.id).verses]));
    if (texts.ar.length !== surah.total_verses) throw new Error(`Quran ${surah.id}: ${texts.ar.length} āyahs, ${surah.total_verses} expected`);
    const separate = surah.id !== 1 && surah.id !== 9;
    const segments: ShastraSegment[] = [];
    const numbers: Array<string | null> = [];
    const kinds: SegmentKind[] = [];
    if (separate) {
      segments.push({ ...bismillah });
      numbers.push(null);
      kinds.push("speaker");
    }
    texts.ar.forEach((verse, index) => {
      segments.push(
        Object.fromEntries(
          editions.map((edition) => {
            let text = textOf(edition.id, texts[edition.id][index]);
            // The Arabic's first āyah begins with the bismillah, which is now its own line.
            if (separate && index === 0 && edition.id.startsWith("ar") && text.startsWith(bismillah[edition.id])) text = text.slice(bismillah[edition.id].length).trim();
            return [edition.id, text];
          })
        )
      );
      numbers.push(String(verse.id));
      kinds.push("verse");
    });
    const kind = surah.type === "meccan" ? { bn: "মক্কী", en: "Meccan" } : { bn: "মাদানী", en: "Medinan" };
    return {
      ref: [String(surah.id)],
      // By name, as readers know the sūras; the number is in the citation and the contents.
      label: { bn: QURAN_NAMES_BN[surah.id - 1], en: quranNameEn(surah.transliteration) },
      section: { bn: "সূরা", en: "Sūras" },
      cite: { bn: `${bnDigits(surah.id)}:`, en: `${surah.id}:` },
      heading: { text: surah.name, lang: "ar", script: "Arab", gloss: { bn: `সূরা ${bnDigits(surah.id)} · ${kind.bn}`, en: `Sūra ${surah.id}, “${surah.translation}” · ${kind.en}` } },
      segments,
      numbers,
      kinds,
    };
  });

  const tanzil = { bn: "Tanzil প্রকল্প: না বদলে, উৎস উল্লেখ করে", en: "Tanzil Project: verbatim, with attribution" };
  const arabic = (id: string, label: Bilingual, edition: Bilingual, hidden = false): ShastraVersion => ({
    id,
    lang: "ar",
    script: "Arab",
    direction: "rtl",
    label,
    edition,
    source: "https://tanzil.net/download/",
    license: tanzil,
    original: true,
    ...(hidden ? { hidden } : {}),
  });
  const english = (id: string, label: Bilingual, edition: Bilingual, source: string, license: Bilingual, hidden = false): ShastraVersion => ({
    id,
    lang: "en",
    script: "Latn",
    direction: "ltr",
    label,
    edition,
    source,
    license,
    ...(hidden ? { hidden } : {}),
  });
  const oldTranslation = { bn: "পুরোনো অনুবাদ, পাবলিক ডোমেইনে", en: "An old translation, out of copyright" };

  // The qirāʾāt, to switch on: the eight riwāyāt on Ḥafṣ's āyahs, nquran.com's notes on the ten readings, and
  // Corpus Coranicum's variant readings.
  const riwayat = riwayatOnHafs();
  const notes = qiraatNotes();
  const variants = coranicumVariants();
  for (const chapter of chapters) {
    const surah = Number(chapter.ref[0]);
    chapter.segments.forEach((segment, at) => {
      const number = chapter.numbers![at];
      for (const riwaya of RIWAYAT) {
        const text = riwayat.get(riwaya.id)!.get(surah)!.get(number ?? "bismillah");
        if (text) segment[`ar-${riwaya.id}`] = text;
      }
      if (number === null) return;
      const note = notes.get(surah)?.get(Number(number));
      if (note) segment["ar-qiraat"] = note;
      const variant = variants.get(surah)?.get(Number(number));
      if (variant) segment.variants = variant;
    });
  }
  const kfgqpc = { bn: "বাদশাহ ফাহাদ কুরআন মুদ্রণ কমপ্লেক্সের শর্তে", en: "On the King Fahd Complex's terms" };
  const riwayaVersions = RIWAYAT.map(
    (riwaya): ShastraVersion => ({
      id: `ar-${riwaya.id}`,
      lang: "ar",
      script: "Arab",
      direction: "rtl",
      label: { bn: `আরবি (${riwaya.bn})`, en: `Arabic (${riwaya.en})` },
      edition: {
        bn: `${riwaya.bn}: মদিনার বাদশাহ ফাহাদ কমপ্লেক্সের মুসহাফের পাঠ (ইউনিকোড, সংস্করণ ${bnDigits(riwaya.version)}), নিজের আয়াত-গণনায়`,
        en: `${riwaya.en}, from the King Fahd Complex's mushaf, Medina (Unicode text, version ${riwaya.version}), with its own āyah count`,
      },
      source: "https://qurancomplex.gov.sa/en/techquran/dev/",
      license: kfgqpc,
      original: true,
      font: `kfgqpc-${riwaya.id}`,
      hidden: true,
    })
  );
  writeWork(
    {
      slug: "quran",
      title: { bn: "কুরআন", en: "The Qurʾān" },
      originalTitles: [{ text: "القرآن الكريم", lang: "ar", script: "Arab", label: { bn: "আরবি", en: "Arabic" } }],
      author: { bn: "ইসলামি বিশ্বাসে আল্লাহর বাণী, মুহাম্মদের কাছে অবতীর্ণ", en: "In Islamic belief, the word of God, revealed to Muhammad" },
      date: { bn: "৬১০ থেকে ৬৩২ খ্রিস্টাব্দ", en: "610–632 CE" },
      period: 610,
      about: {
        bn: "ইসলামের মূল গ্রন্থ, একশো চোদ্দোটা সূরায়। ঐতিহ্য মতে তেইশ বছর ধরে মক্কা আর মদিনায় নাজিল হয়েছিল। আরবি পাঠ উসমানি লিপির রীতিতে, হাফস আন আসিমের পাঠ অনুযায়ী, তানজিল থেকে। পাশে সহীহ ইন্টারন্যাশনালের ইংরেজি অনুবাদ, টীকাসহ। চাইলে আধুনিক বানানের আরবি, আর পিকথল ও ইউসুফ আলীর ইংরেজিও দেখা যায়। রেফারেন্স এভাবে: ২:২৫৫ (সূরা:আয়াত)। প্রথম আর নবম ছাড়া প্রতিটা সূরার শুরুর বিসমিল্লাহ আলাদা লাইনে, নম্বর ছাড়া। কলামের মেনুতে কিরাআতও আছে: মদিনার বাদশাহ ফাহাদ কমপ্লেক্সের মুসহাফে আট রিওয়ায়াতের পুরো পাঠ (হাফস, শুবা, ওয়ারশ, কালুন, দুরি, সুসি, বাযযি, কুনবুল), প্রতিটা নিজের ফন্টে; দশ কিরাআতের আরবি টীকা; আর কর্পাস কোরানিকুমের পাঠভেদ। রিওয়ায়াতগুলো আয়াত গোনে আলাদাভাবে, তাই প্রতিটার নিজের আয়াত-নম্বর তার পাঠের ভেতরেই থাকে, আর হাফসের আয়াতের পাশে বসে।",
        en: "The scripture of Islam, in a hundred and fourteen sūras, revealed by tradition over twenty-three years in Mecca and Medina. The Arabic is in Uthmani orthography, in the reading of Ḥafṣ from ʿĀṣim (Tanzil), beside Saheeh International's English, with its notes. The Arabic in modern spelling and the English of Pickthall and Yusuf Ali can be switched on. Āyahs are cited sūra:āyah (2:255). The bismillah that opens every sūra but the first and the ninth is a line of its own, unnumbered. The columns' menus hold the readings too: the eight riwāyāt of the King Fahd Complex's mushaf in full (Ḥafṣ, Šuʿba, Warš, Qālūn, ad-Dūrī, as-Sūsī, al-Bazzī, Qunbul), each in its own font; Arabic notes on the ten readings; and Corpus Coranicum's variant readings. The riwāyāt count āyahs differently, so each keeps its own āyah numbers within its text, set beside Ḥafṣ's āyahs.",
      },
      segmentName: { bn: "আয়াত", en: "Āyah" },
      versions: [
        arabic("ar", { bn: "আরবি", en: "Arabic" }, { bn: "উসমানি বানানরীতি, পুরো হরকতসহ; হাফস আন আসিমের পাঠ", en: "Uthmani orthography, fully vocalised; Ḥafṣ from ʿĀṣim" }),
        english(
          "en",
          { bn: "ইংরেজি (সহীহ ইন্টারন্যাশনাল)", en: "English (Saheeh International)" },
          { bn: "সহীহ ইন্টারন্যাশনাল, নূর ইন্টারন্যাশনাল সেন্টারের সংশোধিত সংস্করণ, টীকাসহ", en: "Saheeh International, as revised by the Noor International Center, with its notes" },
          "https://quranenc.com/en/browse/english_saheeh/",
          { bn: "© নূর ইন্টারন্যাশনাল সেন্টার; QuranEnc", en: "© Noor International Center; QuranEnc" }
        ),
        arabic("ar-simple", { bn: "আরবি (আধুনিক বানান)", en: "Arabic (modern spelling)" }, { bn: "ইমলায়ি, আধুনিক বানান, পুরো হরকতসহ; হাফস আন আসিমের পাঠ", en: "Imlāʾī, modern spelling, fully vocalised; Ḥafṣ from ʿĀṣim" }, true),
        english("en-pickthall", { bn: "ইংরেজি (পিকথল)", en: "English (Pickthall)" }, { bn: "মারমাডিউক পিকথল, ১৯৩০", en: "Marmaduke Pickthall, 1930" }, "https://github.com/fawazahmed0/quran-api", oldTranslation, true),
        english("en-yusufali", { bn: "ইংরেজি (ইউসুফ আলী)", en: "English (Yusuf Ali)" }, { bn: "আবদুল্লাহ ইউসুফ আলী, ১৯৩৪", en: "Abdullah Yusuf Ali, 1934" }, "https://github.com/fawazahmed0/quran-api", oldTranslation, true),
        ...riwayaVersions,
        {
          id: "ar-qiraat",
          lang: "ar",
          script: "Arab",
          direction: "rtl",
          label: { bn: "দশ কিরাআত (আরবি টীকা)", en: "The ten readings (Arabic notes)" },
          edition: {
            bn: "nquran.com-এর টীকা: দশ কিরাআতের (আল-কিরাআত আল-আশর আস-সুগরা) বিশজন রাবি প্রতিটি আয়াতের কোন শব্দ কীভাবে পড়েন",
            en: "nquran.com's notes: how the twenty transmitters of the ten readings (al-qirāʾāt al-ʿašr aṣ-ṣuġrā) read each āyah's words",
          },
          source: "https://www.nquran.com/ar/index.php?group=tb1&tpath=2",
          license: { bn: "লাইসেন্সের উল্লেখ নেই", en: "Licence not stated" },
          hidden: true,
        },
        {
          id: "variants",
          lang: "ar-Latn",
          script: "Latn",
          direction: "ltr",
          label: { bn: "পাঠভেদ (কর্পাস কোরানিকুম)", en: "Variant readings (Corpus Coranicum)" },
          edition: {
            bn: "বার্লিন-ব্রান্ডেনবুর্গ একাডেমির কর্পাস কোরানিকুম: প্রাচীন সূত্রে লেখা ১৮,০০০ পাঠভেদ, প্রচলিত আর অপ্রচলিত দুই-ই, লাতিন হরফে, কারির নামসহ",
            en: "Corpus Coranicum, Berlin-Brandenburg Academy: 18,000 variant readings recorded in the early sources, canonical and not, transliterated, with who read them",
          },
          source: "https://corpuscoranicum.de/",
          license: { bn: "CC BY-SA 4.0", en: "CC BY-SA 4.0" },
          hidden: true,
        },
      ],
      // A list of the sūras by name, each with its Arabic name, rather than a grid of numbers.
      sections: [
        {
          id: "surah",
          title: { bn: "সূরা", en: "Sūras" },
          list: true,
          chapters: chapters.map((chapter) => ({
            ref: chapter.ref,
            label: chapter.label,
            number: Number(chapter.ref[0]),
            segments: chapter.segments.length,
            original: { text: chapter.heading!.text, lang: "ar", script: "Arab" },
          })),
        },
      ],
    },
    chapters
  );
}

if (want("new-testament")) buildNewTestament();
if (want("quran") && fs.existsSync(QIRAAT)) buildQuran();

const HADITH = path.join(ROOT, "assets", "books", "Hadith");
// The hadith stand together in the library, the Sunni collections and the Shia Four Books each on a shelf of its own.
const HADITH_SHELF: ShastraShelf = { id: "hadith", title: { bn: "হাদিস", en: "Hadith" }, order: 1 };
const SUNNI_SHELF: ShastraShelf = { id: "sunni", title: { bn: "সুন্নি হাদিসগ্রন্থ", en: "Sunni hadith collections" }, order: 1 };
const SHIA_SHELF: ShastraShelf = { id: "four-books", title: { bn: "শিয়া হাদিসগ্রন্থ", en: "Shia hadith collections" }, order: 2 };

/** A number in Arabic-Indic digits (١٢), for Arabic headings. */
const arabicDigits = (n: number | string) => String(n).replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);

type HadithTitles = Record<string, Record<string, Bilingual & { ar?: string }>>;
const hadithTitles = () => JSON.parse(fs.readFileSync(path.join(ROOT, "data", "hadith-titles.json"), "utf8")) as HadithTitles;

/** The eight Sunni collections from hadith-api: its id for each, and what the work says of itself. */
const SUNNI_HADITH: Array<{
  id: string;
  slug: string;
  title: Bilingual;
  original: string;
  cite: Bilingual;
  author: Bilingual;
  date: Bilingual;
  period: number;
  translation: Bilingual;
  about: Bilingual;
}> = [
  {
    id: "malik",
    slug: "muwatta",
    title: { bn: "মুয়াত্তা মালিক", en: "The Muwaṭṭaʾ of Mālik" },
    original: "موطأ مالك",
    cite: { bn: "মুয়াত্তা ", en: "Muwaṭṭaʾ " },
    author: { bn: "মালিক ইবনে আনাস (মৃত্যু ৭৯৫)", en: "Mālik ibn Anas (d. 795)" },
    date: { bn: "আনুমানিক ৭৬০ থেকে ৭৯৫ খ্রিস্টাব্দ, মদিনায়", en: "Ca. 760–795 CE, in Medina" },
    period: 770,
    translation: { bn: "আয়েশা বিউলির অনুবাদ", en: "ʿAʾisha Bewley's translation" },
    about: {
      bn: "টিকে থাকা সবচেয়ে পুরোনো হাদিস ও ফিকহের সংকলনগুলোর একটা, মদিনার ইমাম মালিকের। নবির হাদিসের পাশে সাহাবি আর তাবেয়িদের কথা ও মদিনার প্রচলিত রীতিও আছে, বিষয় ধরে সাজানো। পাঠ ইয়াহইয়া ইবনে ইয়াহইয়া আল-লাইসির বর্ণনায়।",
      en: "One of the oldest surviving collections of hadith and law, by Mālik, the imam of Medina. Beside the Prophet's sayings it gives those of his companions and their successors and the practice of Medina, arranged by subject. The text is Yaḥyā ibn Yaḥyā al-Laythī's recension.",
    },
  },
  {
    id: "bukhari",
    slug: "bukhari",
    title: { bn: "সহিহ বুখারি", en: "Ṣaḥīḥ al-Bukhārī" },
    original: "صحيح البخاري",
    cite: { bn: "বুখারি ", en: "Bukhārī " },
    author: { bn: "মুহাম্মদ ইবনে ইসমাইল আল-বুখারি (মৃত্যু ৮৭০)", en: "Muḥammad ibn Ismāʿīl al-Bukhārī (d. 870)" },
    date: { bn: "আনুমানিক ৮৩০ থেকে ৮৪৬ খ্রিস্টাব্দ", en: "Ca. 830–846 CE" },
    period: 846,
    translation: { bn: "মুহাম্মদ মুহসিন খানের অনুবাদ", en: "Muhammad Muhsin Khan's translation" },
    about: {
      bn: "সুন্নি ইসলামে কুরআনের পরে সবচেয়ে প্রামাণ্য বলে গণ্য গ্রন্থ। বুখারি ষোলো বছর ধরে হাজার হাজার বর্ণনা থেকে কেবল সেগুলো বেছে নেন, যেগুলোর বর্ণনাকারীদের ধারা (ইসনাদ) তাঁর কড়া শর্ত পূরণ করে। সাজানো ৯৭টা কিতাবে (বিষয়ে)।",
      en: "Held in Sunni Islam to be the most authentic book after the Qurʾān. Over sixteen years al-Bukhārī chose, from many thousands of reports, only those whose chains of narrators (isnād) met his strict conditions. Arranged in 97 books by subject.",
    },
  },
  {
    id: "muslim",
    slug: "muslim",
    title: { bn: "সহিহ মুসলিম", en: "Ṣaḥīḥ Muslim" },
    original: "صحيح مسلم",
    cite: { bn: "মুসলিম ", en: "Muslim " },
    author: { bn: "মুসলিম ইবনুল হাজ্জাজ (মৃত্যু ৮৭৫)", en: "Muslim ibn al-Ḥajjāj (d. 875)" },
    date: { bn: "আনুমানিক ৮৫০ থেকে ৮৭৫ খ্রিস্টাব্দ", en: "Ca. 850–875 CE" },
    period: 860,
    translation: { bn: "আবদুল হামিদ সিদ্দিকীর অনুবাদ", en: "Abdul Hamid Siddiqui's translation" },
    about: {
      bn: "সুন্নি ইসলামের দ্বিতীয় সহিহ গ্রন্থ, বুখারির পাশে। একই হাদিসের নানা বর্ণনা এক জায়গায় রাখায় তুলনা করা সহজ। প্রথমে হাদিস বাছাইয়ের নিয়ম নিয়ে মুসলিমের নিজের ভূমিকা।",
      en: "The second of Sunni Islam's two Ṣaḥīḥs, beside al-Bukhārī's. It keeps the different versions of a hadith together, so they can be compared. It opens with Muslim's own introduction on how reports are to be judged.",
    },
  },
  {
    id: "ibnmajah",
    slug: "ibn-majah",
    title: { bn: "সুনানে ইবনে মাজাহ", en: "Sunan Ibn Mājah" },
    original: "سنن ابن ماجه",
    cite: { bn: "ইবনে মাজাহ ", en: "Ibn Mājah " },
    author: { bn: "ইবনে মাজাহ আল-কাজভিনি (মৃত্যু ৮৮৭)", en: "Ibn Mājah al-Qazwīnī (d. 887)" },
    date: { bn: "আনুমানিক ৮৬০ থেকে ৮৮৭ খ্রিস্টাব্দ", en: "Ca. 860–887 CE" },
    period: 875,
    translation: { bn: "নাসিরুদ্দিন আল-খাত্তাবের অনুবাদ (দারুসসালাম)", en: "Nasiruddin al-Khattab's translation (Darussalam)" },
    about: {
      bn: "ছয় প্রধান সুন্নি হাদিসগ্রন্থের (সিহাহ সিত্তাহ) শেষটা। বিধান ধরে সাজানো সুনান, এতে এমন অনেক হাদিস আছে যা বাকি পাঁচটায় নেই; তার কিছু দুর্বল বলে গণ্য। আধুনিক মুহাদ্দিসদের মান (গ্রেড) ইংরেজির নিচে দেওয়া।",
      en: "The last of the six major Sunni collections. A sunan, arranged by law, with many hadiths the other five lack, some of them counted weak. Modern scholars' grades are given under the English.",
    },
  },
  {
    id: "abudawud",
    slug: "abu-dawud",
    title: { bn: "সুনানে আবু দাউদ", en: "Sunan Abī Dāwūd" },
    original: "سنن أبي داود",
    cite: { bn: "আবু দাউদ ", en: "Abū Dāwūd " },
    author: { bn: "আবু দাউদ আস-সিজিস্তানি (মৃত্যু ৮৮৯)", en: "Abū Dāwūd as-Sijistānī (d. 889)" },
    date: { bn: "আনুমানিক ৮৬০ থেকে ৮৮৯ খ্রিস্টাব্দ", en: "Ca. 860–889 CE" },
    period: 870,
    translation: { bn: "আহমদ হাসানের অনুবাদ", en: "Ahmad Hasan's translation" },
    about: {
      bn: "ছয় প্রধান সুন্নি হাদিসগ্রন্থের একটা, ফিকহের বিধানের হাদিস ধরে সাজানো সুনান। আবু দাউদ নিজে কোন হাদিস দুর্বল তা অনেক জায়গায় বলে দিয়েছেন। আধুনিক মুহাদ্দিসদের মান (গ্রেড) ইংরেজির নিচে দেওয়া।",
      en: "One of the six major Sunni collections: a sunan, gathering the hadiths that rulings of law rest on. Abū Dāwūd often says himself where a report is weak. Modern scholars' grades are given under the English.",
    },
  },
  {
    id: "tirmidhi",
    slug: "tirmidhi",
    title: { bn: "জামে তিরমিজি", en: "Jāmiʿ at-Tirmidhī" },
    original: "جامع الترمذي",
    cite: { bn: "তিরমিজি ", en: "Tirmidhī " },
    author: { bn: "আবু ঈসা আত-তিরমিজি (মৃত্যু ৮৯২)", en: "Abū ʿĪsā at-Tirmidhī (d. 892)" },
    date: { bn: "আনুমানিক ৮৭০ থেকে ৮৮৪ খ্রিস্টাব্দ", en: "Ca. 870–884 CE" },
    period: 880,
    translation: { bn: "আবু খলিলের অনুবাদ (দারুসসালাম)", en: "Abu Khaliyl's translation (Darussalam)" },
    about: {
      bn: "ছয় প্রধান সুন্নি হাদিসগ্রন্থের একটা। তিরমিজি প্রতিটা হাদিসের পরে তার মান (সহিহ, হাসান, গরিব) আর কোন ফকিহ কী মত দিয়েছেন তা বলেন, তাই এটা মাজহাবগুলোর তুলনার উৎসও। আধুনিক মুহাদ্দিসদের মান ইংরেজির নিচে দেওয়া।",
      en: "One of the six major Sunni collections. After each hadith at-Tirmidhī gives its grade (ṣaḥīḥ, ḥasan, gharīb) and how the jurists ruled on it, so it is also a source for comparing the schools of law. Modern scholars' grades are given under the English.",
    },
  },
  {
    id: "nasai",
    slug: "nasai",
    title: { bn: "সুনানে নাসাঈ", en: "Sunan an-Nasāʾī" },
    original: "سنن النسائي",
    cite: { bn: "নাসাঈ ", en: "Nasāʾī " },
    author: { bn: "আহমদ ইবনে শুআইব আন-নাসাঈ (মৃত্যু ৯১৫)", en: "Aḥmad ibn Shuʿayb an-Nasāʾī (d. 915)" },
    date: { bn: "আনুমানিক ৮৮০ থেকে ৯১৫ খ্রিস্টাব্দ", en: "Ca. 880–915 CE" },
    period: 900,
    translation: { bn: "নাসিরুদ্দিন আল-খাত্তাবের অনুবাদ (দারুসসালাম)", en: "Nasiruddin al-Khattab's translation (Darussalam)" },
    about: {
      bn: "ছয় প্রধান সুন্নি হাদিসগ্রন্থের একটা, আস-সুনান আস-সুগরা (আল-মুজতাবা), নাসাঈর বড় সুনান থেকে বাছাই করা। বর্ণনাকারী যাচাইয়ে কড়া বলে বুখারি-মুসলিমের পরেই এর স্থান ধরা হয়। আধুনিক মুহাদ্দিসদের মান ইংরেজির নিচে দেওয়া।",
      en: "One of the six major Sunni collections: as-Sunan aṣ-Ṣughrā (al-Mujtabā), chosen from an-Nasāʾī's larger Sunan. Strict about its narrators, it is often ranked next after the two Ṣaḥīḥs. Modern scholars' grades are given under the English.",
    },
  },
  {
    id: "nawawi",
    slug: "nawawi-40",
    title: { bn: "নববির চল্লিশ হাদিস", en: "An-Nawawī's Forty Hadith" },
    original: "الأربعون النووية",
    cite: { bn: "চল্লিশ হাদিস ", en: "Forty Hadith " },
    author: { bn: "ইয়াহইয়া ইবনে শারাফ আন-নববি (মৃত্যু ১২৭৭)", en: "Yaḥyā ibn Sharaf an-Nawawī (d. 1277)" },
    date: { bn: "আনুমানিক ১২৭০ খ্রিস্টাব্দ, দামেস্কে", en: "Ca. 1270 CE, in Damascus" },
    period: 1270,
    translation: { bn: "ইংরেজি অনুবাদ", en: "An English translation" },
    about: {
      bn: "দ্বীনের মূল কথাগুলো ধরে রাখা বিয়াল্লিশটা হাদিস, নববির বাছাই, বিশেষ করে বুখারি ও মুসলিম থেকে। সবচেয়ে বেশি মুখস্থ করা আর ব্যাখ্যা করা হাদিস-সংকলন।",
      en: "Forty-two hadiths held to sum up the religion, chosen by an-Nawawī, mostly from al-Bukhārī and Muslim. The most memorised and most commented hadith collection.",
    },
  },
];

const hadithApiVersions = (translation: Bilingual, bengali: boolean): ShastraVersion[] => [
  {
    id: "ar",
    lang: "ar",
    script: "Arab",
    direction: "rtl",
    label: { bn: "আরবি", en: "Arabic" },
    edition: { bn: "পুরো হরকতসহ আরবি পাঠ, ইসনাদসহ", en: "The Arabic, fully vocalised, with its chains of narrators" },
    source: "https://github.com/fawazahmed0/hadith-api",
    license: { bn: "hadith-api: আনলাইসেন্স (পাবলিক ডোমেইন)", en: "hadith-api: the Unlicense (public domain)" },
    original: true,
  },
  ...(bengali
    ? [
        {
          id: "bn",
          lang: "bn",
          script: "Beng",
          direction: "ltr",
          label: { bn: "বাংলা", en: "Bengali" },
          edition: { bn: "বাংলা অনুবাদ, hadith-api-তে যেমন (অনুবাদকের নাম দেওয়া নেই)", en: "A Bengali translation, as in hadith-api (its translator isn't named)" },
          source: "https://github.com/fawazahmed0/hadith-api",
          license: { bn: "অনুবাদের স্বত্ব অনুবাদক ও প্রকাশকের", en: "The translation's copyright is its translator's and publisher's" },
        } satisfies ShastraVersion,
      ]
    : []),
  {
    id: "en",
    lang: "en",
    script: "Latn",
    direction: "ltr",
    label: { bn: "ইংরেজি", en: "English" },
    edition: { bn: `${translation.bn}, sunnah.com-এ যেমন; নিচে আধুনিক মুহাদ্দিসদের মান (গ্রেড), যেখানে আছে`, en: `${translation.en}, as on sunnah.com; under it, modern scholars' grades where given` },
    source: "https://github.com/fawazahmed0/hadith-api",
    license: { bn: "অনুবাদের স্বত্ব অনুবাদক ও প্রকাশকের", en: "The translation's copyright is its translator's and publisher's" },
  },
];

/** A bāb's heading as a row of its own, unnumbered, across the columns: its Arabic, and its number and English name. */
const babRow = (bab: Bab, withBengali: boolean) => ({
  ...(bab.arabic && { ar: bab.arabic }),
  // Some have no number of their own (Bukhārī's first in kitāb 2): the English alone.
  ...(withBengali && { bn: [bab.number ? `বাব ${bnDigits(bab.number)}` : "বাব", bab.bengali].filter(Boolean).join(": ") }),
  en: bab.number ? (bab.english ? `Chapter ${bab.number}: ${bab.english}` : `Chapter ${bab.number}`) : bab.english || "Chapter",
});

/**
 * The Sunni collections, each from hadith-api: a page per kitāb (the book of a subject: prayer, fasting), its hadiths
 * numbered through the collection as sunnah.com numbers them and cited so (Bukhārī 1). The Arabic, with its chains of
 * narrators, beside the English, with modern scholars' grades under it where hadith-api gives them. The kitābs are
 * named in Bengali and English (data/hadith-titles.json) and in Arabic, as hadith-json names them, matched by text.
 */
function buildSunniHadith(book: (typeof SUNNI_HADITH)[number]) {
  const titles = hadithTitles()[book.id] ?? {};
  const chapters: ShastraChapter[] = [];
  const hadiths = readApiBook(path.join(HADITH, "sunni"), book.id);
  // The Muwaṭṭaʾ's Bengali sits a row or two off its hadith in places; data/muwatta-bengali-moves.json puts it back.
  if (book.id === "malik") {
    const { moves } = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "muwatta-bengali-moves.json"), "utf8")) as { moves: Record<string, number> };
    const byNumber = new Map(hadiths.map((hadith) => [hadith.number, hadith]));
    const texts = Object.entries(moves).map(([from, to]) => ({ text: byNumber.get(Number(from))!.bengali, to: byNumber.get(to)! }));
    for (const from of Object.keys(moves)) byNumber.get(Number(from))!.bengali = "";
    for (const { text, to } of texts) {
      if (to.bengali) throw new Error(`muwatta-bengali-moves: ${to.number} has its own Bengali`);
      to.bengali = text;
    }
  }
  // hadith-api has only 3 of the 92 hadiths of Muslim's introduction; sunnah.com's page for it has them all, its
  // in-book place one behind hadith-api's number (its 2 is hadith-api's 3; hadith-api's 1 has no hadith).
  if (book.id === "muslim") {
    const byNumber = new Map(hadiths.filter((hadith) => hadith.reference.book === 0).map((hadith) => [hadith.number, hadith]));
    const intro = readSunnahBook(path.join(HADITH, "sunni", "sunnah-html", "muslim")).find((page) => page.page === "introduction");
    for (const item of intro?.items ?? []) {
      if (!("hadith" in item)) continue;
      const hadith = byNumber.get(item.hadith.inBook + 1);
      if (!hadith) continue;
      if (!hadith.english.trim()) hadith.english = item.hadith.english;
      if (!hadith.arabic.trim()) hadith.arabic = item.hadith.arabic;
    }
    // Its Bengali, which hadith-api lacks too, is the Hadith Academy's, from iHadis (`ihadis/muslim-intro.json`): its
    // 94 hadiths found among these by their Arabic's words. Where it splits one in two (sunnah.com's 58, 77) both
    // go to it; where it joins two (its 36 is 36 and 37), it's cut where the second begins, which goes to the row
    // after. Its 1, which sunnah.com lacks, fills hadith-api's empty 1, with its Arabic; its last runs on into
    // Muslim's closing words.
    const joined: Record<number, string> = { 36: "হাজ্জাজ ইবনু শা‘ইর (রহঃ)" };
    const file = path.join(HADITH, "sunni", "ihadis", "muslim-intro.json");
    if (fs.existsSync(file)) {
      const words = arabicWords;
      const rows = [...byNumber.values()].filter((hadith) => hadith.arabic.trim()).map((hadith) => ({ hadith, words: new Set(words(hadith.arabic)) }));
      const bengali = new Map<number, string[]>();
      const items = JSON.parse(fs.readFileSync(file, "utf8")) as Array<{ arabic: string; narrator: string | null; bengali: string }>;
      items.forEach((item, at) => {
        const own = words(item.arabic);
        const scored = rows.map((row) => ({ row, part: within(own, row.words), whole: within([...row.words], new Set(own)) }));
        // The row most alike both ways: sunnah.com's 15 holds all of iHadis's 16 too, but 16 is 16.
        const best = scored.reduce((a, b) => (b.part + b.whole > a.part + a.whole ? b : a));
        const text = ihadisBengali(item);
        const cut = joined[at + 1] ? text.indexOf(joined[at + 1]) : -1;
        if (joined[at + 1] && cut < 0) throw new Error(`muslim-intro: iHadis ${at + 1} has no "${joined[at + 1]}"`);
        if (Math.max(best.part, best.whole) >= 0.85 && cut >= 0) {
          const next = rows[rows.indexOf(best.row) + 1].hadith.number;
          bengali.set(best.row.hadith.number, [...(bengali.get(best.row.hadith.number) ?? []), text.slice(0, cut).trim()]);
          bengali.set(next, [...(bengali.get(next) ?? []), text.slice(cut).trim()]);
        } else if (Math.max(best.part, best.whole) >= 0.85) bengali.set(best.row.hadith.number, [...(bengali.get(best.row.hadith.number) ?? []), text]);
        else if (at === 0 && byNumber.get(1) && !byNumber.get(1)!.arabic.trim()) {
          byNumber.get(1)!.arabic = item.arabic;
          bengali.set(1, [text]);
        } else throw new Error(`muslim-intro: iHadis ${at + 1} matches none`);
      });
      for (const [number, texts] of bengali) if (!byNumber.get(number)!.bengali.trim()) byNumber.get(number)!.bengali = texts.join(" ");
    }
  }
  // The hadiths hadith-api has no Bengali for take iHadis's, where it has the book.
  const ihadis = { malik: "muwatta-malik", bukhari: "bukhari", muslim: "muslim", ibnmajah: "ibn-majah", abudawud: "abu-dawud", tirmidhi: "tirmidhi", nasai: "nasai" }[book.id];
  if (ihadis) {
    // First the Arabic hadith-api lacks, for rows with only a translation or with nothing (a lost hadith).
    const skip = new Set<number>(
      book.id === "malik" ? (JSON.parse(fs.readFileSync(path.join(ROOT, "data", "muwatta-bengali-moves.json"), "utf8")) as { noArabic: number[] }).noArabic : []
    );
    const arabic = fillIhadisArabic(path.join(HADITH, "sunni", "ihadis", `${ihadis}.json`), hadiths, skip);
    if (arabic.length) console.log(`${book.slug}: ${arabic.length} hadiths' Arabic from iHadis`);
    // What iHadis can't fill, hadith-json can (sunnah.com's own rows for another chain, Tirmidhī 2787.2).
    const json = readHadithJson(path.join(HADITH, "sunni", "hadith-json", `${book.id}.json`));
    const more = fillIhadisArabic(json, hadiths);
    // And two no order finds, by hand: the Muwaṭṭaʾ's 1597 (Mālik on a slave's oath), one of five sayings there of which
    // hadith-api has only one, and Muslim 6529, which sunnah.com puts after 6531 (hadith-json's 1722 and 6369).
    const byHand: Record<string, Record<number, number>> = { malik: { 1597: 1722 }, muslim: { 6529: 6369 } };
    for (const [number, id] of Object.entries(byHand[book.id] ?? {})) {
      const hadith = hadiths.find((each) => each.number === +number)!;
      const source = json.find((each) => each.id === id);
      if (!source || hadith.arabic.trim()) continue;
      hadith.arabic = source.arabic;
      if (!hadith.english.trim()) hadith.english = source.english ?? "";
      more.push(hadith.number);
    }
    if (more.length) console.log(`${book.slug}: ${more.join(", ")}'s Arabic from hadith-json`);
    // And the hadiths it has that no row has, each in a row of its own after the one before it.
    const added = addMissing(hadiths, json, (after, number, item) => ({
      ...after,
      number,
      arabic: item.arabic,
      english: item.english ?? "",
      bengali: "",
      grades: [],
      reference: { ...after.reference, hadith: -1 },
      added: true,
    }));
    if (added.length) console.log(`${book.slug}: ${added.length} hadiths added from hadith-json (${added.join(", ")})`);
    if (book.id === "malik") {
      const { after } = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "muwatta-bengali-moves.json"), "utf8")) as { after: Record<string, number> };
      for (const [from, to] of Object.entries(after)) {
        const [source, target] = [+from, to].map((number) => hadiths.find((hadith) => hadith.number === number));
        if (!source || !target || target.bengali.trim()) throw new Error(`muwatta-bengali-moves: can't move ${from} to ${to}`);
        [target.bengali, source.bengali] = [source.bengali, ""];
      }
    }
    // Where a row's Bengali runs on into the hadith of a row just added, data/hadith-bengali-splits.json gives it that part.
    const splits = (JSON.parse(fs.readFileSync(path.join(ROOT, "data", "hadith-bengali-splits.json"), "utf8")) as Record<string, unknown>)[book.slug] as
      | Array<{ in: string; from?: string; until?: string; to?: string }>
      | undefined;
    for (const split of splits ?? []) {
      const [source, target] = [split.in, split.to].map((number) => number && hadiths.find((hadith) => hadith.number === +number));
      const find = (marker: string | undefined, fallback: number, after = 0) => {
        if (marker === undefined) return fallback;
        const index = source ? source.bengali.indexOf(marker, after) : -1;
        if (index < 0) throw new Error(`hadith-bengali-splits: ${book.slug} ${split.in} has no "${marker}"`);
        return index;
      };
      if (!source || (split.to && (!target || target.bengali.trim()))) throw new Error(`hadith-bengali-splits: can't move ${book.slug} ${split.in} to ${split.to}`);
      const start = find(split.from, 0);
      const end = find(split.until, source.bengali.length, start);
      if (target) target.bengali = source.bengali.slice(start, end).trim();
      source.bengali = `${source.bengali.slice(0, start).trim()} ${source.bengali.slice(end).trim()}`.trim();
    }
    // Bukhārī 5709–5712 are one row in every edition, the Arabic and English at 5709, but the Bengali tells ʿĀʾisha's
    // part apart, at 5712: there go the Arabic and English from where she begins (once hadith-json's are added, which has
    // them as one too).
    if (book.id === "bukhari") {
      const [from, to] = [5709, 5712].map((number) => hadiths.find((hadith) => hadith.number === number)!);
      const arabic = from.arabic.indexOf("قَالَ وَقَالَتْ عَائِشَةُ");
      const english = from.english.indexOf("`Aisha added:");
      if (arabic < 0 || english < 0) throw new Error("bukhari 5709: ʿĀʾisha's part not found");
      if (!to.arabic.trim()) {
        [from.arabic, to.arabic] = [from.arabic.slice(0, arabic).trim(), from.arabic.slice(arabic).trim()];
        [from.english, to.english] = [from.english.slice(0, english).trim(), from.english.slice(english).trim()];
      }
    }
    const filled = fillIhadisGaps(path.join(HADITH, "sunni", "ihadis", `${ihadis}.json`), hadiths);
    if (filled) console.log(`${book.slug}: ${filled} hadiths' Bengali from iHadis`);
  }
  // In the Muwaṭṭaʾ both run a hadith on into the next in places; the moves file's cuts keep each to its own.
  if (book.id === "malik") {
    const { cuts } = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "muwatta-bengali-moves.json"), "utf8")) as {
      cuts: Record<string, { from?: string; to?: string; carry?: boolean }>;
    };
    for (const [number, cut] of Object.entries(cuts).sort((a, b) => +a[0] - +b[0])) {
      const at = hadiths.findIndex((hadith) => hadith.number === +number);
      const hadith = hadiths[at];
      if (!hadith.bengali.trim()) continue;
      const find = (marker: string) => {
        const index = hadith.bengali.indexOf(marker);
        if (index < 0) throw new Error(`muwatta-bengali-moves: ${number} has no "${marker}"`);
        return index;
      };
      if (cut.from) hadith.bengali = hadith.bengali.slice(find(cut.from));
      if (cut.to) {
        const rest = hadith.bengali.slice(find(cut.to));
        hadith.bengali = hadith.bengali.slice(0, find(cut.to)).trim();
        if (cut.carry) hadiths[at + 1].bengali = `${rest} ${hadiths[at + 1].bengali}`.trim();
      }
    }
  }
  const withBengali = hadiths.some((hadith) => hadith.bengali.trim());
  const { babs, refs, kitabs } = sunnahBabs(path.join(HADITH, "sunni", "sunnah-babs", `${book.id}.json`), hadiths, path.join(HADITH, "sunni", "sunnah-html", book.id));
  // Muslim's 1, which only iHadis has, goes under the introduction's first headings, as there.
  if (book.id === "muslim" && babs.has(2) && !babs.has(1) && hadiths.find((hadith) => hadith.number === 1)?.arabic.trim()) {
    babs.set(1, babs.get(2)!);
    babs.delete(2);
  }
  let lastKitab = "";
  for (const hadith of hadiths) {
    const arabic = hadithArabic(hadith.arabic);
    const grades = hadith.grades.map((grade) => `${grade.grade.trim()} (${grade.name.trim()})`).join("; ");
    const english = [hadithEnglish(hadith.english), grades && `<i>${grades}</i>`].filter(Boolean).join("<br>");
    const bengali = hadithBengali(hadith.bengali, book.id === "abudawud");
    // Some hadiths are only in the Bengali (Muslim 852–853, Mālik 470–471): they keep their row.
    if (!arabic && !hadith.english.trim() && !bengali) continue;
    // A hadith whose number falls back into an earlier kitāb's range joins that kitāb's page.
    // Where sunnah.com's pages place it, it goes on that kitāb's page; one added from hadith-json, on the row's before it.
    const kitab = ("added" in hadith && lastKitab) || kitabs.get(hadith.number) || hadith.kitab;
    lastKitab = kitab;
    let chapter = chapters.find((each) => each.ref[0] === kitab);
    if (!chapter) {
      // A collection of one kitāb (the Forty) is named as the work.
      const title = titles[kitab] ?? { ...book.title, ar: book.original };
      chapter = {
        ref: [kitab],
        label: { bn: title.bn, en: title.en },
        section: { bn: "কিতাব", en: "Books" },
        cite: book.cite,
        heading: { text: title.ar!, lang: "ar", script: "Arab", gloss: { bn: `কিতাব ${bnDigits(kitab)}`, en: `Book ${kitab}` } },
        segments: [],
        numbers: [],
        kinds: [],
      };
      chapters.push(chapter);
    }
    for (const bab of babs.get(hadith.number) ?? []) {
      chapter.segments.push(babRow(bab, withBengali));
      chapter.numbers!.push(null);
      chapter.kinds!.push("speaker");
    }
    chapter.segments.push({ ...(arabic && { ar: arabic }), ...(bengali && { bn: bengali }), ...(hadith.english.trim() && { en: english }) });
    chapter.numbers!.push(String(hadith.number));
    chapter.kinds!.push("paragraph");
  }
  writeWork(
    {
      slug: book.slug,
      title: book.title,
      originalTitles: [{ text: book.original, lang: "ar", script: "Arab", label: { bn: "আরবি", en: "Arabic" } }],
      author: book.author,
      date: book.date,
      period: book.period,
      about: {
        bn: [
          book.about.bn,
          `আরবি পাঠ বর্ণনাকারীদের ধারাসহ, পাশে ${withBengali ? "একটা বাংলা অনুবাদ আর " : ""}${book.translation.bn}।`,
          babs.size ? "প্রতিটা বাবের (অনুচ্ছেদের) শিরোনাম তার হাদিসগুলোর আগে, sunnah.com থেকে।" : "",
          refs.size
            ? `হাদিস-নম্বর পুরো গ্রন্থ জুড়ে, hadith-api যেভাবে গোনে (sunnah.com-এর, মুহাম্মাদ ফুয়াদ আবদুল বাকির নম্বর নয়); রেফারেন্স এভাবে: ${book.cite.bn}${bnDigits(1)}।`
            : `হাদিস-নম্বর পুরো গ্রন্থ জুড়ে, sunnah.com যেভাবে গোনে; রেফারেন্স এভাবে: ${book.cite.bn}${bnDigits(1)}।`,
        ]
          .filter(Boolean)
          .join(" "),
        en: [
          book.about.en,
          `The Arabic, with its chains of narrators, stands beside ${withBengali ? "a Bengali translation and " : ""}${book.translation.en[0].toLowerCase()}${book.translation.en.slice(1)}.`,
          babs.size ? "Each bāb's (chapter's) heading stands before its hadiths, from sunnah.com." : "",
          refs.size
            ? `Hadiths are numbered through the book as hadith-api numbers them (not as sunnah.com does, after Muḥammad Fuʾād ʿAbd al-Bāqī), and cited as ${book.cite.en}1.`
            : `Hadiths are numbered through the book as sunnah.com numbers them, and cited as ${book.cite.en}1.`,
        ]
          .filter(Boolean)
          .join(" "),
      },
      segmentName: { bn: "হাদিস", en: "Hadith" },
      versions: hadithApiVersions(book.translation, withBengali),
      sections: [
        {
          id: "kitab",
          title: { bn: "কিতাব", en: "Books" },
          list: true,
          chapters: chapters.map((chapter) => ({
            ref: chapter.ref,
            label: chapter.label,
            number: Number(chapter.ref[0]),
            segments: chapter.kinds!.filter((kind) => kind !== "speaker").length,
            original: { text: chapter.heading!.text, lang: "ar", script: "Arab" },
          })),
        },
      ],
      shelf: [HADITH_SHELF, SUNNI_SHELF],
    },
    chapters
  );
}

for (const book of SUNNI_HADITH) if (want(book.slug) && fs.existsSync(HADITH)) buildSunniHadith(book);

/**
 * Six more Sunni books, as sunnah.com shows them (its pages saved by tools into assets/books/Hadith/sunni/sunnah-html):
 * the forty-hadith books' elders and the books of conduct and devotion beside the six. Each is numbered as sunnah.com
 * numbers it through the book, except Bulūgh al-Marām, where sunnah.com gives most hadiths only their place in their
 * kitāb, so it is cited by kitāb and place (Bulūgh 1:5).
 */
const SUNNAH_BOOKS: Array<{
  id: string;
  slug: string;
  title: Bilingual;
  original: string;
  cite: Bilingual;
  author: Bilingual;
  date: Bilingual;
  period: number;
  byKitab?: boolean;
  translation: Bilingual;
  /** iHadis's book, whose Bengali goes with the hadiths it's found to be, and its publisher. */
  bengali?: { slug: string; publisher: Bilingual };
  about: Bilingual;
}> = [
  {
    id: "darimi",
    slug: "darimi",
    title: { bn: "সুনানে দারিমি", en: "Sunan ad-Dārimī" },
    original: "سنن الدارمي",
    cite: { bn: "দারিমি ", en: "Dārimī " },
    author: { bn: "আবদুল্লাহ ইবনে আবদুর রহমান আদ-দারিমি (মৃত্যু ৮৬৯)", en: "ʿAbd Allāh ibn ʿAbd ar-Raḥmān ad-Dārimī (d. 869)" },
    date: { bn: "নবম শতক, সমরকন্দে", en: "9th century CE, in Samarkand" },
    period: 860,
    translation: { bn: "", en: "" },
    about: {
      bn: "আল-বুখারির শিক্ষক আদ-দারিমির সুনান, ফিকহের বিষয় ধরে সাজানো। কেউ কেউ ইবনে মাজাহর জায়গায় একে ছয় প্রধান গ্রন্থের একটা ধরেন। শুরুর লম্বা ভূমিকায় নবির জীবন আর ইলমের মর্যাদার কথা। শুধু আরবি।",
      en: "The sunan of ad-Dārimī, a teacher of al-Bukhārī's, arranged by the subjects of law. Some count it among the six major collections in place of Ibn Mājah's. Its long introduction is on the Prophet's life and the worth of knowledge. The Arabic only.",
    },
  },
  {
    id: "adab",
    slug: "al-adab-al-mufrad",
    title: { bn: "আল-আদাবুল মুফরাদ", en: "Al-Adab al-Mufrad" },
    original: "الأدب المفرد",
    cite: { bn: "আদাবুল মুফরাদ ", en: "Adab " },
    author: { bn: "মুহাম্মদ ইবনে ইসমাইল আল-বুখারি (মৃত্যু ৮৭০)", en: "Muḥammad ibn Ismāʿīl al-Bukhārī (d. 870)" },
    date: { bn: "নবম শতক", en: "9th century CE" },
    period: 850,
    translation: { bn: "sunnah.com-এর ইংরেজি অনুবাদ", en: "sunnah.com's English translation" },
    bengali: { slug: "adabul-mufrad", publisher: { bn: "আহসান পাবলিকেশন্স", en: "Ahsan Publications" } },
    about: {
      bn: "আল-বুখারির আরেক সংকলন, আদব নিয়ে: মা-বাবা, আত্মীয়, প্রতিবেশী, অতিথি, দাস, শিশু আর মানুষের সঙ্গে চলাফেরা। সাহিহর মতো কড়া শর্তে নয়, তাই সাহাবিদের কথা আর কিছু দুর্বল বর্ণনাও আছে।",
      en: "Al-Bukhārī's other collection, on conduct: towards parents, kin, neighbours, guests, slaves and children, and among people. Not held to the conditions of his Ṣaḥīḥ, so it also has the companions' sayings and some weaker reports.",
    },
  },
  {
    id: "shamail",
    slug: "shamail-muhammadiyya",
    title: { bn: "শামায়েলে তিরমিজি", en: "Ash-Shamāʾil al-Muḥammadiyya" },
    original: "الشمائل المحمدية",
    cite: { bn: "শামায়েল ", en: "Shamāʾil " },
    author: { bn: "মুহাম্মদ ইবনে ঈসা আত-তিরমিজি (মৃত্যু ৮৯২)", en: "Muḥammad ibn ʿĪsā at-Tirmidhī (d. 892)" },
    date: { bn: "নবম শতক", en: "9th century CE" },
    period: 880,
    translation: { bn: "sunnah.com-এর ইংরেজি অনুবাদ", en: "sunnah.com's English translation" },
    bengali: { slug: "shamayele-tirmidhi", publisher: { bn: "ইমাম পাবলিকেশন্স", en: "Imam Publications" } },
    about: {
      bn: "আত-তিরমিজির ছোট বই, নবির চেহারা, পোশাক, খাওয়া, ঘুম, ইবাদত আর চরিত্র নিয়ে: অধ্যায় ধরে নবির একটা ছবি। ইংরেজির নিচে আধুনিক মুহাদ্দিসদের মান (গ্রেড), যেখানে আছে।",
      en: "At-Tirmidhī's short book on the Prophet's appearance, dress, eating, sleep, worship and character: a portrait of him, chapter by chapter. Modern scholars' grades are given under the English where sunnah.com has them.",
    },
  },
  {
    id: "riyadussalihin",
    slug: "riyad-as-salihin",
    title: { bn: "রিয়াদুস সালিহিন", en: "Riyāḍ aṣ-Ṣāliḥīn" },
    original: "رياض الصالحين",
    cite: { bn: "রিয়াদুস সালিহিন ", en: "Riyāḍ " },
    author: { bn: "ইয়াহইয়া ইবনে শারাফ আন-নববি (মৃত্যু ১২৭৭)", en: "Yaḥyā ibn Sharaf an-Nawawī (d. 1277)" },
    date: { bn: "১২৭০ খ্রিস্টাব্দ, দামেস্কে", en: "1270 CE, in Damascus" },
    period: 1270,
    translation: { bn: "sunnah.com-এর ইংরেজি অনুবাদ", en: "sunnah.com's English translation" },
    bengali: { slug: "riyadus-salihin", publisher: { bn: "তাওহীদ পাবলিকেশন্স", en: "Tawheed Publications" } },
    about: {
      bn: "আন-নববির বাছাই করা হাদিস, আদব, ইবাদত আর অন্তরের কাজ নিয়ে, তিনশোর বেশি বাবে, প্রতিটা বাব কোরআনের আয়াত দিয়ে শুরু। মসজিদে আর ঘরে সবচেয়ে বেশি পড়া হাদিসের বইগুলোর একটা।",
      en: "An-Nawawī's selection of hadiths on conduct, worship and the inner life, in more than three hundred bābs, each opening with verses of the Qurʾān. One of the most read hadith books, in mosques and at home.",
    },
  },
  {
    id: "mishkat",
    slug: "mishkat-al-masabih",
    title: { bn: "মিশকাতুল মাসাবিহ", en: "Mishkāt al-Maṣābīḥ" },
    original: "مشكاة المصابيح",
    cite: { bn: "মিশকাত ", en: "Mishkāt " },
    author: { bn: "আল-খতিব আত-তিবরিজি (মৃত্যু ১৩৪০), আল-বাগাভির মাসাবিহুস সুন্নাহ বাড়িয়ে", en: "Al-Khaṭīb at-Tibrīzī (d. 1340), enlarging al-Baghawī's Maṣābīḥ as-Sunna" },
    date: { bn: "১৩৩৭ খ্রিস্টাব্দ", en: "1337 CE" },
    period: 1337,
    translation: { bn: "জেমস রবসনের অনুবাদ", en: "James Robson's translation" },
    bengali: { slug: "mishkatul-masabih", publisher: { bn: "হাদিস একাডেমি", en: "Hadith Academy" } },
    about: {
      bn: "আল-বাগাভির মাসাবিহুস সুন্নাহর হাদিসগুলো, আত-তিবরিজি প্রতিটার উৎস বলে দিয়ে আর নতুন হাদিস জুড়ে। প্রতিটা বাব তিন ভাগে: বুখারি-মুসলিমের, অন্য গ্রন্থের, আর তিবরিজির যোগ করা। উপমহাদেশের মাদ্রাসায় পড়ানো হয়। sunnah.com-এ নেই এমন দুটো কিতাব (২৫, ২৬) iHadis থেকে: আরবি আর বাংলা, ইংরেজি ছাড়া।",
      en: "The hadiths of al-Baghawī's Maṣābīḥ as-Sunna, with at-Tibrīzī naming each one's source and adding more. Each bāb in three parts: from al-Bukhārī and Muslim, from the other books, and at-Tibrīzī's additions. Taught in the madrasas of South Asia. The two kitābs sunnah.com lacks (25 and 26) are from iHadis: the Arabic and the Bengali, without English.",
    },
  },
  {
    id: "bulugh",
    slug: "bulugh-al-maram",
    title: { bn: "বুলুগুল মারাম", en: "Bulūgh al-Marām" },
    original: "بلوغ المرام من أدلة الأحكام",
    cite: { bn: "বুলুগুল মারাম ", en: "Bulūgh " },
    author: { bn: "ইবনে হাজার আল-আসকালানি (মৃত্যু ১৪৪৯)", en: "Ibn Ḥajar al-ʿAsqalānī (d. 1449)" },
    date: { bn: "পঞ্চদশ শতক, কায়রোতে", en: "15th century CE, in Cairo" },
    period: 1440,
    byKitab: true,
    translation: { bn: "sunnah.com-এর ইংরেজি অনুবাদ", en: "sunnah.com's English translation" },
    bengali: { slug: "bulugul-maram", publisher: { bn: "তাওহীদ পাবলিকেশন্স", en: "Tawheed Publications" } },
    about: {
      bn: "ফিকহের দলিল হিসেবে হাদিসের ছোট সংকলন, পবিত্রতা থেকে বিচার পর্যন্ত, শেষে আদবের একটা কিতাব। ইবনে হাজার প্রতিটার উৎস আর মান বলে দেন। সবচেয়ে বেশি মুখস্থ করা ফিকহি হাদিসের বই।",
      en: "A short collection of the hadiths that rulings of law rest on, from purification to judgments, closing with a book on conduct. Ibn Ḥajar names each one's sources and grade. The most memorised collection of legal hadiths.",
    },
  },
];

/**
 * Mishkāt's numbering on sunnah.com, mended: where it joins two hadiths in a row it numbers the row 0 (kitāb 30), and
 * those take the numbers missing between the rows around them, shared out in order (6040–6041); the row it numbers with
 * the book's name (after 160) is at-Tibrīzī's remark closing 160, and joins it (mishkatRemarks); and the two it lacks (3613,
 * 4565) come from iHadis, after the hadith before them, a hadith it holds inside another's row (3432 in 3431) not.
 */
function mishkatGaps(kitabs: ReturnType<typeof readSunnahBook>, bengali: Map<object, string>, fromIhadis: Set<object>, file: string) {
  type Hadith = Extract<SunnahItem, { hadith: unknown }>;
  const isHadith = (item: SunnahItem): item is Hadith => "hadith" in item;
  const numbers = (item: Hadith) => item.hadith.number.split(/\s*,\s*/).map((number) => parseInt(number));
  const rows = kitabs.flatMap((kitab) => kitab.items.filter(isHadith)).filter((row) => /^\d/.test(row.hadith.number));
  for (let at = 0; at < rows.length; ) {
    if (rows[at].hadith.number !== "0") {
      at++;
      continue;
    }
    let end = at;
    while (end < rows.length && rows[end].hadith.number === "0") end++;
    const from = at > 0 ? Math.max(...numbers(rows[at - 1])) + 1 : NaN;
    const to = end < rows.length ? Math.min(...numbers(rows[end])) - 1 : NaN;
    const missing = Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => from + k);
    const count = end - at;
    if (missing.length >= count)
      for (let k = 0; k < count; k++) rows[at + k].hadith.number = missing.slice(Math.floor((k * missing.length) / count), Math.floor(((k + 1) * missing.length) / count)).join(", ");
    at = end;
  }
  if (!fs.existsSync(file)) return;
  const have = new Map(rows.flatMap((row) => numbers(row).map((number) => [number, row] as const)));
  for (const kitab of kitabs) for (const item of kitab.items) if (isHadith(item) && fromIhadis.has(item)) for (const number of numbers(item)) have.set(number, item);
  const items = JSON.parse(fs.readFileSync(file, "utf8")) as Array<{ label: string; arabic: string; narrator: string | null; bengali: string }>;
  for (const entry of items) {
    const own = ihadisNumbers(entry.label);
    if (!own.length || own.some(({ number }) => have.has(number))) continue;
    const before = have.get(own[0].number - 1);
    const arabic = ihadisArabic(entry.arabic);
    if (!before || within(arabicWords(arabic), new Set(arabicWords(before.hadith.arabic))) >= 0.8) continue;
    const kitab = kitabs.find((each) => each.items.includes(before))!;
    const item: Hadith = { hadith: { number: own.map(({ number }) => number).join(", "), inBook: own[0].inBook, english: "", arabic, grade: "" } };
    kitab.items.splice(kitab.items.indexOf(before) + 1, 0, item);
    fromIhadis.add(item);
    bengali.set(item, hadithBengali(ihadisBengali(entry)));
    for (const { number } of own) have.set(number, item);
    console.log(`mishkat-al-masabih: ${item.hadith.number} from iHadis`);
  }
}

/** Mishkāt's remark sunnah.com numbers with the book's name joins the hadith before it, once the Bengali is found. */
function mishkatRemarks(kitabs: ReturnType<typeof readSunnahBook>, bengali: Map<object, string>) {
  for (const kitab of kitabs)
    for (let at = 0; at < kitab.items.length; at++) {
      const item = kitab.items[at];
      if (!("hadith" in item) || !item.hadith.number || /^\d/.test(item.hadith.number)) continue;
      const before = kitab.items.slice(0, at).reverse().find((each) => "hadith" in each);
      if (!before || !("hadith" in before)) continue;
      before.hadith.arabic = `${before.hadith.arabic} ${item.hadith.arabic}`.trim();
      before.hadith.english = [before.hadith.english, item.hadith.english].filter(Boolean).join("<br>");
      // iHadis has the two as one, found by the remark where the hadith alone is told twice: the Bengali goes with them.
      if (!bengali.has(before) && bengali.has(item)) bengali.set(before, bengali.get(item)!);
      bengali.delete(item);
      kitab.items.splice(at--, 1);
    }
}

function buildSunnahBook(book: (typeof SUNNAH_BOOKS)[number]) {
  const titles = hadithTitles()[book.id] ?? {};
  const kitabs = readSunnahBook(path.join(HADITH, "sunni", "sunnah-html", book.id));
  const english = kitabs.some((kitab) => kitab.items.some((item) => "hadith" in item && item.hadith.english));
  // Bengali from iHadis, where it has the book: each hadith's found by its Arabic, as for the six's gaps.
  const bengali = new Map<object, string>();
  // The kitābs sunnah.com lacks (Mishkāt's 25 and 26) from iHadis, Arabic and Bengali, each in its place.
  const added = book.bengali ? readIhadisKitabs(path.join(HADITH, "sunni", "ihadis", `${book.bengali.slug}-kitabs.json`)) : [];
  const fromIhadis = new Set<object>(added.flatMap((kitab) => kitab.items));
  for (const kitab of added) {
    const at = kitabs.findIndex((each) => +each.page > +kitab.page);
    kitabs.splice(at < 0 ? kitabs.length : at, 0, kitab);
    for (const [item, text] of kitab.bengali) bengali.set(item, hadithBengali(text));
  }
  if (added.length) console.log(`${book.slug}: kitābs ${added.map((kitab) => kitab.page).join(", ")} from iHadis`);
  if (book.id === "mishkat") mishkatGaps(kitabs, bengali, fromIhadis, path.join(HADITH, "sunni", "ihadis", `${book.bengali!.slug}.json`));
  const ihadis = book.bengali && path.join(HADITH, "sunni", "ihadis", `${book.bengali.slug}.json`);
  if (ihadis && fs.existsSync(ihadis)) {
    const rows = kitabs.flatMap((kitab) => kitab.items.flatMap((item) => ("hadith" in item && !fromIhadis.has(item) ? [{ item, number: 0, arabic: item.hadith.arabic ?? "", bengali: "" }] : [])));
    const filled = fillIhadisGaps(ihadis, rows);
    console.log(`${book.slug}: ${filled} of ${rows.length} hadiths' Bengali from iHadis`);
    for (const row of rows) if (row.bengali) bengali.set(row.item, hadithBengali(row.bengali));
  }
  if (book.id === "mishkat") mishkatRemarks(kitabs, bengali);
  const withBengali = bengali.size > 0;
  const chapters: ShastraChapter[] = [];
  const used = new Set<string>();
  for (const kitab of kitabs) {
    const ref = kitab.page === "introduction" ? "0" : kitab.page;
    const title = titles[kitab.page] ?? { bn: kitab.english, en: kitab.english };
    const arabic = title.ar ?? (kitab.arabic || book.original);
    const chapter: ShastraChapter = {
      ref: [ref],
      label: { bn: title.bn, en: title.en },
      section: { bn: "কিতাব", en: "Books" },
      cite: book.byKitab ? { bn: `${book.cite.bn}${bnDigits(ref)}:`, en: `${book.cite.en}${ref}:` } : book.cite,
      heading: { text: arabic, lang: "ar", script: "Arab", gloss: ref === "0" ? { bn: "ভূমিকা", en: "Introduction" } : { bn: `কিতাব ${bnDigits(ref)}`, en: `Book ${ref}` } },
      segments: [],
      numbers: [],
      kinds: [],
    };
    for (const item of kitab.items) {
      if ("bab" in item) {
        chapter.segments.push(babRow(item.bab, withBengali));
        chapter.numbers!.push(null);
        chapter.kinds!.push("speaker");
        continue;
      }
      const hadith = item.hadith;
      // Two hadiths numbered as one (5, 6) take the first's number and the second's after a dash; a number already
      // used (a hadith sunnah.com gives twice) takes a letter.
      let number = book.byKitab ? String(hadith.inBook) : hadith.number.replace(/\s*,\s*/g, "–");
      if (!number || number === "0") number = String(chapter.numbers!.filter(Boolean).length + 1);
      const key = book.byKitab ? `${ref}:${number}` : number;
      if (used.has(key)) number += "b";
      used.add(book.byKitab ? `${ref}:${number}` : number);
      const text = [hadith.english, hadith.grade && `<i>${hadith.grade}</i>`].filter(Boolean).join("<br>");
      chapter.segments.push({ ...(hadith.arabic && { ar: hadith.arabic }), ...(bengali.has(item) && { bn: bengali.get(item) }), ...(hadith.english && { en: text }) });
      chapter.numbers!.push(number);
      chapter.kinds!.push("paragraph");
    }
    chapters.push(chapter);
  }
  const first = chapters.find((chapter) => chapter.ref[0] !== "0") ?? chapters[0];
  const example = `${first.cite!.en}${first.numbers!.find(Boolean)}`;
  const exampleBn = `${first.cite!.bn}${bnDigits(first.numbers!.find(Boolean)!)}`;
  writeWork(
    {
      slug: book.slug,
      title: book.title,
      originalTitles: [{ text: book.original, lang: "ar", script: "Arab", label: { bn: "আরবি", en: "Arabic" } }],
      author: book.author,
      date: book.date,
      period: book.period,
      about: {
        bn: [
          book.about.bn,
          english ? `আরবি পাঠের পাশে ${book.translation.bn}, sunnah.com-এ যেমন।` : "আরবি পাঠ sunnah.com-এ যেমন।",
          withBengali ? `বাংলা অনুবাদ (${book.bengali!.publisher.bn}) iHadis থেকে, আরবি মিলিয়ে; যে হাদিস মেলেনি, তার বাংলা নেই।` : "",
          chapters.some((chapter) => chapter.kinds!.includes("speaker")) ? "প্রতিটা বাবের (অনুচ্ছেদের) শিরোনাম তার হাদিসগুলোর আগে।" : "",
          book.byKitab ? `হাদিস-নম্বর প্রতিটা কিতাবের ভেতরে; রেফারেন্স এভাবে: ${exampleBn}।` : `হাদিস-নম্বর পুরো গ্রন্থ জুড়ে, sunnah.com যেভাবে গোনে; রেফারেন্স এভাবে: ${exampleBn}।`,
        ]
          .filter(Boolean)
          .join(" "),
        en: [
          book.about.en,
          english ? `The Arabic stands beside ${book.translation.en}, as on sunnah.com.` : "The Arabic as on sunnah.com.",
          withBengali ? `The Bengali (${book.bengali!.publisher.en}'s) is from iHadis, matched by the Arabic; a hadith it couldn't be matched to has none.` : "",
          chapters.some((chapter) => chapter.kinds!.includes("speaker")) ? "Each bāb's (chapter's) heading stands before its hadiths." : "",
          book.byKitab ? `Hadiths are numbered within each kitāb, and cited as ${example}.` : `Hadiths are numbered through the book as sunnah.com numbers them, and cited as ${example}.`,
        ]
          .filter(Boolean)
          .join(" "),
      },
      segmentName: { bn: "হাদিস", en: "Hadith" },
      versions: [
        {
          id: "ar",
          lang: "ar",
          script: "Arab",
          direction: "rtl",
          label: { bn: "আরবি", en: "Arabic" },
          edition: { bn: "আরবি পাঠ, sunnah.com-এ যেমন", en: "The Arabic, as on sunnah.com" },
          source: `https://sunnah.com/${book.id}`,
          license: { bn: "sunnah.com থেকে", en: "From sunnah.com" },
          original: true,
        },
        ...(withBengali
          ? [
              {
                id: "bn",
                lang: "bn",
                script: "Beng",
                direction: "ltr",
                label: { bn: "বাংলা", en: "Bengali" },
                edition: { bn: `বাংলা অনুবাদ (${book.bengali!.publisher.bn}), iHadis-এ যেমন`, en: `A Bengali translation (${book.bengali!.publisher.en}), as on iHadis` },
                source: `https://ihadis.com/books/${book.bengali!.slug}`,
                license: { bn: "অনুবাদের স্বত্ব অনুবাদক ও প্রকাশকের", en: "The translation's copyright is its translator's and publisher's" },
              } satisfies ShastraVersion,
            ]
          : []),
        ...(english
          ? [
              {
                id: "en",
                lang: "en",
                script: "Latn",
                direction: "ltr",
                label: { bn: "ইংরেজি", en: "English" },
                edition: { bn: `${book.translation.bn}, sunnah.com-এ যেমন`, en: `${book.translation.en[0].toUpperCase()}${book.translation.en.slice(1)}, as on sunnah.com` },
                source: `https://sunnah.com/${book.id}`,
                license: { bn: "অনুবাদের স্বত্ব অনুবাদক ও প্রকাশকের", en: "The translation's copyright is its translator's and publisher's" },
              } satisfies ShastraVersion,
            ]
          : []),
      ],
      sections: [
        {
          id: "kitab",
          title: { bn: "কিতাব", en: "Books" },
          list: true,
          chapters: chapters.map((chapter) => ({
            ref: chapter.ref,
            label: chapter.label,
            number: parseFloat(chapter.ref[0]),
            segments: chapter.kinds!.filter((kind) => kind !== "speaker").length,
            original: { text: chapter.heading!.text, lang: "ar", script: "Arab" },
          })),
        },
      ],
      shelf: [HADITH_SHELF, SUNNI_SHELF],
    },
    chapters
  );
}

for (const book of SUNNAH_BOOKS) if (want(book.slug) && fs.existsSync(path.join(HADITH, "sunni", "sunnah-html", book.id))) buildSunnahBook(book);

/** The Shia Four Books from ThaqalaynData, and what each work says of itself. */
const SHIA_HADITH: Array<{
  id: string;
  slug: string;
  title: Bilingual;
  original: string;
  cite: Bilingual;
  author: Bilingual;
  date: Bilingual;
  period: number;
  about: Bilingual;
  translations: Array<{ key: string; id: string; label: Bilingual; edition: Bilingual; source: string; hidden?: boolean }>;
}> = [
  {
    id: "al-kafi",
    slug: "al-kafi",
    title: { bn: "আল-কাফি", en: "Al-Kāfī" },
    original: "الكافي",
    cite: { bn: "আল-কাফি ", en: "Al-Kāfī " },
    author: { bn: "মুহাম্মদ ইবনে ইয়াকুব আল-কুলাইনি (মৃত্যু ৯৪১)", en: "Muḥammad ibn Yaʿqūb al-Kulaynī (d. 941)" },
    date: { bn: "আনুমানিক ৯০০ থেকে ৯৪১ খ্রিস্টাব্দ", en: "Ca. 900–941 CE" },
    period: 920,
    about: {
      bn: "শিয়া হাদিসের চার গ্রন্থের প্রথম ও সবচেয়ে বড়টা, কুলাইনি কুড়ি বছরে সংকলন করেন। তিন ভাগ: উসুল (বিশ্বাস: বুদ্ধি, জ্ঞান, তাওহিদ, ইমামত, ইমান), ফুরু (বিধান), আর রওজা (নানা বিষয়)। কিতাব ধরে সাজানো, প্রতিটা বাব এক পাতা।",
      en: "The first and largest of the Four Books of Shia hadith, compiled by al-Kulaynī over twenty years. Three parts: the uṣūl (belief: intellect, knowledge, God's oneness, the imamate, faith), the furūʿ (law), and the rawḍa (miscellany). Arranged by book, a page to each chapter (bāb).",
    },
    translations: [
      { key: "en.hubeali", id: "en", label: { bn: "ইংরেজি (হুব-এ-আলি)", en: "English (Hub-e-Ali)" }, edition: { bn: "হুব-এ-আলির অনুবাদ", en: "Hub-e-Ali's translation" }, source: "https://hubeali.com/" },
      { key: "en.sarwar", id: "en-sarwar", label: { bn: "ইংরেজি (সারওয়ার)", en: "English (Sarwar)" }, edition: { bn: "মুহাম্মদ সারওয়ারের অনুবাদ", en: "Muhammad Sarwar's translation" }, source: "https://thaqalayn.net/", hidden: true },
    ],
  },
  {
    id: "man-la-yahduruhu-al-faqih",
    slug: "man-la-yahduruhu-al-faqih",
    title: { bn: "মান লা ইয়াহদুরুহুল ফকিহ", en: "Man Lā Yaḥḍuruhu al-Faqīh" },
    original: "من لا يحضره الفقيه",
    cite: { bn: "ফকিহ ", en: "Faqīh " },
    author: { bn: "ইবনে বাবাওয়াইহ, শেখ সাদুক (মৃত্যু ৯৯১)", en: "Ibn Bābawayh, ash-Shaykh aṣ-Ṣadūq (d. 991)" },
    date: { bn: "আনুমানিক ৯৬০ থেকে ৯৯১ খ্রিস্টাব্দ", en: "Ca. 960–991 CE" },
    period: 975,
    about: {
      bn: "শিয়া হাদিসের চার গ্রন্থের দ্বিতীয়টা: ‘যার কাছে ফকিহ নেই’, তার জন্য বিধানের হাদিস, অজু থেকে উত্তরাধিকার পর্যন্ত। শেখ সাদুক অনেক জায়গায় ইসনাদ ছেঁটে কেবল ইমামের কথা রেখেছেন।",
      en: "The second of the Four Books of Shia hadith: the hadiths of law, from ablution to inheritance, for “one who has no jurist at hand”. Aṣ-Ṣadūq often drops the chains of narrators and keeps only the imam's words.",
    },
    translations: [{ key: "en.bab-ul-qaim-publications", id: "en", label: { bn: "ইংরেজি", en: "English" }, edition: { bn: "বাব-উল-কায়েম পাবলিকেশন্সের অনুবাদ", en: "Bab-ul-Qaim Publications' translation" }, source: "https://thaqalayn.net/" }],
  },
  {
    id: "tahdhib-al-ahkam",
    slug: "tahdhib-al-ahkam",
    title: { bn: "তাহজিবুল আহকাম", en: "Tahdhīb al-Aḥkām" },
    original: "تهذيب الأحكام",
    cite: { bn: "তাহজিব ", en: "Tahdhīb " },
    author: { bn: "শেখ তুসি (মৃত্যু ১০৬৭)", en: "ash-Shaykh aṭ-Ṭūsī (d. 1067)" },
    date: { bn: "আনুমানিক ১০২০ থেকে ১০৫০ খ্রিস্টাব্দ", en: "Ca. 1020–1050 CE" },
    period: 1035,
    about: {
      bn: "শিয়া হাদিসের চার গ্রন্থের তৃতীয়টা, শেখ তুসির: তাঁর শিক্ষক শেখ মুফিদের আল-মুকনিআ নামের ফিকহগ্রন্থের প্রতিটা বিধানের পক্ষে হাদিস, আর পরস্পরবিরোধী হাদিসগুলোর মীমাংসা। কেবল আরবি পাঠ।",
      en: "The third of the Four Books of Shia hadith, by aṭ-Ṭūsī: the hadiths behind each ruling of his teacher al-Mufīd's legal handbook, al-Muqniʿa, with how conflicting reports are to be reconciled. The Arabic only.",
    },
    translations: [],
  },
  {
    id: "al-istibsar",
    slug: "al-istibsar",
    title: { bn: "আল-ইস্তিবসার", en: "Al-Istibṣār" },
    original: "الاستبصار",
    cite: { bn: "ইস্তিবসার ", en: "Istibṣār " },
    author: { bn: "শেখ তুসি (মৃত্যু ১০৬৭)", en: "ash-Shaykh aṭ-Ṭūsī (d. 1067)" },
    date: { bn: "আনুমানিক ১০৩০ থেকে ১০৬০ খ্রিস্টাব্দ", en: "Ca. 1030–1060 CE" },
    period: 1045,
    about: {
      bn: "শিয়া হাদিসের চার গ্রন্থের চতুর্থটা, শেখ তুসির: কেবল সেই বিধানগুলোর হাদিস, যেখানে বর্ণনাগুলো পরস্পরবিরোধী, আর সেগুলোর মীমাংসা। তাহজিবুল আহকামের সংক্ষেপ ধরা যায়। কেবল আরবি পাঠ।",
      en: "The fourth of the Four Books of Shia hadith, by aṭ-Ṭūsī: only the rulings on which the reports disagree, with how they are reconciled, so a digest of his Tahdhīb. The Arabic only.",
    },
    translations: [],
  },
];

/** A volume's number, in Bengali and English. */
const volumeTitle = (n: number | string): Bilingual => ({ bn: `খণ্ড ${bnDigits(n)}`, en: `Volume ${n}` });

/** Al-Faqīh's own books within its second and third volumes. */
const FAQIH_BOOKS: Record<string, string> = {
  "Book of Zakat": "জাকাত",
  "Book of Fasting": "রোজা",
  "Book of Pilgrimage and Its Virtues": "হজ ও তার ফজিলত",
  "Chapters on Legal Cases and Rulings": "বিচার ও বিধান",
  "Book of Livelihood": "জীবিকা",
  "Book of Marriage (nikah)": "বিয়ে",
  "Book of Divorce (talaq)": "তালাক",
};

/**
 * One of the Shia Four Books, from ThaqalaynData: a page per chapter (bāb), its hadiths numbered as ThaqalaynData
 * numbers them within it, and cited by the path down to them (Al-Kāfī 1:2:3:4: volume, book, chapter, hadith). A
 * section per book of al-Kāfī (named in data/hadith-titles.json) and per volume of the rest, al-Faqīh's own books
 * within its volumes as sections too. The chapters are named by number in Bengali and by their English titles, with
 * their Arabic beside them. The Arabic beside the human translations, where ThaqalaynData has one. Tahdhīb's first
 * volume opens with its modern editor's account of aṭ-Ṭūsī, left out.
 */
function buildShiaHadith(book: (typeof SHIA_HADITH)[number]) {
  const source = readThaqalayn(path.join(HADITH, "shia"), book.id);
  const root = `/books/${book.id}`;
  const titles = hadithTitles()[book.id] ?? {};
  let pages = thaqalaynChapters(source, root);
  if (book.id === "tahdhib-al-ahkam") pages = pages.slice(pages.findIndex((page) => /^1\s*-\s*بَابُ/.test(plainTitle(page.node.titles.ar ?? ""))));
  const sectionTitle = (at: string): Bilingual & { ar?: string } => {
    const key = at.slice(root.length + 1);
    const node = source.nodes[at];
    if (titles[key]) return titles[key];
    const en = plainTitle(node.titles.en ?? "");
    if (FAQIH_BOOKS[en]) return { bn: `${volumeTitle(key.split(":")[0]).bn}: ${FAQIH_BOOKS[en]}`, en: `${volumeTitle(key.split(":")[0]).en}: ${en}` };
    return volumeTitle(node.local);
  };
  const short = (title: string) => (title.length > 90 ? `${title.slice(0, 90).replace(/\s+\S*$/, "")}…` : title);
  const chapters: ShastraChapter[] = [];
  const sections: ShastraSection[] = [];
  for (const page of pages) {
    const key = page.path.slice(root.length + 1);
    const sectionId = page.parent.slice(root.length + 1).replace(/:/g, "-");
    let section = sections.find((each) => each.id === sectionId);
    if (!section) {
      const title = sectionTitle(page.parent);
      const arabic = plainTitle(source.nodes[page.parent].titles.ar ?? "");
      section = {
        id: sectionId,
        title: { bn: title.bn, en: title.en },
        list: true,
        chapters: [],
        ...(arabic && { original: { text: arabic, lang: "ar", script: "Arab" } }),
        // Al-Kāfī's books under its volumes.
        ...(book.id === "al-kafi" && { group: volumeTitle(key.split(":")[0]) }),
      };
      sections.push(section);
    }
    const segments: ShastraSegment[] = [];
    const numbers: string[] = [];
    for (const verse of page.verses) {
      const hadith = source.hadith[verse];
      if (!hadith) continue;
      const segment: ShastraSegment = {};
      // Sarwar's 10 in Al-Kāfī 7:2:21 is the hadith ThaqalaynData gives as 8 (his numbers run behind), its Arabic there.
      const same: Record<string, string> = { "/books/al-kafi:7:2:21:10": "/books/al-kafi:7:2:21:8" };
      const arabic = hadithArabic((hadith.ar ?? []).join("") || (source.hadith[same[verse]]?.ar ?? []).join(""));
      if (arabic) segment.ar = arabic;
      for (const translation of book.translations) {
        let own = (hadith.en?.[translation.key] ?? []).join(" ");
        // Where the Arabic is missing, a translation may open with it (Al-Kāfī 7:3:15:5, 7:4:38:3): it's the Arabic.
        const english = own.search(/(?:<br\s*\/?>|\n)\s*(?:<[^>]*>\s*)*[A-Za-z(]/);
        if (!segment.ar && english > 0 && (own.slice(0, english).match(/[\u0621-\u064A]/g) ?? []).length > 20) {
          segment.ar = hadithArabic(own.slice(0, english).replace(/<[^>]*>/g, ""));
          own = own.slice(english);
        }
        const text = hadithEnglish(own);
        if (text) segment[translation.id] = text;
      }
      if (!Object.keys(segment).length) continue;
      segments.push(segment);
      numbers.push(String(hadith.local));
    }
    if (!segments.length) continue;
    const local = String(page.node.local);
    const arabic = plainTitle(page.node.titles.ar ?? "").replace(/^\d+\s*-\s*/, "");
    const english = plainTitle(page.node.titles.en ?? "").replace(/^(?:Chapter\s+\d+\w?\s*[–-]\s*|\d+\.\s*)/i, "");
    const chapter: ShastraChapter = {
      ref: [sectionId, local],
      label: { bn: `বাব ${bnDigits(local)}`, en: english && !/^Chapter \d+\w?$/i.test(english) ? short(english) : `Chapter ${local}` },
      section: section.title,
      // The number follows the colon: Al-Kāfī 1:2:3:4.
      cite: { bn: `${book.cite.bn}${bnDigits(key)}:`, en: `${book.cite.en}${key}:` },
      heading: { text: arabic || section.original?.text || book.original, lang: "ar", script: "Arab", gloss: { bn: section.title.bn, en: section.title.en } },
      segments,
      numbers,
      kinds: segments.map(() => "paragraph" as const),
    };
    chapters.push(chapter);
    section.chapters.push({ ref: chapter.ref, label: chapter.label, number: Number(local), segments: segments.length, ...(arabic && { original: { text: short(arabic), lang: "ar", script: "Arab" } }) });
  }
  const license = { bn: "ThaqalaynData: CC0; অনুবাদের স্বত্ব অনুবাদকের", en: "ThaqalaynData: CC0; the translation's copyright is its translator's" };
  writeWork(
    {
      slug: book.slug,
      title: book.title,
      originalTitles: [{ text: book.original, lang: "ar", script: "Arab", label: { bn: "আরবি", en: "Arabic" } }],
      author: book.author,
      date: book.date,
      period: book.period,
      about: {
        bn: `${book.about.bn} রেফারেন্স ThaqalaynData-র পথ ধরে: ${book.cite.bn}${bnDigits(chapters[0].cite!.en.slice(book.cite.en.length))}${bnDigits(chapters[0].numbers![0]!)}।`,
        en: `${book.about.en} Cited by ThaqalaynData's path down to the hadith: ${chapters[0].cite!.en}${chapters[0].numbers![0]}.`,
      },
      segmentName: { bn: "হাদিস", en: "Hadith" },
      versions: [
        {
          id: "ar",
          lang: "ar",
          script: "Arab",
          direction: "rtl",
          label: { bn: "আরবি", en: "Arabic" },
          edition: { bn: "ThaqalaynData-র আরবি পাঠ, ইসনাদসহ", en: "ThaqalaynData's Arabic, with its chains of narrators" },
          source: "https://github.com/narmafraz/ThaqalaynData",
          license,
          original: true,
        },
        ...book.translations.map(
          (translation): ShastraVersion => ({
            id: translation.id,
            lang: "en",
            script: "Latn",
            direction: "ltr",
            label: translation.label,
            edition: translation.edition,
            source: translation.source,
            license,
            ...(translation.hidden && { hidden: true }),
          })
        ),
      ],
      sections,
      shelf: [HADITH_SHELF, SHIA_SHELF],
    },
    chapters
  );
}

for (const book of SHIA_HADITH) if (want(book.slug) && fs.existsSync(HADITH)) buildShiaHadith(book);

/**
 * Nahj al-Balāgha, from ThaqalaynData: the Arabic and Sayed Ali Raza's English, in its three parts, sermons, letters
 * and sayings, numbered as the printed editions number them (Ṣubḥī aṣ-Ṣāliḥ's 241, 79 and 480). ThaqalaynData puts
 * sermons 22–24 before the first, which go back to their places, and groups the sayings by theme, each saying
 * numbered in its text (by the English, as the Arabic three times repeats a number), so they're put back in order
 * by that number: a page to each sermon and letter, and the sayings twenty to a page.
 */
function buildNahj() {
  const source = readThaqalayn(path.join(HADITH, "shia"), "nahj-al-balagha");
  const root = "/books/nahj-al-balagha";
  const translation = "en.sayed-ali-raza";
  const versesOf = new Map<string, string[]>();
  for (const at of Object.keys(source.hadith)) {
    const chapter = at.slice(0, at.lastIndexOf(":"));
    versesOf.set(chapter, [...(versesOf.get(chapter) ?? []), at]);
  }
  const verses = (node: string) => (versesOf.get(node) ?? []).sort((a, b) => source.hadith[a].local - source.hadith[b].local);
  const arabicOf = (at: string) => hadithArabic((source.hadith[at].ar ?? []).join(""));
  const englishOf = (at: string) => hadithEnglish((source.hadith[at].en?.[translation] ?? []).join(" ")).replace(/\s*\[\d+\]/g, "");
  const PARTS = [
    { id: "sermons", node: `${root}:1`, ar: "الخطب", title: { bn: "খুতবা", en: "Sermons" }, one: { bn: "খুতবা", en: "Sermon" } },
    { id: "letters", node: `${root}:2`, ar: "الكتب والرسائل", title: { bn: "চিঠি", en: "Letters" }, one: { bn: "চিঠি", en: "Letter" } },
    { id: "sayings", node: `${root}:3`, ar: "الحكم", title: { bn: "হিকমত (উক্তি)", en: "Sayings" }, one: { bn: "হিকমত", en: "Saying" } },
  ];
  const chapters: ShastraChapter[] = [];
  const sections: ShastraSection[] = [];
  for (const part of PARTS.slice(0, 2)) {
    const nodes = source.nodes[part.node].children;
    // ThaqalaynData's first three sermons are 24, 22 and 23, and its 4th–24th are 1–21.
    const numberOf = (at: number) => (part.id !== "sermons" || at > 24 ? at : at <= 3 ? [24, 22, 23][at - 1] : at - 3);
    const ordered = nodes.map((node, at) => ({ node, number: numberOf(at + 1) })).sort((a, b) => a.number - b.number);
    const section: ShastraSection = { id: part.id, title: part.title, chapters: [], original: { text: part.ar, lang: "ar", script: "Arab" } };
    for (const { node, number } of ordered) {
      const list = verses(node);
      const title = plainTitle(source.nodes[node].titles.en ?? "");
      const chapter: ShastraChapter = {
        ref: [part.id, String(number)],
        label: { bn: `${part.one.bn} ${bnDigits(number)}`, en: title ? `${number}. ${title.length > 90 ? `${title.slice(0, 89)}…` : title}` : `${part.one.en} ${number}` },
        section: part.title,
        cite: { bn: `${part.one.bn} ${bnDigits(number)}:`, en: `${part.one.en} ${number}:` },
        heading: { text: `${part.ar} ${arabicDigits(number)}`, lang: "ar", script: "Arab", gloss: { bn: `${part.one.bn} ${bnDigits(number)}`, en: `${part.one.en} ${number}` } },
        segments: list.map((at) => ({ ar: arabicOf(at), ...(englishOf(at) && { en: englishOf(at) }) })),
        numbers: list.map((_, at) => String(at + 1)),
        kinds: list.map(() => "paragraph" as const),
      };
      chapters.push(chapter);
      section.chapters.push({ ref: chapter.ref, label: chapter.label, number, segments: list.length });
    }
    sections.push(section);
  }
  // The sayings, by the number each opens with; a passage without one goes on the saying before it.
  const sayings = PARTS[2];
  const number = (text: string) => Number(text.replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))).match(/^\s*(\d+)\s*[.\-]/)?.[1] ?? NaN);
  const passages = source.nodes[sayings.node].children.flatMap((node) => verses(node)).sort((a, b) => source.hadith[a].index - source.hadith[b].index);
  const bySaying = new Map<number, string[]>();
  let current = 0;
  for (const at of passages) {
    const own = number((source.hadith[at].en?.[translation] ?? []).join(" ")) || number((source.hadith[at].ar ?? []).join(""));
    if (own) current = own;
    bySaying.set(current, [...(bySaying.get(current) ?? []), at]);
  }
  const unnumbered = (text: string) => text.replace(/^\s*[٠-٩\d]+\s*[.\-]\s*/, "");
  const section: ShastraSection = { id: sayings.id, title: sayings.title, chapters: [], original: { text: sayings.ar, lang: "ar", script: "Arab" } };
  const numbers = [...bySaying.keys()].filter(Boolean).sort((a, b) => a - b);
  for (let first = 1; first <= numbers.at(-1)!; first += 20) {
    const last = Math.min(first + 19, numbers.at(-1)!);
    const chapter: ShastraChapter = {
      ref: [sayings.id, String((first - 1) / 20 + 1)],
      label: { bn: `হিকমত ${bnDigits(first)}–${bnDigits(last)}`, en: `Sayings ${first}–${last}` },
      section: sayings.title,
      cite: { bn: "হিকমত ", en: "Saying " },
      heading: { text: `${sayings.ar} ${arabicDigits(first)}–${arabicDigits(last)}`, lang: "ar", script: "Arab", gloss: { bn: `হিকমত ${bnDigits(first)}–${bnDigits(last)}`, en: `Sayings ${first}–${last}` } },
      segments: [],
      numbers: [],
      kinds: [],
    };
    for (let saying = first; saying <= last; saying++) {
      (bySaying.get(saying) ?? []).forEach((at, index) => {
        const english = englishOf(at);
        chapter.segments.push({ ar: unnumbered(arabicOf(at)), ...(english && { en: unnumbered(english) }) });
        chapter.numbers!.push(index ? null : String(saying));
        chapter.kinds!.push("paragraph");
      });
    }
    chapters.push(chapter);
    section.chapters.push({ ref: chapter.ref, label: chapter.label, number: Number(chapter.ref[1]), segments: last - first + 1 });
  }
  sections.push(section);
  const license = { bn: "ThaqalaynData: CC0; অনুবাদের স্বত্ব অনুবাদকের", en: "ThaqalaynData: CC0; the translation's copyright is its translator's" };
  writeWork(
    {
      slug: "nahj-al-balagha",
      title: { bn: "নাহজুল বালাগা", en: "Nahj al-Balāgha" },
      originalTitles: [{ text: "نهج البلاغة", lang: "ar", script: "Arab", label: { bn: "আরবি", en: "Arabic" } }],
      author: { bn: "আলী ইবনে আবি তালিবের বাণী, আশ-শরিফ আর-রাদির (মৃত্যু ১০১৫) সংকলন", en: "The words of ʿAlī ibn Abī Ṭālib, gathered by ash-Sharīf ar-Raḍī (d. 1015)" },
      date: { bn: "সংকলন ১০০৯ খ্রিস্টাব্দ, বাগদাদে", en: "Compiled 1009 CE, in Baghdad" },
      period: 1009,
      about: {
        bn: "আলীর খুতবা, চিঠি আর ছোট উক্তির সংকলন, আশ-শরিফ আর-রাদি বেছেছিলেন ভাষার সৌন্দর্য দেখে: আল্লাহ আর সৃষ্টি, শাসন, যুদ্ধ, দুনিয়া আর মৃত্যু নিয়ে। শিয়াদের কাছে কোরআনের পরে সবচেয়ে প্রিয় গ্রন্থগুলোর একটা, আরবি গদ্যের আদর্শও। আরবির পাশে সাইয়েদ আলী রেজার ইংরেজি। খুতবা, চিঠি আর উক্তির নম্বর ছাপা সংস্করণের মতো (সুবহি আস-সালিহের); রেফারেন্স এভাবে: খুতবা ৩:২, হিকমত ১২।",
        en: "ʿAlī's sermons, letters and short sayings, chosen by ash-Sharīf ar-Raḍī for their eloquence: on God and creation, government, war, this world and death. Among the Shia the most treasured book after the Qurʾān, and a model of Arabic prose. The Arabic stands beside Sayed Ali Raza's English. Sermons, letters and sayings are numbered as in the printed editions (Ṣubḥī aṣ-Ṣāliḥ's), and cited as Sermon 3:2 and Saying 12.",
      },
      segmentName: { bn: "অংশ", en: "Passage" },
      versions: [
        {
          id: "ar",
          lang: "ar",
          script: "Arab",
          direction: "rtl",
          label: { bn: "আরবি", en: "Arabic" },
          edition: { bn: "ThaqalaynData-র আরবি পাঠ", en: "ThaqalaynData's Arabic" },
          source: "https://github.com/narmafraz/ThaqalaynData",
          license,
          original: true,
        },
        {
          id: "en",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি", en: "English" },
          edition: { bn: "সাইয়েদ আলী রেজার অনুবাদ", en: "Sayed Ali Raza's translation" },
          source: "https://github.com/narmafraz/ThaqalaynData",
          license,
        },
      ],
      sections,
      shelf: [HADITH_SHELF, SHIA_SHELF],
    },
    chapters
  );
}

if (want("nahj-al-balagha") && fs.existsSync(path.join(HADITH, "shia", "nahj-al-balagha.json"))) buildNahj();

/**
 * The Musnad of Aḥmad ibn Ḥanbal, from Open-Hadith-Data: the Arabic only, its 26,363 hadiths numbered as that
 * edition numbers them (not as the Risāla edition, which sunnah.com follows), a hundred to a page, as it has no
 * division by companion.
 */
function buildMusnadAhmad() {
  const file = path.join(HADITH, "ahmad", "musnad_ahmad_ibn-hanbal_ahadith_mushakkala.utf8.csv");
  // Each row is "number","text"; a text's quotes are doubled.
  const rows = [...fs.readFileSync(file, "utf8").matchAll(/^"(\d+)","((?:[^"]|"")*)"\s*$/gm)].map((match) => ({ number: Number(match[1]), text: hadithArabic(match[2].replace(/""/g, '"')) }));
  const chapters: ShastraChapter[] = [];
  for (let at = 0; at < rows.length; at += 100) {
    const page = rows.slice(at, at + 100);
    const [first, last] = [page[0].number, page.at(-1)!.number];
    chapters.push({
      ref: [String(at / 100 + 1)],
      label: { bn: `হাদিস ${bnDigits(first)}–${bnDigits(last)}`, en: `Hadiths ${first}–${last}` },
      section: { bn: "হাদিস", en: "Hadiths" },
      cite: { bn: "আহমদ ", en: "Aḥmad " },
      heading: { text: `مسند أحمد ${arabicDigits(first)}–${arabicDigits(last)}`, lang: "ar", script: "Arab", gloss: { bn: `হাদিস ${bnDigits(first)}–${bnDigits(last)}`, en: `Hadiths ${first}–${last}` } },
      segments: page.map((row) => ({ ar: row.text })),
      numbers: page.map((row) => String(row.number)),
      kinds: page.map(() => "paragraph" as const),
    });
  }
  writeWork(
    {
      slug: "musnad-ahmad",
      title: { bn: "মুসনাদে আহমদ", en: "The Musnad of Aḥmad" },
      originalTitles: [{ text: "مسند أحمد بن حنبل", lang: "ar", script: "Arab", label: { bn: "আরবি", en: "Arabic" } }],
      author: { bn: "আহমদ ইবনে হাম্বল (মৃত্যু ৮৫৫)", en: "Aḥmad ibn Ḥanbal (d. 855)" },
      date: { bn: "নবম শতক, বাগদাদে", en: "9th century CE, in Baghdad" },
      period: 840,
      about: {
        bn: "সবচেয়ে বড় হাদিস সংকলনগুলোর একটা, হাম্বলি মাজহাবের ইমাম আহমদের: বিষয় ধরে নয়, বর্ণনাকারী সাহাবি ধরে সাজানো (প্রথমে জান্নাতের সুসংবাদ পাওয়া দশ জন, তারপর নবির পরিবার, তারপর অন্যরা)। এখানে সাহাবিদের ভাগ নেই, পাতায় একশো করে হাদিস। শুধু আরবি। হাদিস-নম্বর Open-Hadith-Data যেভাবে গোনে, রিসালা সংস্করণের (sunnah.com-এর) মতো নয়; রেফারেন্স এভাবে: আহমদ ১।",
        en: "One of the largest collections of hadith, by Aḥmad, the imam of the Ḥanbalī school: arranged not by subject but by the companion who related each hadith (the ten promised Paradise first, then the Prophet's family, then the rest). The companions' divisions aren't here: a hundred hadiths to a page. The Arabic only. Hadiths are numbered as Open-Hadith-Data numbers them, not as the Risāla edition (and sunnah.com) does, and cited as Aḥmad 1.",
      },
      segmentName: { bn: "হাদিস", en: "Hadith" },
      versions: [
        {
          id: "ar",
          lang: "ar",
          script: "Arab",
          direction: "rtl",
          label: { bn: "আরবি", en: "Arabic" },
          edition: { bn: "পুরো হরকতসহ আরবি পাঠ, ইসনাদসহ", en: "The Arabic, fully vocalised, with its chains of narrators" },
          source: "https://github.com/mhashim6/Open-Hadith-Data",
          license: { bn: "Open Database License (ODbL)", en: "Open Database License (ODbL)" },
          original: true,
        },
      ],
      sections: [
        {
          id: "hadith",
          title: { bn: "হাদিস", en: "Hadiths" },
          chapters: chapters.map((chapter) => ({ ref: chapter.ref, label: chapter.label, number: Number(chapter.ref[0]), segments: chapter.segments.length })),
        },
      ],
      shelf: [HADITH_SHELF, SUNNI_SHELF],
    },
    chapters
  );
}

if (want("musnad-ahmad") && fs.existsSync(path.join(HADITH, "ahmad"))) buildMusnadAhmad();

/**
 * One verse of a Sefaria text, as the reader can show it. Footnotes (a raised marker, then the note in an
 * <i class="footnote">) move to the end of the verse, so they don't break the line; NJPS's markers for where a
 * footnoted phrase ends (-f) go. Small capitals in English (L<small>ORD</small>) become capitals; elsewhere <small>
 * and <big> (the Masoretic text's small and large letters) keep only their letter, and spans and links their text.
 * What's left is the reader's markup: <i>, <b>, <br> and <sup>.
 */
function sefariaVerse(html: string): string {
  const notes: string[] = [];
  let text = html;
  // Each footnote, with any <i> nested inside it, found by matching its own closing tag. A marker can hold a stray
  // tag (74</a>, in the Yerushalmi's Sukkah 5:4); a marker without a note after it is only a raised mark.
  for (;;) {
    const start = text.search(/<sup class="footnote-marker">/);
    if (start < 0) break;
    const found = text.slice(start).match(/^<sup class="footnote-marker">((?:(?!<\/sup>)[\s\S])*)<\/sup>\s*(<i class="footnote">)?/);
    const marker = found && found[2] ? [found[0], found[1].replace(/<[^>]*>/g, "")] : null;
    if (!marker) {
      // Always moving on, however the marker is written.
      text = text.slice(0, start) + (found ? `<sup>${found[1].replace(/<[^>]*>/g, "")}</sup>` : "<sup>") + text.slice(start + (found ? found[0].length : '<sup class="footnote-marker">'.length));
      continue;
    }
    let depth = 1;
    let at = start + marker[0].length;
    const open = /<i\b[^>]*>|<\/i>/g;
    open.lastIndex = at;
    let match: RegExpExecArray | null;
    while (depth > 0 && (match = open.exec(text))) {
      depth += match[0] === "</i>" ? -1 : 1;
      at = open.lastIndex;
    }
    const note = text.slice(start + marker[0].length, at - "</i>".length);
    notes.push(`<i><sup>${marker[1]}</sup> ${note}</i>`);
    text = `${text.slice(0, start)}<sup>${marker[1]}</sup>${text.slice(at)}`;
  }
  const clean = (part: string) =>
    part
      .replace(/<sup class="endFootnote">[^<]*<\/sup>/g, "")
      .replace(/<small>([A-Za-z’']+)<\/small>/g, (_, letters: string) => letters.toUpperCase())
      .replace(/<b>(׀)<\/b>/g, "$1")
      .replace(/<strong>/g, "<b>")
      .replace(/<\/strong>/g, "</b>")
      .replace(/<br\s*\/?>/g, "<br>")
      .replace(/<(?!\/?(?:i|b|br|sup)>)[^>]*>/g, "")
      .replace(/&nbsp;|&thinsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/[ \t]+/g, " ")
      .replace(/\s*<br>\s*/g, "<br>")
      .replace(/^(<br>)+|(<br>)+$/g, "")
      .trim();
  return [clean(text), ...notes.map(clean)].filter(Boolean).join("<br>");
}

/**
 * The Tanakh, from Sefaria's exports, one folder per book with a file per version, all with the same chapters and
 * verses. Shown at first: the Hebrew with vowels (the Leningrad Codex as the Westminster text gives it) and the
 * Jewish Publication Society's translation of 2023. To switch on: the Hebrew with its cantillation, without
 * marks, and as Miqra according to the Masorah gives it (after the Aleppo Codex, with its paragraph signs {פ} {ס}
 * and the written (ketiv) and read (qere) forms side by side), and JPS's translations of 1917 and 1985. The books
 * are in the Tanakh's own order, in its three parts, named as the Bengali Bible names them, and cited as in
 * English (Gen 1:1).
 */
/**
 * NRSVue's verses, numbered as the English Bible numbers them, laid on the Tanakh's Hebrew verses: each goes, in
 * order, to the verse whose English (JPS's translations, together) it is most like (alignByLikeness). A psalm's
 * title, which NRSVue puts in its first verse and the Hebrew counts as a verse of its own, is set apart first.
 * By chapter and verse of the Hebrew; empty where no verse of it went.
 */
function nrsvueOnHebrew(english: string[][], rows: string[][], psalms: boolean, book: string): string[][] {
  const passages: string[] = [];
  for (const chapter of english)
    chapter.forEach((raw, at) => {
      const cut = raw.search(/<br\s*\/?>/);
      if (psalms && at === 0 && raw.startsWith("<i>") && cut > 0) passages.push(sefariaVerse(raw.slice(0, cut)), sefariaVerse(raw.slice(cut).replace(/^<br\s*\/?>/, "")));
      else passages.push(sefariaVerse(raw));
    });
  const flat = rows.flat().map((text) => text.replace(/<[^>]+>/g, " "));
  const placed = alignByLikeness(flat, passages.filter(Boolean));
  const empty = placed.filter((text) => !text).length;
  if (empty > flat.length * 0.02) console.log(`NRSVue ${book}: ${empty} of ${flat.length} Hebrew verses without English`);
  let at = 0;
  return rows.map((chapter) => chapter.map(() => placed[at++] ?? ""));
}

function buildTanakh() {
  const dir = path.join(ROOT, "assets", "books", "Jewish Canon", "Tanakh");
  const parts: Array<{ folder: string; group: Bilingual; books: Array<[folder: string, id: string, cite: string, bn: string]> }> = [
    {
      folder: "Torah",
      group: { bn: "তোরাহ", en: "Torah" },
      books: [
        ["Genesis", "gen", "Gen", "আদিপুস্তক"],
        ["Exodus", "exod", "Exod", "যাত্রাপুস্তক"],
        ["Leviticus", "lev", "Lev", "লেবীয় পুস্তক"],
        ["Numbers", "num", "Num", "গণনা পুস্তক"],
        ["Deuteronomy", "deut", "Deut", "দ্বিতীয় বিবরণ"],
      ],
    },
    {
      folder: "Prophets",
      group: { bn: "নবীগণ (নেভিইম)", en: "Prophets (Neviʾim)" },
      books: [
        ["Joshua", "josh", "Josh", "যিহোশূয়"],
        ["Judges", "judg", "Judg", "বিচারকর্তৃগণ"],
        ["I Samuel", "1sam", "1 Sam", "১ শমূয়েল"],
        ["II Samuel", "2sam", "2 Sam", "২ শমূয়েল"],
        ["I Kings", "1kgs", "1 Kgs", "১ রাজাবলি"],
        ["II Kings", "2kgs", "2 Kgs", "২ রাজাবলি"],
        ["Isaiah", "isa", "Isa", "যিশাইয়"],
        ["Jeremiah", "jer", "Jer", "যিরমিয়"],
        ["Ezekiel", "ezek", "Ezek", "যিহিষ্কেল"],
        ["Hosea", "hos", "Hos", "হোশেয়"],
        ["Joel", "joel", "Joel", "যোয়েল"],
        ["Amos", "amos", "Amos", "আমোষ"],
        ["Obadiah", "obad", "Obad", "ওবদিয়"],
        ["Jonah", "jonah", "Jonah", "যোনা"],
        ["Micah", "mic", "Mic", "মীখা"],
        ["Nahum", "nah", "Nah", "নহূম"],
        ["Habakkuk", "hab", "Hab", "হবক্কূক"],
        ["Zephaniah", "zeph", "Zeph", "সফনিয়"],
        ["Haggai", "hag", "Hag", "হগয়"],
        ["Zechariah", "zech", "Zech", "সখরিয়"],
        ["Malachi", "mal", "Mal", "মালাখি"],
      ],
    },
    {
      folder: "Writings",
      group: { bn: "লিখিত গ্রন্থ (কেতুভিম)", en: "Writings (Ketuvim)" },
      books: [
        ["Psalms", "ps", "Ps", "গীতসংহিতা"],
        ["Proverbs", "prov", "Prov", "হিতোপদেশ"],
        ["Job", "job", "Job", "ইয়োব"],
        ["Song of Songs", "song", "Song", "পরমগীত"],
        ["Ruth", "ruth", "Ruth", "রূত"],
        ["Lamentations", "lam", "Lam", "বিলাপ"],
        ["Ecclesiastes", "eccl", "Eccl", "উপদেশক"],
        ["Esther", "esth", "Esth", "ইষ্টের"],
        ["Daniel", "dan", "Dan", "দানিয়েল"],
        ["Ezra", "ezra", "Ezra", "ইষ্রা"],
        ["Nehemiah", "neh", "Neh", "নহিমিয়"],
        ["I Chronicles", "1chr", "1 Chr", "১ বংশাবলি"],
        ["II Chronicles", "2chr", "2 Chr", "২ বংশাবলি"],
      ],
    },
  ];
  const hebrew = (id: string, file: string, label: Bilingual, edition: Bilingual, source: string, license: Bilingual, hidden = false): ShastraVersion & { file: string } => ({
    id,
    file: `Hebrew/${file}.json`,
    lang: "he",
    script: "Hebr",
    direction: "rtl",
    label,
    edition,
    source,
    license,
    original: true,
    ...(hidden ? { hidden } : {}),
  });
  const english = (id: string, file: string, label: Bilingual, edition: Bilingual, source: string, license: Bilingual, hidden = false): ShastraVersion & { file: string } => ({
    id,
    file: `English/${file}.json`,
    lang: "en",
    script: "Latn",
    direction: "ltr",
    label,
    edition,
    source,
    license,
    ...(hidden ? { hidden } : {}),
  });
  const publicDomain = { bn: "পাবলিক ডোমেইন", en: "Public domain" };
  const jps = { bn: "© জিউইশ পাবলিকেশন সোসাইটি; CC BY-NC", en: "© Jewish Publication Society; CC BY-NC" };
  const versions = [
    hebrew("he", "Tanach with Nikkud", { bn: "হিব্রু", en: "Hebrew" }, { bn: "লেনিনগ্রাদ কোডেক্স (ওয়েস্টমিনস্টার পাঠ), স্বরচিহ্নসহ", en: "Leningrad Codex (Westminster text), with vowels" }, "https://www.tanach.us/Tanach.xml", publicDomain),
    english("en-2023", "THE JPS TANAKH Gender-Sensitive Edition", { bn: "ইংরেজি (JPS ২০২৩)", en: "English (JPS 2023)" }, { bn: "জিউইশ পাবলিকেশন সোসাইটি, লিঙ্গ-সংবেদী সংস্করণ, ২০২৩, টীকাসহ", en: "The Jewish Publication Society, Gender-Sensitive Edition, 2023, with its notes" }, "https://jps.org/books/the-jps-tanakh-gender-sensitive-edition/", jps),
    english("en", "Tanakh The Holy Scriptures, published by JPS", { bn: "ইংরেজি (JPS ১৯৮৫)", en: "English (JPS 1985)" }, { bn: "জিউইশ পাবলিকেশন সোসাইটির অনুবাদ, ১৯৮৫, টীকাসহ", en: "The Jewish Publication Society's translation, 1985, with its notes" }, "https://jps.org/books/tanakh-the-holy-scriptures-blue/", jps, true),
    hebrew("he-taamim", "Tanach with Ta'amei Hamikra", { bn: "হিব্রু (সুরচিহ্নসহ)", en: "Hebrew (with cantillation)" }, { bn: "লেনিনগ্রাদ কোডেক্স, স্বর আর সুরচিহ্নসহ", en: "Leningrad Codex, with vowels and cantillation marks" }, "https://www.tanach.us/Tanach.xml", publicDomain, true),
    hebrew("he-mam", "Miqra according to the Masorah", { bn: "হিব্রু (মিকরা আল-পি হা-মাসোরা)", en: "Hebrew (Miqra according to the Masorah)" }, { bn: "আলেপ্পো কোডেক্স ধরে, অনুচ্ছেদের চিহ্ন {פ} {ס} আর লেখা (কেতিভ) ও পড়া (কেরে) রূপসহ", en: "After the Aleppo Codex, with its paragraph signs {פ} {ס} and the written (ketiv) and read (qere) forms" }, "https://he.wikisource.org/wiki/מקרא_על_פי_המסורה", { bn: "CC BY-SA", en: "CC BY-SA" }, true),
    hebrew("he-plain", "Tanach with Text Only", { bn: "হিব্রু (চিহ্ন ছাড়া)", en: "Hebrew (consonants only)" }, { bn: "লেনিনগ্রাদ কোডেক্স, শুধু ব্যঞ্জনবর্ণ", en: "Leningrad Codex, consonants only" }, "https://www.tanach.us/Tanach.xml", publicDomain, true),
    english("en-1917", "The Holy Scriptures A New Translation JPS 1917", { bn: "ইংরেজি (JPS ১৯১৭)", en: "English (JPS 1917)" }, { bn: "জিউইশ পাবলিকেশন সোসাইটির অনুবাদ, ১৯১৭", en: "The Jewish Publication Society's translation, 1917" }, "https://opensiddur.org/", publicDomain, true),
  ];

  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  for (const part of parts) {
    for (const [folder, id, cite, bn] of part.books) {
      groups[id] = part.group;
      const texts = versions.map((version) => [version.id, readSefaria(path.join(dir, part.folder, folder, version.file)) as { text: string[][]; heTitle: string; title: string }] as const);
      const [, first] = texts[0];
      // NRSVue, on the Hebrew's verses by likeness to JPS's English on each.
      const english = readNrsvue("Jewish Canon", "Tanakh", part.folder, folder);
      const jps = texts.filter(([version]) => version.startsWith("en"));
      const nrsvue = english
        ? nrsvueOnHebrew(english, first.text.map((verses, chapter) => verses.map((_, verse) => jps.map(([, file]) => sefariaVerse(file.text[chapter]?.[verse] ?? "")).join(" "))), folder === "Psalms", folder)
        : null;
      first.text.forEach((verses, index) => {
        const chapter = index + 1;
        chapters.push({
          ref: [id, String(chapter)],
          label: { bn: `${bn} ${bnDigits(chapter)}`, en: `${first.title} ${chapter}` },
          section: { bn, en: first.title },
          cite: { bn: `${bn} ${bnDigits(chapter)}:`, en: `${cite} ${chapter}:` },
          heading: { text: first.heTitle, lang: "he", script: "Hebr" },
          segments: verses.map((_, verse) =>
            Object.fromEntries([...texts.map(([version, file]) => [version, sefariaVerse(file.text[index]?.[verse] ?? "")]), ["en-nrsvue", nrsvue?.[index]?.[verse] ?? ""]].filter(([, text]) => text))
          ),
          numbers: verses.map((_, verse) => String(verse + 1)),
          kinds: verses.map(() => "verse" as const),
        });
      });
    }
  }
  const sections = withOriginals(sectionsOf(chapters, (chapter) => chapter.ref[0]), chapters).map((section) => ({ ...section, group: groups[section.id] }));
  writeWork(
    {
      slug: "tanakh",
      title: { bn: "তানাখ", en: "The Tanakh" },
      originalTitles: [{ text: "תנ״ך", lang: "he", script: "Hebr", label: { bn: "হিব্রু", en: "Hebrew" } }],
      author: { bn: "নানা লেখক; ঐতিহ্য অনুসারে মোশি, নবীরা আর অন্যরা", en: "Many writers; by tradition, Moses, the prophets and others" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১০০০ থেকে ২০০ সালের মধ্যে লেখা ও সংকলিত", en: "Written and compiled between ca. 1000 and 200 BCE" },
      period: -600,
      about: {
        bn: "ইহুদিদের ধর্মগ্রন্থ, চব্বিশটা বই তিন ভাগে: তোরাহ (মোশির পাঁচটা বই), নবীদের বই (নেভিইম) আর অন্যান্য লেখা (কেতুভিম)। খ্রিস্টানদের পুরাতন নিয়মে এই বইগুলোই আছে, অন্য ক্রমে। মূল ভাষা হিব্রু; দানিয়েল আর ইষ্রার কিছু অংশ আরামীয়তে। পাশে জিউইশ পাবলিকেশন সোসাইটির (JPS) ইংরেজি অনুবাদের ২০২৩ সালের সংস্করণ, যাতে নারী-পুরুষ দুজনকেই সমানভাবে ধরা হয়েছে, টীকাসহ। কলামের মেনু থেকে বেছে নেওয়া যায়: সুরচিহ্নসহ হিব্রু, চিহ্ন ছাড়া হিব্রু, আলেপ্পো কোডেক্স ধরে তৈরি মিকরা আল-পি হা-মাসোরা, আর JPS-এর ১৯৮৫ ও ১৯১৭ সালের অনুবাদ। এখানে বইগুলো ঊনচল্লিশটা, যেভাবে সাধারণত ছাপা হয় (শমূয়েল, রাজাবলি আর বংশাবলি দুই খণ্ডে, বারোজন ছোট নবীর বই আলাদা), বাংলা বাইবেলের নামে।",
        en: "The Hebrew Bible, twenty-four books in three parts: the Torah (the five books of Moses), the Prophets (Neviʾim) and the Writings (Ketuvim); the Christian Old Testament is these books in another order. The original is Hebrew, with parts of Daniel and Ezra in Aramaic. Beside it is the Jewish Publication Society's English in its Gender-Sensitive Edition (2023), with its notes. The columns' menus offer the Hebrew with cantillation, the Hebrew without marks, the Miqra according to the Masorah after the Aleppo Codex, and JPS's translations of 1985 and 1917. The books are the thirty-nine of printed editions (Samuel, Kings and Chronicles in two, the twelve minor prophets apart), named as the Bengali Bible names them.",
      },
      segmentName: { bn: "পদ", en: "Verse" },
      // The versions as the work lists them, without the file each was read from.
      versions: [
        ...versions.map((version) => Object.fromEntries(Object.entries(version).filter(([key]) => key !== "file")) as ShastraVersion),
        nrsvueVersion(
          {
            bn: "নিউ রিভাইজড স্ট্যান্ডার্ড ভার্শন, আপডেটেড এডিশন (২০২১), টীকাসহ। এর পদসংখ্যা ইংরেজি বাইবেলের মতো, যা কোথাও কোথাও হিব্রু থেকে আলাদা (গীতসংহিতার শিরোনাম, মালাখির শেষ অধ্যায় ইত্যাদি); এখানে প্রতিটা পদ হিব্রু পদের পাশে, JPS-এর অনুবাদের সঙ্গে মিলিয়ে বসানো",
            en: "New Revised Standard Version, Updated Edition (2021), with its notes. It numbers its verses as the English Bible does, which differs in places from the Hebrew (the psalms' titles, Malachi's last chapter and others); each verse is set beside the Hebrew's, matched by JPS's translations",
          },
          true
        ),
      ],
      sections,
      shelf: [HEBREW_BIBLE_SHELF],
    },
    chapters
  );
}

/**
 * The shelf of the Bible's ancient texts and versions, each a book of its own: the Tanakh, the Samaritan Pentateuch,
 * the Septuagint, the Targums, the Peshitta and the Vulgate. Named without either tradition's name for the books.
 */
const HEBREW_BIBLE_SHELF: ShastraShelf = { id: "hebrew-bible", title: { bn: "বাইবেলের প্রাচীন পাঠ ও অনুবাদ", en: "Ancient Texts and Versions of the Bible" }, order: 6 };
const SEPTUAGINT = path.join(ROOT, "assets", "books", "Septuagint");


/**
 * The Septuagint, the Hebrew Bible's old Greek translation, with the books it has that the Tanakh hasn't, in
 * Rahlfs's order and four parts. Its text Rahlfs's edition of 1935 (the CATSS electronic text, without punctuation
 * or capitals), and beside it, where Rahlfs prints a book twice (parts of Joshua, Judges, Tobit, Daniel, Susanna,
 * Bel), the second text; to switch on, Swete's Cambridge edition (Codex Vaticanus, punctuated), each verse of it only
 * where its number is Rahlfs's and at least half Rahlfs's words are in it, since the TEI loses words at the ends of
 * lines and divides some books' verses otherwise; Swete's Isaiah in it is an English translation, and his Psalms of
 * Solomon are divided otherwise, so neither is used. Each chapter links to the Tanakh's for the same passage.
 */
function buildSeptuagint() {
  if (!fs.existsSync(SEPTUAGINT)) return console.log("septuagint: no sources, left as built");
  const rahlfs = readRahlfs(path.join(SEPTUAGINT, "Rahlfs 1935"));
  const swete = readSwete(path.join(SEPTUAGINT, "Swete 1909"));
  const SKIP_SWETE = new Set(["Isa", "PsSol"]);
  const toHebrew = hebrewChapters;
  const tanakh = JSON.parse(fs.readFileSync(path.join(OUT, "tanakh", "work.json"), "utf8")) as ShastraWork;
  const tanakhHas = new Set(tanakh.sections.flatMap((section) => section.chapters.map((chapter) => chapter.ref.join("/"))));
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  let sweteKept = 0;
  let sweteLeft = 0;
  // Brenton's English, by verse number, his notes after the verse.
  const brenton = readBrenton(path.join(SEPTUAGINT, "Brenton"), (file) => new Map([...readUsfm(file)].map(([chapter, verses]) => [chapter, verses.map((verse) => ({ verse: verse.verse, text: withNotes(verse) }))])));
  let brentonLeft = 0;
  // NRSVue's books that the Tanakh hasn't, by the Septuagint's book and chapter: the whole book, or a part of a
  // chapter (Azariah's prayer and the three youths' song, Daniel 3:24–90). Sirach's first is its prologue, which
  // Rahlfs's electronic text hasn't. Greek Esther numbers its additions otherwise (Esther 11–16), so isn't used.
  const english = new Map<string, { verses: string[]; from?: number; to?: number }>();
  const whole: Array<[string, string, number]> = [
    ["1 Esdras", "1esd", 0], ["1 Maccabees", "1macc", 0], ["2 Maccabees", "2macc", 0], ["3 Maccabees", "3macc", 0], ["4 Maccabees", "4macc", 0], ["Baruch", "bar", 0],
    ["Bel and the Dragon", "bel", 0], ["Judith", "jdt", 0], ["Letter of Jeremiah", "epjer", 0], ["Susanna", "sus", 0], ["Tobit", "tob", 0], ["Wisdom of Solomon", "wis", 0], ["Sirach", "sir", 1],
  ];
  for (const [name, id, skip] of whole) readNrsvue("Deuterocanonical", name)?.slice(skip).forEach((verses, at) => english.set(`${id} ${at + 1}`, { verses }));
  const azariah = readNrsvue("Deuterocanonical", "Azariah and the Three Jews")?.[0];
  if (azariah) english.set("dan 3", { verses: azariah, from: 24, to: 90 });
  const psalm151 = readNrsvue("Deuterocanonical", "Psalm 151")?.[0];
  if (psalm151) english.set("ps 151", { verses: psalm151 });
  const manasseh = readNrsvue("Deuterocanonical", "Prayer of Manasseh")?.[0];
  if (manasseh) english.set("odes 12", { verses: manasseh });
  // Greek Esther, which Sefaria's export gives in reading order, twenty sections, the additions (A–F) sections of
  // their own: each section's verses on Rahlfs's from a verse on (up to a last, the rest with it), or all into the
  // one verse where Rahlfs gives that addition, its parts lettered (A in 1:1, B in 3:13, C in 4:17, D in 5:1, E in
  // 8:12, F and the colophon in 10:3).
  const estherEnglish = new Map<string, string[]>();
  const esther = readNrsvue("Deuterocanonical", "Esther (Greek)");
  const ESTHER: Array<[chapter: number, from: number, last?: number]> = [
    [1, 1, 1], [1, 1, 1], [1, 1], [2, 1], [3, 1], [3, 13, 13], [3, 14], [4, 1], [4, 17, 17], [4, 17, 17], [5, 1, 1], [5, 3], [6, 1], [7, 1], [8, 1], [8, 12, 12], [8, 13], [9, 1], [10, 1, 3], [10, 3, 3],
  ];
  if (esther && esther.length === ESTHER.length)
    esther.forEach((verses, section) => {
      const [chapter, from, last] = ESTHER[section];
      verses.forEach((verse, at) => {
        const key = `${chapter}:${last === undefined ? from + at : Math.min(from + at, last)}`;
        estherEnglish.set(key, [...(estherEnglish.get(key) ?? []), sefariaVerse(verse)]);
      });
    });
  else if (esther) console.log(`NRSVue Esther (Greek): ${esther.length} sections, not ${ESTHER.length}; left out`);
  for (const book of SEPTUAGINT_BOOKS) {
    const main = rahlfs.get(book.key);
    if (!main) throw new Error(`Septuagint: no ${book.key} in Rahlfs`);
    const second = book.second ? rahlfs.get(book.second) : undefined;
    const sweteBook = book.swete && !SKIP_SWETE.has(book.key) ? swete.get(book.swete) : undefined;
    groups[book.id] = book.group;
    for (const [chapter, verses] of main) {
      const other = second?.get(chapter);
      const sweteVerses = sweteBook?.get(String(Number(chapter) + (book.sweteChapters ? book.sweteChapters[0] - 1 : 0)));
      const numbers = [...new Set([...verses.keys(), ...(other?.keys() ?? [])])].sort((a, b) => Number(a) - Number(b));
      const segments = numbers.map((number) => {
        const segment: ShastraSegment = {};
        const text = verses.get(number);
        if (text) segment.grc = text;
        const alternative = other?.get(number);
        if (alternative) segment["grc-2"] = alternative;
        const own = sweteVerses?.get(number);
        if (own && text) {
          if (wordRecall(text, own) >= 0.5) {
            segment["grc-swete"] = own;
            sweteKept++;
          } else sweteLeft++;
        }
        return segment;
      });
      const brentonVerses = brenton.get(book.id)?.get(chapter);
      if (brentonVerses) {
        const { placed, unplaced } = placeByNumber(numbers, brentonVerses);
        brentonLeft += unplaced;
        numbers.forEach((number, at) => {
          const text = placed.get(number);
          if (text) segments[at]["en-brenton"] = text;
        });
      }
      const translated = english.get(`${book.id} ${chapter}`);
      if (book.id === "esth")
        numbers.forEach((number, at) => {
          const text = estherEnglish.get(`${chapter}:${number}`);
          if (text) segments[at]["en-nrsvue"] = text.filter(Boolean).join("<br>");
        });
      else if (translated) {
        const inRange = (number: string) => Number(number) >= (translated.from ?? 0) && Number(number) <= (translated.to ?? Infinity);
        // A book Rahlfs gives twice is laid on both texts' verses, or either's (NRSVue's Tobit follows Sinaiticus).
        const lists = [numbers, ...[other, verses].map((text) => (text ? [...text.keys()] : []))].map((list) => list.filter(inRange)).filter((list) => list.length);
        const placed = nrsvueOnto(translated.verses, lists, `${book.en} ${chapter}`, Boolean(brentonVerses));
        numbers.forEach((number, at) => {
          const text = placed.get(number);
          if (text) segments[at]["en-nrsvue"] = text;
        });
        // Where its verses aren't Rahlfs's (Tobit's chapters begin a verse later, Sirach's are ordered otherwise), each
        // goes, in order, to the verse whose Brenton it is most like.
        if (!placed.size && brentonVerses) {
          const aligned = alignByLikeness(
            segments.map((segment) => (segment["en-brenton"] ?? "").replace(/<[^>]+>/g, " ")),
            translated.verses.map((verse) => sefariaVerse(verse)).filter(Boolean)
          );
          aligned.forEach((text, at) => text && (segments[at]["en-nrsvue"] = text));
          console.log(`NRSVue ${book.en} ${chapter}: set by likeness to Brenton`);
        }
      }
      const parallels = toHebrew(book.id, Number(chapter)).filter((hebrew) => tanakhHas.has(`${book.id}/${hebrew}`));
      chapters.push({
        ref: [book.id, chapter],
        label: { bn: `${book.bn} ${bnDigits(chapter)}`, en: `${book.en} ${chapter}` },
        section: { bn: book.bn, en: book.en },
        cite: { bn: `${book.bn} ${bnDigits(chapter)}:`, en: `${book.cite} ${chapter}:` },
        heading: { text: book.greek, lang: "grc", script: "Grek" },
        segments,
        numbers,
        kinds: numbers.map(() => "verse" as const),
        ...(parallels.length
          ? {
              parallels: [
                {
                  lead: { bn: "হিব্রু পাঠে", en: "In the Hebrew" },
                  work: "tanakh",
                  title: { bn: "তানাখ", en: "Tanakh" },
                  chapters: parallels.map((hebrew) => ({ ref: [book.id, String(hebrew)], label: { bn: `${book.bn} ${bnDigits(hebrew)}`, en: `${book.en} ${hebrew}` } })),
                },
              ],
            }
          : {}),
      });
    }
  }
  console.log(`septuagint: Swete's verses kept ${sweteKept}, left out ${sweteLeft}; Brenton's verses without a row ${brentonLeft}`);
  // Where Rahlfs–Hanhart's Editio altera (2006) changes the wording of the text: only twice, both in Isaiah,
  // conjectures taken from Ziegler's Göttingen edition. The word is marked, the 2006 reading noted after the verse.
  const HANHART: Array<[id: string, chapter: string, verse: string, word: string, reading: string]> = [
    ["isa", "5", "17", "ἀπειλημμένων", "ἀπηλειμμένων"],
    ["isa", "53", "2", "ἀνηγγείλαμεν", "ἀνέτειλε μέν"],
  ];
  for (const [id, number, verse, word, reading] of HANHART) {
    const chapter = chapters.find((each) => each.ref.join("/") === `${id}/${number}`);
    const segment = chapter?.segments[chapter.numbers!.indexOf(verse)];
    if (!segment?.grc?.includes(word)) throw new Error(`Septuagint ${id} ${number}:${verse}: no ${word}`);
    segment.grc = `${segment.grc.replace(word, `${word}<sup>1</sup>`)}<br><i><sup>1</sup> Rahlfs–Hanhart 2006: ${reading}</i>`;
  }
  const sections = withOriginals(sectionsOf(chapters, (chapter) => chapter.ref[0]), chapters).map((section) => ({ ...section, group: groups[section.id] }));
  writeWork(
    {
      slug: "septuagint",
      title: { bn: "সেপ্টুয়াজিন্ট", en: "The Septuagint" },
      originalTitles: [{ text: "Ἡ μετάφρασις τῶν Ἑβδομήκοντα", lang: "grc", script: "Grek", label: { bn: "গ্রিক", en: "Greek" } }],
      author: { bn: "নানা অনুবাদক ও লেখক; ঐতিহ্য অনুসারে আলেকজান্দ্রিয়ার বাহাত্তরজন ইহুদি পণ্ডিত", en: "Many translators and writers; by tradition, seventy-two Jewish scholars at Alexandria" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব তৃতীয় শতক থেকে খ্রিস্টীয় প্রথম শতক", en: "Ca. third century BCE to first century CE" },
      period: -250,
      about: {
        bn: "হিব্রু বাইবেলের প্রাচীন গ্রিক অনুবাদ। শুরু হয় মিশরের আলেকজান্দ্রিয়ায়, খ্রিস্টপূর্ব তৃতীয় শতকে, তোরাহ দিয়ে; বাকি বইগুলো অনুবাদ হয় পরের দুই-তিন শতকে। নামটা লাতিন ‘সত্তর’ থেকে: গল্প আছে, বাহাত্তরজন পণ্ডিত মিলে তোরাহ অনুবাদ করেছিলেন। তবে এটা শুধু অনুবাদ নয়। যে হিব্রু পাঠ থেকে অনুবাদ হয়েছিল, তা আজকের প্রচলিত হিব্রু পাঠ থেকে কোথাও কোথাও আলাদা: যেমন এর যিরমিয় অনেক ছোট, অধ্যায়ের ক্রমও অন্য। আর এতে এমন বই আছে যা তানাখে নেই: টোবিত, যুদিথ, মাকাবীয়দের বই, শলোমনের প্রজ্ঞা, সিরাখ ইত্যাদি; এর কয়েকটা গ্রিকেই লেখা। গ্রিকভাষী ইহুদিদের ধর্মগ্রন্থ ছিল এটাই। নূতন নিয়মে পুরোনো বইয়ের উদ্ধৃতির বেশির ভাগ এখান থেকে, আর অর্থোডক্স গির্জা আজও এটাই পড়ে। এখানে মূল পাঠ আলফ্রেড রাল্‌ফসের সংস্করণ (১৯৩৫), নানা পাণ্ডুলিপি মিলিয়ে তৈরি। এর ইলেকট্রনিক পাঠে যতিচিহ্ন আর বড় হাতের অক্ষর নেই। যে বইগুলো রাল্‌ফস দুই রূপে ছাপেন (যিহোশূয়ের কিছু অংশ, বিচারকর্তৃগণ, টোবিত, দানিয়েল, সুসান্না, বেল ও ড্রাগন), সেখানে দ্বিতীয় রূপটা পাশের কলামে। কলামের মেনুতে হেনরি সুইটের সংস্করণও আছে (১৯০৯), প্রধানত কোডেক্স ভ্যাটিকানুস ধরে, যতিচিহ্নসহ। পাশে ব্রেন্টনের ইংরেজি অনুবাদ (১৮৪৪), গ্রিক থেকেই করা; যে বইগুলো তানাখে নেই, সেগুলোর জন্য কলামের মেনুতে NRSVue-ও (২০২১)। বইগুলো রাল্‌ফসের ক্রমে, চার ভাগে। তানাখে যে বই আছে, তার নাম বাংলা বাইবেলের মতো, আর প্রতিটা অধ্যায় থেকে তানাখের সেই অধ্যায়ে যাওয়া যায়। শমূয়েল আর রাজাবলির চারটে বই গ্রিকে ‘রাজ্যের’ চার বই (Βασιλειῶν), আর গীতসংহিতার সংখ্যা হিব্রু থেকে বেশির ভাগ জায়গায় এক কম।",
        en: "The Hebrew Bible's ancient Greek translation, begun at Alexandria in Egypt in the third century BCE with the Torah, the other books following over the next two or three centuries. Its name is the Latin for seventy, after the story of the seventy-two scholars who translated the Torah together. It is more than a translation. The Hebrew it was made from differs in places from the received Hebrew text: its Jeremiah is much shorter, its chapters in another order. And it has books the Tanakh hasn't, Tobit, Judith, the books of the Maccabees, the Wisdom of Solomon, Sirach and others, some of them written in Greek. It was the scripture of Greek-speaking Jews; most of the New Testament's quotations of the older books are from it, and the Orthodox Church reads it still. The text is Alfred Rahlfs's edition (1935), made from the manuscripts; its electronic text has neither punctuation nor capitals. Where Rahlfs prints a book twice (parts of Joshua, Judges, Tobit, Daniel, Susanna, Bel and the Dragon), the second text stands beside the first. The columns' menu offers Henry Barclay Swete's edition (1909) too, after Codex Vaticanus, punctuated. Beside it is Brenton's English (1844), translated from the Greek itself; for the books the Tanakh hasn't, the columns' menu has the NRSVue (2021) too. The books are in Rahlfs's order, in four parts; those the Tanakh has are named as the Bengali Bible names them, and each chapter links to the Tanakh's. The four books of Samuel and Kings are the Greek's four books of Kingdoms (Βασιλειῶν), and the Psalms are numbered one behind the Hebrew for most of the book.",
      },
      segmentName: { bn: "পদ", en: "Verse" },
      versions: [
        {
          id: "grc",
          lang: "grc",
          script: "Grek",
          direction: "ltr",
          label: { bn: "গ্রিক (রাল্‌ফস)", en: "Greek (Rahlfs)" },
          edition: {
            bn: "আলফ্রেড রাল্‌ফসের সংস্করণ, স্টুটগার্ট, ১৯৩৫; পেনসিলভানিয়া বিশ্ববিদ্যালয়ের CATSS-এর ইলেকট্রনিক পাঠ, এলিরান ওয়ং-এর LXX-Rahlfs-1935-এ। এতে যতিচিহ্ন আর বড় হাতের অক্ষর নেই। রবার্ট হানহার্টের পরিমার্জিত সংস্করণে (২০০৬) মূল পাঠ বদলেছে শুধু দুই জায়গায় (যিশাইয় ৫:১৭, ৫৩:২); সেই পাঠ পাদটীকায়। যে বই রাল্‌ফস দুই রূপে ছাপেন, তার প্রথম রূপ: যিহোশূয় আর বিচারকর্তৃগণ কোডেক্স ভ্যাটিকানুস (B) ধরে, টোবিত B আর আলেক্সান্দ্রিনুস (A) ধরে, দানিয়েল, সুসান্না আর বেল পুরোনো গ্রিক অনুবাদে",
            en: "Alfred Rahlfs's edition, Stuttgart, 1935, in the University of Pennsylvania's CATSS electronic text, from Eliran Wong's LXX-Rahlfs-1935; without punctuation or capitals. Robert Hanhart's revision (2006) changes the text's wording only twice (Isaiah 5:17, 53:2); its readings are in footnotes there. Of the books Rahlfs prints twice, the first text: Joshua and Judges after Codex Vaticanus (B), Tobit after B and Alexandrinus (A), Daniel, Susanna and Bel in the Old Greek",
          },
          source: "https://github.com/eliranwong/LXX-Rahlfs-1935",
          license: { bn: "CC BY-NC-SA 4.0", en: "CC BY-NC-SA 4.0" },
          original: true,
        },
        {
          id: "grc-2",
          lang: "grc",
          script: "Grek",
          direction: "ltr",
          label: { bn: "গ্রিক, দ্বিতীয় রূপ (রাল্‌ফস)", en: "Greek, second text (Rahlfs)" },
          edition: {
            bn: "রাল্‌ফস যে বইগুলো দুই রূপে ছাপেন, তার দ্বিতীয় রূপ: যিহোশূয়ের কিছু অংশ (১৫, ১৮, ১৯) আর বিচারকর্তৃগণ কোডেক্স আলেক্সান্দ্রিনুস (A) ধরে, টোবিত কোডেক্স সিনাইটিকুস (S) ধরে, দানিয়েল, সুসান্না আর বেল থিওডোশনের অনুবাদে",
            en: "The second text of the books Rahlfs prints twice: parts of Joshua (15, 18, 19) and Judges after Codex Alexandrinus (A), Tobit after Codex Sinaiticus (S), Daniel, Susanna and Bel in Theodotion's version",
          },
          source: "https://github.com/eliranwong/LXX-Rahlfs-1935",
          license: { bn: "CC BY-NC-SA 4.0", en: "CC BY-NC-SA 4.0" },
          original: true,
        },
        {
          id: "grc-swete",
          lang: "grc",
          script: "Grek",
          direction: "ltr",
          label: { bn: "গ্রিক (সুইট)", en: "Greek (Swete)" },
          edition: {
            bn: "হেনরি বার্কলে সুইটের সংস্করণ, কেমব্রিজ, ১৯০৯–৩০: কোডেক্স ভ্যাটিকানুস (B) ধরে, যেখানে তা নেই সেখানে অন্য প্রাচীন পাণ্ডুলিপি; ওপেন গ্রিক অ্যান্ড ল্যাটিনের TEI পাঠ, পাতার নিচের পাঠান্তর বাদ। এর ইলেকট্রনিক পাঠে কোথাও কোথাও লাইনের শেষের শব্দ হারিয়েছে, আর কয়েকটা বইয়ের পদভাগ অন্য। তাই যে পদের নম্বর রাল্‌ফসের সঙ্গে মেলে না, বা যাতে রাল্‌ফসের অর্ধেক শব্দও নেই, তা বাদ। যিশাইয়, উপদেশক, যিরমিয়ের পত্র আর শলোমনের গীত নেই",
            en: "Henry Barclay Swete's edition, Cambridge, 1909–30: after Codex Vaticanus (B), and other uncials where it fails; Open Greek and Latin's TEI text, without the apparatus at the foot of the page. Its electronic text loses words at the ends of lines in places, and divides some books' verses otherwise, so a verse whose number isn't Rahlfs's, or that has less than half of Rahlfs's words, is left out. Isaiah, Ecclesiastes, the Letter of Jeremiah and the Psalms of Solomon are not given",
          },
          source: "https://github.com/OpenGreekAndLatin/First1KGreek/tree/master/data/tlg0527",
          license: { bn: "পাবলিক ডোমেইন; TEI পাঠ CC BY-SA 4.0", en: "Public domain; the TEI text CC BY-SA 4.0" },
          original: true,
          hidden: true,
        },
        {
          id: "en-brenton",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (ব্রেন্টন)", en: "English (Brenton)" },
          edition: {
            bn: "স্যার ল্যান্সলট ব্রেন্টনের অনুবাদ (১৮৪৪), প্রধানত কোডেক্স ভ্যাটিকানুস থেকে, eBible.org-এর পাঠে, তাঁর টীকাসহ। তাঁর পদসংখ্যা প্রায় সব জায়গায় রাল্‌ফসের মতো; যেখানে নয় (হিতোপদেশের শেষ দিক, সিরাখের মাঝখান), সেখানে কিছু পদ বাদ। স্তোত্রমালা (মনঃশির প্রার্থনা ছাড়া) আর শলোমনের গীত তাঁর অনুবাদে নেই",
            en: "Sir Lancelot Brenton's translation (1844), mainly from Codex Vaticanus, as eBible.org gives it, with his notes. He numbers verses almost everywhere as Rahlfs does; where he doesn't (the end of Proverbs, the middle of Sirach), some verses are left out. The Odes (but the Prayer of Manasses) and the Psalms of Solomon aren't in his translation",
          },
          source: "https://ebible.org/find/details.php?id=eng-Brenton",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
        },
        nrsvueVersion({
          bn: "নিউ রিভাইজড স্ট্যান্ডার্ড ভার্শন, আপডেটেড এডিশন (২০২১), টীকাসহ: শুধু তানাখে নেই এমন বইগুলো (টোবিত, যুদিথ, মাকাবীয়দের চার বই, শলোমনের প্রজ্ঞা, সিরাখ, বারুক, যিরমিয়ের পত্র, ১ এস্‌দ্রাস, সুসান্না, বেল ও ড্রাগন), দানিয়েলের তৃতীয় অধ্যায়ের আজারিয়ার প্রার্থনা আর তিন যুবকের গান, গীতসংহিতা ১৫১, আর স্তোত্রমালায় মনঃশির প্রার্থনা। এর মূল পরের সংস্করণগুলো, রাল্‌ফসের পাঠ নয়, তাই কোথাও কোথাও আলাদা। গ্রিক ইষ্টেরের পদসংখ্যা এতে লাতিন ধরনে (বাড়তি অংশগুলো ১১–১৬ অধ্যায়), তাই এখানে রাল্‌ফসের পদে বসানো, প্রতিটা বাড়তি অংশ সেই পদে, যেখানে রাল্‌ফস তা দেন",
          en: "New Revised Standard Version, Updated Edition (2021), with its notes: only the books the Tanakh hasn't (Tobit, Judith, the four books of Maccabees, the Wisdom of Solomon, Sirach, Baruch, the Letter of Jeremiah, 1 Esdras, Susanna, Bel and the Dragon), the prayer of Azariah and the song of the three young men in Daniel 3, Psalm 151, and the Prayer of Manasseh among the Odes. It translates later critical texts, not Rahlfs's, so differs in places. Greek Esther, which it numbers in the Latin way (its additions as chapters 11–16), is set on Rahlfs's verses, each addition in the verse where Rahlfs gives it",
        }, true),
      ],
      sections,
      shelf: [HEBREW_BIBLE_SHELF],
    },
    chapters
  );
}

/** The Tanakh's books by id, with their Bengali names and the Hebrew's verses in each chapter, from its built work. */
function tanakhBooks(): Map<string, { bn: string; en: string; chapters: number[] }> {
  const work = JSON.parse(fs.readFileSync(path.join(OUT, "tanakh", "work.json"), "utf8")) as ShastraWork;
  return new Map(work.sections.map((section) => [section.id, { bn: section.title.bn, en: section.title.en, chapters: section.chapters.map((chapter) => chapter.segments) }]));
}

/** A chapter's link to the Tanakh's chapters of the same passage, those the Tanakh has. */
function toTanakh(id: string, hebrew: number[], books = tanakhBooks()): ShastraChapter["parallels"] {
  const book = books.get(id);
  const chapters = hebrew.filter((chapter) => book && chapter >= 1 && chapter <= book.chapters.length);
  return chapters.length && book
    ? [{ lead: { bn: "হিব্রু পাঠে", en: "In the Hebrew" }, work: "tanakh", title: { bn: "তানাখ", en: "Tanakh" }, chapters: chapters.map((chapter) => ({ ref: [id, String(chapter)], label: { bn: `${book.bn} ${bnDigits(chapter)}`, en: `${book.en} ${chapter}` } })) }]
    : undefined;
}


/**
 * The links back: each version on the shelf links its chapters to the Tanakh's, the Septuagint's or the New
 * Testament's for the same passage; here those chapters are given the links the other way, a line for each version
 * (in the Greek, in the Samaritan text, in the Aramaic…), in the shelf's order. A chapter's own links to works that
 * aren't versions here are kept. Run after every build, so a version built alone links back too.
 */
function linkBack() {
  const SOURCES: Array<[string, Bilingual, Bilingual]> = [
    ["septuagint", { bn: "গ্রিক অনুবাদে", en: "In the Greek" }, { bn: "সেপ্টুয়াজিন্ট", en: "Septuagint" }],
    ["samaritan-pentateuch", { bn: "শমরীয় পাঠে", en: "In the Samaritan text" }, { bn: "শমরীয় তোরাহ", en: "Samaritan Pentateuch" }],
    ["targums", { bn: "আরামীয় অনুবাদে", en: "In the Aramaic" }, { bn: "তারগুম", en: "Targums" }],
    ["peshitta", { bn: "সিরীয় অনুবাদে", en: "In the Syriac" }, { bn: "পেশিত্তা", en: "Peshitta" }],
    ["vulgate", { bn: "লাতিন অনুবাদে", en: "In the Latin" }, { bn: "ভালগেট", en: "Vulgate" }],
    ["geez-bible", { bn: "গে'এজ অনুবাদে", en: "In the Geʿez" }, { bn: "গে'এজ বাইবেল", en: "Geʿez Bible" }],
    ["dead-sea-scrolls", { bn: "মৃত সাগরের পুঁথিতে", en: "In the Dead Sea Scrolls" }, { bn: "মৃত সাগরের পুঁথি", en: "Dead Sea Scrolls" }],
  ];
  const sources = new Set(SOURCES.map(([slug]) => slug));
  // target work → its chapter → each version's chapters there
  const back = new Map<string, Map<string, Map<string, Array<{ ref: string[]; label: Bilingual }>>>>();
  const chaptersOf = (slug: string) => {
    const file = path.join(OUT, slug, "work.json");
    if (!fs.existsSync(file)) return [];
    const work = JSON.parse(fs.readFileSync(file, "utf8")) as ShastraWork;
    return work.sections.flatMap((section) => section.chapters.map((chapter) => path.join(OUT, slug, "chapters", `${chapter.ref.join("-")}.json`)));
  };
  for (const [slug] of SOURCES)
    for (const file of chaptersOf(slug)) {
      const chapter = JSON.parse(fs.readFileSync(file, "utf8")) as ShastraChapter;
      for (const parallel of chapter.parallels ?? []) {
        if (sources.has(parallel.work) && parallel.work !== "septuagint") continue;
        for (const target of parallel.chapters) {
          const byChapter = back.get(parallel.work) ?? back.set(parallel.work, new Map()).get(parallel.work)!;
          const bySource = byChapter.get(target.ref.join("/")) ?? byChapter.set(target.ref.join("/"), new Map()).get(target.ref.join("/"))!;
          const list = bySource.get(slug) ?? bySource.set(slug, []).get(slug)!;
          if (!list.some((each) => each.ref.join("/") === chapter.ref.join("/"))) list.push({ ref: chapter.ref, label: chapter.label });
        }
      }
    }
  let written = 0;
  for (const [target, byChapter] of back)
    for (const file of chaptersOf(target)) {
      const chapter = JSON.parse(fs.readFileSync(file, "utf8")) as ShastraChapter;
      const own = (chapter.parallels ?? []).filter((parallel) => !sources.has(parallel.work) || parallel.work === target);
      const found = byChapter.get(chapter.ref.join("/"));
      const links = SOURCES.flatMap(([slug, lead, title]) => (found?.get(slug)?.length ? [{ lead, work: slug, title, chapters: found.get(slug)! }] : []));
      const parallels = [...own, ...links];
      if (JSON.stringify(parallels) === JSON.stringify(chapter.parallels ?? [])) continue;
      const { parallels: _, ...rest } = chapter;
      writeJson(file, parallels.length ? { ...rest, parallels } : rest);
      written++;
    }
  console.log(`links back: ${written} chapters`);
}

const SAMARITAN = path.join(ROOT, "assets", "books", "Samaritan Pentateuch");

/**
 * The Samaritan Pentateuch: the Torah as the Samaritans keep it, a Hebrew text of its own, in Stefan Schorch's
 * edition (CACCHT, Text-Fabric 7.5.0), from the Text-Fabric files: each word's consonants and what follows it
 * (a space, or nothing after a prefix such as ו), in Hebrew letters as the edition has them, written here in
 * Samaritan letters by Gimeltra (gimeltra.ts), and offered in Hebrew letters again as a layer (translit.ts).
 * Beside it, the English of STEPBible's SPE module (Sigalov's, the King James Version made to follow the Samaritan
 * text; its square brackets, words supplied, in italics), read chapter by chapter at the module's own chapter marks.
 */
function buildSamaritan() {
  if (!fs.existsSync(SAMARITAN)) return console.log("samaritan-pentateuch: no sources, left as built");
  const dir = path.join(SAMARITAN, "CACCHT 7.5.0");
  const types = readTypes(dir);
  const nodes = (type: string) => {
    const range = types.find((each) => each.type === type)!;
    return Array.from({ length: range.to - range.from + 1 }, (_, at) => range.from + at);
  };
  const slots = readSlots(dir);
  const [bookName, chapterNumber, verseNumber, consonants, trailer] = ["book", "chapter", "verse", "g_cons_utf8", "trailer"].map((name) => readFeature(dir, name));
  const within = (node: number, slot: number) => slots.get(node)![0] <= slot && slot <= slots.get(node)![1];
  const books = nodes("book");
  const chapterNodes = nodes("chapter");
  const verseNodes = nodes("verse");
  // Each word to its verse, in order.
  const words = new Map<number, string[]>();
  let verseAt = 0;
  for (const word of nodes("word")) {
    const slot = slots.get(word)![0];
    while (verseAt < verseNodes.length && !within(verseNodes[verseAt], slot)) verseAt++;
    if (verseAt === verseNodes.length) throw new Error(`Samaritan Pentateuch: word ${word} in no verse`);
    const verse = verseNodes[verseAt];
    words.set(verse, [...(words.get(verse) ?? []), `${consonants.get(word) ?? ""}${trailer.get(word) ?? ""}`]);
  }
  const IDS: Record<string, string> = { Genesis: "gen", Exodus: "exod", Leviticus: "lev", Numbers: "num", Deuteronomy: "deut" };
  const tanakh = tanakhBooks();
  // The English, chapter by chapter at the module's own chapter marks (<chapter osisID="Exod.20" sID…/>, in each
  // chapter's heading slot): its Decalogues have more verses than the Tanakh's (Exodus 20, 26 to 23; Deuteronomy 5,
  // 33 to 30), so counting the slots by the Tanakh's chapters slid every verse after Exodus 20 back (Numbers 16:1
  // showed 15:40). A book's heading slot (its opening <div type="book" sID…>), before its first chapter, isn't a verse.
  const englishByChapter = new Map<string, string[]>();
  {
    const entries = readZText(path.join(SAMARITAN, "SPE", "modules", "texts", "ztext", "spe"), "ot");
    const marks: Array<[string, number]> = [];
    entries.forEach((entry, at) => {
      const found = entry.match(/<chapter[^>]*osisID="(Gen|Exod|Lev|Num|Deut)\.(\d+)"[^>]*sID/);
      if (found) marks.push([`${found[1]}.${found[2]}`, at]);
    });
    marks.forEach(([id, at], k) => {
      let end = marks[k + 1]?.[1] ?? entries.length;
      while (end > at + 1 && /<div[^>]* sID="[^"]*"[^>]*type="book"/.test(entries[end - 1])) end--;
      englishByChapter.set(id, entries.slice(at + 1, end));
    });
  }
  const OSIS: Record<string, string> = { gen: "Gen", exod: "Exod", lev: "Lev", num: "Num", deut: "Deut" };
  const englishText = (text: string) =>
    text
      .replace(/<note[\s\S]*?<\/note>/g, "")
      .replace(/<[^>]+>/g, "")
      .replace(/\[([^\]]+)\]/g, "<i>$1</i>")
      .replace(/\s+/g, " ")
      .trim();
  const chapters: ShastraChapter[] = [];
  for (const chapter of chapterNodes) {
    const first = slots.get(chapter)![0];
    const bookNode = books.find((book) => within(book, first))!;
    const id = IDS[bookName.get(bookNode)!];
    const book = tanakh.get(id)!;
    const number = Number(chapterNumber.get(chapter));
    const verses = verseNodes.filter((verse) => within(chapter, slots.get(verse)![0]));
    const own = englishByChapter.get(`${OSIS[id]}.${number}`) ?? [];
    const numbers = verses.map((verse) => verseNumber.get(verse)!);
    const parallels = toTanakh(id, [number], tanakh);
    chapters.push({
      ref: [id, String(number)],
      label: { bn: `${book.bn} ${bnDigits(number)}`, en: `${book.en} ${number}` },
      section: { bn: book.bn, en: book.en },
      cite: { bn: `${book.bn} ${bnDigits(number)}:`, en: `SP ${book.en} ${number}:` },
      segments: verses.map((verse, at) => {
        const segment: ShastraSegment = { smp: hebrewToSamaritan((words.get(verse) ?? []).join("").trim()) };
        const text = englishText(own[Number(numbers[at]) - 1] ?? "");
        if (text) segment.en = text;
        return segment;
      }),
      numbers,
      kinds: numbers.map(() => "verse" as const),
      ...(parallels ? { parallels } : {}),
    });
  }
  writeWork(
    {
      slug: "samaritan-pentateuch",
      title: { bn: "শমরীয় তোরাহ", en: "The Samaritan Pentateuch" },
      originalTitles: [{ text: "ࠕࠅࠓࠄ", lang: "smp", script: "Samr", label: { bn: "শমরীয় লিপি", en: "Samaritan script" } }],
      author: { bn: "ঐতিহ্য অনুসারে মোশি; শমরীয়দের নিজেদের পাঠ", en: "By tradition, Moses; the Samaritans' own text" },
      date: { bn: "এই পাঠরূপ আনুমানিক খ্রিস্টপূর্ব দ্বিতীয় থেকে প্রথম শতকের; পাণ্ডুলিপি মধ্যযুগের", en: "This form of the text ca. second to first century BCE; the manuscripts medieval" },
      period: -150,
      about: {
        bn: "শমরীয়দের ধর্মগ্রন্থ: মোশির পাঁচটা বই, হিব্রু ভাষায়, তাদের নিজেদের পুরোনো লিপিতে। শমরীয়রা ইস্রায়েলের একটা প্রাচীন সমাজ, এখনও গেরিজিম পাহাড়ের কাছে থাকে; তানাখের বাকি বইগুলো তারা মানে না। এটা অনুবাদ নয়, তোরাহর আলাদা একটা পাঠ। প্রচলিত হিব্রু পাঠের সঙ্গে প্রায় ছয় হাজার জায়গায় তফাত, বেশির ভাগই বানানে, কিছু অর্থে: যেমন উপাসনার জায়গা হিসেবে এখানে গেরিজিম পাহাড়ের কথা আছে, আর কয়েকটা অংশ বেশি। এর অনেক পাঠ সেপ্টুয়াজিন্ট আর কুমরানের কিছু পুথির সঙ্গে মেলে। এখানে পাঠ স্টেফান শোর্খের সম্পাদনা থেকে, ডাবলিনের একটা মধ্যযুগীয় পাণ্ডুলিপি ধরে। এটা শমরীয় লিপিতে দেখানো; হিব্রু বর্গাকার হরফে পড়তে কলামের মেনু থেকে বেছে নিন। পাশে ইংরেজি অনুবাদ, আর প্রতিটা অধ্যায় থেকে তানাখের সেই অধ্যায়ে যাওয়া যায়।",
        en: "The scripture of the Samaritans: the five books of Moses, in Hebrew, in their own old script. The Samaritans are an ancient community of Israel who live near Mount Gerizim still, and hold no other book of the Tanakh. It is not a translation but a text of the Torah of its own, differing from the received Hebrew in some six thousand places, mostly in spelling, some in sense: Mount Gerizim stands in it as the place of worship, and some passages are longer. Many of its readings agree with the Septuagint and with some of the Qumran scrolls. The text is Stefan Schorch's edition, after a medieval manuscript in Dublin. It is shown in the Samaritan script; the columns' menu has it in Hebrew square letters, to be read easily. Beside it is an English translation, and each chapter links to the Tanakh's.",
      },
      segmentName: { bn: "পদ", en: "Verse" },
      versions: [
        {
          id: "smp",
          lang: "smp",
          script: "Samr",
          direction: "rtl",
          label: { bn: "শমরীয় পাঠ", en: "Samaritan text" },
          edition: {
            bn: "স্টেফান শোর্খ আর সহযোগীদের সম্পাদনা (CACCHT, Text-Fabric 7.5.0): ডাবলিনের চেস্টার বিটি লাইব্রেরির ৭৫১ নম্বর পাণ্ডুলিপি (আদিপুস্তক ১ থেকে দ্বিতীয় বিবরণ ৩২:৩৬), বাকিটা গারিজিম ১ পাণ্ডুলিপি; শুধু ব্যঞ্জনবর্ণ। সম্পাদনায় হিব্রু হরফে লেখা; এখানে অক্ষরমুখের গিমেলত্রা দিয়ে শমরীয় লিপিতে, আর কলামের মেনুতে সেখান থেকে আবার হিব্রু হরফে",
            en: "Stefan Schorch and colleagues' edition (CACCHT, Text-Fabric 7.5.0): MS Dublin, Chester Beatty Library 751 (Genesis 1 to Deuteronomy 32:36), the rest MS Garizim 1; consonants only. The edition writes it in Hebrew letters; here it is put in the Samaritan script by Aksharamukha's Gimeltra, and from that into Hebrew letters again in the columns' menu",
          },
          source: "https://github.com/DT-UCPH/sp",
          license: { bn: "CC BY-NC 4.0", en: "CC BY-NC 4.0" },
          original: true,
        },
        {
          id: "en",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি", en: "English" },
          edition: {
            bn: "আলেক্সান্দর সিগালভের অনুবাদ (STEPBible/CrossWire-এর SPE মডিউল): কিং জেমস ভার্শন, শমরীয় পাঠ অনুযায়ী বদলানো; তৃতীয় বন্ধনীর যোগ করা শব্দ বাঁকা হরফে",
            en: "Aleksandr Sigalov's translation (STEPBible and CrossWire's SPE module): the King James Version made to follow the Samaritan text; its square-bracketed words supplied in italics",
          },
          source: "https://gitlab.com/crosswire-bible-society/spe",
          license: { bn: "কপিরাইট; অবাণিজ্যিক বিতরণ চলে", en: "Copyrighted; free non-commercial distribution" },
        },
      ],
      sections: sectionsOf(chapters, (chapter) => chapter.ref[0]),
      shelf: [HEBREW_BIBLE_SHELF],
    },
    chapters
  );
}

const TARGUMS = path.join(ROOT, "assets", "books", "Targums");

/**
 * The Targums, the Aramaic translations of the Hebrew Bible read in the synagogues, as one work in the Tanakh's
 * order and parts, each chapter linked to the Tanakh's: on the Torah, Onqelos (with the Metsudah Chumash's English),
 * and, to switch on, Pseudo-Jonathan (with Etheridge's English of 1862), Neofiti and the Paris and Vatican Fragment
 * Targums; on the Prophets, Targum Jonathan; on the Writings, their Targums (Chronicles' from Wikisource), and Targum
 * Sheni beside Esther's; with English where a translation free to use has it (Sefaria's community translation, the
 * Isaiah of 1871, van Staalduine-Sulman's Samuel, Treat's Song of Songs). Daniel, Ezra and Nehemiah have no Targum.
 * Sefaria's texts (assets/books/Targums/Sefaria) are numbered as the Hebrew is; Neofiti and the Fragment Targums are
 * the ETCBC corpus's, read from its XML by scripts/extract-etcbc-targums.py (assets/books/Targums/ETCBC), its other
 * readings in brackets.
 */
function buildTargums() {
  if (!fs.existsSync(TARGUMS)) return console.log("targums: no sources, left as built");
  const sefaria = path.join(TARGUMS, "Sefaria");
  // A Sefaria text by chapter and verse; Targum Sheni's verses are lists of passages, run together.
  const read = (folder: string, lang: "Hebrew" | "English", file: string): string[][] | null => {
    const full = path.join(sefaria, folder, lang, `${file}.json`);
    if (!fs.existsSync(full)) return null;
    const text = (readSefaria(full) as { text: unknown[][] }).text;
    return text.map((chapter) => (chapter ?? []).map((verse) => sefariaVerse(Array.isArray(verse) ? verse.filter(Boolean).join("<br>") : ((verse as string) ?? ""))));
  };
  const etcbc = (name: string) => JSON.parse(fs.readFileSync(path.join(TARGUMS, "ETCBC", `${name}.json`), "utf8")) as Record<string, Record<string, Record<string, string>>>;
  const etcbcBook = (corpus: Record<string, Record<string, Record<string, string>>>, book: string): string[][] =>
    Object.entries(corpus[book] ?? {}).reduce<string[][]>((chapters, [chapter, verses]) => {
      chapters[Number(chapter) - 1] = Object.entries(verses).reduce<string[]>((out, [verse, text]) => ((out[Number(verse) - 1] = text), out), []);
      return chapters;
    }, []);
  const [neofiti, fragmentP, fragmentV] = ["neofiti", "fragment-p", "fragment-v"].map(etcbc);
  const tanakhWork = JSON.parse(fs.readFileSync(path.join(OUT, "tanakh", "work.json"), "utf8")) as ShastraWork;
  const tanakh = tanakhBooks();
  // Each book's texts by version id, and its folder name as Sefaria's Tanakh calls it.
  const TORAH: Array<[string, string]> = [["gen", "Genesis"], ["exod", "Exodus"], ["lev", "Leviticus"], ["num", "Numbers"], ["deut", "Deuteronomy"]];
  const PROPHETS: Array<[string, string]> = [
    ["josh", "Joshua"], ["judg", "Judges"], ["1sam", "I Samuel"], ["2sam", "II Samuel"], ["1kgs", "I Kings"], ["2kgs", "II Kings"], ["isa", "Isaiah"], ["jer", "Jeremiah"], ["ezek", "Ezekiel"],
    ["hos", "Hosea"], ["joel", "Joel"], ["amos", "Amos"], ["obad", "Obadiah"], ["jonah", "Jonah"], ["mic", "Micah"], ["nah", "Nahum"], ["hab", "Habakkuk"], ["zeph", "Zephaniah"],
    ["hag", "Haggai"], ["zech", "Zechariah"], ["mal", "Malachi"],
  ];
  const WRITINGS: Array<[string, string]> = [["ps", "Psalms"], ["prov", "Proverbs"], ["job", "Job"], ["song", "Song of Songs"], ["ruth", "Ruth"], ["lam", "Lamentations"], ["eccl", "Ecclesiastes"], ["esth", "Esther"], ["1chr", "I Chronicles"], ["2chr", "II Chronicles"]];
  const books: Array<[string, Record<string, string[][] | null>]> = [
    ...TORAH.map(([id, name]): [string, Record<string, string[][] | null>] => [
      id,
      {
        onq: read(`Onkelos/Torah/Onkelos ${name}`, "Hebrew", `Onkelos ${name}`),
        "en-onq": read(`Onkelos/Torah/Onkelos ${name}`, "English", "Metsudah Chumash, Metsudah Publications, 2009 [with Onkelos translation]"),
        pj: read(`Targum Jonathan/Torah/Targum Jonathan on ${name}`, "Hebrew", `Targum Jonathan on ${name}`),
        "en-pj": read(`Targum Jonathan/Torah/Targum Jonathan on ${name}`, "English", "The Targum of Jonathan ben Uzziel, trans. J. W. Etheridge, London, 1862"),
        neof: etcbcBook(neofiti, name),
        "frag-p": etcbcBook(fragmentP, name),
        "frag-v": etcbcBook(fragmentV, name),
      },
    ]),
    ...PROPHETS.map(([id, name]): [string, Record<string, string[][] | null>] => {
      const folder = `Targum Jonathan/Prophets/Targum Jonathan on ${name}`;
      const english =
        name === "Isaiah" ? "London Chaldee Paraphrase, 1871" : /Samuel/.test(name) ? "The Targum of Samuel; trans. E. van Staalduine-Sulman. Leiden Brill, 2002" : "Sefaria Community Translation";
      return [id, { tj: read(folder, "Hebrew", "Mikraot Gedolot"), en: read(folder, "English", english) }];
    }),
    ...WRITINGS.map(([id, name]): [string, Record<string, string[][] | null>] => {
      if (/Chronicles/.test(name)) {
        const folder = `Targum Jerusalem/Targum of ${name}`;
        return [id, { tk: read(folder, "Hebrew", "Wikisource Aramaic Targum to Chronicles"), en: read(folder, "English", "Sefaria Community Translation") }];
      }
      const folder = `Aramaic Targum/Writings/Aramaic Targum to ${name}`;
      return [
        id,
        {
          tk: read(folder, "Hebrew", "Mikraot Gedolot"),
          en: read(folder, "English", name === "Song of Songs" ? "English Translation by Jay Treat" : "Sefaria Community Translation"),
          ...(id === "esth" ? { sheni: read("Aramaic Targum/Writings/Targum Sheni on Esther", "Hebrew", "Berlin, 1898") } : {}),
        },
      ];
    }),
  ];
  const groups: Record<string, Bilingual> = Object.fromEntries(tanakhWork.sections.map((section) => [section.id, section.group!]));
  const chapters: ShastraChapter[] = [];
  for (const [id, texts] of books) {
    const book = tanakh.get(id)!;
    book.chapters.forEach((hebrewVerses, at) => {
      const number = at + 1;
      const count = Math.max(hebrewVerses, ...Object.values(texts).map((text) => text?.[at]?.length ?? 0));
      const segments: ShastraSegment[] = Array.from({ length: count }, (_, verse) =>
        Object.fromEntries(Object.entries(texts).flatMap(([version, text]) => (text?.[at]?.[verse] ? [[version, text[at][verse]]] : [])))
      );
      if (!segments.some((segment) => Object.keys(segment).some((version) => !version.startsWith("en")))) return;
      const parallels = toTanakh(id, [number], tanakh);
      chapters.push({
        ref: [id, String(number)],
        label: { bn: `${book.bn} ${bnDigits(number)}`, en: `${book.en} ${number}` },
        section: { bn: book.bn, en: book.en },
        cite: { bn: `${book.bn} ${bnDigits(number)}:`, en: `Tg ${book.en} ${number}:` },
        segments,
        numbers: segments.map((_, verse) => String(verse + 1)),
        kinds: segments.map(() => "verse" as const),
        ...(parallels ? { parallels } : {}),
      });
    });
  }
  const aramaic = (id: string, label: Bilingual, edition: Bilingual, source: string, license: Bilingual, hidden = false): ShastraVersion => ({
    id,
    lang: "arc",
    script: "Hebr",
    direction: "rtl",
    label,
    edition,
    source,
    license,
    original: true,
    ...(hidden ? { hidden } : {}),
  });
  const english = (id: string, label: Bilingual, edition: Bilingual, source: string, license: Bilingual, hidden = false): ShastraVersion => ({
    id,
    lang: "en",
    script: "Latn",
    direction: "ltr",
    label,
    edition,
    source,
    license,
    ...(hidden ? { hidden } : {}),
  });
  const publicDomain = { bn: "পাবলিক ডোমেইন", en: "Public domain" };
  const etcbcLicense = { bn: "ETCBC: CC BY-NC 4.0", en: "ETCBC: CC BY-NC 4.0" };
  writeWork(
    {
      slug: "targums",
      title: { bn: "তারগুম", en: "The Targums" },
      originalTitles: [{ text: "תרגום", lang: "arc", script: "Hebr", label: { bn: "আরামীয়", en: "Aramaic" } }],
      author: { bn: "নাম-না-জানা অনুবাদকেরা; ঐতিহ্য অনুসারে অনকেলোস (তোরাহ) আর যোনাথন বেন উজ্জিয়েল (নবীদের বই)", en: "Unnamed translators; by tradition, Onqelos (the Torah) and Jonathan ben Uzziel (the Prophets)" },
      date: { bn: "আনুমানিক খ্রিস্টীয় প্রথম থেকে অষ্টম শতক, কয়েক শতক ধরে", en: "Ca. first to eighth century CE, over several centuries" },
      period: 200,
      about: {
        bn: "হিব্রু বাইবেলের আরামীয় অনুবাদ। ইহুদিরা যখন হিব্রুর চেয়ে আরামীয় বেশি বুঝত, তখন সিনাগগে হিব্রু পাঠের পর পদে পদে আরামীয়তে বলা হত; পরে সেগুলো লিখিত রূপ পায়। অনেক জায়গায় এগুলো আক্ষরিক অনুবাদ নয়, ব্যাখ্যা মেশানো: কঠিন কথা সহজ করা, ঈশ্বরকে মানুষের মতো করে বলা এড়ানো, গল্প যোগ করা। তোরাহর জন্য প্রধান তারগুম অনকেলোস; কলামের মেনুতে ছদ্ম-যোনাথন, নেওফিতি আর দুটো খণ্ডিত তারগুমও আছে, যেগুলোয় ব্যাখ্যা অনেক বেশি। নবীদের বইয়ের তারগুম যোনাথন, আর লিখিত গ্রন্থের প্রায় সব বইয়েরই তারগুম আছে, ইষ্টেরের দুটো; দানিয়েল, ইষ্রা আর নহিমিয়ের নেই। লেখা হিব্রু হরফে। যেখানে বিনা বাধায় ব্যবহার করা যায় এমন ইংরেজি অনুবাদ আছে, সেটা পাশে। প্রতিটা অধ্যায় থেকে তানাখের সেই অধ্যায়ে যাওয়া যায়।",
        en: "The Aramaic translations of the Hebrew Bible. When Jews understood Aramaic better than Hebrew, the reading in the synagogue was put into Aramaic verse by verse after the Hebrew, and these renderings were later written down. They are often more than translations, with explanation worked in: hard sayings made plain, God spoken of less as a man, stories added. On the Torah the chief Targum is Onqelos; the columns' menu has Pseudo-Jonathan, Neofiti and two Fragment Targums too, far fuller in their telling. The Prophets have Targum Jonathan, and nearly every book of the Writings a Targum, Esther two; Daniel, Ezra and Nehemiah have none. They are written in Hebrew letters. Beside them is an English translation where one free to use has it, and each chapter links to the Tanakh's.",
      },
      segmentName: { bn: "পদ", en: "Verse" },
      versions: [
        aramaic("onq", { bn: "তারগুম অনকেলোস", en: "Targum Onqelos" }, { bn: "তোরাহর তারগুম অনকেলোস, সেফারিয়ার পাঠে, স্বরচিহ্নসহ", en: "Targum Onqelos on the Torah, as Sefaria gives it, vocalised" }, "https://www.sefaria.org/Onkelos_Genesis", publicDomain),
        aramaic("pj", { bn: "তারগুম ছদ্ম-যোনাথন", en: "Targum Pseudo-Jonathan" }, { bn: "তোরাহর তারগুম ছদ্ম-যোনাথন, সেফারিয়ার পাঠে", en: "Targum Pseudo-Jonathan on the Torah, as Sefaria gives it" }, "https://www.sefaria.org/Targum_Jonathan_on_Genesis", publicDomain, true),
        aramaic("neof", { bn: "তারগুম নেওফিতি", en: "Targum Neofiti" }, { bn: "ভাটিকানের নেওফিতি ১ পাণ্ডুলিপি, ETCBC-র তারগুম করপাস থেকে (CAL-এর ইলেকট্রনিক পাঠ ধরে); অন্য পাঠ, মার্জিনের আর লাইনের ফাঁকের লেখা তৃতীয় বন্ধনীতে, সম্পাদকের যোগ ⟨ ⟩-এ, বাদ দেওয়া অংশ প্রথম বন্ধনীতে", en: "MS Neofiti 1, Vatican, from the ETCBC's Targum corpus (after the CAL's electronic text); other readings, the margin's and those between the lines in square brackets, the editor's additions in angle brackets, deletions in round brackets" }, "https://github.com/ETCBC/targum", etcbcLicense, true),
        aramaic("frag-p", { bn: "খণ্ডিত তারগুম (প্যারিস)", en: "Fragment Targum (Paris)" }, { bn: "প্যারিস, ms. hebr. 110 (ক্লাইন, ১৯৮০), ETCBC-র তারগুম করপাস থেকে; শুধু কিছু পদ", en: "Paris, ms. hebr. 110 (Klein, 1980), from the ETCBC's Targum corpus; some verses only" }, "https://github.com/ETCBC/targum", etcbcLicense, true),
        aramaic("frag-v", { bn: "খণ্ডিত তারগুম (ভ্যাটিকান)", en: "Fragment Targum (Vatican)" }, { bn: "ভ্যাটিকান, Ebr. 440 (ক্লাইন, ১৯৮০), ETCBC-র তারগুম করপাস থেকে; শুধু কিছু পদ", en: "Vatican, Ebr. 440 (Klein, 1980), from the ETCBC's Targum corpus; some verses only" }, "https://github.com/ETCBC/targum", etcbcLicense, true),
        aramaic("tj", { bn: "তারগুম যোনাথন", en: "Targum Jonathan" }, { bn: "নবীদের বইয়ের তারগুম যোনাথন, মিকরাওত গেদোলোতের পাঠ (সেফারিয়া)", en: "Targum Jonathan on the Prophets, the Mikraot Gedolot text (Sefaria)" }, "https://www.sefaria.org/Targum_Jonathan_on_Joshua", publicDomain),
        aramaic("tk", { bn: "লিখিত গ্রন্থের তারগুম", en: "Targum of the Writings" }, { bn: "লিখিত গ্রন্থের তারগুম, মিকরাওত গেদোলোতের পাঠ; বংশাবলির উইকিসংকলন থেকে (সেফারিয়া)", en: "The Targums of the Writings, the Mikraot Gedolot text; Chronicles' from Wikisource (Sefaria)" }, "https://www.sefaria.org/Aramaic_Targum_to_Psalms", publicDomain),
        aramaic("sheni", { bn: "তারগুম শেনি (ইষ্টের)", en: "Targum Sheni (Esther)" }, { bn: "ইষ্টেরের দ্বিতীয় তারগুম, বার্লিন, ১৮৯৮ (সেফারিয়া)", en: "Esther's second Targum, Berlin, 1898 (Sefaria)" }, "https://www.sefaria.org/Targum_Sheni_on_Esther", { bn: "লাইসেন্স অজানা", en: "License unknown" }),
        english("en-onq", { bn: "ইংরেজি (অনকেলোস)", en: "English (Onqelos)" }, { bn: "মেৎসুদা চুমাশ, মেৎসুদা পাবলিকেশনস, ২০০৯, অনকেলোসের অনুবাদ", en: "The Metsudah Chumash, Metsudah Publications, 2009, its translation of Onqelos" }, "https://www.sefaria.org/Onkelos_Genesis", { bn: "CC BY-NC", en: "CC BY-NC" }),
        english("en-pj", { bn: "ইংরেজি (ছদ্ম-যোনাথন)", en: "English (Pseudo-Jonathan)" }, { bn: "জে. ডব্লিউ. এথেরিজের অনুবাদ, লন্ডন, ১৮৬২", en: "J. W. Etheridge's translation, London, 1862" }, "https://www.sefaria.org/Targum_Jonathan_on_Genesis", publicDomain, true),
        english(
          "en",
          { bn: "ইংরেজি", en: "English" },
          {
            bn: "যেখানে আছে: যিশাইয় লন্ডনের ১৮৭১ সালের অনুবাদে (পাবলিক ডোমেইন), শমূয়েল ই. ভান স্টালডুইনে-সুলমানের অনুবাদে (ব্রিল, ২০০২; CC BY-NC), পরমগীত জে ট্রিটের অনুবাদে (CC BY-NC), বাকিগুলো সেফারিয়ার সম্মিলিত অনুবাদে (CC0), অনেক বইয়ে অসম্পূর্ণ",
            en: "Where there is one: Isaiah in the London translation of 1871 (public domain), Samuel in E. van Staalduine-Sulman's (Brill, 2002; CC BY-NC), the Song of Songs in Jay Treat's (CC BY-NC), the rest Sefaria's community translation (CC0), incomplete in many books",
          },
          "https://www.sefaria.org/texts/Tanakh/Targum",
          { bn: "নানা রকম (ওপরে দেখুন)", en: "Various (see above)" }
        ),
      ],
      sections: sectionsOf(chapters, (chapter) => chapter.ref[0]).map((section) => ({ ...section, group: groups[section.id] })),
      shelf: [HEBREW_BIBLE_SHELF],
    },
    chapters
  );
}

/**
 * A chapter's link to another work's chapters of the same passage, those that work has: the Septuagint's or the New
 * Testament's, as `toTanakh` links to the Tanakh's.
 */
function linkTo(slug: string, lead: Bilingual, title: Bilingual, id: string, numbers: number[]): NonNullable<ShastraChapter["parallels"]>[number] | null {
  const file = path.join(OUT, slug, "work.json");
  if (!fs.existsSync(file)) return null;
  const work = JSON.parse(fs.readFileSync(file, "utf8")) as ShastraWork;
  const section = work.sections.find((each) => each.id === id);
  const chapters = section ? numbers.filter((number) => section.chapters.some((chapter) => chapter.ref.join("/") === `${id}/${number}`)) : [];
  return section && chapters.length
    ? { lead, work: slug, title, chapters: chapters.map((number) => ({ ref: [id, String(number)], label: { bn: `${section.title.bn} ${bnDigits(number)}`, en: `${section.title.en} ${number}` } })) }
    : null;
}

const PESHITTA = path.join(ROOT, "assets", "books", "Peshitta");

/** A Peshitta text file (the ETCBC's plain text): "Chapter n", then each verse after its number, run on over lines. */
function readPeshittaBook(file: string, chapterLine: RegExp): Map<number, Array<[string, string]>> {
  const chapters = new Map<number, Array<[string, string]>>();
  let verses: Array<[string, string]> | null = null;
  for (const raw of fs.readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
    const line = raw.trim();
    const chapter = line.match(chapterLine);
    if (chapter) {
      verses = [];
      chapters.set(Number(chapter[1]), verses);
      continue;
    }
    const verse = line.match(/^(\d+)\s+(.*)$/);
    if (verse && verses) verses.push([verse[1], verse[2]]);
    else if (line && verses?.length) verses[verses.length - 1][1] += ` ${line}`;
  }
  return chapters;
}

/**
 * The Peshitta, the Syriac Bible, Old Testament and New, as one work. The Old Testament is the ETCBC's electronic
 * text of the Leiden edition (its plain text, version 0.2), consonants and the seyame, in the order of the Hebrew
 * Bible's books and then those the Hebrew Bible hasn't; where it gives a book twice (Tobit, 1 Maccabees, the Prayer
 * of Manasseh, the Letter of Baruch, Psalm 151), the second text is a column of its own. A verse numbered 0, a book's
 * or a psalm's heading, stands first, unnumbered. Psalms 151–155 follow the Psalms, the Letter of Baruch (78–86)
 * the Apocalypse of Baruch. The New Testament is SEDRA's text (George A. Kiraz's, from the ETCBC's syrnt), with
 * James Murdock's English of 1852 (CrossWire's module, the King James Version's verses, counted from Scrivener's
 * Textus Receptus); each chapter links to the Tanakh's, the Septuagint's or the New Testament's.
 */
function buildPeshitta() {
  if (!fs.existsSync(PESHITTA)) return console.log("peshitta: no sources, left as built");
  const ot = path.join(PESHITTA, "Old Testament (ETCBC)");
  const nt = path.join(PESHITTA, "New Testament (SEDRA)");
  const TORAH = { bn: "তোরাহ", en: "Torah" };
  const PROPHETS = { bn: "নবীদের বই", en: "Prophets" };
  const WRITINGS = { bn: "লিখিত গ্রন্থ", en: "Writings" };
  const OTHER = { bn: "হিব্রু বাইবেলের বাইরের বই", en: "Books beyond the Hebrew Bible" };
  const NEW = { bn: "নূতন নিয়ম", en: "New Testament" };
  // [id, files (the second a text of its own beside the first), Bengali, English, part], the Hebrew Bible's books by
  // the Tanakh's names.
  const OT: Array<[string, string[], string, string, Bilingual]> = [
    ["gen", ["Genesis"], "", "", TORAH], ["exod", ["Exodus"], "", "", TORAH], ["lev", ["Leviticus"], "", "", TORAH], ["num", ["Numbers"], "", "", TORAH], ["deut", ["Deuteronomy"], "", "", TORAH],
    ["josh", ["Joshua"], "", "", PROPHETS], ["judg", ["Judges"], "", "", PROPHETS], ["1sam", ["Samuel_1"], "", "", PROPHETS], ["2sam", ["Samuel_2"], "", "", PROPHETS],
    ["1kgs", ["Kings_1"], "", "", PROPHETS], ["2kgs", ["Kings_2"], "", "", PROPHETS], ["isa", ["Isaiah"], "", "", PROPHETS], ["jer", ["Jeremiah"], "", "", PROPHETS], ["ezek", ["Ezekiel"], "", "", PROPHETS],
    ["hos", ["Hosea"], "", "", PROPHETS], ["joel", ["Joel"], "", "", PROPHETS], ["amos", ["Amos"], "", "", PROPHETS], ["obad", ["Obadiah"], "", "", PROPHETS], ["jonah", ["Jonah"], "", "", PROPHETS],
    ["mic", ["Micah"], "", "", PROPHETS], ["nah", ["Nahum"], "", "", PROPHETS], ["hab", ["Habakkuk"], "", "", PROPHETS], ["zeph", ["Zephaniah"], "", "", PROPHETS], ["hag", ["Haggai"], "", "", PROPHETS],
    ["zech", ["Zechariah"], "", "", PROPHETS], ["mal", ["Malachi"], "", "", PROPHETS],
    ["ps", ["Psalms"], "", "", WRITINGS], ["prov", ["Proverbs"], "", "", WRITINGS], ["job", ["Job"], "", "", WRITINGS], ["song", ["Song_of_Songs"], "", "", WRITINGS], ["ruth", ["Ruth"], "", "", WRITINGS],
    ["lam", ["Lamentations"], "", "", WRITINGS], ["eccl", ["Ecclesiastes"], "", "", WRITINGS], ["esth", ["Esther"], "", "", WRITINGS], ["dan", ["Daniel"], "", "", WRITINGS], ["ezra", ["Ezra"], "", "", WRITINGS],
    ["neh", ["Nehemia"], "", "", WRITINGS], ["1chr", ["Chronicles_1"], "", "", WRITINGS], ["2chr", ["Chronicles_2"], "", "", WRITINGS],
    ["wis", ["Wisdom_of_Solomon"], "শলোমনের প্রজ্ঞা", "Wisdom of Solomon", OTHER], ["sir", ["Sirach"], "সিরাখ", "Sirach", OTHER], ["tob", ["Tobit_A", "Tobit_B"], "টোবিত", "Tobit", OTHER],
    ["jdt", ["Judith"], "যুদিথ", "Judith", OTHER], ["bar", ["Baruch"], "বারুক", "Baruch", OTHER], ["epjer", ["Letter_of_Jeremiah"], "যিরমিয়ের পত্র", "Letter of Jeremiah", OTHER],
    ["2bar", ["Apocalypse_of_Baruch", "Letter_of_Baruch_A", "Letter_of_Baruch_B"], "বারুকের প্রকাশ", "Apocalypse of Baruch (2 Baruch)", OTHER],
    ["1esd", ["Esdras_3"], "১ এস্‌দ্রাস", "1 Esdras", OTHER], ["4ezra", ["Esdras_4"], "৪ এস্‌দ্রাস", "4 Ezra", OTHER], ["sus", ["Susanna"], "সুসান্না", "Susanna", OTHER],
    ["bel", ["Bel_and_the_Dragon"], "বেল ও ড্রাগন", "Bel and the Dragon", OTHER], ["odes", ["Odes"], "স্তোত্রমালা", "Odes", OTHER], ["pssol", ["Psalms_of_Solomon"], "শলোমনের গীত", "Psalms of Solomon", OTHER],
    ["man", ["Prayer_of_Manasseh_A", "Prayer_of_Manasseh_B"], "মনঃশির প্রার্থনা", "Prayer of Manasseh", OTHER], ["1macc", ["Maccabees_1_A", "Maccabees_1_B"], "১ মাকাবীয়", "1 Maccabees", OTHER],
    ["2macc", ["Maccabees_2"], "২ মাকাবীয়", "2 Maccabees", OTHER], ["3macc", ["Maccabees_3"], "৩ মাকাবীয়", "3 Maccabees", OTHER], ["4macc", ["Maccabees_4"], "৪ মাকাবীয়", "4 Maccabees", OTHER],
  ];
  const tanakh = tanakhBooks();
  const ntWork = JSON.parse(fs.readFileSync(path.join(OUT, "new-testament", "work.json"), "utf8")) as ShastraWork;
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "books", "New Testament", "JSON", "books.json"), "utf8")) as Array<{ id: string; name: string }>;
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  const push = (id: string, bn: string, en: string, number: number, rows: Array<[string, ShastraSegment]>, parallels: Array<NonNullable<ShastraChapter["parallels"]>[number] | null | undefined>) => {
    const links = parallels.flat().filter(Boolean) as NonNullable<ShastraChapter["parallels"]>;
    chapters.push({
      ref: [id, String(number)],
      label: { bn: `${bn} ${bnDigits(number)}`, en: `${en} ${number}` },
      section: { bn, en },
      cite: { bn: `${bn} ${bnDigits(number)}:`, en: `Pesh ${en} ${number}:` },
      segments: rows.map(([, segment]) => segment),
      numbers: rows.map(([verse]) => (verse === "0" ? null : verse)),
      kinds: rows.map(() => "verse" as const),
      ...(links.length ? { parallels: links } : {}),
    });
  };
  for (const [id, files, ownBn, ownEn, part] of OT) {
    const name = tanakh.get(id);
    const bn = name?.bn ?? ownBn;
    const en = name?.en ?? ownEn;
    groups[id] = part;
    // The main text, then the second (a book given twice); the Apocalypse of Baruch's letter is its chapters 78–86.
    const main = readPeshittaBook(path.join(ot, `${files[0]}.txt`), /^Chapter (\d+)$/);
    let second = files[1] ? readPeshittaBook(path.join(ot, `${files[1]}.txt`), /^Chapter (\d+)$/) : null;
    if (id === "2bar") {
      for (const [number, verses] of second!) main.set(number, verses);
      second = readPeshittaBook(path.join(ot, `${files[2]}.txt`), /^Chapter (\d+)$/);
    }
    if (id === "ps") {
      for (const file of ["Apocryphal_Psalms_A", "Apocryphal_Psalms"]) for (const [number, verses] of readPeshittaBook(path.join(ot, `${file}.txt`), /^Chapter (\d+)$/)) main.set(number, verses);
      second = readPeshittaBook(path.join(ot, "Apocryphal_Psalms_B.txt"), /^Chapter (\d+)$/);
    }
    for (const number of [...main.keys()].sort((a, b) => a - b)) {
      const rows = new Map<string, ShastraSegment>();
      for (const [verse, text] of main.get(number)!) rows.set(verse, { ...(rows.get(verse) ?? {}), syc: text });
      for (const [verse, text] of second?.get(number) ?? []) rows.set(verse, { ...(rows.get(verse) ?? {}), "syc-2": text });
      const ordered = [...rows].sort(([a], [b]) => Number(a) - Number(b));
      push(id, bn, en, number, ordered, [
        name ? toTanakh(id, [number], tanakh)?.[0] : null,
        !name || !toTanakh(id, [number], tanakh) ? linkTo("septuagint", { bn: "গ্রিক অনুবাদে", en: "In the Greek" }, { bn: "সেপ্টুয়াজিন্ট", en: "Septuagint" }, id, [number]) : null,
      ]);
    }
  }
  // The New Testament, with Murdock's English by the King James Version's verses.
  const trDir = path.join(ROOT, "assets", "books", "New Testament", "Textus Receptus (Scrivener 1894)", "textonly");
  const trFiles = ["MT", "MR", "LU", "JOH", "AC", "RO", "1CO", "2CO", "GA", "EPH", "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS", "1PE", "2PE", "1JO", "2JO", "3JO", "JUDE", "RE"];
  const kjv = trFiles.map((file) => {
    const counts: number[] = [];
    for (const line of fs.readFileSync(path.join(trDir, `${file}.SCV`), "latin1").split(/\r?\n/)) {
      const verse = line.match(/^\s+(\d+):(\d+)\s/);
      if (verse) counts[Number(verse[1]) - 1] = Math.max(counts[Number(verse[1]) - 1] ?? 0, Number(verse[2]));
    }
    return counts;
  });
  const murdock = swordBooks(readZText(path.join(PESHITTA, "Murdock", "modules", "texts", "ztext", "murdock"), "nt"), kjv, "Peshitta, Murdock");
  const gbf = (text: string) => {
    const notes: string[] = [];
    const body = text
      .replace(/<RF>([\s\S]*?)<Rf>/g, (_, note: string) => {
        notes.push(note.replace(/<[^>]+>/g, "").trim());
        return `<sup>${notes.length}</sup>`;
      })
      .replace(/<FI>/g, "<i>")
      .replace(/<Fi>/g, "</i>")
      .replace(/<(?!\/?(?:i|sup)>)[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return [body, ...notes.map((note, at) => `<i><sup>${at + 1}</sup> ${note}</i>`)].filter(Boolean).join("<br>");
  };
  catalog.forEach((entry, index) => {
    const id = entry.id.toLowerCase();
    const section = ntWork.sections.find((each) => each.id === id)!;
    groups[id] = NEW;
    const book = readPeshittaBook(path.join(nt, `${entry.name.replace(/ /g, "_")}.txt`), /^\S+(?: \S+)? (\d+)$/);
    for (const [number, verses] of [...book].sort(([a], [b]) => a - b)) {
      const english = murdock[index]?.[number - 1] ?? [];
      const rows = verses.map(([verse, text]): [string, ShastraSegment] => {
        const translation = english[Number(verse) - 1] ? gbf(english[Number(verse) - 1]) : "";
        return [verse, { syc: text.trim(), ...(translation ? { "en-murdock": translation } : {}) }];
      });
      push(id, section.title.bn, section.title.en, number, rows, [linkTo("new-testament", { bn: "গ্রিক মূলে", en: "In the Greek" }, { bn: "নূতন নিয়ম", en: "New Testament" }, id, [number])]);
    }
  });
  writeWork(
    {
      slug: "peshitta",
      title: { bn: "পেশিত্তা", en: "The Peshitta" },
      originalTitles: [{ text: "ܦܫܝܛܬܐ", lang: "syc", script: "Syrc", label: { bn: "সিরীয়", en: "Syriac" } }],
      author: { bn: "নাম-না-জানা অনুবাদকেরা, সিরীয়ভাষী ইহুদি ও খ্রিস্টান", en: "Unnamed translators, Syriac-speaking Jews and Christians" },
      date: { bn: "পুরাতন নিয়ম আনুমানিক খ্রিস্টীয় দ্বিতীয় শতক; নূতন নিয়ম চতুর্থ থেকে পঞ্চম শতক", en: "The Old Testament ca. second century CE; the New, fourth to fifth century" },
      period: 150,
      about: {
        bn: "সিরীয় ভাষার বাইবেল, সিরীয় গির্জাগুলোর প্রধান ধর্মগ্রন্থ। সিরীয় আরামীয় ভাষারই একটা রূপ, এডেসা শহরকে ঘিরে এর চল ছিল। নামের মানে ‘সরল’: সোজাসুজি অনুবাদ। পুরাতন নিয়ম অনুবাদ হয়েছিল সরাসরি হিব্রু থেকে, সম্ভবত খ্রিস্টীয় দ্বিতীয় শতকে; কোথাও কোথাও তারগুম আর সেপ্টুয়াজিন্টের ছাপ আছে। এতে হিব্রু বাইবেলের বাইরের কয়েকটা বইও আছে: বারুকের প্রকাশ, চতুর্থ এস্‌দ্রাস, গীতসংহিতা ১৫১–১৫৫ ইত্যাদি। নূতন নিয়ম গ্রিক থেকে অনুবাদ। এখানে পুরাতন নিয়ম লাইডেন সংস্করণের পাঠে, নূতন নিয়ম SEDRA-র পাঠে, শুধু ব্যঞ্জনবর্ণে, এস্ত্রাঙ্গেলা ধাঁচের হরফে। যে বই দুই রূপে আছে, দ্বিতীয় রূপটা পাশের কলামে। নূতন নিয়মের পাশে জেমস মারডকের ইংরেজি অনুবাদ (১৮৫২), পেশিত্তা থেকেই করা। প্রতিটা অধ্যায় থেকে তানাখ, সেপ্টুয়াজিন্ট বা নূতন নিয়মের সেই অধ্যায়ে যাওয়া যায়।",
        en: "The Bible in Syriac, the chief scripture of the Syriac churches. Syriac is a form of Aramaic, spoken around the city of Edessa. Its name means simple: a plain translation. The Old Testament was translated from the Hebrew itself, probably in the second century CE, with the Targums' and the Septuagint's mark in places; it has some books the Hebrew Bible hasn't, the Apocalypse of Baruch, 4 Ezra, Psalms 151–155 and others. The New Testament is translated from the Greek. Here the Old Testament is the Leiden edition's text and the New SEDRA's, in consonants, in an Estrangela face. Where a book is given twice, the second text stands beside the first. Beside the New Testament is James Murdock's English (1852), made from the Peshitta itself. Each chapter links to the Tanakh's, the Septuagint's or the New Testament's.",
      },
      segmentName: { bn: "পদ", en: "Verse" },
      versions: [
        {
          id: "syc",
          lang: "syc",
          script: "Syrc",
          direction: "rtl",
          label: { bn: "সিরীয়", en: "Syriac" },
          edition: {
            bn: "পুরাতন নিয়ম: লাইডেন পেশিত্তা সংস্করণের পাঠ (প্রধানত মিলানের কোডেক্স আম্ব্রোসিয়ানুস), ETCBC-র ইলেকট্রনিক পাঠে (কনস্টান্টাইন সিকেল, গেরট ইয়ান ভেল্ডমান, ভিলেম ফান পারসেন); নূতন নিয়ম: জর্জ কিরাজ আর জেমস বেনেটের SEDRA পাঠ, ETCBC-র syrnt-এ। শুধু ব্যঞ্জনবর্ণ, বহুবচনের সেয়ামে চিহ্নসহ",
            en: "The Old Testament: the Leiden Peshitta edition's text (mainly Codex Ambrosianus, Milan), in the ETCBC's electronic text (Constantijn Sikkel, Geert Jan Veldman, Willem van Peursen); the New: George A. Kiraz and James W. Bennett's SEDRA text, in the ETCBC's syrnt. Consonants, with the plural's seyame",
          },
          source: "https://github.com/ETCBC/peshitta",
          license: { bn: "পুরাতন নিয়ম CC BY-NC 4.0; নূতন নিয়ম SEDRA", en: "Old Testament CC BY-NC 4.0; New Testament SEDRA" },
          original: true,
        },
        {
          id: "syc-2",
          lang: "syc",
          script: "Syrc",
          direction: "rtl",
          label: { bn: "সিরীয়, দ্বিতীয় রূপ", en: "Syriac, second text" },
          edition: {
            bn: "যে বইগুলো লাইডেন সংস্করণে দুই রূপে আছে, তার দ্বিতীয় রূপ: টোবিত (৭–১৪), ১ মাকাবীয়, মনঃশির প্রার্থনা, বারুকের পত্র (বারুকের প্রকাশ ৭৮–৮৬), গীতসংহিতা ১৫১",
            en: "The second text of the books the Leiden edition gives twice: Tobit (7–14), 1 Maccabees, the Prayer of Manasseh, the Letter of Baruch (Apocalypse of Baruch 78–86), Psalm 151",
          },
          source: "https://github.com/ETCBC/peshitta",
          license: { bn: "CC BY-NC 4.0", en: "CC BY-NC 4.0" },
          original: true,
        },
        {
          id: "en-murdock",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (মারডক)", en: "English (Murdock)" },
          edition: {
            bn: "জেমস মারডকের অনুবাদ, পেশিত্তার নূতন নিয়ম থেকে (১৮৫২), ক্রসওয়্যারের মডিউলে, তাঁর টীকাসহ; শুধু নূতন নিয়ম",
            en: "James Murdock's translation of the Peshitta New Testament (1852), in CrossWire's module, with his notes; the New Testament only",
          },
          source: "https://crosswire.org/sword/modules/ModInfo.jsp?modName=Murdock",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
        },
      ],
      sections: sectionsOf(chapters, (chapter) => chapter.ref[0]).map((section) => ({ ...section, group: groups[section.id] })),
      shelf: [HEBREW_BIBLE_SHELF],
    },
    chapters
  );
}

const VULGATE = path.join(ROOT, "assets", "books", "Vulgate");

/**
 * The Vulgate, Jerome's Latin Bible, in the Clementine edition (1592, eBible's USFM of the 1598 printing), Old
 * Testament, the books the Hebrew Bible hasn't, and New, in its own order and numbering: the Psalms as the
 * Septuagint counts them, Esther's additions as its chapters 11–16, Susanna and Bel as Daniel 13–14, the Letter of
 * Jeremiah as Baruch 6. Beside it the Douay-Rheims English (Challoner's revision, 1899), translated from it and
 * numbered as it is; the Glossa Ordinaria (Migne, 1880), the medieval commentary eBible gives as its notes, in the
 * commentary menu, after each verse it comments on. Each chapter links to the Tanakh's, the Septuagint's or the New
 * Testament's for the same passage.
 */
function buildVulgate() {
  if (!fs.existsSync(VULGATE)) return console.log("vulgate: no sources, left as built");
  const latinDir = path.join(VULGATE, "Clementina");
  const englishDir = path.join(VULGATE, "Douay-Rheims");
  const latinFiles = fs.readdirSync(latinDir);
  const englishFiles = fs.readdirSync(englishDir);
  const LAW = { bn: "বিধান", en: "Law" };
  const HISTORIES = { bn: "ইতিহাস", en: "Histories" };
  const WISDOM = { bn: "কাব্য ও প্রজ্ঞা", en: "Poetry and Wisdom" };
  const PROPHETS = { bn: "নবীদের বই", en: "Prophets" };
  const NEW = { bn: "নূতন নিয়ম", en: "New Testament" };
  // [USFM code, id, Latin title, Bengali, English (for the books the Tanakh and the New Testament haven't), part]
  const BOOKS: Array<[string, string, string, string, string, Bilingual]> = [
    ["GEN", "gen", "Genesis", "", "", LAW], ["EXO", "exod", "Exodus", "", "", LAW], ["LEV", "lev", "Leviticus", "", "", LAW], ["NUM", "num", "Numeri", "", "", LAW], ["DEU", "deut", "Deuteronomium", "", "", LAW],
    ["JOS", "josh", "Josue", "", "", HISTORIES], ["JDG", "judg", "Judicum", "", "", HISTORIES], ["RUT", "ruth", "Ruth", "", "", HISTORIES], ["1SA", "1sam", "Regum I", "", "", HISTORIES],
    ["2SA", "2sam", "Regum II", "", "", HISTORIES], ["1KI", "1kgs", "Regum III", "", "", HISTORIES], ["2KI", "2kgs", "Regum IV", "", "", HISTORIES], ["1CH", "1chr", "Paralipomenon I", "", "", HISTORIES],
    ["2CH", "2chr", "Paralipomenon II", "", "", HISTORIES], ["EZR", "ezra", "Esdræ", "", "", HISTORIES], ["NEH", "neh", "Nehemiæ", "", "", HISTORIES], ["TOB", "tob", "Tobiæ", "টোবিত", "Tobit", HISTORIES],
    ["JDT", "jdt", "Judith", "যুদিথ", "Judith", HISTORIES], ["EST", "esth", "Esther", "", "", HISTORIES], ["JOB", "job", "Job", "", "", WISDOM], ["PSA", "ps", "Psalmi", "", "", WISDOM],
    ["PRO", "prov", "Proverbia", "", "", WISDOM], ["ECC", "eccl", "Ecclesiastes", "", "", WISDOM], ["SNG", "song", "Canticum Canticorum", "", "", WISDOM], ["WIS", "wis", "Sapientia", "শলোমনের প্রজ্ঞা", "Wisdom of Solomon", WISDOM],
    ["SIR", "sir", "Ecclesiasticus", "সিরাখ", "Sirach", WISDOM], ["ISA", "isa", "Isaias", "", "", PROPHETS], ["JER", "jer", "Jeremias", "", "", PROPHETS], ["LAM", "lam", "Lamentationes", "", "", PROPHETS],
    ["BAR", "bar", "Baruch", "বারুক", "Baruch", PROPHETS], ["EZK", "ezek", "Ezechiel", "", "", PROPHETS], ["DAN", "dan", "Daniel", "", "", PROPHETS], ["HOS", "hos", "Osee", "", "", PROPHETS],
    ["JOL", "joel", "Joel", "", "", PROPHETS], ["AMO", "amos", "Amos", "", "", PROPHETS], ["OBA", "obad", "Abdias", "", "", PROPHETS], ["JON", "jonah", "Jonas", "", "", PROPHETS],
    ["MIC", "mic", "Michæa", "", "", PROPHETS], ["NAM", "nah", "Nahum", "", "", PROPHETS], ["HAB", "hab", "Habacuc", "", "", PROPHETS], ["ZEP", "zeph", "Sophonias", "", "", PROPHETS],
    ["HAG", "hag", "Aggæus", "", "", PROPHETS], ["ZEC", "zech", "Zacharias", "", "", PROPHETS], ["MAL", "mal", "Malachias", "", "", PROPHETS], ["1MA", "1macc", "Machabæorum I", "১ মাকাবীয়", "1 Maccabees", HISTORIES],
    ["2MA", "2macc", "Machabæorum II", "২ মাকাবীয়", "2 Maccabees", HISTORIES],
    ["MAT", "matt", "Matthæus", "", "", NEW], ["MRK", "mark", "Marcus", "", "", NEW], ["LUK", "luke", "Lucas", "", "", NEW], ["JHN", "john", "Joannes", "", "", NEW], ["ACT", "acts", "Actus Apostolorum", "", "", NEW],
    ["ROM", "rom", "ad Romanos", "", "", NEW], ["1CO", "1cor", "ad Corinthios I", "", "", NEW], ["2CO", "2cor", "ad Corinthios II", "", "", NEW], ["GAL", "gal", "ad Galatas", "", "", NEW], ["EPH", "eph", "ad Ephesios", "", "", NEW],
    ["PHP", "phil", "ad Philippenses", "", "", NEW], ["COL", "col", "ad Colossenses", "", "", NEW], ["1TH", "1thess", "ad Thessalonicenses I", "", "", NEW], ["2TH", "2thess", "ad Thessalonicenses II", "", "", NEW],
    ["1TI", "1tim", "ad Timotheum I", "", "", NEW], ["2TI", "2tim", "ad Timotheum II", "", "", NEW], ["TIT", "titus", "ad Titum", "", "", NEW], ["PHM", "phlm", "ad Philemonem", "", "", NEW], ["HEB", "heb", "ad Hebræos", "", "", NEW],
    ["JAS", "jas", "Jacobi", "", "", NEW], ["1PE", "1pet", "Petri I", "", "", NEW], ["2PE", "2pet", "Petri II", "", "", NEW], ["1JN", "1john", "Joannis I", "", "", NEW], ["2JN", "2john", "Joannis II", "", "", NEW],
    ["3JN", "3john", "Joannis III", "", "", NEW], ["JUD", "jude", "Judæ", "", "", NEW], ["REV", "rev", "Apocalypsis", "", "", NEW],
  ];
  const tanakh = tanakhBooks();
  const nt = JSON.parse(fs.readFileSync(path.join(OUT, "new-testament", "work.json"), "utf8")) as ShastraWork;
  const ntIds = new Set(nt.sections.map((section) => section.id));
  const greek = { bn: "গ্রিক অনুবাদে", en: "In the Greek" };
  const septuagint = { bn: "সেপ্টুয়াজিন্ট", en: "Septuagint" };
  // The Hebrew's chapters for the Vulgate's, and where a chapter is the Septuagint's book of another name.
  const links = (id: string, chapter: number): Array<NonNullable<ShastraChapter["parallels"]>[number] | null | undefined> => {
    if (ntIds.has(id)) return [linkTo("new-testament", { bn: "গ্রিক মূলে", en: "In the Greek" }, { bn: "নূতন নিয়ম", en: "New Testament" }, id, [chapter])];
    if (id === "dan" && chapter >= 13) return [linkTo("septuagint", greek, septuagint, chapter === 13 ? "sus" : "bel", [1])];
    if (id === "bar") return [linkTo("septuagint", greek, septuagint, chapter === 6 ? "epjer" : "bar", [chapter === 6 ? 1 : chapter])];
    if (!tanakh.has(id)) return [linkTo("septuagint", greek, septuagint, id, [chapter])];
    const hebrew =
      id === "ps" ? hebrewChapters("ps", chapter) : id === "joel" ? ({ 1: [1], 2: [2, 3], 3: [4] } as Record<number, number[]>)[chapter] ?? [] : id === "mal" ? [Math.min(chapter, 3)] : id === "esth" && chapter > 10 ? [] : [chapter];
    return [toTanakh(id, hebrew, tanakh)?.[0]];
  };
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  const headings: Record<string, string> = {};
  for (const [code, id, latin, ownBn, ownEn, part] of BOOKS) {
    const latinFile = latinFiles.find((file) => file.includes(`-${code}latVUC`));
    if (!latinFile) throw new Error(`Vulgate: no ${code}`);
    const englishFile = englishFiles.find((file) => file.includes(`-${code}engDRA`));
    const latinBook = readUsfm(path.join(latinDir, latinFile));
    const englishBook = englishFile ? readUsfm(path.join(englishDir, englishFile)) : new Map();
    const name = tanakh.get(id) ?? nt.sections.find((section) => section.id === id)?.title;
    const bn = ownBn || name!.bn;
    const en = ownEn || name!.en;
    groups[id] = part;
    headings[id] = latin;
    for (const [chapter, verses] of latinBook) {
      const number = Number(chapter);
      const english = new Map<string, string>((englishBook.get(chapter) ?? []).map((verse: { verse: string; text: string; notes: string[] }) => [verse.verse, withNotes(verse)]));
      const segments: ShastraSegment[] = [];
      const numbers: Array<string | null> = [];
      const kinds: SegmentKind[] = [];
      for (const verse of verses) {
        segments.push({ la: withNotes(verse, false), ...(english.get(verse.verse) ? { "en-dra": english.get(verse.verse)! } : {}) });
        numbers.push(verse.verse);
        kinds.push("verse");
        // The Glossa's notes on the verse, a row after it for the commentary menu.
        if (verse.notes.length) {
          segments.push({ "la-glossa": verse.notes.join("<br><br>") });
          numbers.push(null);
          kinds.push("commentary");
        }
      }
      const parallels = links(id, number).filter(Boolean) as NonNullable<ShastraChapter["parallels"]>;
      chapters.push({
        ref: [id, chapter],
        label: { bn: `${bn} ${bnDigits(chapter)}`, en: `${en} ${chapter}` },
        section: { bn, en },
        cite: { bn: `${bn} ${bnDigits(chapter)}:`, en: `Vulg ${en} ${chapter}:` },
        heading: { text: latin, lang: "la", script: "Latn" },
        segments,
        numbers,
        kinds,
        ...(parallels.length ? { parallels } : {}),
      });
    }
  }
  writeWork(
    {
      slug: "vulgate",
      title: { bn: "ভালগেট", en: "The Vulgate" },
      originalTitles: [{ text: "Biblia Sacra Vulgata", lang: "la", script: "Latn", label: { bn: "লাতিন", en: "Latin" } }],
      author: { bn: "জেরোম (প্রধানত), আগের লাতিন অনুবাদ থেকেও কিছু অংশ", en: "Jerome (mostly), with some parts from older Latin translations" },
      date: { bn: "আনুমানিক ৩৮২ থেকে ৪০৫ খ্রিস্টাব্দ; এই সংস্করণ ১৫৯২", en: "Ca. 382–405 CE; this edition 1592" },
      period: 400,
      about: {
        bn: "লাতিন বাইবেল, পশ্চিমের গির্জায় হাজার বছরেরও বেশি সময় ধরে প্রচলিত। পোপের অনুরোধে জেরোম চতুর্থ শতকের শেষে কাজ শুরু করেন: সুসমাচারগুলো পুরোনো লাতিন অনুবাদ মিলিয়ে সংশোধন করেন, আর পুরাতন নিয়মের বেশির ভাগ নতুন করে অনুবাদ করেন সরাসরি হিব্রু থেকে। তবে গীতসংহিতা তাঁর গ্রিক থেকে করা অনুবাদে চলে, আর কয়েকটা বই পুরোনো লাতিন অনুবাদেই থেকে যায়। নাম ‘ভালগাটা’ মানে প্রচলিত। এখানে ১৫৯২ সালের ক্লেমেন্টাইন সংস্করণ, ক্যাথলিক গির্জার বহুদিনের মানক পাঠ। এর বইয়ের ক্রম আর সংখ্যা নিজের মতো: গীতসংহিতা সেপ্টুয়াজিন্টের মতো গোনা, ইষ্টেরের বাড়তি অংশ ১১–১৬ অধ্যায়ে, সুসান্না আর বেল দানিয়েলের ১৩–১৪ অধ্যায়ে। পাশে ডুয়ে-রেইমস বাইবেলের ইংরেজি, ভালগেট থেকেই করা। ব্যাখ্যার মেনুতে গ্লসা অর্ডিনারিয়া, মধ্যযুগের লাতিন টীকা, চার্চ ফাদারদের লেখা থেকে নেওয়া। প্রতিটা অধ্যায় থেকে তানাখ, সেপ্টুয়াজিন্ট বা নূতন নিয়মের সেই অধ্যায়ে যাওয়া যায়।",
        en: "The Latin Bible, the Western church's for more than a thousand years. Jerome began it at the Pope's asking late in the fourth century, revising the Gospels against the older Latin translations and translating most of the Old Testament anew from the Hebrew; but the Psalms are read in his translation from the Greek, and some books stayed in the older Latin. Its name means the common one. Here is the Clementine edition of 1592, the Catholic Church's standard text for centuries. Its books are ordered and numbered in its own way: the Psalms counted as the Septuagint counts them, Esther's additions as chapters 11–16, Susanna and Bel as Daniel 13–14. Beside it is the Douay-Rheims English, translated from it. The commentary menu has the Glossa Ordinaria, the medieval Latin commentary drawn from the Church Fathers. Each chapter links to the Tanakh's, the Septuagint's or the New Testament's.",
      },
      segmentName: { bn: "পদ", en: "Verse" },
      versions: [
        {
          id: "la",
          lang: "la",
          script: "Latn",
          direction: "ltr",
          label: { bn: "লাতিন", en: "Latin" },
          edition: { bn: "ক্লেমেন্টাইন ভালগেট (১৫৯২), ১৫৯৮ সালের মুদ্রণ, eBible.org-এর পাঠে", en: "The Clementine Vulgate (1592), the printing of 1598, as eBible.org gives it" },
          source: "https://ebible.org/find/details.php?id=latVUC",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
          original: true,
        },
        {
          id: "en-dra",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (ডুয়ে-রেইমস)", en: "English (Douay-Rheims)" },
          edition: { bn: "ডুয়ে-রেইমস বাইবেল, চ্যালোনারের সংশোধন, আমেরিকান সংস্করণ (১৮৯৯), eBible.org-এর পাঠে, টীকাসহ", en: "The Douay-Rheims Bible, Challoner's revision, American edition (1899), as eBible.org gives it, with its notes" },
          source: "https://ebible.org/find/details.php?id=engDRA",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
        },
        {
          id: "la-glossa",
          lang: "la",
          script: "Latn",
          direction: "ltr",
          label: { bn: "গ্লসা অর্ডিনারিয়া (লাতিন টীকা)", en: "Glossa Ordinaria (Latin notes)" },
          edition: {
            bn: "গ্লসা অর্ডিনারিয়া, মিনের সংস্করণ (১৮৮০), eBible.org-এর ভালগেটে পদের টীকা হিসেবে দেওয়া: চার্চ ফাদারদের (অগাস্টিন, জেরোম, গ্রেগরি প্রমুখ) লেখা থেকে নেওয়া মধ্যযুগের টীকা",
            en: "The Glossa Ordinaria, Migne's edition (1880), as eBible.org's Vulgate gives it in notes to the verses: the medieval commentary drawn from the Church Fathers (Augustine, Jerome, Gregory and others)",
          },
          source: "https://ebible.org/find/details.php?id=latVUC",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
          comments: "commentary",
          hidden: true,
        },
      ],
      sections: sectionsOf(chapters, (chapter) => chapter.ref[0]).map((section) => ({ ...section, group: groups[section.id], original: { text: headings[section.id], lang: "la", script: "Latn" } })),
      shelf: [HEBREW_BIBLE_SHELF],
    },
    chapters
  );
}

const GEEZ = path.join(ROOT, "assets", "books", "Geez Bible");

/** Text for the reader: its own <, > and & escaped, blank-line paragraphs as line breaks, the rest run on. */
const plainText = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("<br>");

/**
 * Geʿez as the reader shows it: lines with no Ethiopic in them (the source's English headings, "Chapter 2") left
 * out, paragraphs as line breaks, and the word divider and the other marks written close, as printed Geʿez has them
 * (ገብረ፡እግዚአብሔር), where the source has them now close, now spaced.
 */
function geezText(text: string): string {
  const kept = text
    .split("\n")
    .filter((line) => !line.trim() || /[\u1200-\u137f]/.test(line))
    .join("\n");
  return plainText(kept)
    .replace(/\s*([፡።፣፤፥፦፧])\s*/g, "$1")
    .replace(/(<br>)+$/, "")
    .trim();
}

/**
 * A translation given a chapter at a time (Charles's Jubilees), placed on the chapter's verses by length: its
 * sentences in order, each on the verse where its middle falls when both are laid end to end. A guide to where a
 * verse's English is, not a verse-by-verse translation.
 */
function placeByLength(text: string, verses: number[]): string[] {
  const sentences = text.split(/(?<=[.!?;:][’'"”)\]]?)\s+(?=[A-Z‘“"'(\[])/).filter(Boolean);
  const total = verses.reduce((sum, length) => sum + length, 0);
  const words = sentences.reduce((sum, sentence) => sum + sentence.length, 0);
  const ends: number[] = [];
  verses.reduce((sum, length) => (ends.push((sum + length) / total), sum + length), 0);
  const placed: string[][] = verses.map(() => []);
  let at = 0;
  for (const sentence of sentences) {
    const middle = (at + sentence.length / 2) / words;
    placed[Math.max(0, ends.findIndex((end) => middle <= end))].push(sentence);
    at += sentence.length;
  }
  return placed.map((each) => each.join(" "));
}

/**
 * Two books the IAM collection has only as titles, from texts of their own in `supplement`: the Testament of Our Lord
 * (Kidan), TraCES's annotated text of Beylot's edition (1984; Hamburg, its TEI and its division file), a row to each of
 * its sentences under its prologue and 60 chapters; and Lefafa Ṣedq, Beta maṣāḥǝft's text of one manuscript (Budge's,
 * from Michal Jerabek's Library of Ethiopian Texts), a row to each sentence its ፨ ends, its folio breaks dropped.
 */
function geezSupplement(churchOrder: Bilingual, beyond: Bilingual, groups: Record<string, Bilingual>): ShastraChapter[] {
  const dir = path.join(GEEZ, "supplement");
  if (!fs.existsSync(dir)) return [];
  const chapters: ShastraChapter[] = [];
  const book = (id: string, bn: string, en: string, number: string, label: Bilingual, rows: string[], numbers: Array<string | null>) =>
    chapters.push({
      ref: [id, number],
      label,
      section: { bn, en },
      cite: { bn: `${bn} ${bnDigits(number)}:`, en: `${en} ${number}:` },
      segments: rows.map((row) => ({ gez: row })),
      numbers,
      kinds: rows.map(() => "verse" as const),
    });

  // The Testament: each sentence's words (their fidäl) joined by the word divider, its ። after it; the sentence's
  // chapter from the division file, where each sentence names the chapter it's in.
  const tei = fs.readFileSync(path.join(dir, "KidGeTa_Ver5_25Juni18TEILing.xml"), "utf8");
  const divisions = fs
    .readFileSync(path.join(dir, "KidGeTa_Ver5_25Juni18D.ann"), "utf8")
    .split("****")
    .filter((each) => each.trim())
    .map((each) => JSON.parse(each) as { NA: string; NR: string; Id: string; DP: string });
  const chapterOf = new Map(divisions.filter((each) => each.NA === "Kapitel").map((each) => [each.Id, each.NR === "Prolog" ? "0" : each.NR]));
  const sentenceOf = new Map(divisions.filter((each) => each.NA === "Satz").map((each) => [each.Id, { chapter: chapterOf.get(each.DP)!, number: each.NR }]));
  const byChapter = new Map<string, { rows: string[]; numbers: string[] }>();
  for (const [, id, body] of tei.matchAll(/<div type="Satz"[^>]*xml:id="DIV([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)) {
    const place = sentenceOf.get(id);
    if (!place) throw new Error(`geez-bible: Testament sentence ${id} has no chapter`);
    const words = [...body.matchAll(/<f name="fidäl">([^<]*)<\/f>/g)].map((match) => match[1].trim()).filter(Boolean);
    const text = words.reduce((out, word) => (!out ? word : /^[።፣፤፥፦፧]$/.test(word) ? out + word : /[።፣፤፥፦፧]$/.test(out) ? out + word : `${out}፡${word}`), "");
    const chapter = byChapter.get(place.chapter) ?? { rows: [], numbers: [] };
    chapter.rows.push(text);
    chapter.numbers.push(place.number);
    byChapter.set(place.chapter, chapter);
  }
  const [kidanBn, kidanEn] = ["প্রভুর নিয়ম (কিদান)", "Testament of Our Lord (Kidan)"];
  groups.kidan = churchOrder;
  for (const [number, { rows, numbers }] of [...byChapter].sort(([a], [b]) => Number(a) - Number(b))) {
    const label = number === "0" ? { bn: `${kidanBn}, মুখবন্ধ`, en: `${kidanEn}, prologue` } : { bn: `${kidanBn} ${bnDigits(number)}`, en: `${kidanEn} ${number}` };
    book("kidan", kidanBn, kidanEn, number, label, rows, numbers);
  }

  // Lefafa Ṣedq: Budge's manuscript, the second edition in the file (the first is only Euringer's German, in comments).
  const lefafa = fs.readFileSync(path.join(dir, "LIT1758Lefafa.xml"), "utf8");
  const text = lefafa
    .slice(lefafa.indexOf(">", lefafa.indexOf('xml:id="editionBudge"')) + 1)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, "");
  const rows = text.split(/(?<=፨)/).filter((row) => /[ሀ-፿]/.test(row));
  const [lefafaBn, lefafaEn] = ["লেফাফা সেদেক (ন্যায়ের বন্ধনী)", "Lefafa Ṣedq (Bandlet of Righteousness)"];
  groups.lefafa = beyond;
  book("lefafa", lefafaBn, lefafaEn, "1", { bn: lefafaBn, en: lefafaEn }, rows, rows.map((_, index) => String(index + 1)));
  return chapters;
}

/**
 * The Bible in Geʿez, as the Ethiopian Orthodox Tewahedo Church keeps it: the IAM project's gathering of Beta
 * maṣāḥǝft's manuscript texts (University of Hamburg), a chapter a file, each verse in Geʿez. Its English is
 * Brenton's from the Greek (and the King James Version's, in the menu) where it gives them, Charles's for 1 Enoch and
 * Jubilees, Budge's for the Kebra Nagast. Its own notes on the chapters (its compiler's comments) and its word-by-word
 * romanisation are left out: the reader romanises the Geʿez itself (ethiopic.ts). The books it has only as titles or
 * chapter headings (Clement, the Sinodos, the Synaxarion, the Teaching of Mysteries) are left out too, but for two
 * with texts of their own (geezSupplement); and where it names a book wrongly, the book is named by what its text is: its "Apocalypse
 * of Ezra" is 1 Esdras (its first chapter only a heading), the last three chapters of its Ezra are the eagle vision of
 * 4 Ezra (11–13), its "Kings" is 2 Kings, and its Nehemiah 10–13 are Nehemiah 1–4.
 */
function buildGeezBible() {
  if (!fs.existsSync(GEEZ)) return console.log("geez-bible: no sources, left as built");
  const LAW = { bn: "ওরিত (বিধান)", en: "Orit (the Law)" };
  const HISTORIES = { bn: "ইতিহাস", en: "Histories" };
  const WISDOM = { bn: "কাব্য ও প্রজ্ঞা", en: "Poetry and Wisdom" };
  const PROPHETS = { bn: "নবীদের বই", en: "Prophets" };
  const ETHIOPIAN = { bn: "শুধু ইথিওপীয় বাইবেলে পুরো পাওয়া বই", en: "Books kept whole only in the Ethiopian Bible" };
  const NEW = { bn: "নূতন নিয়ম", en: "New Testament" };
  const CHURCH_ORDER = { bn: "গির্জার বিধানের বই", en: "Books of church order" };
  const BEYOND = { bn: "বাইবেলের বাইরে", en: "Beyond the Bible" };
  // [the source's book, id, Bengali, English (for the books the Tanakh and the New Testament haven't), part, its chapters as ours]
  type Book = [string, string, string, string, Bilingual, ((chapter: number) => number | null)?];
  const BOOKS: Book[] = [
    ["Gen", "gen", "", "", LAW], ["Exod", "exod", "", "", LAW], ["Lev", "lev", "", "", LAW], ["Num", "num", "", "", LAW], ["Deut", "deut", "", "", LAW],
    ["Josh", "josh", "", "", HISTORIES], ["Judg", "judg", "", "", HISTORIES], ["Ruth", "ruth", "", "", HISTORIES], ["1Sam", "1sam", "", "", HISTORIES], ["2Sam", "2sam", "", "", HISTORIES],
    ["Kings", "2kgs", "", "", HISTORIES], ["1Chr", "1chr", "", "", HISTORIES], ["2Chr", "2chr", "", "", HISTORIES],
    ["ApEz", "1esd", "১ এসদ্রাস", "1 Esdras", HISTORIES, (chapter) => (chapter > 1 ? chapter - 1 : null)],
    ["Ezra", "ezra", "", "", HISTORIES, (chapter) => (chapter <= 10 ? chapter : null)], ["Neh", "neh", "", "", HISTORIES, (chapter) => chapter - 9],
    ["Esth", "esth", "", "", HISTORIES], ["Tob", "tob", "টোবিত", "Tobit", HISTORIES], ["Jdt", "jdt", "যুদিথ", "Judith", HISTORIES],
    ["Job", "job", "", "", WISDOM], ["Ps", "ps", "", "", WISDOM], ["Prov", "prov", "", "", WISDOM], ["Eccl", "eccl", "", "", WISDOM], ["Song", "song", "", "", WISDOM],
    ["Wis", "wis", "শলোমনের প্রজ্ঞা", "Wisdom of Solomon", WISDOM], ["Sir", "sir", "সিরাখ", "Sirach", WISDOM],
    ["Isa", "isa", "", "", PROPHETS], ["Jer", "jer", "", "", PROPHETS], ["Lam", "lam", "", "", PROPHETS], ["Ezek", "ezek", "", "", PROPHETS], ["Dan", "dan", "", "", PROPHETS],
    ["Hos", "hos", "", "", PROPHETS], ["Joel", "joel", "", "", PROPHETS], ["Amos", "amos", "", "", PROPHETS], ["Obad", "obad", "", "", PROPHETS], ["Jonah", "jonah", "", "", PROPHETS],
    ["Mic", "mic", "", "", PROPHETS], ["Nah", "nah", "", "", PROPHETS], ["Hab", "hab", "", "", PROPHETS], ["Zeph", "zeph", "", "", PROPHETS], ["Hag", "hag", "", "", PROPHETS],
    ["Zech", "zech", "", "", PROPHETS], ["Mal", "mal", "", "", PROPHETS],
    ["1En", "1en", "হনোকের বই", "1 Enoch", ETHIOPIAN], ["Jub", "jub", "জুবিলির বই", "Jubilees", ETHIOPIAN],
    ["Ezra", "4ezra", "এজরার দর্শন (৪ এজরা)", "Apocalypse of Ezra (4 Ezra)", ETHIOPIAN, (chapter) => (chapter > 10 ? chapter : null)],
    ["1Meq", "1meq", "১ মেকাবিয়ান", "1 Meqabyan", ETHIOPIAN], ["2Meq", "2meq", "২ মেকাবিয়ান", "2 Meqabyan", ETHIOPIAN], ["3Meq", "3meq", "৩ মেকাবিয়ান", "3 Meqabyan", ETHIOPIAN],
    ["4Bar", "4bar", "বারুকের বাকি কথা (৪ বারুক)", "4 Baruch", ETHIOPIAN],
    ["Matt", "matt", "", "", NEW], ["Mark", "mark", "", "", NEW], ["Luke", "luke", "", "", NEW], ["John", "john", "", "", NEW], ["Acts", "acts", "", "", NEW],
    ["Rom", "rom", "", "", NEW], ["1Cor", "1cor", "", "", NEW], ["2Cor", "2cor", "", "", NEW], ["Gal", "gal", "", "", NEW], ["Eph", "eph", "", "", NEW],
    ["Phil", "phil", "", "", NEW], ["Col", "col", "", "", NEW], ["1Thess", "1thess", "", "", NEW], ["2Thess", "2thess", "", "", NEW], ["1Tim", "1tim", "", "", NEW],
    ["2Tim", "2tim", "", "", NEW], ["Tit", "titus", "", "", NEW], ["Phlm", "phlm", "", "", NEW], ["Heb", "heb", "", "", NEW], ["Jas", "jas", "", "", NEW],
    ["1Pet", "1pet", "", "", NEW], ["2Pet", "2pet", "", "", NEW], ["1John", "1john", "", "", NEW], ["2John", "2john", "", "", NEW], ["3John", "3john", "", "", NEW],
    ["Jude", "jude", "", "", NEW], ["Rev", "rev", "", "", NEW],
    ["KN", "kn", "কেব্রা নাগাস্ত (রাজাদের গৌরব)", "Kebra Nagast (The Glory of Kings)", BEYOND], ["MysHE", "myshe", "স্বর্গ ও পৃথিবীর রহস্য", "Mysteries of Heaven and Earth", BEYOND],
  ];
  // Where each book's English comes from, when its "translation" isn't Brenton's or the King James Version's.
  const OWN_ENGLISH: Record<string, string> = { "1En": "en-charles", Jub: "en-charles", KN: "en-budge" };
  const tanakh = tanakhBooks();
  const nt = JSON.parse(fs.readFileSync(path.join(OUT, "new-testament", "work.json"), "utf8")) as ShastraWork;
  const lxx = JSON.parse(fs.readFileSync(path.join(OUT, "septuagint", "work.json"), "utf8")) as ShastraWork;
  const greek = { bn: "গ্রিক অনুবাদে", en: "In the Greek" };
  type GeezVerse = { num: number; geez: string; translation?: string; translations?: Record<string, string> };
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  for (const [source, id, ownBn, ownEn, part, ours = (chapter: number) => chapter] of BOOKS) {
    const dir = path.join(GEEZ, "chapters", source);
    const name = tanakh.get(id) ?? nt.sections.find((section) => section.id === id)?.title;
    const bn = ownBn || name!.bn;
    const en = ownEn || name!.en;
    const files = fs
      .readdirSync(dir)
      .map((file) => Number(file.replace(".json", "")))
      .sort((a, b) => a - b);
    const numbers = files.map(ours).filter((chapter): chapter is number => chapter !== null);
    // The Septuagint's chapters, or the New Testament's, where the book has as many as they do: a book divided
    // otherwise (Proverbs, Joel, Malachi, Esther, Daniel) isn't linked chapter by chapter.
    const greekBook = lxx.sections.find((section) => section.id === id);
    const ntBook = nt.sections.find((section) => section.id === id);
    const linked = ntBook ? ntBook.chapters.length === numbers.length : greekBook?.chapters.length === numbers.length;
    for (const file of files) {
      const chapter = ours(file);
      if (chapter === null) continue;
      const data = JSON.parse(fs.readFileSync(path.join(dir, `${file}.json`), "utf8")) as { verses: GeezVerse[] };
      const verses = data.verses.map((verse) => ({ ...verse, text: geezText(verse.geez) })).filter((verse) => verse.text);
      if (!verses.length) continue;
      const own = OWN_ENGLISH[source];
      // Charles's Jubilees is a chapter's English on its first verse: placed on the verses by length.
      const chapterEnglish = source === "Jub" ? verses.map((verse) => verse.translation ?? "").join(" ").trim() : "";
      const placed = chapterEnglish ? placeByLength(chapterEnglish, verses.map((verse) => verse.text.length)) : [];
      const segments: ShastraSegment[] = verses.map((verse, index) => {
        const segment: ShastraSegment = { gez: verse.text };
        const english = (key: string, text: string | undefined) => text?.trim() && (segment[key] = plainText(text));
        english("en-brenton", verse.translations?.lxx);
        english("en-kjv", verse.translations?.kjv);
        if (own) english(own, chapterEnglish ? placed[index] : verse.translation);
        return segment;
      });
      const parallels = (ntBook ? [linkTo("new-testament", { bn: "গ্রিক মূলে", en: "In the Greek" }, { bn: "নূতন নিয়ম", en: "New Testament" }, id, [chapter])] : linked ? [linkTo("septuagint", greek, { bn: "সেপ্টুয়াজিন্ট", en: "Septuagint" }, id, [chapter])] : []).filter(Boolean) as NonNullable<ShastraChapter["parallels"]>;
      groups[id] = part;
      chapters.push({
        ref: [id, String(chapter)],
        label: { bn: `${bn} ${bnDigits(chapter)}`, en: `${en} ${chapter}` },
        section: { bn, en },
        cite: { bn: `${bn} ${bnDigits(chapter)}:`, en: `${en} ${chapter}:` },
        segments,
        // A verse numbered 0 (the start of Bel and the Dragon, Daniel 14) stands first, unnumbered.
        numbers: verses.map((verse) => (verse.num ? String(verse.num) : null)),
        kinds: verses.map(() => "verse" as const),
        ...(parallels.length ? { parallels } : {}),
      });
    }
  }
  // The supplement's books after the New Testament, the church order's before the books beyond the Bible.
  chapters.push(...geezSupplement(CHURCH_ORDER, BEYOND, groups));
  const parts = [LAW, HISTORIES, WISDOM, PROPHETS, ETHIOPIAN, NEW, CHURCH_ORDER, BEYOND];
  chapters.sort((a, b) => parts.indexOf(groups[a.ref[0]]) - parts.indexOf(groups[b.ref[0]]));
  const iam = "https://github.com/cpradmin/ethiopian-bible";
  const english = (id: string, label: Bilingual, edition: Bilingual, hidden = false): ShastraVersion => ({
    id,
    lang: "en",
    script: "Latn",
    direction: "ltr",
    label,
    edition,
    source: iam,
    license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
    ...(hidden ? { hidden } : {}),
  });
  writeWork(
    {
      slug: "geez-bible",
      title: { bn: "গে'এজ বাইবেল", en: "The Geʿez Bible" },
      originalTitles: [{ text: "መጽሐፍ፡ቅዱስ", lang: "gez", script: "Ethi", label: { bn: "গে'এজ", en: "Geʿez" } }],
      author: { bn: "অজানা অনুবাদকেরা, প্রধানত গ্রিক থেকে", en: "Unknown translators, mostly from the Greek" },
      date: { bn: "আনুমানিক চতুর্থ থেকে সপ্তম শতক খ্রিস্টাব্দে অনুবাদ; পুথিগুলো প্রধানত চতুর্দশ শতক ও তার পরের", en: "Translated ca. 4th–7th centuries CE; the manuscripts mostly from the 14th century on" },
      period: 500,
      about: {
        bn: "ইথিওপিয়ার প্রাচীন ভাষা গে'এজে বাইবেল, ইথিওপীয় অর্থোডক্স তেওয়াহেদো গির্জা যেমন রেখেছে। আকসুম রাজ্য খ্রিস্টান হওয়ার পর, চতুর্থ থেকে সপ্তম শতকে, বইগুলো অনুবাদ হয় প্রধানত গ্রিক থেকে। এই বাইবেলে এমন কিছু বই আছে যা আর কোনো গির্জার বাইবেলে নেই, আর কিছু বই শুধু গে'এজেই পুরো টিকে আছে: হনোকের বই আর জুবিলির বই, মেকাবিয়ানের তিন বই (গ্রিক মাকাবীয়দের সঙ্গে নাম ছাড়া মিল নেই), বারুকের বাকি কথা। গে'এজ আজ কথ্য ভাষা নয়, তবে গির্জায় এখনো পড়া হয়। পাঠ হামবুর্গ বিশ্ববিদ্যালয়ের বেটা মাসাহেফ্ত প্রকল্পের পুথির পাঠ, IAM প্রকল্পের সংকলন থেকে; সংকলনে নেই প্রথম রাজাবলি, নহিমিয়ার ৫–১৩ অধ্যায়, বারুক, ৪ এজরার ১–১০ অধ্যায়। প্রভুর নিয়ম (কিদান, গির্জার বিধানের বই) হামবুর্গের TraCES প্রকল্পের পাঠ, বেলোর সংস্করণ (১৯৮৪) থেকে; লেফাফা সেদেক (তাবিজের মতো পরা প্রার্থনার বই) একটি পুথির পাঠ, বেটা মাসাহেফ্ত যেমন দিয়েছে। পাশে ইংরেজি, যেখানে আছে: ব্রেন্টনের সেপ্টুয়াজিন্টের অনুবাদ (মেনুতে কিং জেমস বাইবেল), হনোক আর জুবিলিতে চার্লসের, কেব্রা নাগাস্তে বাজের। কেব্রা নাগাস্ত (রাজাদের গৌরব, শেবার রানি আর শলোমনের ছেলে মেনেলিকের কাহিনি) স্বর্গ ও পৃথিবীর রহস্য আর লেফাফা সেদেক বাইবেলের অংশ নয়, শেষে আলাদা রাখা। গে'এজের রোমান প্রতিলিপি কলামের মেনুতে।",
        en: "The Bible in Geʿez, Ethiopia's ancient language, as the Ethiopian Orthodox Tewahedo Church keeps it. Its books were translated after the kingdom of Aksum became Christian, between the fourth and seventh centuries, mostly from the Greek. It has books no other church's Bible has, and some survive whole only in Geʿez: 1 Enoch and Jubilees, the three books of Meqabyan (which share nothing with the Greek Maccabees but the name), 4 Baruch. Geʿez is no longer spoken, but the church still reads it. The text is the manuscripts' as the Beta maṣāḥǝft project of the University of Hamburg gives them, from the IAM project's collection; the collection lacks 1 Kings, Nehemiah 5–13, Baruch, and 4 Ezra 1–10. The Testament of Our Lord (Kidan, a book of church order) is the TraCES project's text (Hamburg) of Beylot's edition (1984), and Lefafa Ṣedq, a prayer book worn as an amulet, one manuscript's text as Beta maṣāḥǝft gives it. Beside it is English where there is some: Brenton's translation of the Septuagint (the King James Version in the menu), Charles's for 1 Enoch and Jubilees, Budge's for the Kebra Nagast. The Kebra Nagast (the Glory of Kings, the story of the Queen of Sheba and Solomon's son Menelik) the Mysteries of Heaven and Earth and Lefafa Ṣedq aren't part of the Bible, and stand apart at the end. A romanisation of the Geʿez is in the columns' menu.",
      },
      segmentName: { bn: "পদ", en: "Verse" },
      versions: [
        {
          id: "gez",
          lang: "gez",
          script: "Ethi",
          direction: "ltr",
          label: { bn: "গে'এজ", en: "Geʿez" },
          edition: {
            bn: "বেটা মাসাহেফ্ত (হামবুর্গ বিশ্ববিদ্যালয়)-এর পুথির পাঠ, IAM প্রকল্পের ইথিওপীয় অর্থোডক্স তেওয়াহেদো বাইবেলে (২০২৬) যেমন আছে",
            en: "The manuscripts' text of Beta maṣāḥǝft (University of Hamburg), as the IAM project's Ethiopian Orthodox Tewahedo Bible (2026) gives it",
          },
          source: iam,
          license: { bn: "CC BY-NC-SA 4.0", en: "CC BY-NC-SA 4.0" },
          original: true,
        },
        english("en-brenton", { bn: "ইংরেজি (ব্রেন্টন, গ্রিক থেকে)", en: "English (Brenton, from the Greek)" }, { bn: "ল্যান্সেলট ব্রেন্টনের সেপ্টুয়াজিন্টের অনুবাদ (১৮৫১), IAM প্রকল্পের সংকলনে যেমন আছে; শুধু কয়েকটা বইয়ে", en: "Lancelot Brenton's translation of the Septuagint (1851), as the IAM project's collection gives it; in some books only" }),
        english("en-charles", { bn: "ইংরেজি (চার্লস)", en: "English (Charles)" }, { bn: "আর. এইচ. চার্লসের অনুবাদ, IAM প্রকল্পের সংকলনে যেমন আছে; জুবিলির বইয়ে অধ্যায়ের ইংরেজি এখানে দৈর্ঘ্য মিলিয়ে পদে পদে বসানো, তাই আন্দাজে", en: "R. H. Charles's translations, as the IAM project's collection gives them; in Jubilees a chapter's English placed on its verses here by length, so only roughly" }),
        english("en-budge", { bn: "ইংরেজি (বাজ)", en: "English (Budge)" }, { bn: "ই. এ. ওয়ালিস বাজের অনুবাদ, The Queen of Sheba and Her Only Son Menyelek (১৯২২), IAM প্রকল্পের সংকলনে যেমন আছে", en: "E. A. Wallis Budge's translation, The Queen of Sheba and Her Only Son Menyelek (1922), as the IAM project's collection gives it" }),
        english("en-kjv", { bn: "ইংরেজি (কিং জেমস)", en: "English (King James)" }, { bn: "কিং জেমস বাইবেল (১৬১১), হিব্রু থেকে করা, IAM প্রকল্পের সংকলনে যেমন আছে; শুধু কয়েকটা বইয়ে", en: "The King James Version (1611), translated from the Hebrew, as the IAM project's collection gives it; in some books only" }, true),
      ],
      sections: sectionsOf(chapters, (chapter) => chapter.ref[0]).map((section) => ({ ...section, group: groups[section.id] })),
      shelf: [HEBREW_BIBLE_SHELF],
    },
    chapters
  );
}

const BUDDHIST_SANSKRIT = path.join(ROOT, "assets", "books", "Buddhist Sanskrit");

/** A Sanskrit name in IAST in Bengali script, with ব for va as Bengali writes it (Guṇaprabha: গুণপ্রভ). */
const sanskritInBengali = (text: string) => withVaMode(devaToBeng(iastToDeva(text.toLowerCase(), false, false)), "ba");

// The English in DharmaNexus's titles, in Bengali: their joining words, and their notes in brackets (chapters 1–15).
const TITLE_WORDS: Record<string, string> = {
  with: "ও", and: "ও", chapter: "অধ্যায়", chapters: "অধ্যায়", verse: "শ্লোক", verses: "শ্লোক", stanza: "শ্লোক", fragment: "খণ্ডাংশ", fragments: "খণ্ডাংশ",
  incomplete: "অসম্পূর্ণ", part: "অংশ", partial: "আংশিক", short: "সংক্ষিপ্ত", recension: "পাঠ", excerpt: "অংশবিশেষ", end: "শেষ", lost: "হারিয়েছে",
  first: "প্রথম", half: "অর্ধেক", section: "অংশ", sections: "অংশ", beginning: "শুরু", abridged: "সংক্ষেপে", prose: "গদ্য", version: "রূপ",
  volume: "খণ্ড", missing: "নেই", selected: "বাছাই", up: "", to: "পর্যন্ত", ed: "সম্পাদনা", sūtras: "সূত্র", kārikās: "কারিকা",
};
// Whole phrases, and the modern authors' names, whose Bengali the words alone don't give.
const TITLE_PHRASES: Record<string, string> = {
  "with lacunae": "ফাঁকসহ", ", with lacunae": ", ফাঁকসহ", ", with ":", সঙ্গে ", ", and ": " ও ", "13 stories": "১৩টি কাহিনি", "pallavas 1–48": "পল্লব ১–৪৮",
  "abhisamayas 6–8": "অভিসময় ৬–৮", "fragments of chapters 1–33": "অধ্যায় ১–৩৩-এর খণ্ডাংশ",
  "part 1: ritual for taking the bodhisattva vows": "অংশ ১: বোধিসত্ত্বের ব্রত নেওয়ার বিধি",
  "section on the five factors of striving": "পাঁচ প্রধানাঙ্গের অংশ", "Vorgang E: The Enlightenment": "অংশ ই: বোধিলাভ",
  "with the commentaries of Vinītadeva and Dharmottara, and the Nyāyabinduṭīkāṭippaṇī": "ও বিনীতদেব আর ধর্মোত্তরের টীকা, আর ন্যায়বিন্দুটীকাটিপ্পনী",
  "V. Subramaniam": "ভি. সুব্রহ্মণ্যম", "Embar Krishnamacharya": "এম্বার কৃষ্ণমাচার্য", "Wangchuk Dorjee Negi": "ওয়াংচুক দোর্জি নেগি",
  "Phra Suntharnadhammathada": "ফ্রা সুন্থর্নধম্মথাদা", "Davuldeṇa Jñāneśvara": "দাবুলদেনা জ্ঞানেশ্বর",
  "Fragments of Prajñāpāramitā texts": "প্রজ্ঞাপারমিতা গ্রন্থের খণ্ডাংশ", "ed. Wogihara": "ওগিহারার সম্পাদনা",
  "Bower Manuscript": "বাওয়ার পাণ্ডুলিপি",
};
const TITLE_PHRASE = new RegExp(
  `(${Object.keys(TITLE_PHRASES)
    .sort((one, other) => other.length - one.length)
    .map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})`,
);

/**
 * A title in Bengali: its Sanskrit in Bengali script, its English words and figures in Bengali, "only" put first
 * (verses only: শুধু শ্লোক). A note in brackets with English that isn't listed is left out of the Bengali.
 */
function bengaliTitle(title: string): string {
  const word = (token: string) => {
    if (/^\d/.test(token)) return bnDigits(token);
    const known = TITLE_WORDS[token.toLowerCase().replace(/\.$/, "")];
    if (known !== undefined) return known;
    return /^[a-z]+$/.test(token) && !/^(?:[a-z]+(?:a|ā|i|ī|u|ū|ṛ|e|ai|o|au|ṃ|ḥ))$/.test(token) ? null : sanskritInBengali(token);
  };
  const words = (text: string) => {
    const each = text.split(/(\s+|[,:;–\-§]+)/).map((token) => (/^\s*$|^[,:;–\-§]+$/.test(token) ? token : word(token)));
    return each.some((one) => one === null) ? null : each.join("");
  };
  const phrase = (text: string) => {
    const only = /\bonly\b/.test(text);
    const pieces = text.replace(/\bonly\b/, "").split(TITLE_PHRASE).map((piece, index) => (index % 2 ? TITLE_PHRASES[piece] : words(piece)));
    if (pieces.some((each) => each === null)) return null;
    return `${only ? "শুধু " : ""}${pieces.join("").replace(/\s+/g, " ").trim()}`;
  };
  return title
    .replace(/\(([^)]*)\)/g, (_, inside: string) => {
      const bengali = phrase(inside);
      return bengali ? `(${bengali})` : "";
    })
    .split(/(\([^)]*\))/)
    .map((part) => (part.startsWith("(") ? part : (phrase(part) ?? sanskritInBengali(part))))
    .join("")
    .replace(/(\S)\(/g, "$1 (")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Buddhist texts in Sanskrit: the Digital Sanskrit Buddhist Canon's and GRETIL's e-texts as BuddhaNexus segmented
 * them (segmented-sanskrit, 2022), its scriptures (K: Vinaya, Prajñāpāramitā, sūtras, tantras) and treatises (T:
 * stotras, Madhyamaka, Yogācāra, Abhidharma, pramāṇa…) and a few others (XX), a section to each text, named and
 * grouped as DharmaNexus's catalogue names and groups them (its SA_files.json). The texts are as BuddhaNexus has
 * them, with their errors; a text the catalogue hasn't is named here from its own first lines. A text runs over
 * pages: at its own divisions where it marks them (BuddhaNexus's sub-texts, the ***** headings of the Divyāvadāna
 * and others), and otherwise, and within those, every 300 rows. A row is a segment, but a verse's lines, ending in a
 * single danda before the line that closes it with a numbered double danda (|| 3 ||, //3//), are one row. Stored in
 * IAST and shown in the reader's script, as the Pali is.
 */
function buildBuddhistSanskrit() {
  if (!fs.existsSync(BUDDHIST_SANSKRIT)) return console.log("buddhist-sanskrit: no sources, left as built");
  const catalogue = JSON.parse(fs.readFileSync(path.join(BUDDHIST_SANSKRIT, "catalogue.json"), "utf8")) as {
    files: Array<{ displayName: string; filenr: string; category: string; collection: string }>;
  };
  // A file's name in the catalogue, which drops a final u, _u, _pu or _sc.
  const key = (file: string) => file.replace(/(?:_?p?u|_sc)$/, "");
  const known = new Map(catalogue.files.map((each) => [key(each.filenr), each]));
  // The texts the catalogue hasn't, named from their first lines.
  const OWN_TITLES: Record<string, string> = {
    "K05dsp1-2": "Daśasāhasrikā Prajñāpāramitā", K10bsu010: "Bhavasaṅkrāntisūtra", K10bsu013: "Āryacaturdharmanirdeśasūtra", K10bsu031: "Śālistambasūtra",
    K10bsu038: "Āryasāgaranāgarājaparipṛcchā", K10bsu061: "Āryavimalakīrtinirdeśa (DSBC)", K10n266: "Caturdharmoddānasūtra (punaruddhṛta)", K12Xbsu017: "Hayagrīvavidyā",
    K14n445: "Mahāvadānasūtra", T02bsa043: "Samādhisaṃbhāraparivarta", T03kamvcht: "Kamalaśīla: Vajracchedikāṭīkā", T04bsa004: "Atiśa: Bodhimārgapradīpapañjikā",
    T04bsa008: "Garbhasaṅgraha", T04bsa009: "Hastavālaprakaraṇavṛtti", T04bsa015: "Nāgārjuna: Suhṛllekha", T04bsa016: "Nāgārjuna: Śūnyatāsaptati with Svavṛtti",
    T04bsa035: "Bodhisattvādikarmikamārgāvatāradeśanā", T04bsa036: "Śaraṇagamanadeśanā", T04bsa037: "Mahāyānapathasādhanasaṅgraha", T04bsa038: "Sūtrārthasamuccayopadeśa",
    T04bsa039: "Daśākuśalakarmapathadeśanā", T04bsa040: "Cittotpādasaṃvaravidhikrama", T04bsa041: "Āpattideśanāvidhi", T04bsa042: "Gurukriyākrama",
    T04bsa053: "Candrakīrti: Madhyamakāvatārabhāṣya (punaruddhṛta)", T04bsa058: "Maitreyanātha: Bhavasaṅkrāntiṭīkā", T04ksmadhl: "Kamalaśīla: Madhyamakāloka",
    T04n1047: "Madhyamārthasaṃgraha", T04nagyuks: "Nāgārjuna: Yuktiṣaṣṭikā", T04vasboc: "Vasubandhu: Bodhicittotpādasūtraśāstra", T05bsa062: "Nāgārjuna: Āryaśālistambakakārikā",
    T05n1110: "Bodhyāpattideśanāvṛtti (punaruddhṛta)", T05nagsali: "Āryaśālistambakamahāyānasūtraṭīkā (punaruddhṛta)", T06bsa065: "Vasubandhu: Pañcaskandhaprakaraṇa",
    T06n1290: "Bāhyārthasiddhikārikā", T06n2994: "Asaṅga: Mahāyānasaṃgraha", T07hvsatss: "Harivarman: Satyasiddhiśāstra", T07n772: "Ghoṣaka: Abhidharmāmṛtaśāstra",
    T07nagdhdb: "Nāgārjuna: Āryadharmadhātugarbhavivaraṇa (punaruddhṛta)", T10bsa067: "Nāgārjuna: Bhavasaṅkrāntiparikathā", T11bsa001: "Dignāga: Ālambanaparīkṣā",
    T11bsa002: "Dignāga: Ālambanaparīkṣāvṛtti", T11bsa059: "Dharmakīrti: Santānāntarasiddhi", T11bsa061: "Vinītadeva: Santānāntarasiddhiṭīkā", T11bsa069: "Tarkaśāstra",
    T11bsa070: "Upāyahṛdaya", T11jithetu: "Jitāri: Hetutattvopadeśa", T14nagcit: "Citralakṣaṇa", T15bsa060: "Śatagāthā", T15n1144: "Nītiśāstra",
  };
  // Left out: two empty files, the Śikṣāsamuccaya's chapters a file each (the whole is T04sanssr_pu), and second
  // copies of the Hastavālaprakaraṇavṛtti and the Hetubindu.
  const SKIP = /^(?:K10kbavk64u|T01n887u|T04sanss\d\du|T04n1002u|T11bsa071_u)$/;
  const CATEGORIES: Record<string, Bilingual> = {
    K01: { bn: "বিনয়", en: "Vinaya" }, K02: { bn: "শতসাহস্রিকা প্রজ্ঞাপারমিতা", en: "Śatasāhasrikā Prajñāpāramitā" },
    K03: { bn: "পঞ্চবিংশতিসাহস্রিকা প্রজ্ঞাপারমিতা", en: "Pañcaviṃśatisāhasrikā Prajñāpāramitā" }, K05: { bn: "অষ্টাদশসাহস্রিকা প্রজ্ঞাপারমিতা", en: "Aṣṭādaśasāhasrikā Prajñāpāramitā" },
    K06: { bn: "দশসাহস্রিকা প্রজ্ঞাপারমিতা", en: "Daśasāhasrikā Prajñāpāramitā" }, K07: { bn: "অন্যান্য প্রজ্ঞাপারমিতা", en: "Other Prajñāpāramitā" },
    K08: { bn: "রত্নকূট", en: "Ratnakūṭa" }, K09: { bn: "অবতংসক", en: "Avataṃsaka" }, K10: { bn: "সূত্র", en: "Sūtras" }, K12: { bn: "তন্ত্র", en: "Tantras" },
    K14: { bn: "অন্যান্য বুদ্ধবচন", en: "Other scriptures" }, T01: { bn: "স্তোত্র", en: "Hymns (stotra)" }, T02: { bn: "তন্ত্রের শাস্ত্র ও সাধনা", en: "Tantric treatises and practices" },
    T03: { bn: "প্রজ্ঞাপারমিতার শাস্ত্র", en: "Prajñāpāramitā treatises" }, T04: { bn: "মধ্যমক", en: "Madhyamaka" }, T05: { bn: "সূত্রের ভাষ্য", en: "Commentaries on sūtras" },
    T06: { bn: "যোগাচার", en: "Yogācāra" }, T07: { bn: "অভিধর্ম", en: "Abhidharma" }, T08: { bn: "বিনয়ের শাস্ত্র", en: "Vinaya treatises" }, T09: { bn: "জাতক", en: "Jātaka" },
    T10: { bn: "চিঠি (লেখ)", en: "Letters (lekha)" }, T11: { bn: "প্রমাণ (জ্ঞান ও যুক্তি)", en: "Pramāṇa (knowledge and reasoning)" },
    T12: { bn: "ব্যাকরণ, অলংকার, কাব্য", en: "Grammar, poetics, poetry" }, T13: { bn: "চিকিৎসা", en: "Medicine" }, T14: { bn: "শিল্পবিদ্যা", en: "Arts and crafts" },
    T15: { bn: "নীতিশাস্ত্র", en: "Statecraft and conduct (nīti)" }, T16: { bn: "বিবিধ", en: "Miscellaneous" }, T17: { bn: "অন্যান্য শাস্ত্র", en: "Other treatises" },
    XX: { bn: "অন্যান্য", en: "Others" },
  };
  const GROUPS: Record<string, Bilingual> = {
    K: { bn: "বুদ্ধবচন: বিনয়, সূত্র, তন্ত্র", en: "The Buddha's word: Vinaya, sūtras, tantras" },
    T: { bn: "শাস্ত্র", en: "Treatises" },
    X: { bn: "অন্যান্য", en: "Others" },
  };
  const PAGE = 300;
  const chapters: ShastraChapter[] = [];
  const sectionInfo: Record<string, { group: Bilingual; subgroup: Bilingual }> = {};
  const files = fs.readdirSync(path.join(BUDDHIST_SANSKRIT, "segmented_files")).map((file) => file.replace(/\.json$/, "")).filter((file) => !SKIP.test(file)).sort();
  for (const file of files) {
    const entry = known.get(key(file));
    const title = entry?.displayName ?? OWN_TITLES[key(file)];
    if (!title) throw new Error(`buddhist-sanskrit: no title for ${file}`);
    const category = (entry?.category ?? file.slice(0, 3)).replace(/^XX.*/, "XX");
    const id = key(file).toLowerCase();
    if (sectionInfo[id]) throw new Error(`buddhist-sanskrit: two texts as ${id}`);
    const data = JSON.parse(fs.readFileSync(path.join(BUDDHIST_SANSKRIT, "segmented_files", `${file}.json`), "utf8")) as Record<string, string>;
    // The text's parts: a new one at each sub-text and each ***** heading; each part its rows.
    const parts: Array<{ rows: string[]; kinds: SegmentKind[] }> = [];
    let unit = "";
    let held: string[] = []; // short lines without a double danda, which may begin a verse
    const part = () => parts.at(-1)!;
    const flush = () => {
      for (const line of held) {
        part().rows.push(line);
        part().kinds.push("paragraph");
      }
      held = [];
    };
    for (const [segment, raw] of Object.entries(data)) {
      const text = raw.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      if (!text) continue;
      const own = segment.replace(/:\d+$/, "");
      const heading = /^\*{3,}\s*(.*?)\s*\*{3,}$/.exec(text);
      if (!parts.length || own !== unit || heading) {
        if (parts.length) flush();
        parts.push({ rows: [], kinds: [] });
        unit = own;
      }
      if (heading) {
        if (heading[1]) {
          part().rows.push(heading[1]);
          part().kinds.push("paragraph");
        }
        continue;
      }
      // A verse's lines are short: a quarter or a half of it, up to about 90 letters. Its two halves end in a single
      // danda and a numbered double one, each line alone (a | b ||1||) or a quarter before it (a, b |, c, d ||1||).
      const short = text.length <= 90;
      if (short && /(?:\|\||\/\/)\s*[\w.]*\d[\w.]*\s*(?:\|\||\/\/)\s*$/.test(text) && held.length) {
        const halfEnd = (line?: string) => line !== undefined && /[|/]\s*$/.test(line);
        const [third, second, last] = [held.at(-3), held.at(-2), held.at(-1)];
        const lines = !halfEnd(last) ? (halfEnd(second) && third !== undefined && !halfEnd(third) ? 3 : 1) : 1;
        const verse = held.splice(-lines);
        flush();
        part().rows.push([...verse, text].join("<br>"));
        part().kinds.push("verse");
      } else if (short && !/(?:\|\||\/\/)\s*\S*\s*$/.test(text)) {
        held.push(text);
        if (held.length > 3) {
          part().rows.push(held.shift()!);
          part().kinds.push("paragraph");
        }
      } else {
        flush();
        part().rows.push(text);
        part().kinds.push("paragraph");
      }
    }
    if (parts.length) flush();
    const pages = parts.filter((each) => each.rows.length).flatMap((each) => Array.from({ length: Math.ceil(each.rows.length / PAGE) }, (_, at) => ({ rows: each.rows.slice(at * PAGE, (at + 1) * PAGE), kinds: each.kinds.slice(at * PAGE, (at + 1) * PAGE) })));
    if (!pages.length) continue;
    const bn = bengaliTitle(title);
    sectionInfo[id] = { group: GROUPS[category[0]], subgroup: CATEGORIES[category] ?? CATEGORIES.XX };
    pages.forEach((page, index) => {
      const number = String(index + 1);
      const several = pages.length > 1;
      chapters.push({
        ref: [id, number],
        label: several ? { bn: `${bn}, পৃষ্ঠা ${bnDigits(number)}`, en: `${title}, page ${number}` } : { bn, en: title },
        section: { bn, en: title },
        cite: several ? { bn: `${bn} ${bnDigits(number)}.`, en: `${title} ${number}.` } : { bn: `${bn} `, en: `${title} ` },
        segments: page.rows.map((row) => ({ sa: row })),
        kinds: page.kinds,
      });
    });
  }
  // The catalogue's order: scriptures by category, then treatises, then the rest; by title within a category.
  const order = Object.keys(CATEGORIES);
  const sections = sectionsOf(chapters, (chapter) => chapter.ref[0])
    .map((section) => ({ ...section, ...sectionInfo[section.id] }))
    .sort((a, b) => order.indexOf(Object.keys(CATEGORIES).find((code) => CATEGORIES[code] === a.subgroup)!) - order.indexOf(Object.keys(CATEGORIES).find((code) => CATEGORIES[code] === b.subgroup)!) || a.title.en.localeCompare(b.title.en));
  const rank = new Map(sections.map((section, index) => [section.id, index]));
  chapters.sort((a, b) => rank.get(a.ref[0])! - rank.get(b.ref[0])! || Number(a.ref[1]) - Number(b.ref[1]));
  writeWork(
    {
      slug: "buddhist-sanskrit",
      // Uncorrected e-texts without a translation, numbered by row: kept built, unlisted till better sources come.
      unlisted: true,
      title: { bn: "বৌদ্ধ সংস্কৃত গ্রন্থ", en: "Buddhist Sanskrit Texts" },
      originalTitles: [],
      author: { bn: "নানা জন; সূত্রগুলো ঐতিহ্য অনুসারে বুদ্ধের বাণী", en: "Many; the sūtras, by tradition, the Buddha's word" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব প্রথম শতক থেকে দ্বাদশ শতক খ্রিস্টাব্দ", en: "Ca. 1st century BCE to the 12th century CE" },
      period: 300,
      about: {
        bn: "সংস্কৃতে বৌদ্ধ গ্রন্থ, প্রায় ছয়শো: বিনয়, প্রজ্ঞাপারমিতা আর মহাযান সূত্র, তন্ত্র, স্তোত্র, আর নাগার্জুন, অসঙ্গ, বসুবন্ধু, দিঙ্নাগ, ধর্মকীর্তি, শান্তিদেবদের শাস্ত্র: মধ্যমক, যোগাচার, অভিধর্ম, প্রমাণ। এর অনেক কিছু ভারতে হারিয়ে গিয়েছিল, পরে পাওয়া গেছে নেপাল, তিব্বত আর মধ্য এশিয়ার পুথিতে; কিছু গ্রন্থ তিব্বতি বা চীনা অনুবাদ থেকে আবার সংস্কৃতে ফেরানো (শিরোনামে ‘পুনরুদ্ধৃত’)। পাঠ ডিজিটাল সংস্কৃত বৌদ্ধ ক্যানন (DSBC) আর GRETIL-এর, BuddhaNexus যেমন বাক্যে বাক্যে ভাগ করেছে, সংশোধন ছাড়া, তাই ভুলও আছে। নাম আর ভাগ DharmaNexus-এর তালিকা অনুসারে। বড় গ্রন্থ কয়েক পৃষ্ঠায়।",
        en: "Some six hundred Buddhist texts in Sanskrit: the Vinaya, the Prajñāpāramitā and other Mahāyāna sūtras, tantras, hymns, and the treatises of Nāgārjuna, Asaṅga, Vasubandhu, Dignāga, Dharmakīrti, Śāntideva and others: Madhyamaka, Yogācāra, Abhidharma, pramāṇa. Much of it was lost in India and found again in manuscripts from Nepal, Tibet and Central Asia; some texts are put back into Sanskrit from their Tibetan or Chinese translations (marked punaruddhṛta, restored). The text is the Digital Sanskrit Buddhist Canon's (DSBC) and GRETIL's, as BuddhaNexus divided it into segments, uncorrected, errors and all. The names and groups follow DharmaNexus's catalogue. Long texts run over pages.",
      },
      segmentName: { bn: "অংশ", en: "Segment" },
      versions: [
        {
          id: "sa",
          lang: "sa",
          script: "Deva",
          direction: "ltr",
          label: { bn: "সংস্কৃত", en: "Sanskrit" },
          edition: {
            bn: "ডিজিটাল সংস্কৃত বৌদ্ধ ক্যানন (DSBC) আর GRETIL-এর ই-টেক্সট, BuddhaNexus-এর segmented-sanskrit (২০২২) অনুসারে; নাম DharmaNexus-এর তালিকা থেকে",
            en: "The Digital Sanskrit Buddhist Canon's (DSBC) and GRETIL's e-texts, as BuddhaNexus's segmented-sanskrit (2022) gives them; titles from DharmaNexus's catalogue",
          },
          source: "https://github.com/BuddhaNexus/segmented-sanskrit",
          license: { bn: "উৎসের শর্ত অনুসারে (DSBC, GRETIL)", en: "As its sources allow (DSBC, GRETIL)" },
          original: true,
          sanskrit: true,
          romanized: true,
        },
      ],
      sections,
    },
    chapters
  );
}

const DEAD_SEA = path.join(ROOT, "assets", "books", "Dead Sea Scrolls");

/** The scrolls known by a name, by siglum (lower case): the rest are known by their siglum, a biblical one by its books. */
const SCROLL_NAMES: Record<string, Bilingual> = {
  cd: { bn: "দামেস্কের দলিল", en: "Damascus Document" },
  "1qs": { bn: "সমাজের নিয়ম", en: "Community Rule" },
  "1qsa": { bn: "জনমণ্ডলীর নিয়ম", en: "Rule of the Congregation" },
  "1qsb": { bn: "আশীর্বাদের নিয়ম", en: "Rule of Blessings" },
  "1qphab": { bn: "হবক্কূকের পেশের", en: "Pesher Habakkuk" },
  "1qm": { bn: "যুদ্ধের পুঁথি", en: "War Scroll" },
  "1qha": { bn: "ধন্যবাদের স্তোত্র (হোদায়োত)", en: "Thanksgiving Hymns (Hodayot)" },
  "1q20": { bn: "আদিপুস্তকের অপ্রামাণিক কাহিনি", en: "Genesis Apocryphon" },
  "1qisaa": { bn: "যিশাইয়ের বড় পুঁথি", en: "Great Isaiah Scroll" },
  "3q15": { bn: "তামার পুঁথি", en: "Copper Scroll" },
  "4q161": { bn: "যিশাইয়ের পেশের", en: "Pesher Isaiah" },
  "4q169": { bn: "নহূমের পেশের", en: "Pesher Nahum" },
  "4q171": { bn: "গীতসংহিতার পেশের", en: "Pesher Psalms" },
  "4q174": { bn: "ফ্লোরিলেগিয়াম", en: "Florilegium" },
  "4q175": { bn: "টেস্টিমোনিয়া", en: "Testimonia" },
  "4q186": { bn: "কোষ্ঠী", en: "Horoscope" },
  "4q196": { bn: "টোবিত", en: "Tobit" },
  "4q201": { bn: "হনোক", en: "Enoch" },
  "4q216": { bn: "জুবিলি", en: "Jubilees" },
  "4q242": { bn: "নাবোনিদাসের প্রার্থনা", en: "Prayer of Nabonidus" },
  "4q246": { bn: "আরামীয় প্রত্যাদেশ (\"ঈশ্বরের পুত্র\")", en: "Aramaic Apocalypse (\"Son of God\")" },
  "4q252": { bn: "আদিপুস্তকের ভাষ্য", en: "Commentary on Genesis" },
  "4q266": { bn: "দামেস্কের দলিল", en: "Damascus Document" },
  "4q394": { bn: "তোরাহর কিছু কাজ (মিকসাত)", en: "Some Works of the Torah (MMT)" },
  "4q400": { bn: "সাব্বাথ-বলির গান", en: "Songs of the Sabbath Sacrifice" },
  "4q416": { bn: "উপদেশ (মুসার লে-মেভিন)", en: "Instruction (Musar le-Mevin)" },
  "4q418": { bn: "উপদেশ (মুসার লে-মেভিন)", en: "Instruction (Musar le-Mevin)" },
  "4q503": { bn: "দৈনিক প্রার্থনা", en: "Daily Prayers" },
  "4q504": { bn: "জ্যোতিষ্কদের বাণী", en: "Words of the Luminaries" },
  "4q510": { bn: "জ্ঞানীর গান", en: "Songs of the Sage" },
  "4q521": { bn: "মসীহ-বিষয়ক প্রত্যাদেশ", en: "Messianic Apocalypse" },
  "4q525": { bn: "ধন্যবাণী", en: "Beatitudes" },
  "11q5": { bn: "গীতসংহিতার বড় পুঁথি", en: "Great Psalms Scroll" },
  "11q10": { bn: "ইয়োবের তারগুম", en: "Targum of Job" },
  "11q13": { bn: "মল্কীষেদক", en: "Melchizedek" },
  "11q17": { bn: "সাব্বাথ-বলির গান", en: "Songs of the Sabbath Sacrifice" },
  "11q19": { bn: "মন্দিরের পুঁথি", en: "Temple Scroll" },
  "11q20": { bn: "মন্দিরের পুঁথি", en: "Temple Scroll" },
  mur88: { bn: "বারো ভাববাদীর পুঁথি", en: "Minor Prophets Scroll" },
};
// More copies of the works above.
for (const [name, sigla] of Object.entries({
  "1qs": ["4q255", "4q256", "4q257", "4q258", "4q259", "4q260", "4q261", "4q262", "4q263", "4q264"],
  "4q266": ["4q267", "4q268", "4q269", "4q270", "4q271", "4q272", "4q273", "5q12", "6q15"],
  "1qm": ["4q491", "4q492", "4q493", "4q494", "4q495", "4q496"],
  "1qha": ["1q35", "4q427", "4q428", "4q429", "4q430", "4q431", "4q432"],
  "4q394": ["4q395", "4q396", "4q397", "4q398", "4q399"],
  "4q400": ["4q401", "4q402", "4q403", "4q404", "4q405", "4q406", "4q407"],
  "4q416": ["1q26", "4q415", "4q417", "4q423"],
  "4q201": ["4q202", "4q204", "4q205", "4q206", "4q207", "4q212"],
  "4q196": ["4q197", "4q198", "4q199", "4q200"],
  "4q216": ["1q17", "1q18", "2q19", "2q20", "3q5", "4q217", "4q218", "4q219", "4q220", "4q221", "4q222", "4q223_224", "11q12"],
  "4q510": ["4q511"],
  "4q161": ["4q162", "4q163", "4q164", "4q165"],
}))
  for (const siglum of sigla) SCROLL_NAMES[siglum] ??= SCROLL_NAMES[name];

/** The places the scrolls were found: Qumran's eleven caves, then the other sites by the Dead Sea. */
const SCROLL_SITES: Array<{ id: string; title: Bilingual; group: Bilingual; test: RegExp }> = [
  ...[1, 2, 3, 4, 5, 6, 8, 9, 10, 11].map((cave) => ({
    id: `${cave}q`,
    title: { bn: `${bnDigits(cave)} নম্বর গুহা`, en: `Cave ${cave}` },
    group: { bn: "কুমরান", en: "Qumran" },
    test: new RegExp(`^${cave}q`),
  })),
  { id: "khq", title: { bn: "কুমরানের বসতি আর অজানা গুহা", en: "The Qumran Settlement and Unknown Caves" }, group: { bn: "কুমরান", en: "Qumran" }, test: /^(?:khq|xq\d)/ },
  { id: "pam", title: { bn: "অশনাক্ত টুকরো (আলোকচিত্রের নম্বরে)", en: "Unidentified Fragments (by Photograph Number)" }, group: { bn: "কুমরান", en: "Qumran" }, test: /^pam/ },
  { id: "mas", title: { bn: "মাসাদা", en: "Masada" }, group: { bn: "অন্য জায়গা", en: "Other Sites" }, test: /^mas/ },
  { id: "mur", title: { bn: "ওয়াদি মুরাব্বাআত", en: "Wadi Murabbaʿat" }, group: { bn: "অন্য জায়গা", en: "Other Sites" }, test: /^mur/ },
  { id: "hev", title: { bn: "নাহাল হেভের আর নাহাল সেলিম", en: "Naḥal Ḥever and Naḥal Ṣeʾelim" }, group: { bn: "অন্য জায়গা", en: "Other Sites" }, test: /hev|^34se/ },
  { id: "cd", title: { bn: "কায়রোর গেনিজা", en: "The Cairo Genizah" }, group: { bn: "অন্য জায়গা", en: "Other Sites" }, test: /^cd$/ },
  { id: "other", title: { bn: "অন্য জায়গা আর অজানা উৎস", en: "Other and Unknown Sites" }, group: { bn: "অন্য জায়গা", en: "Other Sites" }, test: /./ },
];

/** A siglum as the editions write it, where the transcription's differs: 1QIsaa, PAM 43.660, 5/6Ḥev 1b. */
const scrollSiglum = (siglum: string) =>
  ({ "1Qisaa": "1QIsaa", Arugleviticus: "ArugLev", Xjoshua: "XJosh", Xjudges: "XJudg", Murx: "MurX" } as Record<string, string>)[siglum] ??
  siglum
    .replace(/^pam(\d\d)(\d+)$/i, "PAM $1.$2")
    .replace(/hev(\d)/, "Ḥev $1")
    .replace(/hev\/se(\d)/, "Ḥev/Se $1")
    .replace(/^Xq(\d)/, "XQ$1");

/** The ETCBC's book codes for the Bible's books, to the Tanakh's. */
const DSS_BOOKS: Record<string, string> = {
  Gen: "gen", Ex: "exod", Lev: "lev", Num: "num", Deut: "deut", Josh: "josh", Judg: "judg", "1Sam": "1sam", "2Sam": "2sam", "1Kgs": "1kgs", "2Kgs": "2kgs",
  Is: "isa", Jer: "jer", Ezek: "ezek", Hos: "hos", Joel: "joel", Amos: "amos", Obad: "obad", Jonah: "jonah", Mic: "mic", Nah: "nah", Hab: "hab", Zeph: "zeph",
  Hag: "hag", Zech: "zech", Mal: "mal", Ps: "ps", Prov: "prov", Job: "job", Song: "song", Ruth: "ruth", Lam: "lam", Eccl: "eccl", Esth: "esth", Dan: "dan",
  Ezra: "ezra", Neh: "neh", "1Chr": "1chr", "2Chr": "2chr",
};

/**
 * A line of a scroll as Abegg's transcription gives it (the ETCBC's `full`), written for reading in the editions'
 * way: text restored by the editors in square brackets, faded (<s>, as restored cuneiform is), a gap "[ ]"; a letter
 * read as probable with a dot above (ׄ), as possible with a circlet (֯), one that can't be read as °; a modern
 * editor's correction in ⟨ ⟩, what an editor or the scribe struck out in { } and {{ }}. A scribe's own corrections
 * (^ ^ above the line, << >> over the text) are read in, and the transcription's own signs (ε for a lost letter, ׳
 * between a word and its suffix, + between numerals) dropped. A restoration runs on across lines, so whether a line
 * starts inside one comes from the line before; each line closes its own.
 */
function scrollLine(raw: string, inside: boolean): { text: string; inside: boolean } {
  const marked = raw
    .replace(/[\u03b5\u05f3+]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\(<<\s*|\s*>>\)|\(\^\s*|\s*\^\)|\(-\s*|\s*-\)/g, "")
    .replace(/\(<\s*/g, "⟨")
    .replace(/\s*>\)/g, "⟩")
    .replace(/\{\{\s*/g, "{{")
    .replace(/\s*\}\}/g, "}}")
    .replace(/\{\s*(?!\{)/g, "{")
    .replace(/\s*\}/g, "}")
    .replace(/#+\?+|\?+#+/g, "?")
    .replace(/([\u05d0-\u05ea][\u0591-\u05c7]*)#+/g, "$1\u05c4")
    .replace(/([\u05d0-\u05ea][\u0591-\u05c7]*)\?+/g, "$1\u05af")
    .replace(/[#?]+/g, "°")
    .replace(/[<>()]/g, "");
  let out = inside ? "[<s>" : "";
  for (const char of marked) {
    if (char === "[") {
      if (!inside) out += "[<s>";
      inside = true;
    } else if (char === "]") {
      if (inside) out += "</s>]";
      inside = false;
    } else out += char;
  }
  if (inside) out += "</s>]";
  const text = out
    .replace(/<s>(\s*)<\/s>/g, "$1")
    .replace(/\[<s>\s+/g, "[<s>")
    .replace(/\s+<\/s>\]/g, "</s>]")
    .replace(/\[\s+\]/g, "[ ]")
    .replace(/\s+/g, " ")
    .trim();
  return { text, inside };
}

/**
 * The Dead Sea Scrolls: the Hebrew and Aramaic texts found by the Dead Sea, at Qumran and other sites, in Martin
 * Abegg's transcriptions as the ETCBC gives them in Text-Fabric (version 2.0.5): each scroll a chapter, each line of
 * it a row, numbered by its fragment (or column) and line. The biblical scrolls link to the Tanakh's chapters they
 * hold, from the book and chapter of their words.
 */
function buildDeadSeaScrolls() {
  if (!fs.existsSync(DEAD_SEA)) return console.log("dead-sea-scrolls: no sources, left as built");
  const dir = path.join(DEAD_SEA, "tf", "2.0.5");
  const types = readTypes(dir);
  const range = (type: string) => types.find((each) => each.type === type)!;
  const slots = readSlots(dir);
  const [scrollOf, fragmentOf, lineOf, full, after, book, chapterOf] = ["scroll", "fragment", "line", "full", "after", "book", "chapter"].map((name) => readFeature(dir, name));
  const tanakh = tanakhBooks();
  // Each line by its first slot, to find a word's line by its own.
  const lines: number[] = [];
  for (let node = range("line").from; node <= range("line").to; node++) lines.push(node);
  lines.sort((a, b) => slots.get(a)![0] - slots.get(b)![0]);
  const starts = lines.map((line) => slots.get(line)![0]);
  const lineAt = (slot: number) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (starts[mid] <= slot) low = mid;
      else high = mid - 1;
    }
    return lines[low];
  };
  const words = new Map<number, string[]>();
  const books = new Map<string, Map<string, Set<number>>>(); // scroll → Tanakh book → chapters
  for (let word = range("word").from; word <= range("word").to; word++) {
    const line = lineAt(slots.get(word)![0]);
    const text = full.get(word);
    if (text !== undefined) (words.get(line) ?? words.set(line, []).get(line)!).push(`${text}${after.get(word) ?? ""}`);
    const id = DSS_BOOKS[book.get(word) ?? ""];
    if (id) {
      const byBook = books.get(scrollOf.get(line)!) ?? books.set(scrollOf.get(line)!, new Map()).get(scrollOf.get(line)!)!;
      (byBook.get(id) ?? byBook.set(id, new Set()).get(id)!).add(Number(chapterOf.get(word)));
    }
  }
  // Each scroll's lines, in the edition's order.
  const byScroll = new Map<string, number[]>();
  for (let line = range("line").from; line <= range("line").to; line++) (byScroll.get(scrollOf.get(line)!) ?? byScroll.set(scrollOf.get(line)!, []).get(scrollOf.get(line)!)!).push(line);
  const siteOf = (siglum: string) => SCROLL_SITES.find((site) => site.test.test(siglum.toLowerCase()))!;
  // In order of their site, then their number (4Q2 before 4Q11), then the rest of the siglum.
  const sortKey = (siglum: string) => {
    const site = SCROLL_SITES.indexOf(siteOf(siglum));
    const number = Number(siglum.toLowerCase().replace(/^(?:\d+q|pam|mur|mas|khq|xq|cd)/, "").match(/\d+/)?.[0] ?? 0);
    return [site, number, siglum.toLowerCase()] as const;
  };
  const sigla = [...byScroll.keys()].sort((a, b) => {
    const [x, y] = [sortKey(a), sortKey(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]);
  });
  const seen = new Set<string>();
  const chapters: ShastraChapter[] = [];
  let restored = 0;
  for (const siglum of sigla) {
    const ref = siglum.toLowerCase().replace(/\//g, "_");
    if (seen.has(ref)) throw new Error(`dead-sea-scrolls: two scrolls at ${ref}`);
    seen.add(ref);
    const site = siteOf(siglum);
    const held = [...(books.get(siglum) ?? new Map<string, Set<number>>())].filter(([id]) => tanakh.has(id));
    const name =
      SCROLL_NAMES[ref] ??
      (held.length && held.length <= 3
        ? { bn: held.map(([id]) => tanakh.get(id)!.bn).join(", "), en: held.map(([id]) => tanakh.get(id)!.en).join(", ") }
        : undefined);
    let inside = false;
    const segments: ShastraSegment[] = [];
    const numbers: string[] = [];
    for (const line of byScroll.get(siglum)!) {
      const read = scrollLine((words.get(line) ?? []).join(""), inside);
      inside = read.inside;
      if (read.text.includes("<s>")) restored++;
      segments.push(read.text ? { he: read.text } : {});
      numbers.push(`${fragmentOf.get(line)}:${lineOf.get(line)}`);
    }
    const parallels = held.flatMap(([id, numbersOf]) => toTanakh(id, [...numbersOf].sort((a, b) => a - b), tanakh) ?? []);
    chapters.push({
      ref: [ref],
      label: name ? { bn: `${scrollSiglum(siglum)}: ${name.bn}`, en: `${scrollSiglum(siglum)}: ${name.en}` } : { bn: scrollSiglum(siglum), en: scrollSiglum(siglum) },
      section: site.title,
      cite: `${scrollSiglum(siglum)} `,
      segments,
      numbers,
      kinds: numbers.map(() => "verse" as const),
      ...(parallels.length
        ? { parallels: [{ ...parallels[0], chapters: parallels.flatMap((parallel) => parallel.chapters) }] }
        : {}),
    });
  }
  console.log(`dead-sea-scrolls: ${restored} lines with restored text`);
  const sections = sectionsOf(chapters, (chapter) => siteOf(sigla[chapters.indexOf(chapter)]).id).map((section) => ({
    ...section,
    list: true,
    group: SCROLL_SITES.find((site) => site.id === section.id)!.group,
  }));
  writeWork(
    {
      slug: "dead-sea-scrolls",
      title: { bn: "মৃত সাগরের পুঁথি", en: "The Dead Sea Scrolls" },
      originalTitles: [{ text: "מגילות ים המלח", lang: "he", script: "Hebr", label: { bn: "আধুনিক হিব্রুতে নাম", en: "Name in modern Hebrew" } }],
      author: { bn: "নানা লেখক; অনেকগুলো কুমরানের এক ইহুদি সম্প্রদায়ের", en: "Many hands; many of them a Jewish community's at Qumran" },
      date: { bn: "খ্রিস্টপূর্ব তৃতীয় শতক থেকে খ্রিস্টীয় দ্বিতীয় শতক", en: "Third century BCE to second century CE" },
      period: -100,
      about: {
        bn: "১৯৪৭ থেকে ১৯৫৬ সালের মধ্যে মৃত সাগরের পশ্চিম পাড়ে কুমরানের এগারোটা গুহায় পাওয়া প্রায় হাজার খানেক পুঁথি, বেশির ভাগ টুকরো টুকরো; সঙ্গে মাসাদা, ওয়াদি মুরাব্বাআত, নাহাল হেভের আর আশপাশের জায়গার পুঁথি। এর প্রায় এক-চতুর্থাংশ বাইবেলের বই: তানাখের সবচেয়ে পুরোনো পাণ্ডুলিপি, প্রচলিত হিব্রু পাঠের হাজার বছর আগের। বাকিগুলোর মধ্যে আছে এক ইহুদি সম্প্রদায়ের নিজের লেখা (সমাজের নিয়ম, যুদ্ধের পুঁথি, স্তোত্র, বাইবেলের ভাষ্য বা পেশের), হনোক, জুবিলি আর টোবিতের মতো বাইবেলের বাইরের বই, প্রার্থনা, পঞ্জিকা আর চিঠি। বেশির ভাগ হিব্রুতে, কিছু আরামীয়তে। এখানে পাঠ মার্টিন অ্যাবেগের প্রতিলিপি থেকে, প্রতিটা পুঁথি একটা অধ্যায়, প্রতিটা লাইন একটা সারি, টুকরো (বা কলাম) আর লাইনের নম্বরে। সম্পাদকদের পূরণ করা অংশ তৃতীয় বন্ধনীতে, হালকা করে দেখানো; [ ] মানে হারানো অংশ; অক্ষরের ওপরে বিন্দু মানে সম্ভাব্য পাঠ, ছোট বৃত্ত মানে অনিশ্চিত, ° মানে পড়া যায় না এমন অক্ষর। বাইবেলের পুঁথি থেকে তানাখের সেই অধ্যায়ে যাওয়া যায়। অনুবাদ নেই।",
        en: "Some thousand scrolls, most of them in fragments, found between 1947 and 1956 in eleven caves at Qumran on the north-west shore of the Dead Sea, with those from Masada, Wadi Murabbaʿat, Naḥal Ḥever and other sites nearby. About a quarter are books of the Bible: the oldest manuscripts of the Tanakh, a thousand years older than the received Hebrew text. The rest include a Jewish community's own writings (the Community Rule, the War Scroll, hymns, commentaries or pesharim on the Bible), books outside the Bible such as Enoch, Jubilees and Tobit, prayers, calendars and letters, most in Hebrew, some in Aramaic. The text is Martin Abegg's transcription, each scroll a chapter and each of its lines a row, numbered by fragment (or column) and line. What the editors restore is in square brackets, faded; [ ] is a gap; a dot above a letter marks a probable reading, a circlet a possible one, and ° a letter that can't be read. The biblical scrolls link to the Tanakh's chapters. There is no translation.",
      },
      segmentName: { bn: "লাইন", en: "Line" },
      versions: [
        {
          id: "he",
          lang: "he",
          script: "Hebr",
          direction: "rtl",
          label: { bn: "হিব্রু ও আরামীয়", en: "Hebrew and Aramaic" },
          edition: {
            bn: "মার্টিন অ্যাবেগের প্রতিলিপি, ইটিসিবিসির Text-Fabric সংস্করণ ২.০.৫ (ডার্ক রুর্ডা, ক্রিস্টিয়ান কান্টসো ও অন্যরা); কেবল ব্যঞ্জনবর্ণ। চিহ্নগুলো সম্পাদকদের রীতিতে লেখা: সম্ভাব্য অক্ষরে বিন্দু, অনিশ্চিত অক্ষরে ছোট বৃত্ত",
            en: "Martin Abegg's transcriptions, in the ETCBC's Text-Fabric edition 2.0.5 (Dirk Roorda, Christiaan Kantsø and others); consonants only. Its signs are written in the editions' way: a dot above a probable letter, a circlet above a possible one",
          },
          source: "https://github.com/ETCBC/dss",
          license: { bn: "CC BY-NC 4.0", en: "CC BY-NC 4.0" },
          original: true,
        },
      ],
      sections,
    },
    chapters
  );
}

if (ONLY.length === 0) buildTanakh();
if (want("septuagint")) buildSeptuagint();
if (want("samaritan-pentateuch")) buildSamaritan();
if (want("targums")) buildTargums();
if (want("peshitta")) buildPeshitta();
if (want("vulgate")) buildVulgate();
if (want("geez-bible")) buildGeezBible();
if (want("buddhist-sanskrit")) buildBuddhistSanskrit();
if (want("dead-sea-scrolls")) buildDeadSeaScrolls();
linkBack();

/** The Mishnah's six orders and their tractates in the order of printed editions, with their Bengali names. */
const MISHNAH_ORDERS: Array<{ folder: string; group: Bilingual; tractates: Array<[folder: string, bn: string]> }> = [
  {
    folder: "Seder Zeraim",
    group: { bn: "জেরাইম (বীজ)", en: "Zeraim (Seeds)" },
    tractates: [["Berakhot", "বেরাখোত"], ["Peah", "পেয়াহ"], ["Demai", "দেমাই"], ["Kilayim", "কিলায়িম"], ["Sheviit", "শেভিইত"], ["Terumot", "তেরুমোত"], ["Maasrot", "মাসরোত"], ["Maaser Sheni", "মাসের শেনি"], ["Challah", "হাল্লাহ"], ["Orlah", "অরলাহ"], ["Bikkurim", "বিক্কুরিম"]],
  },
  {
    folder: "Seder Moed",
    group: { bn: "মোয়েদ (উৎসব)", en: "Moed (Appointed Times)" },
    tractates: [["Shabbat", "শাব্বাত"], ["Eruvin", "এরুভিন"], ["Pesachim", "পেসাহিম"], ["Shekalim", "শেকালিম"], ["Yoma", "ইয়োমা"], ["Sukkah", "সুক্কাহ"], ["Beitzah", "বেইৎসাহ"], ["Rosh Hashanah", "রোশ হাশানাহ"], ["Ta'anit", "তানিত"], ["Megillah", "মেগিল্লাহ"], ["Moed Katan", "মোয়েদ কাতান"], ["Chagigah", "হাগিগাহ"]],
  },
  {
    folder: "Seder Nashim",
    group: { bn: "নাশিম (নারী)", en: "Nashim (Women)" },
    tractates: [["Yevamot", "ইয়েভামোত"], ["Ketubot", "কেতুবোত"], ["Nedarim", "নেদারিম"], ["Nazir", "নাজির"], ["Sotah", "সোতাহ"], ["Gittin", "গিত্তিন"], ["Kiddushin", "কিদ্দুশিন"]],
  },
  {
    folder: "Seder Nezikin",
    group: { bn: "নেজিকিন (ক্ষতি)", en: "Nezikin (Damages)" },
    tractates: [["Bava Kamma", "বাভা কাম্মা"], ["Bava Metzia", "বাভা মেৎসিয়া"], ["Bava Batra", "বাভা বাত্রা"], ["Sanhedrin", "সানহেদ্রিন"], ["Makkot", "মাক্কোত"], ["Shevuot", "শেভুওত"], ["Eduyot", "এদুয়োত"], ["Avodah Zarah", "আভোদাহ জারাহ"], ["Pirkei Avot", "পিরকেই আভোত"], ["Horayot", "হোরায়োত"]],
  },
  {
    folder: "Seder Kodashim",
    group: { bn: "কোদাশিম (পবিত্র বস্তু)", en: "Kodashim (Holy Things)" },
    tractates: [["Zevachim", "জেভাহিম"], ["Menachot", "মেনাহোত"], ["Chullin", "হুল্লিন"], ["Bekhorot", "বেখোরোত"], ["Arakhin", "আরাখিন"], ["Temurah", "তেমুরাহ"], ["Keritot", "কেরিতোত"], ["Meilah", "মেইলাহ"], ["Tamid", "তামিদ"], ["Middot", "মিদ্দোত"], ["Kinnim", "কিন্নিম"]],
  },
  {
    folder: "Seder Tahorot",
    group: { bn: "তোহোরোত (শুদ্ধতা)", en: "Tahorot (Purities)" },
    tractates: [["Kelim", "কেলিম"], ["Oholot", "ওহোলোত"], ["Negaim", "নেগাইম"], ["Parah", "পারাহ"], ["Tahorot", "তাহোরোত"], ["Mikvaot", "মিকভাওত"], ["Niddah", "নিদ্দাহ"], ["Makhshirin", "মাখশিরিন"], ["Zavim", "জাভিম"], ["Tevul Yom", "তেভুল ইয়োম"], ["Yadayim", "ইয়াদাইম"], ["Oktzin", "উকৎসিন"]],
  },
];

/**
 * The Mishnah, from Sefaria's exports, one folder per tractate with a file per version: its six orders as the
 * contents' headings, the tractates in each in the order of printed editions, with their names in Bengali letters,
 * each chapter's mishnayot as segments, cited as m. Berakhot 1:1. Shown at first: the vocalised Hebrew of the
 * received text (Torat Emet) and Joshua Kulp's English; in the columns' menus, the Kaufmann manuscript (its own
 * numbering of each chapter's units kept as small raised letters, its line-by-line layout run on) and the Vilna
 * edition of 1913. Bikkurim's fourth chapter, a later addition, is in the Kaufmann manuscript and the English only.
 */
function buildMishnah() {
  const dir = path.join(ROOT, "assets", "books", "Jewish Canon", "Mishnah");
  const orders = MISHNAH_ORDERS;
  const publicDomain = { bn: "পাবলিক ডোমেইন", en: "Public domain" };
  const hebrew = (id: string, file: string, label: Bilingual, edition: Bilingual, source: string, hidden = false) => ({
    file: `Hebrew/${file}.json`,
    version: { id, lang: "he", script: "Hebr", direction: "rtl", label, edition, source, license: publicDomain, original: true, ...(hidden ? { hidden } : {}) } as ShastraVersion,
  });
  const sources = [
    hebrew("he", "Torat Emet 357", { bn: "হিব্রু", en: "Hebrew" }, { bn: "প্রচলিত পাঠ, স্বরচিহ্নসহ (তোরাত এমেত)", en: "The received text, vocalised (Torat Emet)" }, "http://www.toratemetfreeware.com/"),
    {
      file: "English/Mishnah Yomit by Dr. Joshua Kulp.json",
      version: {
        id: "en",
        lang: "en",
        script: "Latn",
        direction: "ltr",
        label: { bn: "ইংরেজি (কুল্প)", en: "English (Kulp)" },
        edition: { bn: "জোশুয়া কুল্প, মিশনাহ ইয়োমিত", en: "Joshua Kulp, Mishnah Yomit" },
        source: "http://learn.conservativeyeshiva.org/mishnah/",
        license: { bn: "CC BY", en: "CC BY" },
      } as ShastraVersion,
    },
    hebrew("he-kaufmann", "Mishnah based on the Kaufmann manuscript, edited by Dan Be'eri", { bn: "হিব্রু (কাউফমান পাণ্ডুলিপি)", en: "Hebrew (Kaufmann manuscript)" }, { bn: "কাউফমান পাণ্ডুলিপি (বুদাপেস্ট, A 50), দান বে’এরি সম্পাদিত, স্বরচিহ্নসহ", en: "The Kaufmann manuscript (Budapest, A 50), edited by Dan Be'eri, vocalised" }, "https://archive.org/details/MishnaCorrectedKaufman00WHOLE", true),
    hebrew("he-vilna", "Mishnah, ed. Romm, Vilna 1913", { bn: "হিব্রু (ভিলনা ১৯১৩)", en: "Hebrew (Vilna 1913)" }, { bn: "রম সংস্করণ, ভিলনা, ১৯১৩, স্বরচিহ্ন ছাড়া", en: "The Romm edition, Vilna, 1913, unvocalised" }, "https://www.nli.org.il/he/books/NNL_ALEPH001741739", true),
  ];
  // The Kaufmann manuscript numbers each chapter's units itself (<small>ז</small>) and sets one clause to a line.
  const prepare = (id: string, html: string) =>
    id === "he-kaufmann" ? html.replace(/<small>([^<]*)<\/small>\s*/g, "<sup>$1</sup> ").replace(/\n{2,}/g, "<br>").replace(/\n/g, " ") : html.replace(/\n+/g, " ");

  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  for (const order of orders) {
    for (const [folder, bn] of order.tractates) {
      const id = folder.toLowerCase().replace(/[^a-z]+/g, "-");
      groups[id] = order.group;
      // Each tractate's folder is "Mishnah Berakhot", but Pirkei Avot's is its name alone.
      const home = [`Mishnah ${folder}`, folder].map((name) => path.join(dir, order.folder, name)).find((candidate) => fs.existsSync(candidate))!;
      const texts = sources.map(({ file, version }) => [version.id, readSefaria(path.join(home, file)) as { text: string[][]; heTitle: string }] as const);
      const heTitle = texts[0][1].heTitle;
      const count = Math.max(...texts.map(([, file]) => file.text.length));
      for (let index = 0; index < count; index++) {
        const chapter = index + 1;
        const length = Math.max(...texts.map(([, file]) => file.text[index]?.length ?? 0));
        const segments = Array.from({ length }, (_, at) =>
          Object.fromEntries(texts.map(([version, file]) => [version, sefariaVerse(prepare(version, file.text[index]?.[at] ?? ""))]).filter(([, text]) => text))
        );
        chapters.push({
          ref: [id, String(chapter)],
          label: { bn: `${bn} ${bnDigits(chapter)}`, en: `${folder} ${chapter}` },
          section: { bn, en: folder },
          cite: { bn: `${bn} ${bnDigits(chapter)}:`, en: `m. ${folder} ${chapter}:` },
          heading: { text: heTitle, lang: "he", script: "Hebr" },
          segments,
          numbers: segments.map((_, at) => String(at + 1)),
          kinds: segments.map(() => "paragraph" as const),
        });
      }
    }
  }
  const sections = withOriginals(sectionsOf(chapters, (chapter) => chapter.ref[0]), chapters, (text) => text.replace(/^משנה /, "")).map((section) => ({ ...section, group: groups[section.id] }));
  writeWork(
    {
      slug: "mishnah",
      title: { bn: "মিশনাহ", en: "The Mishnah" },
      originalTitles: [{ text: "משנה", lang: "he", script: "Hebr", label: { bn: "হিব্রু", en: "Hebrew" } }],
      author: { bn: "তান্নাইম, ইহুদি জ্ঞানীরা; ঐতিহ্য অনুসারে সংকলক রাব্বি ইয়েহুদাহ হা-নাসি", en: "The Tannaim, the Jewish sages; compiled, by tradition, by Rabbi Judah the Prince" },
      date: { bn: "আনুমানিক ২০০ খ্রিস্টাব্দে সংকলিত", en: "Compiled ca. 200 CE" },
      period: 200,
      about: {
        bn: "মুখে মুখে চলে আসা তোরাহর প্রথম লিখিত সংকলন। ইহুদি আইন আর রীতি নিয়ে আলোচনা, ছয় খণ্ডে (সেদের), তেষট্টিটা বইয়ে (মাসেখেত): চাষবাস আর উৎসব থেকে বিয়ে, দেওয়ানি ও ফৌজদারি আইন, মন্দিরের উপাসনা আর শুদ্ধতা পর্যন্ত। এর পিরকেই আভোত বইটা নীতির উপদেশ। তালমুদ এই মিশনাহরই ব্যাখ্যা। পাঠ প্রচলিত স্বরচিহ্নসহ হিব্রু (তোরাত এমেত), পাশে জোশুয়া কুল্পের ইংরেজি। কলামের মেনুতে কাউফমান পাণ্ডুলিপি আর ভিলনার ১৯১৩ সালের সংস্করণও আছে। রেফারেন্স এভাবে: m. বেরাখোত ১:১।",
        en: "The first written collection of the Oral Torah: discussions of Jewish law and practice, in six orders (sedarim) of sixty-three tractates (masekhtot), from agriculture and festivals to marriage, civil and criminal law, the Temple's service and purity; Pirkei Avot is its tractate of ethical sayings. The Talmud is its commentary. The text is the received vocalised Hebrew (Torat Emet), beside Joshua Kulp's English; the columns' menus offer the Kaufmann manuscript and the Vilna edition of 1913. Cited as m. Berakhot 1:1.",
      },
      segmentName: { bn: "মিশনাহ", en: "Mishnah" },
      versions: sources.map(({ version }) => version),
      sections,
    },
    chapters
  );
}

if (ONLY.length === 0) buildMishnah();

/**
 * The Talmuds' sources, Sefaria's exports, one folder per tractate with a file per version. Not in the repository
 * (about 200 MB): without them a full build keeps the Talmuds already built, rather than dropping them.
 */
const TALMUD = path.join(ROOT, "assets", "books", "Jewish Canon", "Talmud");

/** The two Talmuds on a shelf of their own in the library, as the Vedas are on theirs. */
const TALMUD_SHELF: ShastraShelf = { id: "talmud", title: { bn: "তালমুদ", en: "The Talmud" }, order: 2 };

/** Hebrew numerals, for a perek's number (א, ב … יא, טו, טז). */
function hebrewNumeral(n: number): string {
  const tens = ["", "י", "כ", "ל"][Math.floor(n / 10)] ?? "";
  const units = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"][n % 10];
  // Fifteen and sixteen are written ט״ו, ט״ז, not as the letters of the divine name.
  return n % 100 === 15 ? "טו" : n % 100 === 16 ? "טז" : tens + units;
}

/**
 * Where each perek of a Bavli tractate begins, as an index into its segments in order, with its name. A perek ends
 * with a line naming it, הדרן עלך (or עליך) and the perek's name (We shall return to you, Me'eimatai); the next
 * begins after it. Where those lines are fewer than the Mishnah has chapters, the missing perakim are found where
 * their first mishnah opens a segment (מתני׳), its first three words matched, spelt with or without their vowel
 * letters (הטמאה, הטומאה), away from the starts already known. A perek with no closing line is named by its first
 * words. All 37 tractates come out with the Mishnah's number of chapters.
 */
function bavliPerakim(segments: string[], mishnah: string[][]): Array<{ at: number; name: string }> {
  const plain = (html: string) =>
    html
      .replace(/<[^>]+>/g, " ")
      .replace(/[\u0591-\u05C7\u200B-\u200F\u2060]/g, "")
      .replace(/[^\u05D0-\u05EA\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const closing: Array<{ end: number; name: string }> = [];
  segments.forEach((segment, at) => {
    const found = segment.match(/הדרן עלי?ך ([^.:<,]*)/);
    if (found) closing.push({ end: at, name: found[1].replace(/\s*וסליקא.*$/, "").trim() });
  });
  const starts = [0, ...closing.map((each) => each.end + 1).filter((at) => at < segments.length)];
  if (starts.length < mishnah.length) {
    const bare = (word = "") => word.replace(/(?!^)[וי]/g, "");
    for (const chapter of mishnah) {
      const want = plain(chapter[0] ?? "").split(" ").slice(0, 3);
      const at = segments.findIndex((segment, index) => {
        const text = plain(segment);
        if (!/^מתני/.test(text) || starts.some((start) => Math.abs(start - index) <= 3)) return false;
        return text.replace(/^מתני\S*\s*/, "").split(" ").slice(0, 3).every((word, x) => bare(word) === bare(want[x]));
      });
      if (at >= 0) starts.push(at);
    }
    starts.sort((a, b) => a - b);
  }
  return starts.map((at, index) => {
    const end = starts[index + 1] ?? segments.length;
    const named = closing.find((each) => each.end >= at && each.end < end);
    return { at, name: named?.name ?? plain(segments[at]).replace(/^מתני\S*\s*/, "").split(" ").slice(0, 2).join(" ") };
  });
}

/**
 * A Yerushalmi halakhah's name: the first words of the mishnah it opens with (משנה: מגילה נקראת באחד עשר…), without
 * vowels, up to the first pause and at most four.
 */
function talmudName(html: string): string {
  const text = html
    .replace(/<[^>]+>/g, " ")
    // Vowels and accents, and the joiners some words hide (מְבָ\u200dרְכִין).
    .replace(/[\u0591-\u05C7\u200B-\u200F\u2060]/g, "")
    .replace(/^\s*משנה\s*:?\s*/, "")
    .split(/[.,:;?!]/)[0];
  // An abbreviation's marks stay, as gershayim and geresh (ר״ש), rather than parting the word.
  return text
    .replace(/(?<=[\u05D0-\u05EA])"(?=[\u05D0-\u05EA])/g, "\u05F4")
    .replace(/(?<=[\u05D0-\u05EA])'/g, "\u05F3")
    .replace(/[^\u05D0-\u05EA\u05F3\u05F4\s]/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .join(" ");
}

/** A Talmud segment as the reader shows it: Sefaria's markup, less its empty page anchors (Vilna Pages). */
const talmudSegment = (html: string) => sefariaVerse(html.replace(/<i data-overlay="[^"]*" data-value="[^"]*"><\/i>/g, "").replace(/\n+/g, " "));

/** The Mishnah's tractates, by order, as the Talmuds take them up: the folder, the id and the Bengali name. */
const talmudTractates = (have: (order: string, folder: string) => boolean) =>
  MISHNAH_ORDERS.map((order) => ({
    ...order,
    tractates: order.tractates
      .map(([name, bn]) => ({ folder: name.replace(/'/g, ""), bn, id: name.replace(/'/g, "").toLowerCase().replace(/[^a-z]+/g, "-") }))
      .filter((tractate) => have(order.folder, tractate.folder)),
  })).filter((order) => order.tractates.length);

const talmudVersion = (id: string, file: string, lang: "arc" | "en", label: Bilingual, edition: Bilingual, source: string, license: Bilingual, hidden = false) => ({
  file,
  version: {
    id,
    lang,
    script: lang === "en" ? "Latn" : "Hebr",
    direction: lang === "en" ? "ltr" : "rtl",
    label,
    edition,
    source,
    license,
    ...(lang === "en" ? {} : { original: true }),
    ...(hidden ? { hidden } : {}),
  } as ShastraVersion,
});

/**
 * The Babylonian Talmud (Bavli), its 37 tractates with Gemara in the Mishnah's order, under the six orders: a page
 * per daf (folio), its two sides' segments as rows, cited b. Berakhot 2a:5, under its perakim (`bavliPerakim`): a
 * title row where each begins, the perek a page begins in as its level, and the dafs grouped by perek in the
 * contents. Shown at first: the William Davidson
 * edition's vocalised Aramaic and Hebrew beside its English (Rabbi Adin Even-Israel Steinsaltz's, the literal
 * translation in bold, his explanation in plain type); in the menus, the same text unvocalised and Hebrew
 * Wikisource's. All are Sefaria's, segmented alike. Translations: the English only.
 */
function buildBavli() {
  const dir = path.join(TALMUD, "Bavli");
  const davidson = { bn: "© কোরেন পাবলিশার্স; CC BY-NC", en: "© Koren Publishers; CC BY-NC" };
  const koren = "https://korenpub.com/collections/the-noe-edition-koren-talmud-bavli-1";
  const sources = [
    talmudVersion("arc", "Hebrew/William Davidson Edition - Vocalized Aramaic.json", "arc", { bn: "আরামীয়", en: "Aramaic" }, { bn: "উইলিয়াম ডেভিডসন সংস্করণ (কোরেন নোয়ে তালমুদ), স্বরচিহ্নসহ; মিশনাহ অংশ হিব্রু", en: "The William Davidson edition (Koren Noé Talmud), vocalised; the Mishnah in it is Hebrew" }, koren, davidson),
    talmudVersion("en", "English/William Davidson Edition - English.json", "en", { bn: "ইংরেজি (স্টাইনসাল্ৎস)", en: "English (Steinsaltz)" }, { bn: "উইলিয়াম ডেভিডসন সংস্করণ, রাব্বি আদিন ইভেন-ইসরায়েল স্টাইনসাল্ৎসের অনুবাদ: আক্ষরিক অনুবাদ মোটা হরফে, ব্যাখ্যা সাধারণ হরফে", en: "The William Davidson edition, Rabbi Adin Even-Israel Steinsaltz's translation: the literal translation in bold, his explanation in plain type" }, koren, davidson),
    talmudVersion("arc-plain", "Hebrew/William Davidson Edition - Aramaic.json", "arc", { bn: "আরামীয় (স্বরচিহ্ন ছাড়া)", en: "Aramaic (unvocalised)" }, { bn: "উইলিয়াম ডেভিডসন সংস্করণ, স্বরচিহ্ন ছাড়া", en: "The William Davidson edition, unvocalised" }, koren, davidson, true),
    talmudVersion("arc-wiki", "Hebrew/Wikisource Talmud Bavli.json", "arc", { bn: "আরামীয় (উইকিসংকলন)", en: "Aramaic (Wikisource)" }, { bn: "হিব্রু উইকিসংকলনের পাঠ, যতিচিহ্নসহ", en: "Hebrew Wikisource's text, punctuated" }, "https://he.wikisource.org/wiki/תלמוד_בבלי", { bn: "CC BY-SA", en: "CC BY-SA" }, true),
  ];
  const orders = talmudTractates((order, folder) => fs.existsSync(path.join(dir, order, folder, sources[0].file)));
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  const perakimOf: Record<string, NonNullable<ShastraSection["parts"]>> = {};
  for (const order of orders) {
    for (const { folder, bn, id } of order.tractates) {
      groups[id] = order.group;
      const texts = sources.map(({ file, version }) => [version.id, readSefaria(path.join(dir, order.folder, folder, file)) as { text: string[][]; heTitle: string }] as const);
      const heTitle = texts[0][1].heTitle;
      // The text's sides (amudim) in order, 2a at index 2: a daf is two of them.
      const sides = Math.max(...texts.map(([, file]) => file.text.length));
      // Its perakim, found in the unvocalised text, each segment placed by its side and line.
      const unvocalised = texts.find(([version]) => version === "arc-plain")![1].text;
      const placed: Array<[side: number, line: number]> = [];
      unvocalised.forEach((lines, side) => lines.forEach((_, line) => placed.push([side, line])));
      const mishnahFile = [folder, MISHNAH_ORDERS.flatMap((each) => each.tractates).find(([name]) => name.replace(/'/g, "") === folder)![0]]
        .map((name) => path.join(ROOT, "assets", "books", "Jewish Canon", "Mishnah", order.folder, `Mishnah ${name}`, "Hebrew", "Torat Emet 357.json"))
        .find((file) => fs.existsSync(file))!;
      const perakim = bavliPerakim(
        placed.map(([side, line]) => unvocalised[side][line] ?? ""),
        (readSefaria(mishnahFile) as { text: string[][] }).text
      ).map((perek, index) => {
        const [side, line] = placed[perek.at];
        const name = `\u2068${perek.name}\u2069`;
        return {
          side,
          line,
          heading: `פרק ${hebrewNumeral(index + 1)} · ${perek.name}`,
          title: { bn: `পেরেক ${bnDigits(index + 1)} · ${name}`, en: `Perek ${index + 1} · ${name}` },
        };
      });
      const perekAt = (side: number, line: number) => perakim.filter((perek) => perek.side < side || (perek.side === side && perek.line <= line)).at(-1) ?? perakim[0];
      const parts: NonNullable<ShastraSection["parts"]> = [];
      for (let daf = 1; 2 * daf - 2 < sides; daf++) {
        const segments: ShastraSegment[] = [];
        const numbers: Array<string | null> = [];
        const kinds: SegmentKind[] = [];
        let first: (typeof perakim)[number] | null = null;
        for (const [offset, side] of [[0, "a"], [1, "b"]] as const) {
          const at = 2 * daf - 2 + offset;
          const length = Math.max(...texts.map(([, file]) => file.text[at]?.length ?? 0));
          for (let line = 0; line < length; line++) {
            const segment = Object.fromEntries(texts.map(([version, file]) => [version, talmudSegment(file.text[at]?.[line] ?? "")]).filter(([, text]) => text));
            if (!Object.keys(segment).length) continue;
            // Where a perek begins, its title stands over its first row, set apart as a closing title is.
            const opening = perakim.find((perek) => perek.side === at && perek.line === line);
            if (opening) {
              segments.push(Object.fromEntries(sources.map(({ version }) => [version.id, version.lang === "en" ? opening.title.en.replace(/[\u2068\u2069]/g, "") : opening.heading])));
              numbers.push(null);
              kinds.push("closing");
              parts.push({ title: opening.title, from: daf, ...(segments.length > 1 ? { row: `${daf}${side}:${line + 1}` } : {}) });
            }
            first ??= perekAt(at, line);
            segments.push(segment);
            numbers.push(`${daf}${side}:${line + 1}`);
            kinds.push("paragraph");
          }
        }
        if (!numbers.some(Boolean)) continue;
        chapters.push({
          ref: [id, String(daf)],
          label: { bn: `${bn} ${bnDigits(daf)}`, en: `${folder} ${daf}` },
          section: { bn, en: folder },
          // The number (2a:5) follows the space.
          cite: { bn: `${bn} `, en: `b. ${folder} ` },
          heading: { text: heTitle, lang: "arc", script: "Hebr" },
          segments,
          numbers,
          kinds,
          // The perek the page begins in, for its breadcrumb and the jump bar.
          ...(first ? { levels: [first.title] } : {}),
        });
      }
      perakimOf[id] = parts;
    }
  }
  const sections = withOriginals(sectionsOf(chapters, (chapter) => chapter.ref[0]), chapters).map((section) => ({ ...section, group: groups[section.id], parts: perakimOf[section.id] }));
  writeWork(
    {
      slug: "bavli",
      title: { bn: "ব্যাবিলনীয় তালমুদ (বাভলি)", en: "The Babylonian Talmud (Bavli)" },
      originalTitles: [{ text: "תלמוד בבלי", lang: "arc", script: "Hebr", label: { bn: "আরামীয়", en: "Aramaic" } }],
      author: { bn: "আমোরাইম, ব্যাবিলোনিয়ার ইহুদি জ্ঞানীরা; ঐতিহ্য অনুসারে সংকলক রাভ আশি আর রাভিনা", en: "The Amoraim, the sages of Babylonia; compiled, by tradition, by Rav Ashi and Ravina" },
      date: { bn: "আনুমানিক খ্রিস্টীয় পঞ্চম থেকে ষষ্ঠ শতকে সম্পাদিত", en: "Redacted ca. 5th–6th century CE" },
      period: 500,
      about: {
        bn: "মিশনাহর ওপর ব্যাবিলোনিয়ার ইহুদি পণ্ডিতদের আলোচনা (গেমারা), মিশনাহর সঙ্গেই। ইহুদি আইন, নীতি, কাহিনি আর বাইবেলের ব্যাখ্যার সবচেয়ে বড় বই, আরামীয় আর হিব্রু ভাষায়। মিশনাহর ছয় খণ্ডের যে সাঁইত্রিশটা বইয়ে গেমারা আছে, সেগুলো এখানে। প্রতিটা পাতা এক দাফ, মানে একটা পাতার দুই পিঠ। রেফারেন্স এভাবে: b. বেরাখোত ২a:৫। পাঠ উইলিয়াম ডেভিডসন সংস্করণের, স্বরচিহ্নসহ। পাশে রাব্বি আদিন স্টাইনসাল্ৎসের ইংরেজি: হুবহু অনুবাদ মোটা হরফে, বাকিটা ব্যাখ্যা। কলামের মেনুতে স্বরচিহ্ন ছাড়া পাঠ আর হিব্রু উইকিসংকলনের পাঠও আছে।",
        en: "The discussion of the Mishnah by the sages of Babylonia (the Gemara), with the Mishnah itself: the central work of Jewish law, ethics, lore and scriptural interpretation, in Aramaic and Hebrew. Here are the thirty-seven tractates of the Mishnah's six orders that have Gemara, a page to each daf (folio, two sides), cited as b. Berakhot 2a:5. The text is the William Davidson edition's, vocalised, beside Rabbi Adin Steinsaltz's English (the literal translation in bold, his explanation in plain type); the columns' menus offer the same text unvocalised and Hebrew Wikisource's.",
      },
      segmentName: { bn: "অংশ", en: "Segment" },
      versions: sources.map(({ version }) => version),
      sections,
      shelf: [TALMUD_SHELF],
    },
    chapters
  );
}

/**
 * The Jerusalem Talmud (Yerushalmi), its 39 tractates under the orders it covers (Zeraim, Moed, Nashim, Nezikin, and
 * Niddah in part): a page per chapter (perek), its halakhot's segments as rows, cited y. Berakhot 1:1:3. Each perek
 * and halakhah is named by its mishnah's first words (`talmudName`): the perakim in the contents and under each
 * page's title, the halakhot in a title row where each begins. Shown at first:
 * Heinrich Guggenheimer's edition beside his English, its notes after each segment; in the menus, the Venice
 * printing (1523) and Mechon-Mamre's text. All are Sefaria's, segmented alike. Translations: the English only.
 */
function buildYerushalmi() {
  const dir = path.join(TALMUD, "Yerushalmi");
  const guggenheimer = "https://www.nli.org.il/he/books/NNL_ALEPH001901012/NLI";
  const unstated = { bn: "লাইসেন্সের উল্লেখ নেই", en: "Licence not stated" };
  const sources = [
    talmudVersion("arc", "Hebrew/The Jerusalem Talmud, edition by Heinrich W. Guggenheimer. Berlin, De Gruyter, 1999-2015.json", "arc", { bn: "আরামীয়", en: "Aramaic" }, { bn: "হাইনরিখ ভি. গুগেনহাইমারের সংস্করণ (দে গ্রুইটার, ১৯৯৯–২০১৫), স্বরচিহ্নসহ; মিশনাহ অংশ হিব্রু", en: "Heinrich W. Guggenheimer's edition (De Gruyter, 1999–2015), vocalised; the Mishnah in it is Hebrew" }, guggenheimer, { bn: "CC BY", en: "CC BY" }),
    talmudVersion("en", "English/The Jerusalem Talmud, translation and commentary by Heinrich W. Guggenheimer. Berlin, De Gruyter, 1999-2015.json", "en", { bn: "ইংরেজি (গুগেনহাইমার)", en: "English (Guggenheimer)" }, { bn: "হাইনরিখ ভি. গুগেনহাইমারের অনুবাদ আর ভাষ্য (দে গ্রুইটার, ১৯৯৯–২০১৫), টীকা প্রতিটি অংশের শেষে", en: "Heinrich W. Guggenheimer's translation and commentary (De Gruyter, 1999–2015), the notes after each segment" }, guggenheimer, { bn: "CC BY", en: "CC BY" }),
    talmudVersion("arc-venice", "Hebrew/Venice Edition.json", "arc", { bn: "আরামীয় (ভেনিস ১৫২৩)", en: "Aramaic (Venice 1523)" }, { bn: "দানিয়েল বোমবের্গের ভেনিস সংস্করণ, ১৫২৩, প্রথম ছাপা পাঠ", en: "Daniel Bomberg's Venice edition, 1523, the first printed text" }, "https://www.nli.org.il/en/books/NNL_ALEPH001936038/NLI", unstated, true),
    talmudVersion("arc-mm", "Hebrew/Mechon-Mamre.json", "arc", { bn: "আরামীয় (মেখোন মামরে)", en: "Aramaic (Mechon-Mamre)" }, { bn: "মেখোন মামরের পাঠ", en: "Mechon-Mamre's text" }, "https://www.mechon-mamre.org/b/r/r0.htm", unstated, true),
  ];
  const home = (order: string, folder: string) => path.join(dir, order, `Jerusalem Talmud ${folder}`);
  const orders = talmudTractates((order, folder) => fs.existsSync(path.join(home(order, folder), sources[0].file)));
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  const tractateNames: Record<string, string> = {};
  for (const order of orders) {
    for (const { folder, bn, id } of order.tractates) {
      groups[id] = order.group;
      const texts = sources.map(({ file, version }) => [version.id, fs.existsSync(path.join(home(order.folder, folder), file)) ? (readSefaria(path.join(home(order.folder, folder), file)) as { text: string[][][]; heTitle: string }) : { text: [], heTitle: "" }] as const);
      const heTitle = texts[0][1].heTitle;
      tractateNames[id] = heTitle.replace(/^תלמוד ירושלמי /, "");
      const count = Math.max(...texts.map(([, file]) => file.text.length));
      for (let index = 0; index < count; index++) {
        const chapter = index + 1;
        const segments: ShastraSegment[] = [];
        const numbers: Array<string | null> = [];
        const kinds: SegmentKind[] = [];
        // The perek's name, as perakim are named: the first two words of its first mishnah (מגילה נקראת).
        let perek = "";
        const halakhot = Math.max(...texts.map(([, file]) => file.text[index]?.length ?? 0));
        for (let halakhah = 0; halakhah < halakhot; halakhah++) {
          const length = Math.max(...texts.map(([, file]) => file.text[index]?.[halakhah]?.length ?? 0));
          let titled = false;
          for (let line = 0; line < length; line++) {
            const segment = Object.fromEntries(texts.map(([version, file]) => [version, talmudSegment(file.text[index]?.[halakhah]?.[line] ?? "")]).filter(([, text]) => text));
            if (!Object.keys(segment).length) continue;
            // Each halakhah opens with its mishnah (משנה: מגילה נקראת…), and is named by it, as a perek is: its
            // first words, up to the first pause and at most four, since a chapter's halakhot can share their first
            // two (אין בין). Its title stands over its first row, set apart as a closing title is.
            if (!titled) {
              titled = true;
              // From the first edition that has it: Guggenheimer's lacks Niddah 4:2–7, which Venice's has.
              const name = talmudName(texts.map(([, file]) => file.text[index]?.[halakhah]?.[0] ?? "").find((text) => text.trim()) ?? "");
              perek ||= name.split(" ").slice(0, 2).join(" ");
              segments.push(Object.fromEntries(sources.map(({ version }) => [version.id, version.lang === "en" ? `Halakhah ${halakhah + 1}${name ? ` · ${name}` : ""}` : `הלכה ${hebrewNumeral(halakhah + 1)}${name ? ` · ${name}` : ""}`])));
              numbers.push(null);
              kinds.push("closing");
            }
            segments.push(segment);
            numbers.push(`${halakhah + 1}:${line + 1}`);
            kinds.push("paragraph");
          }
        }
        if (!numbers.some(Boolean)) continue;
        chapters.push({
          ref: [id, String(chapter)],
          label: { bn: `${bn} ${bnDigits(chapter)}`, en: `${folder} ${chapter}` },
          section: { bn, en: folder },
          cite: { bn: `${bn} ${bnDigits(chapter)}:`, en: `y. ${folder} ${chapter}:` },
          // Under the page's title, the perek's name, as the Analects' 學而.
          heading: { text: perek || tractateNames[id], lang: "arc", script: "Hebr" },
          segments,
          numbers,
          kinds,
        });
      }
    }
  }
  // Each tractate listed by its perakim's names (מגילה נקראת), under its own Hebrew name.
  const sections = sectionsOf(chapters, (chapter) => chapter.ref[0]).map((section) => ({
    ...section,
    group: groups[section.id],
    original: { text: tractateNames[section.id], lang: "arc", script: "Hebr" },
    list: true,
    chapters: section.chapters.map((ref) => {
      const heading = chapters.find((chapter) => chapter.ref.join("/") === ref.ref.join("/"))!.heading!;
      return { ...ref, original: { text: heading.text, lang: "arc", script: "Hebr" } };
    }),
  }));
  writeWork(
    {
      slug: "yerushalmi",
      title: { bn: "জেরুজালেম তালমুদ (ইয়েরুশালমি)", en: "The Jerusalem Talmud (Yerushalmi)" },
      originalTitles: [{ text: "תלמוד ירושלמי", lang: "arc", script: "Hebr", label: { bn: "আরামীয়", en: "Aramaic" } }],
      author: { bn: "আমোরাইম, ইসরায়েল-ভূমির ইহুদি জ্ঞানীরা, তিবেরিয়াস, সেপফোরিস আর কাইসারিয়ার বিদ্যাপীঠে", en: "The Amoraim, the sages of the Land of Israel, in the academies of Tiberias, Sepphoris and Caesarea" },
      date: { bn: "আনুমানিক খ্রিস্টীয় চতুর্থ শতকের শেষে সংকলিত", en: "Compiled ca. the late 4th century CE" },
      period: 400,
      about: {
        bn: "মিশনাহর ওপর ইসরায়েল দেশের ইহুদি পণ্ডিতদের আলোচনা, মিশনাহর সঙ্গেই, পশ্চিম আরামীয় আর হিব্রু ভাষায়। ব্যাবিলনীয় তালমুদের চেয়ে পুরোনো আর ছোট। চাষবাসের নিয়ম (জেরাইম) এতে পুরোটা আছে, যা ব্যাবিলনীয় তালমুদে নেই। কোদাশিম আর তোহোরোত নেই, শুধু নিদ্দাহর কিছুটা। প্রতিটা পাতা এক অধ্যায়, সারিগুলো হালাখাহ আর তার অংশ ধরে। রেফারেন্স এভাবে: y. বেরাখোত ১:১:৩। পাঠ হাইনরিখ গুগেনহাইমারের সংস্করণ, পাশে তাঁর ইংরেজি, টীকাসহ। কলামের মেনুতে ভেনিসের ১৫২৩ সালের সংস্করণ আর মেখোন মামরের পাঠও আছে।",
        en: "The discussion of the Mishnah by the sages of the Land of Israel, with the Mishnah itself, in Western Aramaic and Hebrew; older and terser than the Babylonian Talmud. It covers the agricultural laws (Zeraim) in full, as the Bavli does not, and lacks Kodashim and Tahorot but for part of Niddah. A page to each chapter, its rows by halakhah and segment, cited as y. Berakhot 1:1:3. The text is Heinrich Guggenheimer's edition beside his English, with his notes; the columns' menus offer the Venice edition of 1523 and Mechon-Mamre's text.",
      },
      segmentName: { bn: "অংশ", en: "Segment" },
      versions: sources.map(({ version }) => version),
      sections,
      shelf: [TALMUD_SHELF],
    },
    chapters
  );
}

if (want("bavli") && fs.existsSync(TALMUD)) buildBavli();
if (want("yerushalmi") && fs.existsSync(TALMUD)) buildYerushalmi();

/**
 * Maimonides' Mishneh Torah, from Sefaria's exports, one folder per set of laws (hilkhot) with a file per version:
 * its introduction and fourteen books as the contents' headings, in Maimonides' order, each set of laws a section
 * with its Bengali name and its Hebrew, each chapter's laws (halakhot) as segments, cited as MT Blessings 1:1. Shown
 * at first: the vocalised Hebrew of Torat Emet, which numbers the laws as Touger's English does, beside that
 * English with its notes; where Torat Emet lacks a set of laws, Wikisource's Hebrew. In the columns' menus:
 * Wikisource's Hebrew, Sefaria's community translation, Hyamson's (the first two books) and Birnbaum's selections.
 * The lists of commandments in the introduction, without chapters, are one chapter each.
 */
function buildMishnehTorah() {
  const dir = path.join(ROOT, "assets", "books", "Jewish Canon", "Halakhah", "Mishneh Torah");
  const books: Array<{ folder: string; group: Bilingual; units: Array<[folder: string, bn: string]> }> = [
    {
      folder: "Introduction",
      group: { bn: "ভূমিকা", en: "Introduction" },
      units: [["Transmission of the Oral Law", "মৌখিক তোরাহর পরম্পরা"], ["Positive Mitzvot", "করণীয় আদেশ"], ["Negative Mitzvot", "নিষেধাজ্ঞা"], ["Overview of Mishneh Torah Contents", "গ্রন্থের সূচি"]],
    },
    {
      folder: "Sefer Madda",
      group: { bn: "মাদ্দা (জ্ঞান)", en: "Madda (Knowledge)" },
      units: [["Foundations of the Torah", "তোরাহর ভিত্তি"], ["Human Dispositions", "মানুষের স্বভাব"], ["Torah Study", "তোরাহ অধ্যয়ন"], ["Foreign Worship and Customs of the Nations", "পরদেবতার উপাসনা ও অন্য জাতির রীতি"], ["Repentance", "অনুতাপ"]],
    },
    {
      folder: "Sefer Ahavah",
      group: { bn: "আহাভাহ (প্রেম)", en: "Ahavah (Love)" },
      units: [["Reading the Shema", "শেমা পাঠ"], ["Prayer and the Priestly Blessing", "প্রার্থনা ও যাজকের আশীর্বাদ"], ["Tefillin, Mezuzah and the Torah Scroll", "তেফিলিন, মেজুজাহ ও তোরাহর পুঁথি"], ["Fringes", "ৎসিৎসিত (ঝালর)"], ["Blessings", "আশীর্বচন"], ["Circumcision", "খতনা"], ["The Order of Prayer", "প্রার্থনার ক্রম"]],
    },
    {
      folder: "Sefer Zemanim",
      group: { bn: "জেমানিম (সময়)", en: "Zemanim (Times)" },
      units: [["Sabbath", "শাব্বাত"], ["Eruvin", "এরুভ"], ["Rest on the Tenth of Tishrei", "তিশরির দশম দিনের বিশ্রাম"], ["Rest on a Holiday", "উৎসবের দিনের বিশ্রাম"], ["Leavened and Unleavened Bread", "খামির ও খামিরহীন রুটি"], ["Shofar, Sukkah and Lulav", "শোফার, সুক্কাহ ও লুলাভ"], ["Sheqel Dues", "শেকেল কর"], ["Sanctification of the New Month", "নতুন মাসের ঘোষণা"], ["Fasts", "উপবাস"], ["Scroll of Esther and Hanukkah", "এস্তেরের পুঁথি ও হানুক্কাহ"]],
    },
    {
      folder: "Sefer Nashim",
      group: { bn: "নাশিম (নারী)", en: "Nashim (Women)" },
      units: [["Marriage", "বিবাহ"], ["Divorce", "বিবাহবিচ্ছেদ"], ["Levirate Marriage and Release", "দেবরবিবাহ ও মুক্তি"], ["Virgin Maiden", "কুমারী কন্যা"], ["Woman Suspected of Infidelity", "ব্যভিচারে সন্দেহভাজন স্ত্রী"]],
    },
    {
      folder: "Sefer Kedushah",
      group: { bn: "কেদুশাহ (পবিত্রতা)", en: "Kedushah (Holiness)" },
      units: [["Forbidden Intercourse", "নিষিদ্ধ সম্পর্ক"], ["Forbidden Foods", "নিষিদ্ধ খাদ্য"], ["Ritual Slaughter", "পশুবধের বিধি"]],
    },
    {
      folder: "Sefer Haflaah",
      group: { bn: "হাফলাআহ (শপথ ও মানত)", en: "Haflaah (Oaths and Vows)" },
      units: [["Oaths", "শপথ"], ["Vows", "মানত"], ["Nazariteship", "নাজিরব্রত"], ["Appraisals and Devoted Property", "মূল্যনির্ধারণ ও উৎসর্গিত সম্পত্তি"]],
    },
    {
      folder: "Sefer Zeraim",
      group: { bn: "জেরাইম (বীজ)", en: "Zeraim (Seeds)" },
      units: [["Diverse Species", "মিশ্র প্রজাতি"], ["Gifts to the Poor", "দরিদ্রের প্রাপ্য"], ["Heave Offerings", "তেরুমাহ (উত্তোলিত অর্ঘ্য)"], ["Tithes", "দশমাংশ"], ["Second Tithes and Fourth Year's Fruit", "দ্বিতীয় দশমাংশ ও চতুর্থ বছরের ফল"], ["First Fruits and other Gifts to Priests Outside the Sanctuary", "প্রথম ফল ও মন্দিরের বাইরে যাজকদের অন্যান্য প্রাপ্য"], ["Sabbatical Year and the Jubilee", "বিশ্রামবর্ষ ও জুবিলি"]],
    },
    {
      folder: "Sefer Avodah",
      group: { bn: "আভোদাহ (উপাসনা)", en: "Avodah (Service)" },
      units: [["The Chosen Temple", "নির্বাচিত মন্দির"], ["Vessels of the Sanctuary and Those Who Serve Therein", "মন্দিরের পাত্র ও সেবকেরা"], ["Admission into the Sanctuary", "মন্দিরে প্রবেশ"], ["Things Forbidden on the Altar", "বেদিতে নিষিদ্ধ বস্তু"], ["Sacrificial Procedure", "বলিদানের পদ্ধতি"], ["Daily Offerings and Additional Offerings", "নিত্য ও অতিরিক্ত বলি"], ["Sacrifices Rendered Unfit", "অযোগ্য বলি"], ["Service on the Day of Atonement", "প্রায়শ্চিত্ত দিবসের উপাসনা"], ["Trespass", "পবিত্র বস্তুর অপব্যবহার"]],
    },
    {
      folder: "Sefer Korbanot",
      group: { bn: "কোরবানোত (বলি)", en: "Korbanot (Offerings)" },
      units: [["Paschal Offering", "নিস্তারপর্বের বলি"], ["Festival Offering", "উৎসবের বলি"], ["Firstlings", "প্রথমজাত"], ["Offerings for Unintentional Transgressions", "অনিচ্ছাকৃত পাপের বলি"], ["Offerings for Those with Incomplete Atonement", "অসম্পূর্ণ প্রায়শ্চিত্তের বলি"], ["Substitution", "বিনিময়"]],
    },
    {
      folder: "Sefer Taharah",
      group: { bn: "তাহারাহ (শুদ্ধতা)", en: "Taharah (Purity)" },
      units: [["Defilement by a Corpse", "শবজনিত অশুচিতা"], ["Red Heifer", "লাল গাভি"], ["Defilement by Leprosy", "কুষ্ঠজনিত অশুচিতা"], ["Those Who Defile Bed or Seat", "শয্যা ও আসন অশুচিকারী"], ["Other Sources of Defilement", "অশুচিতার অন্যান্য উৎস"], ["Defilement of Foods", "খাদ্যের অশুচিতা"], ["Vessels", "পাত্র"], ["Immersion Pools", "মিকভেহ (স্নানকুণ্ড)"]],
    },
    {
      folder: "Sefer Nezikim",
      group: { bn: "নেজিকিম (ক্ষতি)", en: "Nezikim (Damages)" },
      units: [["Damages to Property", "সম্পত্তির ক্ষতি"], ["Theft", "চুরি"], ["Robbery and Lost Property", "ডাকাতি ও হারানো সম্পত্তি"], ["One Who Injures a Person or Property", "আঘাত ও ক্ষতিসাধন"], ["Murderer and the Preservation of Life", "হত্যাকারী ও প্রাণরক্ষা"]],
    },
    {
      folder: "Sefer Kinyan",
      group: { bn: "কিনইয়ান (অর্জন)", en: "Kinyan (Acquisition)" },
      units: [["Sales", "বিক্রয়"], ["Ownerless Property and Gifts", "মালিকহীন সম্পত্তি ও দান"], ["Neighbors", "প্রতিবেশী"], ["Agents and Partners", "প্রতিনিধি ও অংশীদার"], ["Slaves", "দাস"]],
    },
    {
      folder: "Sefer Mishpatim",
      group: { bn: "মিশপাতিম (বিচার)", en: "Mishpatim (Judgments)" },
      units: [["Hiring", "ভাড়া ও নিয়োগ"], ["Borrowing and Deposit", "ধার ও আমানত"], ["Creditor and Debtor", "ঋণদাতা ও ঋণগ্রহীতা"], ["Plaintiff and Defendant", "বাদী ও বিবাদী"], ["Inheritances", "উত্তরাধিকার"]],
    },
    {
      folder: "Sefer Shoftim",
      group: { bn: "শোফতিম (বিচারক)", en: "Shoftim (Judges)" },
      units: [["The Sanhedrin and the Penalties within Their Jurisdiction", "সানহেদ্রিন ও তার এখতিয়ারের দণ্ড"], ["Testimony", "সাক্ষ্য"], ["Rebels", "বিদ্রোহী"], ["Mourning", "শোক"], ["Kings and Wars", "রাজা ও যুদ্ধ"]],
    },
  ];
  const version = (id: string, file: string, fields: Omit<ShastraVersion, "id" | "direction" | "script" | "lang"> & { hebrew: boolean }) => {
    const { hebrew, ...rest } = fields;
    return { file, version: { id, lang: hebrew ? "he" : "en", script: hebrew ? "Hebr" : "Latn", direction: hebrew ? "rtl" : "ltr", ...rest } as ShastraVersion };
  };
  const publicDomain = { bn: "পাবলিক ডোমেইন", en: "Public domain" };
  const sources = [
    version("he", "Hebrew/Torat Emet 363.json", { hebrew: true, label: { bn: "হিব্রু", en: "Hebrew" }, edition: { bn: "তোরাত এমেত, স্বরচিহ্নসহ", en: "Torat Emet, vocalised" }, source: "http://www.toratemetfreeware.com/", license: publicDomain, original: true }),
    version("en", "English/Mishneh Torah, trans. by Eliyahu Touger. Jerusalem, Moznaim Pub. c1986-c2007.json", {
      hebrew: false,
      label: { bn: "ইংরেজি (টুগার)", en: "English (Touger)" },
      edition: { bn: "এলিয়াহু টুগারের অনুবাদ, মোজনাইম, জেরুজালেম, ১৯৮৬–২০০৭, টীকাসহ", en: "Eliyahu Touger's translation, Moznaim, Jerusalem, 1986–2007, with its notes" },
      source: "https://www.chabad.org/library/article_cdo/aid/682956/jewish/Mishneh-Torah.htm",
      license: { bn: "© মোজনাইম; CC BY-NC", en: "© Moznaim; CC BY-NC" },
    }),
    version("he-wiki", "Hebrew/Wikisource Mishneh Torah.json", { hebrew: true, label: { bn: "হিব্রু (উইকিসোর্স)", en: "Hebrew (Wikisource)" }, edition: { bn: "উইকিসোর্স, স্বরচিহ্ন ছাড়া", en: "Wikisource, unvocalised" }, source: "https://he.wikisource.org/wiki/משנה_תורה", license: { bn: "CC BY-SA", en: "CC BY-SA" }, original: true, hidden: true }),
    version("en-community", "English/Sefaria Community Translation.json", { hebrew: false, label: { bn: "ইংরেজি (সেফারিয়া)", en: "English (Sefaria community)" }, edition: { bn: "সেফারিয়ায় নানা জনের করা অনুবাদ, অসম্পূর্ণ", en: "Sefaria's community translation, incomplete" }, source: "https://www.sefaria.org/", license: { bn: "CC0", en: "CC0" }, hidden: true }),
    version("en-hyamson", "English/The Mishneh Torah by Maimonides. trans. by Moses Hyamson, 1937-1949.json", { hebrew: false, label: { bn: "ইংরেজি (হায়ামসন)", en: "English (Hyamson)" }, edition: { bn: "মোজেস হায়ামসনের অনুবাদ, ১৯৩৭–৪৯, প্রথম দুই খণ্ড", en: "Moses Hyamson's translation, 1937–49, the first two books" }, source: "https://www.nli.org.il/he/books/NNL_ALEPH002108865", license: publicDomain, hidden: true }),
    version("en-birnbaum", "English/Maimonides' Mishneh Torah, edited by Philip Birnbaum, New York, 1967.json", { hebrew: false, label: { bn: "ইংরেজি (বার্নবাউম)", en: "English (Birnbaum)" }, edition: { bn: "ফিলিপ বার্নবাউম, নিউ ইয়র্ক, ১৯৬৭, নির্বাচিত অংশ", en: "Philip Birnbaum, New York, 1967, in selections" }, source: "https://www.nli.org.il/he/books/NNL_ALEPH002108864", license: { bn: "কপিরাইট অজানা", en: "Rights unknown" }, hidden: true }),
  ];

  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  for (const book of books) {
    for (const [folder, bn] of book.units) {
      const id = folder.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
      groups[id] = book.group;
      const home = path.join(dir, book.folder, `Mishneh Torah, ${folder}`);
      const texts = sources
        .filter(({ file }) => fs.existsSync(path.join(home, file)))
        .map(({ file, version }) => {
          const data = readSefaria(path.join(home, file)) as { text: Array<string | string[]>; heTitle: string };
          // The lists of commandments have no chapters: they're one chapter here.
          const text = data.text.length && !Array.isArray(data.text[0]) ? [data.text as string[]] : (data.text as string[][]);
          return [version.id, text, data.heTitle] as const;
        });
      const heTitle = (texts.find(([version]) => version.startsWith("he"))?.[2] ?? "").replace(/^משנה תורה, /, "");
      const count = Math.max(...texts.map(([, text]) => text.length));
      for (let index = 0; index < count; index++) {
        const chapter = index + 1;
        const length = Math.max(...texts.map(([, text]) => text[index]?.length ?? 0));
        const segments = Array.from({ length }, (_, at) => Object.fromEntries(texts.map(([version, text]) => [version, sefariaVerse((text[index]?.[at] ?? "").replace(/\n+/g, " "))]).filter(([, text]) => text)));
        if (!segments.some((segment) => Object.keys(segment).length)) continue;
        const single = count === 1;
        chapters.push({
          ref: [id, String(chapter)],
          label: single ? { bn, en: folder } : { bn: `${bn} ${bnDigits(chapter)}`, en: `${folder} ${chapter}` },
          section: { bn, en: folder },
          cite: single ? { bn: `${bn}:`, en: `MT ${folder}:` } : { bn: `${bn} ${bnDigits(chapter)}:`, en: `MT ${folder} ${chapter}:` },
          heading: { text: heTitle, lang: "he", script: "Hebr" },
          segments,
          numbers: segments.map((_, at) => String(at + 1)),
          kinds: segments.map(() => "paragraph" as const),
        });
      }
    }
  }
  const sections = withOriginals(sectionsOf(chapters, (chapter) => chapter.ref[0]), chapters).map((section) => ({ ...section, group: groups[section.id] }));
  writeWork(
    {
      slug: "mishneh-torah",
      title: { bn: "মিশনেহ তোরাহ", en: "The Mishneh Torah" },
      originalTitles: [{ text: "משנה תורה", lang: "he", script: "Hebr", label: { bn: "হিব্রু", en: "Hebrew" } }],
      author: { bn: "মোশে বেন মাইমোন (মাইমোনিডিস, রাম্বাম)", en: "Moses Maimonides (Rambam)" },
      date: { bn: "আনুমানিক ১১৭০ থেকে ১১৮০ খ্রিস্টাব্দ, মিশরে", en: "Ca. 1170–1180 CE, in Egypt" },
      period: 1176,
      about: {
        bn: "ইহুদি আইনের প্রথম পূর্ণাঙ্গ সংকলন, চোদ্দো খণ্ডে। তাই এর আরেক নাম ইয়াদ হা-হাজাকাহ, মানে ‘শক্ত হাত’: হিব্রু অক্ষরে ‘ইয়াদ’ (হাত) শব্দের মান চোদ্দো। বিষয় বিশ্বাসের ভিত্তি আর চরিত্র থেকে শুরু করে প্রার্থনা, উৎসব, বিয়ে, খাবার, মন্দিরের উপাসনা, দেওয়ানি আইন, রাজা আর মসিহ পর্যন্ত। তালমুদের তর্ক বাদ দিয়ে শুধু সিদ্ধান্তগুলো, সহজ মিশনাহর হিব্রুতে। একই লেখকের দালালাতুল হায়িরীন এর দর্শনের দিকটা ধরে। পাঠ তোরাত এমেতের স্বরচিহ্নসহ হিব্রু, পাশে এলিয়াহু টুগারের ইংরেজি, টীকাসহ। কলামের মেনুতে উইকিসংকলনের হিব্রু, সেফারিয়ার সম্মিলিত অনুবাদ, আর হায়ামসন ও বার্নবাউমের অনুবাদ। রেফারেন্স এভাবে: MT আশীর্বচন ১:১।",
        en: "The first full code of Jewish law, in fourteen books (hence its other name, Yad ha-Ḥazakah, “the strong hand”, whose Hebrew letters count fourteen): from the foundations of faith and character to prayer, festivals, marriage, food, the Temple's service, civil law, kings and the Messiah, giving the rulings without the Talmud's debate, in clear Mishnaic Hebrew. It is the companion to its author's philosophy in the Guide for the Perplexed. The text is Torat Emet's vocalised Hebrew beside Eliyahu Touger's English with its notes; the columns' menus offer Wikisource's Hebrew, Sefaria's community translation, and Hyamson's and Birnbaum's translations. Cited as MT Blessings 1:1.",
      },
      segmentName: { bn: "হালাখাহ", en: "Halakhah" },
      versions: sources.map(({ version }) => version),
      sections,
    },
    chapters
  );
}

if (ONLY.length === 0) buildMishnehTorah();

/**
 * The Zohar's sources, Sefaria's exports of the Zohar, the Zohar Chadash and the Tikkunei Zohar. Not in the
 * repository (36 MB): without them a full build keeps the three already built.
 */
const ZOHAR = path.join(ROOT, "assets", "books", "Zohar");

/** The Zohar and the books that go with it, on a shelf of their own, named apart from the Zohar itself. */
const ZOHAR_SHELF: ShastraShelf = { id: "zohar", title: { bn: "জোহার-সাহিত্য", en: "The Zoharic literature" }, order: 3 };

/** The parashot, and the Zohar's own texts among them, by Sefaria's English names: their Bengali names. */
const ZOHAR_NAMES: Record<string, string> = {
  Introduction: "ভূমিকা",
  Bereshit: "বেরেশিত",
  Noach: "নোয়াহ",
  "Lech Lecha": "লেখ লেখা",
  Vayera: "ভাইয়েরা",
  "Chayei Sara": "হাইয়েই সারাহ",
  Toldot: "তোলদোত",
  Vayetzei: "ভাইয়েৎসে",
  Vayishlach: "ভাইয়িশলাহ",
  Vayeshev: "ভাইয়েশেভ",
  Miketz: "মিকেৎস",
  Vayigash: "ভাইয়িগাশ",
  Vayechi: "ভাইয়েখি",
  Shemot: "শেমোত",
  Vaera: "ভায়েরা",
  Bo: "বো",
  Beshalach: "বেশাল্লাহ",
  Yitro: "ইয়িতরো",
  Mishpatim: "মিশপাতিম",
  Terumah: "তেরুমাহ",
  "Sifra DiTzniuta": "সিফরা দি-ৎসনিউতা",
  Tetzaveh: "তেৎসাভেহ",
  "Ki Tisa": "কি তিসা",
  Vayakhel: "ভাইয়াকহেল",
  Pekudei: "পেকুদেই",
  Vayikra: "ভাইয়িকরা",
  Tzav: "ৎসাভ",
  Shmini: "শেমিনি",
  Tazria: "তাজরিয়া",
  Metzora: "মেৎসোরা",
  "Achrei Mot": "আহারেই মোত",
  Kedoshim: "কেদোশিম",
  Emor: "এমোর",
  Behar: "বেহার",
  Bechukotai: "বেহুক্কোতাই",
  Bamidbar: "বেমিদবার",
  Nasso: "নাসো",
  "Idra Rabba": "ইদরা রাব্বা",
  "Beha'alotcha": "বেহাআলোতেখা",
  "Sh'lach": "শেলাহ",
  Korach: "কোরাহ",
  Chukat: "হুক্কাত",
  Balak: "বালাক",
  Pinchas: "পিনহাস",
  Matot: "মাতোত",
  Vaetchanan: "ভাএতহানান",
  Eikev: "একেভ",
  Shoftim: "শোফতিম",
  "Ki Teitzei": "কি তেৎসে",
  "Ki Tavo": "কি তাভো",
  Vayeilech: "ভাইয়েলেখ",
  "Ha'Azinu": "হাআজিনু",
  "Idra Zuta": "ইদরা জুতা",
  "Shir HaShirim": "শির হাশিরিম",
  "Midrash Rut": "মিদ্রাশ রুত",
  "Midrash HaNe'elam Al Eichah": "মিদ্রাশ হানেএলাম, আইখাহ",
  "Tikkunim Mizohar Chadash": "জোহার হাদাশের তিক্কুনিম",
  "Sifra Tanina": "সিফরা তানিনা",
  "Tikuna Kadma'ah": "তিক্কুনা কাদমাআহ",
  "More about Parshat Noach": "নোয়াহ পারাশাহ নিয়ে আরও",
  "More about Parshat Shelach": "শেলাহ পারাশাহ নিয়ে আরও",
  "More about Parshat Vayera": "ভাইয়েরা পারাশাহ নিয়ে আরও",
};

/** The Torah's books, each with its parashot and the Zohar's texts printed among them, and its Vilna volume. */
const ZOHAR_BOOKS: Array<{ book: Bilingual; volume: number; parashot: string[] }> = [
  { book: { bn: "আদিপুস্তক", en: "Genesis" }, volume: 1, parashot: ["Bereshit", "Noach", "Lech Lecha", "Vayera", "Chayei Sara", "Toldot", "Vayetzei", "Vayishlach", "Vayeshev", "Miketz", "Vayigash", "Vayechi"] },
  { book: { bn: "যাত্রাপুস্তক", en: "Exodus" }, volume: 2, parashot: ["Shemot", "Vaera", "Bo", "Beshalach", "Yitro", "Mishpatim", "Terumah", "Sifra DiTzniuta", "Tetzaveh", "Ki Tisa", "Vayakhel", "Pekudei"] },
  { book: { bn: "লেবীয় পুস্তক", en: "Leviticus" }, volume: 3, parashot: ["Vayikra", "Tzav", "Shmini", "Tazria", "Metzora", "Achrei Mot", "Kedoshim", "Emor", "Behar", "Bechukotai"] },
  { book: { bn: "গণনা পুস্তক", en: "Numbers" }, volume: 3, parashot: ["Bamidbar", "Nasso", "Idra Rabba", "Beha'alotcha", "Sh'lach", "Korach", "Chukat", "Balak", "Pinchas", "Matot"] },
  { book: { bn: "দ্বিতীয় বিবরণ", en: "Deuteronomy" }, volume: 3, parashot: ["Vaetchanan", "Eikev", "Shoftim", "Ki Teitzei", "Ki Tavo", "Vayeilech", "Ha'Azinu", "Idra Zuta"] },
];

const zoharId = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

/** The Hebrew letters' values, for page numbers written in them. */
const HEBREW_VALUES: Record<string, number> = Object.fromEntries(
  [..."אבגדהוזחטיכלמנסעפצקרשת"].map((letter, index) => [letter, index < 10 ? index + 1 : index < 19 ? (index - 8) * 10 : (index - 17) * 100])
);
Object.assign(HEBREW_VALUES, { ך: 20, ם: 40, ן: 50, ף: 80, ץ: 90 });

/**
 * A Vilna page mark (Sefaria's `Vilna Pages`), as 15a, or from Vaetchanan on in Hebrew numerals, the side marked as
 * the printed page marks it (רס. for 260a, רס: for 260b): its daf and side.
 */
function vilnaPage(value: string): { daf: number; side: "a" | "b" } | null {
  const latin = value.trim().match(/^(\d+)([ab])$/);
  if (latin) return { daf: Number(latin[1]), side: latin[2] as "a" | "b" };
  const letters = [...value.replace(/[.:'"׳״\s]/g, "")];
  if (!letters.length || letters.some((letter) => !(letter in HEBREW_VALUES))) return null;
  return { daf: letters.reduce((sum, letter) => sum + HEBREW_VALUES[letter], 0), side: value.trim().endsWith(":") ? "b" : "a" };
}

const VILNA_MARK = /<i data-overlay="Vilna Pages" data-value="([^"]*)"><\/i>/g;

/** The Aramaic as the reader shows it: each Vilna page mark as a raised page number (15a), which search leaves out. */
const zoharAramaic = (html: string) =>
  sefariaVerse(
    html
      .replace(VILNA_MARK, (_, value: string) => {
        const page = vilnaPage(value);
        return page ? `<sup>${page.daf}${page.side}</sup>` : "";
      })
      .replace(/\n+/g, " ")
  );

const zoharVersion = (id: string, lang: "arc" | "en", label: Bilingual, edition: Bilingual, source: string, license: Bilingual, hidden = false): ShastraVersion => ({
  id,
  lang,
  script: lang === "en" ? "Latn" : "Hebr",
  direction: lang === "en" ? "ltr" : "rtl",
  label,
  edition,
  source,
  license,
  ...(lang === "en" ? {} : { original: true }),
  ...(hidden ? { hidden } : {}),
});

const ZOHAR_UNSTATED = { bn: "লাইসেন্সের উল্লেখ নেই", en: "Licence not stated" };
const ZOHAR_PUBLIC = { bn: "পাবলিক ডোমেইন", en: "Public domain" };
const ZOHAR_CC0 = { bn: "CC0", en: "CC0" };

/**
 * The Zohar's passages by name, from Sefaria's index (its "Essay" structure): where each begins, by the ref of its
 * part (Zohar, Bereshit), its section and, where it begins partway into one (as in the addenda), its paragraph,
 * numbered through the part; with its Hebrew name and that name's translation, from data/zohar-titles.json.
 */
function zoharEssays(dir: string): Array<{ part: string; section: number; paragraph?: number; heading: string; title?: Bilingual }> {
  const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")) as { alt_structs: { Essay: { nodes: unknown[] } } };
  const titles = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "zohar-titles.json"), "utf8")) as Record<string, Bilingual>;
  type EssayNode = { wholeRef?: string; titles?: Array<{ lang: string; text: string }>; nodes?: EssayNode[] };
  const essays: ReturnType<typeof zoharEssays> = [];
  const walk = (node: EssayNode) => {
    const match = node.wholeRef?.match(/^(.*) (\d+)(?::(\d+))?(?:-.*)?$/);
    const heading = node.titles?.find((title) => title.lang === "he")?.text.trim();
    if (match && heading) essays.push({ part: match[1], section: Number(match[2]), ...(match[3] ? { paragraph: Number(match[3]) } : {}), heading, ...(titles[heading] ? { title: titles[heading] } : {}) });
    node.nodes?.forEach(walk);
  };
  index.alt_structs.Essay.nodes.forEach((node) => walk(node as EssayNode));
  return essays;
}

/**
 * The Zohar, its parashot in the Torah's order with the texts printed among them (the Sifra DiTzniuta, the Idra Rabba
 * and Idra Zuta), its introduction first and the addenda of its three volumes last: a page per Sefaria section, its
 * paragraphs as rows, numbered through the part as Sefaria numbers them and cited Zohar, Bereshit 3:14; each page named for
 * its passage, from Sefaria's index, in translation (data/zohar-titles.json). Shown at first: the vocalised Aramaic (Israel, 2013) beside the
 * Soncino translation (1933), which leaves parts out; in the menus, the Sulam edition's Aramaic (1945) and Sefaria's
 * community translation, which has some of what Soncino left. The Vilna edition's page marks, in the Aramaic, are
 * kept as raised page numbers, and give the contents their second way in: by daf, in its three volumes.
 */
function buildZohar() {
  const dir = path.join(ZOHAR, "Zohar");
  const sources: Array<{ file: string; version: ShastraVersion; prepare: (html: string) => string }> = [
    {
      file: "Hebrew/Vocalized Zohar, Israel 2013.json",
      version: zoharVersion("arc", "arc", { bn: "আরামীয়", en: "Aramaic" }, { bn: "স্বরচিহ্নসহ জোহার, ইসরায়েল, ২০১৩", en: "The vocalised Zohar, Israel, 2013" }, "https://www.nli.org.il/he/books/NNL_ALEPH990035741170205171/NLI", ZOHAR_UNSTATED),
      prepare: zoharAramaic,
    },
    {
      file: "English/The Zohar; London, Soncino Press, 1933.json",
      version: zoharVersion("en", "en", { bn: "ইংরেজি (সোনচিনো)", en: "English (Soncino)" }, { bn: "হ্যারি স্পার্লিং, মরিস সাইমন আর পল লেভারটফের অনুবাদ, সোনচিনো প্রেস, লন্ডন, ১৯৩৩; কিছু অংশ বাদ", en: "Harry Sperling, Maurice Simon and Paul Levertoff's translation, Soncino Press, London, 1933; it leaves parts out" }, "https://www.nli.org.il/he/books/NNL_ALEPH997012945475805171/NLI", ZOHAR_PUBLIC),
      prepare: (html) => sefariaVerse(html),
    },
    {
      file: "Hebrew/Sulam Edition, Jerusalem 1945.json",
      version: zoharVersion("arc-sulam", "arc", { bn: "আরামীয় (সুলাম)", en: "Aramaic (Sulam)" }, { bn: "সুলাম সংস্করণের পাঠ, জেরুজালেম, ১৯৪৫, স্বরচিহ্ন ছাড়া", en: "The Sulam edition's text, Jerusalem, 1945, unvocalised" }, "https://www.nli.org.il/he/books/NNL_ALEPH001329911/NLI", ZOHAR_UNSTATED, true),
      prepare: zoharAramaic,
    },
    {
      file: "English/Sefaria Community Translation.json",
      version: zoharVersion("en-sefaria", "en", { bn: "ইংরেজি (সেফারিয়া)", en: "English (Sefaria)" }, { bn: "সেফারিয়ার সম্মিলিত অনুবাদ, আংশিক", en: "Sefaria's community translation, in part" }, "https://www.sefaria.org/Zohar", ZOHAR_CC0, true),
      // A few of its paragraphs are only a number or dots, left where the translation stopped.
      prepare: (html) => (/^[\d.\s]*$/.test(sefariaVerse(html).replace(/<[^>]*>/g, "")) ? "" : sefariaVerse(html)),
    },
  ];
  type ZoharText = Record<string, string[][] | Record<string, string[][]>>;
  const files = sources.map(({ file }) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as { text: ZoharText; schema: { nodes: Array<{ enTitle: string; heTitle: string; nodes?: Array<{ enTitle: string; heTitle: string }> }> } });
  const schema = files[0].schema.nodes;
  // The texts in order, each with its name, its Torah book (none for the introduction), its volume, and each version's sections.
  const romans = ["I", "II", "III"];
  const parts = [
    { name: "Introduction", key: ["Introduction"], book: undefined as Bilingual | undefined, volume: 1 },
    ...ZOHAR_BOOKS.flatMap(({ book, volume, parashot }) => parashot.filter((name) => name in files[0].text).map((name) => ({ name, key: [name], book, volume }))),
    ...[1, 2, 3].map((volume) => ({ name: `Addenda ${romans[volume - 1]}`, key: ["Addenda", `Volume ${romans[volume - 1]}`], book: { bn: "সংযোজন", en: "Addenda" } as Bilingual, volume })),
  ];
  const sectionsIn = (file: (typeof files)[number], key: string[]) => {
    const value = key.length === 1 ? file.text[key[0]] : (file.text[key[0]] as Record<string, string[][]> | undefined)?.[key[1]];
    return Array.isArray(value) ? value : [];
  };
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  const originals: Record<string, string> = {};
  const essays = zoharEssays(dir);
  const untitled: string[] = [];
  const pages: Array<{ volume: number; daf: number; side: "a" | "b"; ref: string[]; row: string }> = [];
  let current: { volume: number; daf: number; side: "a" | "b" } | null = null;
  for (const part of parts) {
    const id = part.key[0] === "Addenda" ? `addenda-${part.volume}` : zoharId(part.name);
    const node = schema.find((each) => each.enTitle === part.key[0]);
    const heTitle = part.key.length === 1 ? node?.heTitle : `${node?.heTitle}, ${node?.nodes?.find((each) => each.enTitle === part.key[1])?.heTitle}`;
    const bn = part.key[0] === "Addenda" ? `${["প্রথম", "দ্বিতীয়", "তৃতীয়"][part.volume - 1]} খণ্ডের সংযোজন` : ZOHAR_NAMES[part.name];
    if (part.book) groups[id] = part.book;
    if (heTitle) originals[id] = heTitle;
    const texts = files.map((file) => sectionsIn(file, part.key));
    const count = Math.max(...texts.map((each) => each.length));
    const partEssays = essays.filter((essay) => essay.part === `Zohar, ${part.key.join(", ")}`);
    if (current?.volume !== part.volume) current = null;
    // Paragraphs are numbered through the part, as Sefaria numbers them: Bereshit's third section holds 14 to 16.
    let offset = 0;
    for (let index = 0; index < count; index++) {
      const chapter = index + 1;
      const ref = [id, String(chapter)];
      const segments: ShastraSegment[] = [];
      const numbers: Array<string | null> = [];
      const kinds: SegmentKind[] = [];
      let first = current;
      const length = Math.max(...texts.map((each) => each[index]?.length ?? 0));
      // The page is named for the first passage that begins in it, or else for the one it continues; a passage that
      // begins further down has its name over its first paragraph, set apart as the Tikkunei Zohar's tikkunim are.
      const starting = partEssays.filter((essay) => essay.section === chapter);
      const essay = starting[0] ?? partEssays.filter((each) => each.section < chapter).at(-1);
      if (!essay?.title) untitled.push(`${part.name} ${chapter}`);
      for (let line = 0; line < length; line++) {
        const opening = starting.find((each) => each.paragraph === offset + line + 1 && line > 0);
        if (opening) {
          segments.push(Object.fromEntries(sources.map(({ version }) => [version.id, version.lang === "en" ? (opening.title?.en ?? opening.heading) : opening.heading])));
          numbers.push(null);
          kinds.push("closing");
        }
        // Where the Vilna pages begin: each daf's first side found, by the vocalised text's marks.
        const text = texts[0][index]?.[line] ?? "";
        for (const match of text.matchAll(VILNA_MARK)) {
          const page = vilnaPage(match[1]);
          if (!page) continue;
          // A page that begins with the section's first words is where the section begins, as is a section's first
          // page that comes before the one carried over (the Idra Zuta's, after Ha'Azinu's last).
          const order = (each: typeof current) => (each ? 2 * each.daf + (each.side === "b" ? 1 : 0) : 0);
          const opening = first === current && order({ volume: part.volume, ...page }) < order(first);
          current = { volume: part.volume, ...page };
          if (opening || (line === 0 && !text.slice(0, match.index).replace(/<[^>]*>/g, "").trim())) first = current;
          pages.push({ volume: part.volume, ...page, ref, row: String(offset + line + 1) });
        }
        first ??= current;
        const segment = Object.fromEntries(sources.map(({ version, prepare }, at) => [version.id, prepare(texts[at][index]?.[line] ?? "")]).filter(([, text]) => text));
        if (!Object.keys(segment).length) continue;
        segments.push(segment);
        numbers.push(String(offset + line + 1));
        kinds.push("paragraph");
      }
      offset += length;
      if (!numbers.some(Boolean)) continue;
      const span = (from: typeof current, to: typeof current, digits: (n: number) => string) =>
        !from ? "" : `${digits(from.daf)}${from.side}${to && (to.daf !== from.daf || to.side !== from.side) ? `–${digits(to.daf)}${to.side}` : ""}`;
      chapters.push({
        ref,
        label: essay?.title ?? { bn: `${bn} ${bnDigits(chapter)}`, en: `${part.name} ${chapter}` },
        section: { bn, en: part.name },
        cite: { bn: `${bn} ${bnDigits(chapter)}:`, en: `Zohar, ${part.name} ${chapter}:` },
        heading: { text: essay?.heading ?? heTitle ?? "", lang: "arc", script: "Hebr" },
        segments,
        numbers,
        kinds,
        // Where in the Vilna edition the page is: its volume and dafs (Volume 1, 15a–16b).
        ...(first ? { levels: [{ bn: `খণ্ড ${bnDigits(part.volume)}, ${span(first, current, bnDigits)}`, en: `Volume ${part.volume}, ${span(first, current, String)}` }] } : {}),
      });
    }
  }
  if (untitled.length) console.warn(`zohar: no translated name for ${untitled.length} pages, such as ${untitled.slice(0, 5).join(", ")}`);
  // Each section listed by its passages' names, in translation and in the Hebrew, without the chapters' pages, which
  // only the reader shows.
  const headings = new Map(chapters.map((chapter) => [chapter.ref.join("/"), chapter.heading!.text]));
  const sections = sectionsOf(chapters, (chapter) => chapter.ref[0]).map((section) => ({
    ...section,
    ...(groups[section.id] ? { group: groups[section.id] } : {}),
    ...(originals[section.id] ? { original: { text: originals[section.id], lang: "arc", script: "Hebr" } } : {}),
    list: true,
    chapters: section.chapters.map(({ levels: _, ...chapter }) => ({ ...chapter, original: { text: headings.get(chapter.ref.join("/"))!, lang: "arc", script: "Hebr" } })),
  }));
  // Each daf once, at the first place its first side begins (the Idra Rabba's pages are Nasso's, printed within it).
  const volumes = [1, 2, 3].map((volume) => {
    const byDaf = new Map<number, (typeof pages)[number]>();
    for (const page of pages.filter((each) => each.volume === volume)) {
      const had = byDaf.get(page.daf);
      if (!had || (had.side === "b" && page.side === "a")) byDaf.set(page.daf, page);
    }
    return {
      id: `volume-${volume}`,
      title: { bn: `খণ্ড ${bnDigits(volume)}`, en: `Volume ${volume}` },
      pages: [...byDaf.values()].sort((a, b) => a.daf - b.daf).map(({ daf, ref, row }) => ({ number: daf, ref, row })),
    };
  });
  writeWork(
    {
      slug: "zohar",
      title: { bn: "জোহার", en: "The Zohar" },
      originalTitles: [{ text: "ספר הזהר", lang: "arc", script: "Hebr", label: { bn: "আরামীয়", en: "Aramaic" } }],
      author: { bn: "ঐতিহ্য অনুসারে রাব্বি শিমোন বার ইয়োহাই; পণ্ডিতদের মতে মোশে দে লেওন আর তাঁর সঙ্গীরা", en: "By tradition, Rabbi Shimon bar Yochai; by scholars' account, Moses de León and his circle" },
      date: { bn: "আনুমানিক ১২৭০ থেকে ১৩০০ খ্রিস্টাব্দ, কাস্তিয়ায়", en: "Ca. 1270–1300 CE, in Castile" },
      period: 1285,
      about: {
        bn: "কাব্বালাহর প্রধান গ্রন্থ: তোরাহর পারাশাহ ধরে ধরে রহস্যময় ব্যাখ্যা, আরামীয় ভাষায়। কাহিনির কেন্দ্রে রাব্বি শিমোন বার ইয়োহাই আর তাঁর শিষ্যরা, পথে চলতে চলতে তোরাহর গোপন অর্থ খোলেন: ঈশ্বরের দশ সেফিরা, সৃষ্টি, আত্মা, নির্বাসন আর মুক্তি। মাঝে মাঝে আলাদা গ্রন্থ, যেমন সিফরা দি-ৎসনিউতা, ইদরা রাব্বা আর ইদরা জুতা। সূচিপত্র দুইভাবে দেখা যায়: পারাশাহ ধরে, আর ভিলনা সংস্করণের তিন খণ্ডের দাফ (পাতা) ধরে। আরামীয় পাঠে দাফের শুরু ছোট করে লেখা (১৫a)। পাঠ ২০১৩ সালের স্বরচিহ্নসহ আরামীয়, পাশে সোনচিনোর ইংরেজি (১৯৩৩), যাতে কিছু অংশ বাদ গেছে। কলামের মেনুতে সুলাম সংস্করণের আরামীয় আর সেফারিয়ার সম্মিলিত অনুবাদ। প্রতিটি পাতা তার অংশের নামে, হিব্রু নামের পাশে বাংলা অনুবাদে; অনুচ্ছেদের নম্বর পুরো পারাশাহ জুড়ে টানা চলে। রেফারেন্স এভাবে: জোহার, বেরেশিত ৩:১৪।",
        en: "The central work of Kabbalah: a mystical commentary on the Torah, parashah by parashah, in Aramaic. Rabbi Shimon bar Yochai and his companions, walking the roads of the Land of Israel, open the Torah's hidden meanings: the ten sefirot of God, creation, the soul, exile and redemption. Texts of their own stand among the parashot: the Sifra DiTzniuta, the Idra Rabba and the Idra Zuta. The contents go two ways: by parashah, and by daf (folio) in the Vilna edition's three volumes, whose page marks stand raised in the Aramaic (15a). The text is the vocalised Aramaic of 2013, beside the Soncino English (1933), which leaves parts out; the columns' menus offer the Sulam edition's Aramaic and Sefaria's community translation. Each page is named for its passage, in translation beside the Hebrew name, and the paragraphs are numbered through the parashah. Cited as Zohar, Bereshit 3:14.",
      },
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: sources.map(({ version }) => version),
      sections,
      shelf: [ZOHAR_SHELF],
      pages: { sectionsTitle: { bn: "পারাশাহ", en: "Parashah" }, title: { bn: "দাফ", en: "Daf" }, volumes },
    },
    chapters
  );
}

/** How many paragraphs a page of the Zohar Chadash holds, its texts being long runs of them. */
const CHADASH_PAGE = 50;

/**
 * The Zohar Chadash (the New Zohar), the Zohar's passages gathered after it was first printed: its parashot in the
 * Torah's order, then its midrashim on Song of Songs, Ruth and Lamentations and its other texts. Each is one run of
 * paragraphs, so a page holds fifty of them, numbered through the text as Sefaria numbers them, cited Zohar Chadash,
 * Bereshit 51. The Aramaic and Hebrew (Torat Emet's), beside Sefaria's community translation, which is partial.
 */
function buildZoharChadash() {
  const dir = path.join(ZOHAR, "Zohar Chadash");
  const sources = [
    {
      file: "Hebrew/Zohar Chadash.json",
      version: zoharVersion("arc", "arc", { bn: "আরামীয়", en: "Aramaic" }, { bn: "তোরাত এমেতের পাঠ; কিছু অংশ হিব্রু", en: "Torat Emet's text; some of it is Hebrew" }, "http://www.toratemetfreeware.com/online/d_root__106_kblh.html", ZOHAR_PUBLIC),
    },
    {
      file: "English/Sefaria Community Translation.json",
      version: zoharVersion("en", "en", { bn: "ইংরেজি (সেফারিয়া)", en: "English (Sefaria)" }, { bn: "সেফারিয়ার সম্মিলিত অনুবাদ, আংশিক", en: "Sefaria's community translation, in part" }, "https://www.sefaria.org/Zohar_Chadash", ZOHAR_CC0),
    },
  ];
  const files = sources.map(({ file }) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as { text: Record<string, string[]>; schema: { nodes: Array<{ enTitle: string; heTitle: string }> } });
  const bookOf = (name: string) => ZOHAR_BOOKS.find((each) => each.parashot.includes(name))?.book ?? { bn: "মিদ্রাশ ও অন্যান্য", en: "Midrashim and other texts" };
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  for (const { enTitle: name, heTitle } of files[0].schema.nodes) {
    const id = zoharId(name);
    const bn = ZOHAR_NAMES[name] ?? name;
    groups[id] = bookOf(name);
    const texts = files.map((file) => file.text[name] ?? []);
    const length = Math.max(...texts.map((each) => each.length));
    for (let start = 0; start < length; start += CHADASH_PAGE) {
      const page = start / CHADASH_PAGE + 1;
      const segments: ShastraSegment[] = [];
      const numbers: string[] = [];
      for (let line = start; line < Math.min(length, start + CHADASH_PAGE); line++) {
        const segment = Object.fromEntries(sources.map(({ version }, at) => [version.id, sefariaVerse((texts[at][line] ?? "").replace(/\n+/g, " "))]).filter(([, text]) => text));
        if (!Object.keys(segment).length) continue;
        segments.push(segment);
        numbers.push(String(line + 1));
      }
      if (!segments.length) continue;
      chapters.push({
        ref: [id, String(page)],
        label: { bn: `${bn} ${bnDigits(page)}`, en: `${name} ${page}` },
        section: { bn, en: name },
        // The number (51) follows the space: paragraphs are numbered through the text, not the page.
        cite: { bn: `${bn} `, en: `Zohar Chadash, ${name} ` },
        heading: { text: heTitle, lang: "arc", script: "Hebr" },
        segments,
        numbers,
        kinds: segments.map(() => "paragraph" as const),
      });
    }
  }
  const sections = withOriginals(sectionsOf(chapters, (chapter) => chapter.ref[0]), chapters, (text) => text.replace(/^פרשת /, "")).map((section) => ({ ...section, group: groups[section.id] }));
  writeWork(
    {
      slug: "zohar-chadash",
      title: { bn: "জোহার হাদাশ", en: "The Zohar Chadash" },
      originalTitles: [{ text: "זוהר חדש", lang: "arc", script: "Hebr", label: { bn: "আরামীয়", en: "Aramaic" } }],
      author: { bn: "জোহারের লেখকগোষ্ঠী; ঐতিহ্য অনুসারে রাব্বি শিমোন বার ইয়োহাই", en: "The Zohar's authors; by tradition, Rabbi Shimon bar Yochai" },
      date: { bn: "আনুমানিক ত্রয়োদশ থেকে চতুর্দশ শতক; সংকলিত ১৫৯৭ সালে, সাফেদে", en: "Ca. 13th–14th century CE; gathered in 1597, in Safed" },
      period: 1300,
      about: {
        bn: "‘নতুন জোহার’: জোহারের যেসব অংশ প্রথম ছাপা জোহারে (১৫৫৮–৬০) ছিল না, সেগুলো পরে সাফেদের কাব্বালিস্টরা পাণ্ডুলিপি থেকে জোগাড় করে ছাপেন। এতে তোরাহর কয়েকটা পারাশাহ, জোহারের সবচেয়ে পুরোনো স্তর মিদ্রাশ হানেএলামের অনেকটা, শির হাশিরিম, রুত আর আইখাহর ওপর মিদ্রাশ, আর তিক্কুনিমের মতো আরও কিছু লেখা। প্রতিটা লেখা একটানা অনুচ্ছেদে, তাই প্রতি পাতায় পঞ্চাশটা করে। পাঠ তোরাত এমেতের, পাশে সেফারিয়ার সম্মিলিত ইংরেজি অনুবাদ, যা অসম্পূর্ণ। রেফারেন্স এভাবে: জোহার হাদাশ, বেরেশিত ৫১।",
        en: "The “New Zohar”: the Zohar's passages that the first printed Zohar (1558–60) left out, gathered from manuscripts by the kabbalists of Safed and printed after it. It has some of the Torah's parashot, much of the Midrash HaNe'elam, the Zohar's oldest layer, midrashim on the Song of Songs, Ruth and Lamentations, and further texts such as tikkunim. Each text is one run of paragraphs, so a page holds fifty of them. The text is Torat Emet's, beside Sefaria's community translation, which is partial. Cited as Zohar Chadash, Bereshit 51.",
      },
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: sources.map(({ version }) => version),
      sections,
      shelf: [ZOHAR_SHELF],
    },
    chapters
  );
}

/**
 * Where the Tikkunei Zohar's divisions begin, in the order the text has them: its two introductions, its seventy
 * tikkunim and the ten added after them, each with its titles. Sefaria's index (`index.json`, its alternative
 * structure, fetched beside the sources) places them by daf and row; from the 22nd tikkun on its rows are the text's.
 * Before that the text has rows Sefaria's index doesn't count (the English's headings, left empty in the Aramaic),
 * so the first 21 begin at those headings, read off by hand. The 27th is printed within the first introduction.
 */
function tikkunim(dir: string): Array<{ side: number; line: number; title: Bilingual; heading: string }> {
  const place = (ref: string) => {
    const [, daf, side, line] = ref.match(/(\d+)([ab]):(\d+)/)!;
    return { side: 2 * Number(daf) - 2 + (side === "b" ? 1 : 0), line: Number(line) - 1 };
  };
  const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")) as { alt_structs: { Tikkunim: { nodes: Array<{ wholeRef: string; refs: string[] }> } } };
  const [introduction, another, main, added] = index.alt_structs.Tikkunim.nodes;
  const early = ["17b:21", "18a:17", "18a:21", "18b:11", "19a:10", "21a:1", "24a:4", "24a:11", "24b:1", "24b:5", "26b:1", "27a:1", "27a:20", "30a:5", "30b:7", "31a:3", "31a:15", "31b:4", "38a:1", "42b:1", "42b:2"];
  const start = (ref: string) => place(ref.replace(/^Tikkunei Zohar /, "").split("-")[0]);
  return [
    { ...start(introduction.wholeRef), title: { bn: "ভূমিকা", en: "Introduction" }, heading: "הקדמת תקוני הזהר" },
    { ...start(another.wholeRef), title: { bn: "আরেকটি ভূমিকা", en: "Another introduction" }, heading: "הקדמה אחרת לתקוני הזהר" },
    ...main.refs.map((ref, at) => ({
      ...(at < early.length ? place(early[at]) : start(ref)),
      // The 27th, printed within the first introduction, says so where it stands.
      title: at === 26 ? { bn: "তিক্কুন ২৭ (ভূমিকার ভেতরে ছাপা)", en: "Tikkun 27 (printed within the introduction)" } : { bn: `তিক্কুন ${bnDigits(at + 1)}`, en: `Tikkun ${at + 1}` },
      heading: `תיקון ${hebrewNumeral(at + 1)}`,
    })),
    ...added.refs.map((ref, at) => ({ ...start(ref), title: { bn: `অতিরিক্ত তিক্কুন ${bnDigits(at + 1)}`, en: `Additional tikkun ${at + 1}` }, heading: `תיקונים נוספים · ${hebrewNumeral(at + 1)}` })),
  ].sort((a, b) => a.side - b.side || a.line - b.line);
}

/**
 * The Tikkunei Zohar, seventy expositions of the Torah's first word (בראשית) with their introductions: a page per daf
 * of its printed edition, its two sides' paragraphs as rows, cited Tikkunei Zohar 17a:3, as the Bavli is. The
 * vocalised Aramaic (Torat Emet's) beside David Solomon's English (2024), which has some of it so far, its
 * endnote marks left out. Its introductions and tikkunim (`tikkunim`) title a row where each begins and head the
 * dafs in the contents, as the Bavli's perakim do.
 */
function buildTikkuneiZohar() {
  const dir = path.join(ZOHAR, "Tikkunei Zohar");
  const sources = [
    {
      file: "Hebrew/Tikkunei Zohar - Vocalized.json",
      version: zoharVersion("arc", "arc", { bn: "আরামীয়", en: "Aramaic" }, { bn: "তোরাত এমেতের পাঠ, স্বরচিহ্নসহ", en: "Torat Emet's text, vocalised" }, "https://www.toratemetfreeware.com/online/f_01153_all.html", ZOHAR_PUBLIC),
    },
    {
      file: "English/Tiqqunei ha-Zohar, trans. by David Solomon. Margalya Press; Melbourne, 2024.json",
      version: zoharVersion("en", "en", { bn: "ইংরেজি (সলোমন)", en: "English (Solomon)" }, { bn: "ডেভিড সলোমনের অনুবাদ, মার্গালিয়া প্রেস, মেলবোর্ন, ২০২৪; আংশিক", en: "David Solomon's translation, Margalya Press, Melbourne, 2024; in part" }, "https://margalya.com/products/tz", { bn: "© ডেভিড সলোমন; CC BY-NC", en: "© David Solomon; CC BY-NC" }),
    },
  ];
  const texts = sources.map(({ file }) => (JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as { text: string[][] }).text);
  const english = (html: string) =>
    sefariaVerse(
      html
        .replace(/<i data-commentator="[^"]*"[^>]*><\/i>/g, "")
        .replace(/<(\/?)em>/g, "<$1i>")
        .replace(/<\/?big>/g, "")
    );
  const name: Bilingual = { bn: "তিক্কুনেই জোহার", en: "Tikkunei Zohar" };
  const divisions = tikkunim(dir);
  const chapters: ShastraChapter[] = [];
  const parts: NonNullable<ShastraSection["parts"]> = [];
  const sides = Math.max(...texts.map((each) => each.length));
  // The sides in order, 1a at index 0: a daf is two of them.
  for (let daf = 1; 2 * daf - 2 < sides; daf++) {
    const segments: ShastraSegment[] = [];
    const numbers: Array<string | null> = [];
    const kinds: SegmentKind[] = [];
    let first: (typeof divisions)[number] | undefined;
    for (const [offset, side] of [[0, "a"], [1, "b"]] as const) {
      const at = 2 * daf - 2 + offset;
      const length = Math.max(...texts.map((each) => each[at]?.length ?? 0));
      for (let line = 0; line < length; line++) {
        // Where a division begins, its title stands over its first row, set apart as the Bavli's perakim are.
        const opening = divisions.find((each) => each.side === at && each.line === line);
        if (opening) {
          segments.push(Object.fromEntries(sources.map(({ version }) => [version.id, version.lang === "en" ? opening.title.en : opening.heading])));
          numbers.push(null);
          kinds.push("closing");
          parts.push({ title: opening.title, from: daf, ...(segments.length > 1 ? { row: `${daf}${side}:${line + 1}` } : {}) });
        }
        const segment = Object.fromEntries(
          sources.map(({ version }, index) => [version.id, (version.lang === "en" ? english : zoharAramaic)(texts[index][at]?.[line] ?? "")]).filter(([, text]) => text)
        );
        if (!Object.keys(segment).length) continue;
        first ??= divisions.filter((each) => each.side < at || (each.side === at && each.line <= line)).at(-1);
        segments.push(segment);
        numbers.push(`${daf}${side}:${line + 1}`);
        kinds.push("paragraph");
      }
    }
    if (!numbers.some(Boolean)) continue;
    chapters.push({
      ref: [String(daf)],
      label: { bn: `দাফ ${bnDigits(daf)}`, en: `Daf ${daf}` },
      section: name,
      // The number (17a:3) follows the space.
      cite: { bn: `${name.bn} `, en: `${name.en} ` },
      heading: { text: "תיקוני הזהר", lang: "arc", script: "Hebr" },
      segments,
      numbers,
      kinds,
      // The division the page begins in, for its breadcrumb and the jump bar.
      ...(first ? { levels: [first.title] } : {}),
    });
  }
  writeWork(
    {
      slug: "tikkunei-zohar",
      title: { bn: "তিক্কুনেই জোহার", en: "The Tikkunei Zohar" },
      originalTitles: [{ text: "תיקוני הזהר", lang: "arc", script: "Hebr", label: { bn: "আরামীয়", en: "Aramaic" } }],
      author: { bn: "জোহারের পরের এক কাব্বালিস্ট; ঐতিহ্য অনুসারে রাব্বি শিমোন বার ইয়োহাই", en: "A kabbalist after the Zohar; by tradition, Rabbi Shimon bar Yochai" },
      date: { bn: "আনুমানিক ১৩০০ থেকে ১৩২৫ খ্রিস্টাব্দ", en: "Ca. 1300–1325 CE" },
      period: 1310,
      about: {
        bn: "তোরাহর প্রথম শব্দ ‘বেরেশিত’-এর সত্তরটা ব্যাখ্যা (তিক্কুনিম), দুটো ভূমিকাসহ, জোহারের ধরনে আরামীয় ভাষায়। জোহারের কিছু পরে লেখা, সম্ভবত অন্য এক লেখকের। বিষয় সেফিরা, প্রার্থনা, তোরাহর আদেশগুলোর গোপন অর্থ আর মুক্তি। প্রতিটা পাতা ছাপা সংস্করণের এক দাফ, মানে একটা পাতার দুই পিঠ। পাঠ তোরাত এমেতের স্বরচিহ্নসহ আরামীয়, পাশে ডেভিড সলোমনের ইংরেজি (২০২৪), যা এখনো অসম্পূর্ণ। রেফারেন্স এভাবে: তিক্কুনেই জোহার ১৭a:৩।",
        en: "Seventy expositions (tikkunim) of the Torah's first word, Bereshit, with two introductions, in the Zohar's manner and Aramaic. It was written somewhat after the Zohar, probably by another author, on the sefirot, prayer, the hidden meaning of the commandments, and redemption. A page to each daf (folio, two sides) of its printed edition. The text is Torat Emet's vocalised Aramaic, beside David Solomon's English (2024), which is not yet complete. Cited as Tikkunei Zohar 17a:3.",
      },
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: sources.map(({ version }) => version),
      sections: sectionsOf(chapters, () => "dafs").map((section) => ({ ...section, parts })),
      shelf: [ZOHAR_SHELF],
    },
    chapters
  );
}

if (want("zohar") && fs.existsSync(ZOHAR)) buildZohar();
if (want("zohar-chadash") && fs.existsSync(ZOHAR)) buildZoharChadash();
if (want("tikkunei-zohar") && fs.existsSync(ZOHAR)) buildTikkuneiZohar();

/**
 * A BJT (Buddha Jayanti) file of the Tipiṭaka from GRETIL, as the Sri Lanka Tripitaka Project typed it, in
 * paragraphs: blocks of lines between blank lines. A <BR> that ends a line is only that line's end (verse, and the
 * Aṅguttara's prose, are typed with one on every line), and a <BR> alone between lines is a blank line, which ends a
 * paragraph or a stanza. Left out: GRETIL's notice, the page references of the PTS and BJT editions ([PTS Page 002]
 * [\q 2/]), the editors' notes (variant readings and parallels) from a line of dashes to the page's end or a closing
 * line of dashes, the notes left among the text (those naming the Burmese edition, Machasaṃ, or "katthaci", "kesuci":
 * "in some"), and the numbers of those notes stuck to words (anupiyaṃ2). The elision mark inside a word goes
 * (viharāmī'ti is विहरामीति in Devanagari editions); other apostrophes are quotation marks.
 */
/** A PTS volume or page mark, kept through the cleaning as a token: V<abbreviation>|<volume>, or P<page>. */
const PTS_MARK = "\u0005";
const PTS_TOKEN = /\u0005([VP])([^\u0005]*)\u0005/g;

/**
 * A BJT file as blocks of lines. With `refs`, each line's place in the Pali Text Society's edition, from the PTS
 * marks the file carries ([PTS Vol D - 1] [\z D /] [\f I /], [PTS Page 001]), is added to it as
 * [line, "abbreviation|volume|page"], for the references (D I 1).
 */
function paliBlocks(file: string, refs?: Array<[string, string]>): string[][] {
  const html = fs
    .readFileSync(file, "utf8")
    .replace(/\r/g, "")
    .replace(/\[PTS Vol[^\]]*\]\s*\[\\z ([^/]*)\/\]\s*\[\\f ([^/]*)\/\]/g, (_, abbr: string, volume: string) => `${PTS_MARK}V${abbr.trim()}|${volume.trim()}${PTS_MARK}`)
    // A page, however typed: [PTS Page 001], [PTS<BR>Page 005], [PTS Page130], [PTS PAGE 306], [PTS Page 028  [\q …,
    // [PTS Page 0041 [\q 41/] ], [PTS 053].
    .replace(/\[PTS\s*(?:<br\s*\/?>\s*)?page\s*(?:<br\s*\/?>\s*)?0*(\d+)[^\]\[]*(?:\[\\q[^\]]*\][^\]\[]*)?\]?/gi, (_, page: string) => `${PTS_MARK}P${page}${PTS_MARK}`)
    .replace(/\[PTS\s+0(\d+)\]/g, (_, page: string) => `${PTS_MARK}P${page}${PTS_MARK}`);
  // GRETIL's notice sits between the first two rules; what's before it is the file's own front matter.
  const parts = html.split(/<hr>/i);
  const text = [parts[0].replace(/^[\s\S]*?Input by[^\n]*/i, ""), ...parts.slice(2)].join("\n");
  const PAGE = "\u0000page";
  const lines = text
    .replace(/<br\s*\/?>[ \t]*\r?\n/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#8216;|&#8217;/g, "’")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\[\\[a-z][^\]]*\]/g, "")
    // A BJT page's line, its PTS marks kept on a line of their own before it.
    .replace(/^.*\[BJT Page[^\]]*\].*$/gim, (line) => {
      const marks = line.match(PTS_TOKEN)?.join("") ?? "";
      return marks ? `${marks}\n${PAGE}` : PAGE;
    })
    .replace(/\[(?:PTS|BJT|CPD)[^\]]*\]/gi, "")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim());
  const blocks: string[][] = [];
  let block: string[] = [];
  let inNotes = false;
  const nextText = (from: number) => lines.slice(from + 1).find((line) => line && line !== PAGE && line.replace(PTS_TOKEN, "").trim()) ?? "";
  let volume = "";
  let page = "";
  const apply = (kind: string, value: string) => {
    if (kind === "V") volume = value;
    else page = value;
  };
  for (const [index, raw] of lines.entries()) {
    // The PTS marks: those heading the line are where it begins; the rest, where the next begins.
    let line = raw;
    let place = volume && page ? `${volume}|${page}` : "";
    if (raw.includes(PTS_MARK)) {
      const lead = raw.match(/^(?:\s*\u0005[^\u0005]*\u0005)+/)?.[0] ?? "";
      for (const mark of lead.matchAll(PTS_TOKEN)) apply(mark[1], mark[2]);
      place = volume && page ? `${volume}|${page}` : "";
      for (const mark of raw.slice(lead.length).matchAll(PTS_TOKEN)) apply(mark[1], mark[2]);
      line = raw.replace(PTS_TOKEN, " ").replace(/\s+/g, " ").trim();
      // A line of marks alone, where a PTS page begins, parts paragraphs only where the text breaks there: a sentence
      // or stanza ending (… 6. 2. 9, … uddisantu.) and another, or a title, beginning. Inside a sentence or a stanza
      // (… samantacakkhu, / Sokāvatiṇṇaṃ …) it parts nothing.
      if (!line) {
        const next = nextText(index).replace(PTS_TOKEN, " ").trim();
        const before = block.at(-1) ?? "";
        const ends = (/[.?!"’”:]\s*[\d.\s]*$/.test(before) && /^(?:\d+[.\s]|[A-ZĀĪŪṂṄÑṬḌṆḶ"“(])/u.test(next)) || /niṭṭhit|samatt/i.test(before);
        // … or an end title (Sammappadhānavibhaṅgo niṭṭhito), or before a numbered heading or paragraph (9. Iddhipāda vibhaṅgo).
        if (block.length && (ends || (/^\d+\.\s/.test(next) && !/,[\s\d.\-]*$/.test(before)))) {
          blocks.push(block);
          block = [];
        }
        continue;
      }
    }
    // A line of dashes opens the notes, and a second one closes them.
    if (/^(?:-\s*){6,}$/.test(line)) {
      inNotes = !inNotes;
      if (block.length) blocks.push(block);
      block = [];
      continue;
    }
    if (line === PAGE) {
      inNotes = false;
      continue;
    }
    if (!line) {
      // Notes go on past a blank line while what follows is another numbered note.
      if (inNotes && !/^\d+\.\s/.test(nextText(index))) inNotes = false;
      if (block.length) blocks.push(block);
      block = [];
      continue;
    }
    // GRETIL's notice, and in the Aṅguttara the typist's notes comparing editions ("[Kambodian] =", "= … [Ph. reads]").
    if (inNotes || /^(?:THIS GRETIL|COPYRIGHT AND|Text converted|\(This file|set to UTF-8|Unless indicated|to facilitate|For a comprehensive|For further|http|=|\d+\s*=|\[(?:Kambodian|ChS|Ph|Thai|BJTS?)\b)/.test(line) || /^\[[A-Za-z. ]+\]\s*=/.test(line)) continue;
    if (/\b(?:footnote|has to be checked|mixedup|BJTS|Burmese books|should have been)\b/i.test(line)) continue;
    if (/machasa/i.test(line) || /^\d+\.\s.*\b(?:katthaci|kesuci)\.?\s*$/i.test(line)) continue;
    // A note left among the text starts with its number and names an edition or manuscript: syā (Siamese), sīmu,
    // potthake ("in a manuscript"), katthaci or kesuci ("in some"), PTS. (katthaci is a Pali word too, so only a
    // line that starts with a number counts.) A line of numbers alone (5. 1. 2. 1) is a reference, not text.
    // The sigla are whole words: JavaScript's \b takes ī for a word's end, so \bsī\b would also catch sīla, sīta.
    if (/^\d+\s*\.?\s*\S/.test(line) && /(?:(?<!\p{L})syā(?!\p{L})|sīmu|potthake|katthaci|kesuci|(?<!\p{L})pts(?!\p{L})|(?<!\p{L})sī(?!\p{L})|sīhaḷa)/iu.test(line)) continue;
    if (/^[\d\s.,()\-–]+$/.test(line)) continue;
    // Parallels the editors quote from other texts (the Udānavarga, the Prakrit Dhammapada, the Mahāvastu) are
    // Sanskrit or Prakrit: Pali has no ś, ṣ or vocalic ṛ. And a remark set alone in brackets ([Some Part missing?]).
    // A line opening with an asterisk is a note's text (*Imasmiṃ sutte…), unless what follows is a numbered verse
    // (* 1. Tathāgataṃ jetavane…, the Apadāna's first) or a summary's opening (*Tassuddānaṃ:), the star then a mark.
    if (line.startsWith("*") && !(/^\*\s*(?:\d+\.\s+\S|(?:tass)?uddānaṃ)/i.test(line) && !/syā|\[PTS/i.test(line))) continue;
    if (/[śṣṛṝŚṢ]/.test(line) || /\((?:Prā|Gā)\.\s*Dha|Udānavarga|Mahāvastu/.test(line) || /^\[[^\]]*\]$/.test(line)) continue;
    const text = line
      .replace(/^\*\s*/, "")
      .replace(/(\p{L})\d{1,2}(?=[\s,.;:!?"’)\]-]|$)/gu, "$1")
      .replace(/(\p{L})['’](?=\p{L})/gu, "$1")
      .replace(/'/g, "’");
    block.push(text);
    if (place) refs?.push([text, place]);
  }
  if (block.length) blocks.push(block);
  return blocks.filter((each) => !/^[\d.\s]+$/.test(each.join(" ")));
}

/**
 * A line of a BJT file's title page: the piṭaka (Suttantapiṭake, Suttapiṭake khuddakanikāye), the nikāya
 * (Saṃyuttanikāyo), the book (Udānapāḷi, Cariyāpiṭaka pāḷi, Puggalapaññattippakaraṇaṃ), the volume (Paṭhamo bhāgo,
 * (Tatiyo gantho)).
 */
const TITLE_PAGE =
  /^(?:(?:vinaya|suttanta|sutta|abhidhamma)piṭake(?:\s+\S+nikāye)?|\S+nikāyo|(?:\S+\s?){1,2}pāḷi|(?:paṭhamo|dutiyo|tatiyo|catuttho|pañcamo|chaṭṭho)\s+bh[āa]go|\(.*gantho\)|.*ppakaraṇaṃ|paṭisambhidāmaggo\s*-.*)$/i;

/** Pali in IAST as Bengali script, through Devanagari, for labels written when the texts are built. */
const paliInBengali = (text: string) => withVaMode(devaToBeng(romanToDeva(text)), "va");

/**
 * The Buddha Jayanti edition of the Tipiṭaka, from the BJT files, as chapters by its own headings (the text beside
 * the Mahāsaṅgīti in buildTipitaka): each book a section under its piṭaka, each chapter a division the book
 * marks with a heading of its kind (a sutta in the Dīgha, a saṃyutta in the Saṃyutta, a vagga in the Aṅguttara),
 * found as a line standing alone whose last word ends so; a book without such headings is in parts of sixty
 * paragraphs. A paragraph of short lines is verse, and keeps its lines. The text is stored romanised and shown in
 * Bengali script, Devanagari or IAST, like the Sanskrit.
 */
function readBjtTipitaka(): ShastraChapter[] {
  const dir = path.join(ROOT, "assets", "books", "Tipitaka");
  const vinaya = { bn: "বিনয়পিটক", en: "Vinaya Piṭaka" };
  const sutta = { bn: "সুত্তপিটক", en: "Sutta Piṭaka" };
  const abhidhamma = { bn: "অভিধম্মপিটক", en: "Abhidhamma Piṭaka" };
  const khuddaka = { bn: "খুদ্দকনিকায়", en: "Khuddaka Nikāya" };
  const suttavibhanga = { bn: "সুত্তৱিভঙ্গ", en: "Suttavibhaṅga" };
  const khandhaka = { bn: "খন্ধক", en: "Khandhaka" };
  const books: Array<{ id: string; group: Bilingual; en: string; abbr: string; files: string[]; headings?: RegExp; numbered?: boolean; endTitles?: boolean; closesOnly?: RegExp;
    /** The divisions above its chapters, outermost first, each matched against a title without its spaces. */
    levels?: RegExp[];
    /** Vagga end titles inside a block, among a summary's lines (… / Senakavaggo dutiyo / Tassuddānaṃ: …), set apart. */
    innerEndTitles?: boolean;
    /** Or, one a source file, where the files are the divisions and their titles go astray (the Saṃyutta's vaggas). */
    levelsByFile?: string[];
    /** Or, where the text doesn't mark them, by chapter: [last chapter, title] in order (the Apadāna's 1–55, 56–59). */
    levelsByChapter?: Array<[number, string]>;
    /** A heading over books between the piṭaka and the book: the Khuddaka Nikāya, the Suttavibhaṅga. */
    subgroup?: Bilingual;
  }> = [
    { id: "parajika", group: vinaya, en: "Pārājika", abbr: "Vin Pār", files: ["1_vin/paraji_u.htm"], headings: /(?:sikkhāpadaṃ|pārājikaṃ|kaṇḍo|^paṭhamasaṅghādiseso)$/, subgroup: suttavibhanga,
      levels: [/^(?:pārājika|saṅghādisesa|aniyata|nissaggiya)kaṇḍ(?:o|aṃ)$/, /^(?:cīvara|eḷakaloma|kosiya|patta)vagg(?:o|aṃ)$/] },
    { id: "pacittiya", group: vinaya, en: "Pācittiya", abbr: "Vin Pāc", files: ["1_vin/pacitt_u.htm"], headings: /sikkhāpadaṃ$/, subgroup: suttavibhanga,
      levels: [/^bhikkhun?[iī]?vibhaṅg(?:o|aṃ)$/, /kaṇḍ(?:o|aṃ)$/, /vagg(?:o|aṃ)$/] },
    { id: "mahavagga", group: vinaya, en: "Mahāvagga", abbr: "Vin Mv", files: ["1_vin/mahavg_u.htm"], headings: /khandhak(?:o|aṃ)$/, subgroup: khandhaka },
    { id: "cullavagga", group: vinaya, en: "Cullavagga", abbr: "Vin Cv", files: ["1_vin/cullav_u.htm"], headings: /khandhak(?:o|aṃ)$/, subgroup: khandhaka },
    { id: "parivara", group: vinaya, en: "Parivāra", abbr: "Vin Pariv", files: ["1_vin/pariva_u.htm"] },
    { id: "dn", group: sutta, en: "Dīghanikāya", abbr: "DN", files: ["2_sut/1_digh/dighan1u.htm", "2_sut/1_digh/dighan2u.htm", "2_sut/1_digh/dighan3u.htm"], headings: /sutta[ṃm]$/, levels: [/^(?:sīlakkhandha|mahā|pāthika)vagg(?:o|aṃ)$/] },
    { id: "mn", group: sutta, en: "Majjhimanikāya", abbr: "MN", files: ["2_sut/2_majjh/majjhi1u.htm", "2_sut/2_majjh/majjhi2u.htm", "2_sut/2_majjh/majjhi3u.htm"], headings: /(?:sutta[ṃm]|sutraya)$/,
      levels: [
        /^(?:mūla|majjhima|upari)paṇṇāsa(?:ko|kaṃ)$/,
        /^(?:mūlapariyāya|sīhanāda|opamma|mahāyamaka|cūḷayamaka|gahapati|bhikkhu|paribbājaka|rāja|brāhmaṇa|devadaha|anupada|suññata|vibhaṅga|saḷāyatana)vagg(?:o|aṃ)$/,
      ] },
    { id: "sn", group: sutta, en: "Saṃyuttanikāya", abbr: "SN", files: [1, 2, 3, 4, 5].map((n) => `2_sut/3_samyu/samyut${n}u.htm`), headings: /saṃyuttaṃ$/,
      levelsByFile: ["Sagāthavaggo", "Nidānavaggo", "Khandhavaggo", "Saḷāyatanavaggo", "Mahāvaggo"] },
    { id: "an", group: sutta, en: "Aṅguttaranikāya", abbr: "AN", files: [1, 2, 3, 4, 5].map((n) => `2_sut/4_angu/angutt${n}u.htm`), headings: /vagg(?:o|aṃ)$/, levels: [/nipāt(?:o|aṃ|e)$/] },
    // Its nine pieces are titled by number and one word (1. Saraṇagamanaṃ … 9. Mettasuttaṃ).
    { id: "khp", group: sutta, subgroup: khuddaka, en: "Khuddakapāṭha", abbr: "Khp", files: ["2_sut/5_khudd/khuddaku.htm"], headings: /^[^\s]+$/, numbered: true },
    { id: "dhp", group: sutta, subgroup: khuddaka, en: "Dhammapada", abbr: "Dhp", files: ["2_sut/5_khudd/dhamma1u.htm"], headings: /vagg(?:o|aṃ)$/ },
    { id: "ud", group: sutta, subgroup: khuddaka, en: "Udāna", abbr: "Ud", files: ["2_sut/5_khudd/udana_u.htm"], headings: /vagg(?:o|aṃ)$/ },
    { id: "iti", group: sutta, subgroup: khuddaka, en: "Itivuttaka", abbr: "It", files: ["2_sut/5_khudd/itivuttu.htm"], headings: /vagg(?:o|aṃ)$/, levels: [/nip[āa]t(?:o|ā|aṃ)$/] },
    { id: "snp", group: sutta, subgroup: khuddaka, en: "Suttanipāta", abbr: "Snp", files: ["2_sut/5_khudd/suttaniu.htm"], headings: /(?:sutta[ṃm]|^vatthugāthā|^pārāyan\S*gāthā)$/, levels: [/^(?:uraga|cūḷa|culla|mahā|aṭṭhaka|pārāyana)vagg(?:o|aṃ)$/] },
    { id: "vv", group: sutta, subgroup: khuddaka, en: "Vimānavatthu", abbr: "Vv", files: ["2_sut/5_khudd/vimanavu.htm"], headings: /vagg(?:o|aṃ)$/, levelsByChapter: [[4, "Itthivimānaṃ"], [7, "Purisavimānaṃ"]] },
    { id: "pv", group: sutta, subgroup: khuddaka, en: "Petavatthu", abbr: "Pv", files: ["2_sut/5_khudd/petavatu.htm"], headings: /vagg(?:o|aṃ)$/ },
    { id: "thag", group: sutta, subgroup: khuddaka, en: "Theragāthā", abbr: "Thag", files: ["2_sut/5_khudd/theragau.htm"], headings: /(?:nipāto|^nidānagāthā)$/ },
    { id: "thig", group: sutta, subgroup: khuddaka, en: "Therīgāthā", abbr: "Thig", files: ["2_sut/5_khudd/therigau.htm"], headings: /nipāto$/ },
    { id: "ap", group: sutta, subgroup: khuddaka, en: "Apadāna", abbr: "Ap", files: ["2_sut/5_khudd/apadanau.htm"], headings: /vagg(?:o|aṃ)$/, endTitles: true, levelsByChapter: [[55, "Therāpadānaṃ"], [59, "Therīapadānaṃ"]] },
    { id: "bv", group: sutta, subgroup: khuddaka, en: "Buddhavaṃsa", abbr: "Bv", files: ["2_sut/5_khudd/buddhavu.htm"], headings: /(?:vaṃso|kaṇḍo|kathā)$/ },
    { id: "cp", group: sutta, subgroup: khuddaka, en: "Cariyāpiṭaka", abbr: "Cp", files: ["2_sut/5_khudd/cariyapu.htm"], headings: /vagg(?:o|aṃ)$/ },
    { id: "ja", group: sutta, subgroup: khuddaka, en: "Jātaka", abbr: "Ja", files: [1, 2, 3, 4, 5, 6].map((n) => `2_sut/5_khudd/jataka${n}u.htm`), headings: /(?:vaggo|nipāt(?:o|aṃ))$/, levels: [/nipāt(?:o|aṃ|ā)$/], innerEndTitles: true },
    { id: "mnd", group: sutta, subgroup: khuddaka, en: "Mahāniddesa", abbr: "Mnd", files: ["2_sut/5_khudd/mahanidu.htm"], headings: /niddeso$/ },
    { id: "cnd", group: sutta, subgroup: khuddaka, en: "Cūḷaniddesa", abbr: "Cnd", files: ["2_sut/5_khudd/cullaniu.htm"], headings: /niddeso$/ },
    { id: "ps", group: sutta, subgroup: khuddaka, en: "Paṭisambhidāmagga", abbr: "Ps", files: ["2_sut/5_khudd/patisa1u.htm", "2_sut/5_khudd/patisa2u.htm"], headings: /kathā$/ },
    { id: "dhs", group: abhidhamma, en: "Dhammasaṅgaṇī", abbr: "Dhs", files: ["3_abh/dhamsanu.htm"] },
    { id: "vibh", group: abhidhamma, en: "Vibhaṅga", abbr: "Vibh", files: ["3_abh/vibhangu.htm"], headings: /vibhaṅgo$/ },
    { id: "dhatu", group: abhidhamma, en: "Dhātukathā", abbr: "Dhātuk", files: ["3_abh/dhatukau.htm"], headings: /nidd[eo]so$/ },
    { id: "pug", group: abhidhamma, en: "Puggalapaññatti", abbr: "Pp", files: ["3_abh/puggalau.htm"], headings: /(?:niddeso|^mātikā)$/ },
    { id: "kv", group: abhidhamma, en: "Kathāvatthu", abbr: "Kv", files: ["3_abh/kathav1u.htm", "3_abh/kathav2u.htm"],
      // Its 23 vaggas go by number (Paṭhamo vaggo … Tevīsatimo vaggo), the first closing as Mahāvaggo; Kalyāṇavaggo
      // is a part inside the Puggalakathā.
      headings: /^(?:(?:paṭham|dutiy|tatiy|catutth|pañcam|chaṭṭh|jaṭṭh|sattam|aṭṭham|navam|dasam|ekādasam|dvādasam|terasam|cuddasam|paṇṇarasam|pannarasam|soḷasam|sattarasam|aṭṭhārasam|ekūnavīsatim|vīsatim|ekavīsatim|dvāvīsatim|tevīsatim)\S*\s*|mahā)vagg(?:o|aṃ)$/,
      closesOnly: /^mahāvagg/i },
    { id: "yam", group: abhidhamma, en: "Yamaka", abbr: "Yam", files: ["3_abh/yamaka1u.htm", "3_abh/yamaka2u.htm"], headings: /yamakaṃ$/ },
    { id: "patth", group: abhidhamma, en: "Paṭṭhāna", abbr: "Paṭṭh", files: ["3_abh/pattha1u.htm", "3_abh/pattha2u.htm"] },
  ];
  // A paragraph of short lines is verse and keeps its lines; prose runs on. A note's number left standing after
  // a word (sūjū ca 2) goes; so does a stanza's own number (1. Karaṇīya…), which the row's number already gives.
  const isVerse = (block: string[]) => block.length > 1 && block.every((line) => line.length < 70);
  // Every digit in the text is the editors': Pali writes its numbers as words. Paragraph and stanza numbers (45.,
  // the Aṅguttara's 1. 2. 2.), ranges (1-10), enumerations ((1) Idha…) and note numbers (ājivako1yathābhataṃ,
  // ṭhapentīti.82, sūjū ca 2) go; the row's own number stands in for the first.
  const LEADING = /^\s*\(?\d+(?:\s*[.\-–]\s*\d+)*\s*[.)]?\s*/;
  const cleanLine = (line: string) => {
    let text = line;
    for (let i = 0; i < 3 && LEADING.test(text) && /\d/.test(text.slice(0, 12)); i++) text = text.replace(LEADING, "");
    return text
      .replace(/\s*\(\d+(?:\s*[\-–]\s*\d+)?\)\s*/g, " ")
      .replace(/(\p{L})\d{1,3}(?=\p{L})/gu, "$1 ")
      .replace(/(\p{L}|[.,;:!?’"”)])\s*\d+(?:\s*[.\-–]\s*\d+)*\.?(?=[\s,.;:!?’"”)]|$)/gu, "$1")
      .replace(/(^|\s)\d+(?:\s*[.\-–]\s*\d+)*\.?(?=\s|$)/g, "$1")
      // References in brackets ([K-04-04], [b]), numbers starred (140*) or joined to the next word (1yadidaṃ, 4-).
      .replace(/\[[A-Za-z0-9.\-–\s]{1,15}\]/g, "")
      .replace(/(\p{L})\d+(?=\p{L})/gu, "$1 ")
      .replace(/\d+[*-]?/g, "")
      .replace(/\*/g, "")
      .replace(/\(\s*\)/g, "")
      .replace(/(^|\s)[-–*]+(?=\s|$)/g, "$1")
      .replace(/\s+([,.;:!?’”])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();
  };
  const CLOSE = "\u0001";
  const isClosing = (block: string[]) => block[0]?.startsWith(CLOSE) ?? false;
  const segmentOf = (block: string[]) => {
    const lines = block.map((line) => cleanLine(line.replace(CLOSE, ""))).filter(Boolean);
    return isVerse(block) ? lines.join("<br>") : lines.join(" ");
  };
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  const subgroups: Record<string, Bilingual | undefined> = {};
  for (const book of books) {
    groups[book.id] = book.group;
    subgroups[book.id] = book.subgroup;
    const bn = paliInBengali(book.en);
    const LEVEL = "\u0002";
    const places: Array<[string, string]> = [];
    const blocks = book.files.flatMap((file, index) => [...(book.levelsByFile ? [[`${LEVEL}${book.levelsByFile[index]}`]] : []), ...paliBlocks(path.join(dir, file), places)]);
    // A heading: a line standing alone, its last word ending as the book's divisions do. Its number, dashes and
    // ordinal (Bodhivaggo paṭhamo) aside; a line with a comma is a sentence. A heading that repeats the current one
    // in other words (Mahākkhandhakaṃ, then Mahākkhandhako paṭhamo. at its end) closes it rather than opening one.
    const ORDINALS = "paṭham|dutiy|tatiy|catutth|pañcam|chaṭṭh|jaṭṭh|sattam|aṭṭham|navam|dasam|ekādasam|dvādasam|terasam|cuddasam|pannarasam|paṇṇarasam|soḷasam|sattarasam|aṭṭhārasam";
    const ordinal = new RegExp(`\\s+(?:(?:${ORDINALS})(?:o|aṃ|ā|e)|\\S+(?:tim|sam)(?:o|aṃ|ā|e))$`);
    const titleOf = (line: string) =>
      line
        .replace(CLOSE, "")
        // Marks inside a title (Arahattavaggo tatiyo*, Ariyapariyesanasuttaṃ.*).
        .replace(/\*/g, "")
        .replace(/^[-–\d.\s]+/, "")
        // A second title after the first (9. Asaṅkhatasaṃyuttaṃ 9. Asaṅkhatavaggo): the first is the heading.
        .replace(/\s+\d+\.\s.*$/, "")
        .replace(/[-–\d.\s]+$/, "")
        // Note numbers inside a title (Varaṇa 6- vaggo).
        .replace(/\d+-?/g, "")
        .replace(/\s{2,}/g, " ")
        .replace(ordinal, "")
        // A typist's slip (Dantabhūmi sutraya); a nipāta named in either case (Sattakanipātaṃ, Dasakanipāto).
        .replace(/sutraya$/, "suttaṃ")
        .replace(/nipātaṃ$/, "nipāto")
        .trim();
    // The title an end title gives (Sabhiyasuttaṃ niṭṭhitaṃ., Asaṅkhatasaṃyuttaṃ samattaṃ.), without its closing word.
    const endTitleOf = (line: string) => titleOf(line.replace(CLOSE, "").replace(/\s*(?:niṭṭhit|samatt)\S*.*$/i, ""));
    const stem = (title: string) =>
      title
        .toLowerCase()
        .replace(/\s+/g, "")
        .replace(/(?:aṃ|o|ā)$/, "")
        // A nipāta named with -ka or without (Dasakanipāto, Dasanipāto).
        .replace(/(?:k[ao])+nipāt/, "nipāt");
    // The same title, or one spelt a letter apart (Pāṭaligāmiya, Pāmaligāmiya; Bhikkhūnī, Bhikkhunī; Umbarī, Ubbarī).
    const near = (a: string, b: string) => {
      const x = stem(a);
      const y = stem(b);
      if (x === y) return true;
      if (!x || !y || Math.abs(x.length - y.length) > 1) return false;
      let i = 0;
      while (i < x.length && x[i] === y[i]) i++;
      const p = x.slice(i);
      const q = y.slice(i);
      return p.slice(1) === q.slice(1) || p.slice(1) === q || p === q.slice(1);
    };
    const isHeading = (block: string[]) => {
      if (!book.headings || block.length !== 1 || block[0].length > 70 || block[0].includes(",") || block[0].startsWith(CLOSE)) return false;
      if (book.numbered && !/^\d+\.\s*\S/.test(block[0])) return false;
      const title = titleOf(block[0]);
      return book.headings.test(title.toLowerCase()) && !/niṭṭhit|samatt/.test(block[0]);
    };
    // The edition's title page, at the head of each file (Suttantapiṭake, Saṃyuttanikāyo, Paṭhamo bhāgo,
    // Udānapāḷi, (Tatiyo gantho)), isn't text. Short title lines heading a block may hold a heading too, before the
    // text (Sagāthavaggo / 1. Devatāsaṃyuttaṃ; Mahāvaggo / Mahāpadānasuttaṃ / 1. Evaṃ me sutaṃ…), so they're taken
    // line by line, as far as the last heading or title among them; and a heading of one word with its text after it
    // on the same line (Pavāraṇakkhandhakaṃ 1. tena samayena…) is set apart from it.
    const isTitleLine = (line: string) => TITLE_PAGE.test(line.replace(/[.\s]+$/, ""));
    // A title of a division above the chapters (3. Tikanipāto, Cīvaravaggo), by its name.
    const isLevelLine = (line: string) =>
      !!book.levels &&
      line.length < 70 &&
      !line.includes(",") &&
      endTitleOf(line).split(" ").length <= 2 &&
      book.levels.some((pattern) => pattern.test(endTitleOf(line).toLowerCase().replace(/\s+/g, "")));
    const titleLike = (line: string) => line.length < 60 && !/[,;:?!"]/.test(line);
    const lined = blocks.flatMap((original) => {
      let block = original;
      const glued = block[0].match(/^(\S+)\s+(\d+\.\s+\S.*)$/);
      if (glued && isHeading([glued[1]])) block = [glued[1], glued[2], ...block.slice(1)];
      let last = -1;
      for (let i = 0; i < block.length && titleLike(block[i]); i++) if (isTitleLine(block[i]) || isHeading([block[i]]) || isLevelLine(block[i])) last = i;
      if (block.length < 2 || last < 0) return [block];
      return [...block.slice(0, last + 1).map((line) => [line]), ...(last + 1 < block.length ? [block.slice(last + 1)] : [])];
    });
    const titled = lined.filter((block) => !(block.length === 1 && isTitleLine(block[0])));
    // A heading typed straight before its text, with no blank line, is set apart from it. One typed straight after
    // a paragraph is mostly the end title of what that paragraph closes (… abhinandīti. / Vammikasuttaṃ tatiyaṃ.),
    // set apart as a closing line; it opens the next division only after the words that end an introduction or a
    // part (… uddasaṃ āgacchanti. / Paṭhamasaṅghādiseso.; Balakathā samattā / Suññatā kathā).
    // An end title has an ordinal (Vammikasuttaṃ tatiyaṃ., Pañcama sikkhāpadaṃ) or follows the words that end a
    // division (… abhinandīti, … ādikammikassāti, … niṭṭhitā); a heading numbered in digits (70. Mahā nipāto.) or
    // without either (… osadhanti. / Kosambakkhandhakaṃ.) opens the next. A line in a verse that runs on (… āḷavakena
    // ca, / Devadūtā … vaggo) is no heading.
    const opensAfter = /(?:āgacchanti|samatt\S*)[.:]?[\s\d.\-]*$/;
    const hasOrdinal = new RegExp(`(?:^|[\\s-])(?:${ORDINALS})|\\S+(?:tim|sam)(?:o|aṃ|ā|e)\\.?$`, "i");
    const endsDivision = /(?:abhinand\S*|ādikammik\S*|niṭṭhit\S*|pakittit\S*)[.’"”\s\d\-]*$/i;
    // A summary (Tassa uddānaṃ:) follows the end of what it sums up.
    const isSummary = (block: string[] | undefined) => !!block && /^(?:(?:tass|tatr|tatth|ath)a?\s*)?(?:vagg)?uddānaṃ/i.test(block[0].replace(/^[-\s\d.]+/, ""));
    const separated = titled.flatMap((block, index) => {
      if (block.length > 1 && isHeading([block[0]])) return [[block[0]], block.slice(1)];
      if (block.length > 1 && isHeading([block.at(-1)!])) {
        const heading = block.at(-1)!;
        const before = block.at(-2)!;
        if (/,[\s\d.\-]*$/.test(before)) return [block];
        if (isSummary(titled[index + 1]) || book.closesOnly?.test(titleOf(heading))) return [block.slice(0, -1), [`${CLOSE}${heading}`]];
        // … or after a title of its own (Cīvaravaggo / Paṭhamakaṭhinasikkhāpadaṃ).
        const opens =
          /^\d+\.\s/.test(heading) ||
          opensAfter.test(before) ||
          (before.length < 40 && /^\p{L}[\p{L} ]*$/u.test(before)) ||
          !(hasOrdinal.test(heading.replace(/^[-–\d.\s]+/, "")) || endsDivision.test(before));
        return [block.slice(0, -1), opens ? [heading] : [`${CLOSE}${heading}`]];
      }
      return [block];
    }).flatMap((block) => {
      if (!book.innerEndTitles) return [block];
      const pieces: string[][] = [];
      let rest = block;
      for (;;) {
        const at = rest.findIndex((line, i) => i > 0 && i < rest.length - 1 && isHeading([line]) && hasOrdinal.test(line.replace(/^[-–\d.\s]+/, "").slice(titleOf(line).length)));
        if (at < 0) break;
        pieces.push(rest.slice(0, at), [rest[at]]);
        rest = rest.slice(at + 1);
      }
      return [...pieces, rest];
    }).flatMap((block) =>
      block.length > 1 && !block[0].startsWith(CLOSE) && isLevelLine(block.at(-1)!) && !/,[\s\d.\-]*$/.test(block.at(-2)!) ? [block.slice(0, -1), [block.at(-1)!]] : [block]
    );
    const parts: Array<{ title: string | null; blocks: string[][]; levels?: Array<string | null> }> = [];
    // A closing title (Mettasuttaṃ at a sutta's end, Sekhabalavaggo paṭhamo, … niṭṭhitā at a book's) is kept, as the
    // editions keep it, as a line of its own at the end of what it closes, marked and without a number: the editions
    // don't number it either.
    const closing = (line: string) => [line.startsWith(CLOSE) ? line : `${CLOSE}${line}`];
    const isCloser = (line: string) => line.length < 80 && ((parts.length > 0 && stem(titleOf(line)) === stem(parts.at(-1)!.title ?? "")) || /niṭṭhit/.test(line));
    if (book.numbered) {
      // Titles counted in order (1. Saraṇagamanaṃ … 8. Nidhikaṇḍasuttaṃ), wherever they fall in a paragraph, so a
      // stanza's numbered first word (1. Karaṇīyamatthakusalena) isn't one; and a title standing alone without its
      // number (Mettasuttaṃ.) that isn't the current one's closing.
      for (const block of titled) {
        let current: string[] = [];
        const flush = () => {
          if (current.length && parts.length) parts.at(-1)!.blocks.push(current);
          current = [];
        };
        for (const line of block) {
          const numbered = line.match(/^(\d+)\.\s*[^\s,]+?\d*\.?$/);
          const alone = block.length === 1 && /suttaṃ\.?$/.test(line) && !isCloser(line);
          if ((numbered && Number(numbered[1]) === parts.length + 1) || (alone && parts.length > 0)) {
            flush();
            parts.push({ title: titleOf(line), blocks: [] });
          } else if (isCloser(line)) {
            flush();
            if (parts.length) parts.at(-1)!.blocks.push(closing(line));
          } else current.push(line);
        }
        flush();
      }
    }
    // What comes before the book's first heading (the Verañja section before the Pārājika's first rule, the
    // Theragāthā's opening verses) opens its first chapter, its short title lines (Bhikkhuvibhaṅgo, Sagāthavaggo)
    // set as headings without a number.
    const leading: string[][] = [];
    // An end title naming another division than the current one (Sabhiyasuttaṃ niṭṭhitaṃ, in what began as the
    // Māgha's) closes a division whose heading the edition leaves out: what follows the last division's end title
    // is that division.
    const closeWith = (line: string) => {
      const current = parts.at(-1)!;
      const title = endTitleOf(line);
      // Only a division of the current one's kind (a sutta after a sutta, not a nipāta after a vagga), unless the end
      // title has its ordinal (Gijjhavaggo paṭhamo., after the Jātaka's Aṭṭhakanipāta).
      const ordinalled = hasOrdinal.test(line.replace(CLOSE, "").replace(/^[-–\d.\s]+/, "").slice(title.length));
      const sameKind = stem(title).slice(-4) === stem(current.title ?? "").slice(-4) || ordinalled;
      if (title && sameKind && stem(title) !== "vagg" && !near(title, current.title ?? "") && isHeading([title])) {
        // After the last division's end title, or, where there's none, from a vagga numbered one, which starts a
        // division's count again (… Catuttho paṇṇāsako. / 1. Sagāthāvaggo, the Vedanāsaṃyutta's first).
        let at = current.blocks.findLastIndex((block) => isClosing(block) && isHeading([endTitleOf(block[0])]));
        if (at < 0) at = current.blocks.findLastIndex((block, i) => i > 0 && /^1\.\s+\S+vagg(?:o|aṃ)\.?$/.test(block[0].replace(CLOSE, ""))) - 1;
        // The last division's summary (Tassuddānaṃ: …) stays with it.
        if (at >= 0 && isSummary(current.blocks[at + 1])) {
          at++;
          while (at + 1 < current.blocks.length && isVerse(current.blocks[at + 1]) && !/^\d+\.\s/.test(current.blocks[at + 1][0])) at++;
        }
        if (at >= 0 && current.blocks.slice(at + 1).some((block) => !isClosing(block))) {
          parts.push({ title, blocks: current.blocks.splice(at + 1), levels: depths ? open.slice() : current.levels?.slice() });
          // A first vagga (Avāriyavaggo paṭhamo.) begins its nipāta, where a nipāta's own title is missing.
          if (/(?:^|\s)paṭham/i.test(line.replace(CLOSE, "").slice(1))) restarts.add(parts.at(-1)!);
        }
      }
      parts.at(-1)!.blocks.push(closing(line));
    };
    if (book.endTitles) {
      // The Apadāna names a vagga at its end, before or after its summary verses (Buddhavaggo paṭhamo / Uddānaṃ:
      // …; … gāthā ettha pakāsitā. / Sihāsanadāyakavaggo dutiyo): a vagga runs to the block that names it, and the
      // next starts after it. A numbered title heading a block (2. Ekuposathika vaggo) opens one.
      const isVagga = (line: string) => line.length < 70 && !line.includes(",") && book.headings!.test(titleOf(line).toLowerCase());
      // A vagga's summary (Uddānaṃ: …) may follow its title, and goes with it; an end title naming another vagga
      // than one already named (Kuṇḍalakesivaggo tatiyo, in what opened as the Ekuposathika vagga) starts after the
      // last summary, the edition having left out the next vagga's heading.
      const itemTitle = (line: string) => /padānaṃ\.?\s*-?$/i.test(line);
      const afterSummary = (list: string[][]) => {
        const at = list.findLastIndex((each) => isSummary(each));
        // A vagga without a summary ends with its tenth piece (… Udakadāyikātheriyāpadānaṃ dasamaṃ. -); the words join, -yā + apadānaṃ as -yāpadānaṃ.
        if (at < 0) return list.findLastIndex((each) => /padānaṃ\s+dasamaṃ\.?\s*-?$/i.test(each.at(-1)!)) + 1 || -1;
        let end = at + 1;
        while (end < list.length && isVerse(list[end]) && !itemTitle(list[end][0])) end++;
        return end;
      };
      parts.push({ title: null, blocks: [] });
      let closed = false;
      for (const block of blocks.filter((each) => !(each.length === 1 && isTitleLine(each[0])))) {
        if (closed) {
          const last = parts.at(-1)!;
          if (isSummary(block) || (isVerse(block) && !itemTitle(block[0]) && isSummary(last.blocks.findLast((each) => !isClosing(each))))) {
            last.blocks.push(block);
            continue;
          }
          parts.push({ title: null, blocks: [] });
          closed = false;
        }
        const current = parts.at(-1)!;
        if (/^\d+\.\s/.test(block[0]) && isVagga(block[0])) {
          if (current.title !== null || current.blocks.some((each) => !isClosing(each))) parts.push({ title: null, blocks: [] });
          parts.at(-1)!.title = titleOf(block[0]);
          if (block.length > 1) parts.at(-1)!.blocks.push(block.slice(1));
          continue;
        }
        const at = block.findIndex((line) => !/^\d+\.\s/.test(line) && isVagga(line));
        if (at < 0) {
          current.blocks.push(block);
          continue;
        }
        const title = titleOf(block[at]);
        if (current.title !== null && !near(title, current.title)) {
          const end = afterSummary(current.blocks);
          if (end > 0 && end < current.blocks.length) parts.push({ title, blocks: current.blocks.splice(end) });
        }
        const named = parts.at(-1)!;
        named.title ??= title;
        if (at > 0) named.blocks.push(block.slice(0, at));
        named.blocks.push(closing(block[at]));
        if (at + 1 < block.length) named.blocks.push(block.slice(at + 1));
        closed = true;
      }
      // What's left between the vaggas without a title of its own (Therāpadānaṃ samattaṃ, before the Therī-apadāna)
      // goes with the vagga before it.
      for (let i = parts.length - 1; i > 0; i--) {
        if (parts[i].title === null) parts[i - 1].blocks.push(...parts.splice(i, 1)[0].blocks);
      }
    }
    const source = book.numbered || book.endTitles ? [] : separated;
    // The divisions above the chapters (a nikāya's vaggas and paṇṇāsas, the nipātas, a vibhaṅga's kaṇḍas): a title
    // opening one (3. Opammavaggo, 1. Ekakanipāto) gives it to the chapters after it; one closing it (Opammavaggo
    // tatiyo., Dukanipāto samatto.) gives it, too, to the chapters since the last such division ended that have none,
    // where the edition leaves the opening out (… Sīhanādavaggo dutiyo.). An opening title stays in the text, at the
    // head of the chapter after it; a closing one at the end of the chapter before.
    const depths = book.levels?.length ?? (book.levelsByFile ? 1 : 0);
    const open: Array<string | null> = Array.from({ length: depths }, () => null);
    const since: number[] = Array.from({ length: depths }, () => 0);
    let opening: string[][] = [];
    const levelOf = (line: string) => {
      if (!isLevelLine(line)) return null;
      const title = endTitleOf(line);
      const depth = book.levels!.findIndex((pattern) => pattern.test(title.toLowerCase().replace(/\s+/g, "")));
      // The same title again (Sattakanipāto, twice at its volume's head) only repeats it.
      const closes = /niṭṭhit|samatt/i.test(line) || hasOrdinal.test(line.replace(CLOSE, "").replace(/^[-–\d.\s]+/, "").slice(title.length));
      return { depth, title, closes };
    };
    // A chapter whose heading counts from one again (1. Avāriyavaggo) may be where an unmarked division began.
    const restarts = new Set<object>();
    const startPart = (title: string | null, line = "") => {
      parts.push({ title, blocks: opening, levels: open.slice() });
      if (/^1\.\s/.test(line)) restarts.add(parts.at(-1)!);
      opening = [];
    };
    const closeLevel = (depth: number, title: string) => {
      const range = parts.slice(since[depth]);
      if (open[depth] !== null && !near(title, open[depth]!)) {
        // The open one ended unmarked (the Jātaka's Pañcakanipāta, before "Chakkanipātaṃ niṭṭhitaṃ"): this one began at
        // the last chapter in it to count from one again.
        const at = range.findLastIndex((part) => restarts.has(part));
        if (at > 0) for (const part of range.slice(at)) part.levels![depth] = title;
        else if (parts.length) parts.at(-1)!.levels![depth] = title;
      } else for (const part of range) if (part.levels && part.levels[depth] == null) part.levels[depth] = title;
      for (let each = depth; each < open.length; each++) {
        open[each] = null;
        since[each] = parts.length;
      }
    };
    // A level's end title naming a level that's also a chapter's kind (the Jātaka's Navakanipātaṃ niṭṭhitaṃ, its
    // nipāta without a heading of its own): what follows the last such end title in the chapter is that chapter.
    const endLevel = (depth: number, title: string) => {
      const current = parts.at(-1);
      if (current && /niṭṭhit|samatt/i.test(title + "") !== null && isHeading([title]) && !near(title, current.title ?? "") && !near(title, current.levels?.[depth] ?? "")) {
        const endsLevel = (each: string[]) => each.some((other) => /niṭṭhit|samatt/i.test(other) && levelOf(other)?.depth === depth);
        const at = current.blocks.findLastIndex(endsLevel);
        if (at >= 0 && current.blocks.slice(at + 1).some((each) => !isClosing(each))) {
          const levels = Array.from({ length: depths }, (_, each) => (each === depth ? title : null));
          parts.push({ title, blocks: current.blocks.splice(at + 1), levels });
        }
      }
      closeLevel(depth, title);
    };
    for (const [index, block] of source.entries()) {
      if (block[0].startsWith(LEVEL)) {
        if (open[0] !== null) closeLevel(0, open[0]);
        open[0] = block[0].slice(1);
        continue;
      }
      // A level's end title inside a block (a summary's last line, … Chakkanipātaṃ niṭṭhitaṃ.) closes it, the block
      // staying as it is.
      if (block.length > 1) {
        for (const line of block) {
          const inner = /niṭṭhit|samatt/i.test(line) ? levelOf(line) : null;
          if (!inner) continue;
          endLevel(inner.depth, inner.title);
        }
      }
      const level = block.length === 1 ? levelOf(block[0]) : null;
      if (level) {
        if (level.closes) {
          endLevel(level.depth, level.title);
          if (parts.length) parts.at(-1)!.blocks.push(closing(block[0]));
          else leading.push(closing(block[0]));
          continue;
        }
        if (open[level.depth] !== null && !near(level.title, open[level.depth]!)) closeLevel(level.depth, open[level.depth]!);
        open[level.depth] = level.title;
        for (let depth = level.depth + 1; depth < open.length; depth++) open[depth] = null;
        for (let depth = level.depth; depth < open.length; depth++) since[depth] = parts.length;
        // A title that's both (the Jātaka's Aṭṭhakanipāto, with no vaggas under it; a kaṇḍa with its opening words)
        // goes on to open its chapter too; the rest stays as a line heading the next chapter.
        if (!(isHeading(block) && !isHeading(source[index + 1] ?? []))) {
          if (parts.length || leading.length) opening.push(closing(block[0]));
          else leading.push(closing(block[0]));
          continue;
        }
      }
      if (isHeading(block)) {
        const title = titleOf(block[0]);
        // The same title again, a bare "Vaggo paṭhamo", or a heading with no text of its own before the next heading
        // or a summary (Dantabhūmi suttaṃ pañcamaṃ / Bhūmija suttaṃ; Mahāvaggo. / Tassa uddānaṃ:): an end title.
        const endTitle = stem(title) === "vagg" || !!book.closesOnly?.test(title) || isHeading(source[index + 1] ?? []) || isSummary(source[index + 1]);
        if (parts.length && (near(parts.at(-1)!.title ?? "", title) || endTitle)) {
          closeWith(block[0]);
          continue;
        }
        startPart(title, block[0]);
      } else if (parts.length) {
        // A division's closing title (Mettasuttaṃ, Saraṇagamanaṃ. 1) and a book's colophon (… niṭṭhitā).
        const current = parts.at(-1)!;
        if (isClosing(block) || (block.length === 1 && block[0].length < 80 && (near(titleOf(block[0]), current.title ?? "") || /niṭṭhit|samatt/.test(block[0])))) {
          closeWith(block[0]);
          continue;
        }
        current.blocks.push(...opening, block);
        opening = [];
      } else leading.push(...opening.splice(0), block);
    }
    if (parts.length && leading.length) {
      const asTitle = (block: string[]) => block.length === 1 && block[0].length < 60 && !/[,;:?!"]/.test(block[0]) && !/^namo tassa/i.test(block[0]);
      parts[0].blocks.unshift(...leading.map((block) => (asTitle(block) ? closing(block[0]) : block)));
    }
    // Without headings, the book in parts; a division too long for one page, in parts of some 60,000 characters.
    // A part with text, not just a closing title.
    const withText = parts.filter((part) => part.blocks.some((block) => !isClosing(block)));
    // A "part" with a single row of text is no chapter: mostly a vagga's closing title, named differently from the
    // heading it closes, with the vagga's summary verses (Sīlavaggo, then Tassuddānaṃ: …), or a heading spelt a
    // second way (Hassasadhamma beside Hassadhamma). It goes with the chapter before it, its title as a closing line.
    // A kaṇḍa's heading with no more than its opening words (Saṅghādisesakaṇḍo, Terasakaṃ, Ime kho…) goes, the
    // other way, with the chapter after it, which it opens.
    const found: typeof withText = [];
    let carried: string[][] = [];
    withText.forEach((part, index) => {
      const rows = part.blocks.filter((block) => !isClosing(block)).length;
      const own = [...carried, ...part.blocks];
      carried = [];
      if (rows <= 2 && /kaṇḍ(?:o|aṃ)$/.test(part.title ?? "") && index < withText.length - 1) carried = [closing(part.title ?? ""), ...own];
      else if (rows <= 1 && found.length) found.at(-1)!.blocks.push(closing(part.title ?? ""), ...own);
      else found.push({ ...part, blocks: own });
    });
    if (book.levelsByChapter) {
      found.forEach((part, index) => {
        const level = book.levelsByChapter!.find(([last]) => index < last);
        if (level) part.levels = [level[1]];
      });
    }
    const whole: typeof found = found.length >= 2 ? found : [{ title: null, blocks }];
    const divisions: Array<{ title: string | null; part: number | null; blocks: string[][]; levels?: Array<string | null> }> = whole.flatMap((division) => {
      const pieces: string[][][] = [[]];
      let size = 0;
      for (const block of division.blocks) {
        const length = block.join(" ").length;
        if (size + length > 60000 && pieces.at(-1)!.length) {
          pieces.push([]);
          size = 0;
        }
        pieces.at(-1)!.push(block);
        size += length;
      }
      return pieces.map((piece, index) => ({ title: division.title, part: pieces.length > 1 ? index + 1 : null, blocks: piece, levels: division.levels }));
    });
    // Each segment's place in the PTS edition: where its first line stands, found in order among the book's lines;
    // shown where a PTS page begins (D I 1), the volume left out of a work in one (Dhp 1, Sn 1, Kv 317).
    let cursor = 0;
    let last = "";
    const placeOf = (block: string[]) => {
      const first = block[0]?.replace(CLOSE, "");
      for (let i = cursor; i < Math.min(places.length, cursor + 4000); i++) {
        if (places[i][0] === first) {
          cursor = i + 1;
          last = places[i][1];
          break;
        }
      }
      return last;
    };
    const ONE_VOLUME = new Set(["Dhp", "Sn", "Ud", "It", "Khp", "Vv", "Pv", "Bv", "Cp", "Th", "Thī", "Dhs", "Dhātuk", "Pp", "Kv", "Vibh"]);
    const cited = (place: string) => {
      if (!place) return "";
      // abbreviation|volume|page; a volume's part (Ap Ia, Nidd Ib) is cited as the volume.
      const [abbr, roman, page] = place.split("|");
      return ONE_VOLUME.has(abbr) ? `${abbr} ${page}` : `${abbr} ${roman.replace(/[a-z]+$/, "")} ${page}`;
    };
    divisions.forEach((division, index) => {
      const n = index + 1;
      const pages = (() => {
        let previous = "";
        return division.blocks.map((block) => {
          const reference = cited(placeOf(block));
          // A heading or end title is shown without a number, so without a reference: the next row takes it.
          if (isClosing(block)) return null;
          const shown = reference && reference !== previous ? reference : null;
          previous = reference || previous;
          return shown;
        });
      })();
      const part = division.part ? ` (${division.part})` : "";
      chapters.push({
        ref: [book.id, String(n)],
        label: division.title
          ? { bn: `${paliInBengali(division.title)}${division.part ? ` (${bnDigits(division.part)})` : ""}`, en: `${division.title}${part}` }
          : { bn: `অংশ ${bnDigits(n)}`, en: `Part ${n}` },
        section: { bn, en: book.en },
        cite: { bn: `${bn} ${bnDigits(n)}`, en: `${book.abbr} ${n}` },
        segments: division.blocks.map((block) => ({ pi: segmentOf(block) })),
        // Closing titles take no number; the rest are counted without them.
        numbers: (() => {
          let count = 0;
          return division.blocks.map((block) => (isClosing(block) ? null : String(++count)));
        })(),
        kinds: division.blocks.map((block) => (isClosing(block) ? "closing" : isVerse(block) ? "verse" : "paragraph")),
        ...(pages.some(Boolean) ? { pages } : {}),
        ...(division.levels?.some(Boolean) ? { levels: division.levels.filter((level): level is string => !!level).map((level) => ({ bn: paliInBengali(level), en: level })) } : {}),
      });
    });
  }
  return chapters;
}

/**
 * The Tipiṭaka in Pali, on SuttaCentral's structure (scripts/suttacentral.mts): the Mahāsaṅgīti text, a chapter to
 * each sutta, rule or run of short suttas, under the levels above it (the Saṃyutta's SN 12.15 under Nidānavagga,
 * Nidānasaṃyutta, Āhāravagga), its rows its paragraphs, cited as SuttaCentral cites them (SN 12.15:2), with the
 * PTS edition's volume and page where one begins (S II 17). Beside it, to switch on, the two other editions lined up
 * with its rows word by word (alignBook): the Buddha Jayanti edition (readBjtTipitaka, its own paragraphs as the
 * GRETIL text parts them) and the PTS edition; and the Mahāsaṅgīti's own notes of the editions' other readings.
 * The three editions are one recension, the Theravāda canon as printed in Burma, Sri Lanka and London.
 */
function buildTipitaka() {
  const dir = path.join(ROOT, "assets", "books", "Tipitaka");
  const sc = path.join(dir, "SuttaCentral");
  if (!fs.existsSync(path.join(sc, "root"))) return console.log("tipitaka: no SuttaCentral text, left as built");
  const bjt = readBjtTipitaka();
  const vinaya = { bn: "বিনয়পিটক", en: "Vinaya Piṭaka" };
  const sutta = { bn: "সুত্তপিটক", en: "Sutta Piṭaka" };
  const abhidhamma = { bn: "অভিধম্মপিটক", en: "Abhidhamma Piṭaka" };
  const khuddaka = { bn: "খুদ্দকনিকায়", en: "Khuddaka Nikāya" };
  const suttavibhanga = { bn: "সুত্তৱিভঙ্গ", en: "Suttavibhaṅga" };
  const khandhaka = { bn: "খন্ধক", en: "Khandhaka" };
  // Each book's name and place: its piṭaka, and the heading above it among the piṭaka's books.
  const BOOKS: Record<string, [en: string, group: Bilingual, subgroup?: Bilingual]> = {
    parajika: ["Pārājika", vinaya, suttavibhanga], pacittiya: ["Pācittiya", vinaya, suttavibhanga], mahavagga: ["Mahāvagga", vinaya, khandhaka], cullavagga: ["Cullavagga", vinaya, khandhaka],
    parivara: ["Parivāra", vinaya], patimokkha: ["Pātimokkha", vinaya], dn: ["Dīghanikāya", sutta], mn: ["Majjhimanikāya", sutta], sn: ["Saṃyuttanikāya", sutta], an: ["Aṅguttaranikāya", sutta],
    khp: ["Khuddakapāṭha", sutta, khuddaka], dhp: ["Dhammapada", sutta, khuddaka], ud: ["Udāna", sutta, khuddaka], iti: ["Itivuttaka", sutta, khuddaka], snp: ["Suttanipāta", sutta, khuddaka],
    vv: ["Vimānavatthu", sutta, khuddaka], pv: ["Petavatthu", sutta, khuddaka], thag: ["Theragāthā", sutta, khuddaka], thig: ["Therīgāthā", sutta, khuddaka], ap: ["Apadāna", sutta, khuddaka],
    bv: ["Buddhavaṃsa", sutta, khuddaka], cp: ["Cariyāpiṭaka", sutta, khuddaka], ja: ["Jātaka", sutta, khuddaka], mnd: ["Mahāniddesa", sutta, khuddaka], cnd: ["Cūḷaniddesa", sutta, khuddaka],
    ps: ["Paṭisambhidāmagga", sutta, khuddaka], ne: ["Nettippakaraṇa", sutta, khuddaka], pe: ["Peṭakopadesa", sutta, khuddaka], mil: ["Milindapañha", sutta, khuddaka],
    dhs: ["Dhammasaṅgaṇī", abhidhamma], vibh: ["Vibhaṅga", abhidhamma], dhatu: ["Dhātukathā", abhidhamma], pug: ["Puggalapaññatti", abhidhamma], kv: ["Kathāvatthu", abhidhamma],
    yam: ["Yamaka", abhidhamma], patth: ["Paṭṭhāna", abhidhamma],
  };
  const chapters: ShastraChapter[] = [];
  const groups: Record<string, Bilingual> = {};
  const subgroups: Record<string, Bilingual | undefined> = {};
  // Each book's chapters as read, for the Pātimokkha's Bengali, taken from the Vibhaṅga's.
  const read = new Map<string, ReturnType<typeof readScBook>>();
  for (const book of SC_BOOKS) {
    const [en, group, subgroup] = BOOKS[book.id];
    groups[book.id] = group;
    subgroups[book.id] = subgroup;
    const bn = paliInBengali(en);
    const own = readScBook(sc, book);
    read.set(book.id, own);
    // The rows of text, in order, to line the other editions up with.
    const rows = own.flatMap((chapter) => chapter.rows.filter((row) => row.kind !== "closing"));
    const texts = rows.map((row) => row.text);
    const bjtRows = bjt.filter((chapter) => chapter.ref[0] === book.id).flatMap((chapter) => chapter.segments.filter((_, at) => chapter.kinds?.[at] !== "closing").map((segment) => segment.pi ?? ""));
    const bjtTexts = bjtRows.length ? alignBook(texts, textOfRows(bjtRows)) : null;
    const ptsBook = PTS_BOOKS[book.id];
    const ptsTexts = ptsBook ? alignBook(texts, readPts(dir, ptsBook.files), ptsBook.span) : null;
    const share = (alignment: ReturnType<typeof alignBook> | null) => (alignment ? `${alignment.texts.filter(Boolean).length} of ${rows.length} rows, ${Math.round((alignment.matched / Math.max(1, alignment.words)) * 100)}% of words` : "none");
    // The Bengali translation, lined up with all the rows (end titles too). The Jātaka's gives its verses beside the
    // Pali's, and its stories, which the Pali hasn't, as a commentary told before the verses they lead to.
    const jataka = book.id === "ja" ? bengaliJataka(path.join(dir, "Bengali"), own, paliInBengali) : null;
    const bengali: { texts: Array<Array<string | null>>; report: string } | null = jataka
      ? jataka
      : book.id === "patimokkha"
        ? bengaliPatimokkha(path.join(dir, "Bengali"), own, { parajika: read.get("parajika") ?? [], pacittiya: read.get("pacittiya") ?? [] }, paliInBengali)
        : alignBengaliBook(path.join(dir, "Bengali"), book.id, own, paliInBengali);
    console.log(`  ${book.id}: ${own.length} chapters; BJT ${share(bjtTexts)}; PTS ${share(ptsTexts)}; Bengali ${bengali ? bengali.report : "none"}`);
    let at = 0;
    for (const [index, chapter] of own.entries()) {
      let previous = "";
      const abbr = book.abbr(chapter.uid);
      // The rows, with a Jātaka's story told before the rows it leads to (and after the last), as commentary rows.
      const story = jataka?.stories[index];
      const segments: ShastraSegment[] = [];
      const numbers: Array<string | null> = [];
      const kinds: SegmentKind[] = [];
      const pages: Array<string | null> = [];
      // The chapter's Pali words, to find the Pali the Bengali volumes left in their translation (not the Jātaka's,
      // whose Bengali verses are set against the Pali's on their own).
      const paliWords = jataka ? null : paliWordsOf(chapter.rows.map((row) => paliInBengali(row.text.replace(/<[^>]+>/g, " "))));
      const tell = (place: number) => {
        if (!story?.[place]) return;
        segments.push({ "bn-story": sefariaVerse(story[place]!) });
        numbers.push(null);
        kinds.push("commentary");
        pages.push(null);
      };
      chapter.rows.forEach((row, place) => {
        tell(place);
        const segment: ShastraSegment = { pi: row.text };
        const bn = bengali?.texts[index][place];
        const cleaned = bn && (paliWords ? withoutPaliLines(withoutQuotedPali(bn), paliWords) : withoutQuotedPali(bn));
        if (cleaned && cleaned.replace(/<[^>]+>/g, "").trim()) segment.bn = sefariaVerse(cleaned);
        if (row.kind !== "closing") {
          const bjtText = bjtTexts?.texts[at];
          const ptsText = ptsTexts?.texts[at];
          at++;
          if (bjtText) segment["pi-bjt"] = bjtText;
          if (ptsText) segment.pts = ptsText;
        }
        if (row.variants) segment["pi-variants"] = row.variants;
        segments.push(segment);
        numbers.push(row.number);
        kinds.push(row.kind);
        pages.push(row.pts && row.pts !== previous ? row.pts : null);
        previous = row.pts || previous;
      });
      tell(chapter.rows.length);
      chapters.push({
        ref: [book.id, ...chapter.ref],
        label: { bn: paliInBengali(chapter.title), en: chapter.title },
        section: { bn, en },
        cite: { bn: `${bn} ${bnDigits(chapter.cite.slice(abbr.length).trim())}${/[ :.]$/.test(chapter.cite) && !/[:.]$/.test(chapter.cite) ? " " : ""}`, en: chapter.cite },
        segments,
        numbers,
        kinds,
        ...(chapter.rows.some((row) => row.pts) ? { pages } : {}),
        ...(chapter.levels.length ? { levels: chapter.levels.map((level) => ({ bn: paliInBengali(level), en: level })) } : {}),
      });
    }
  }
  const sections = sectionsOf(chapters, (chapter) => chapter.ref[0]).map((section) => ({
    ...section,
    group: groups[section.id],
    ...(subgroups[section.id] ? { subgroup: subgroups[section.id] } : {}),
    list: true,
  }));
  const pali = (id: string, label: Bilingual, edition: Bilingual, source: string, license: Bilingual, hidden = false): ShastraVersion => ({
    id,
    lang: "pi",
    script: "Deva",
    direction: "ltr",
    label,
    edition,
    source,
    license,
    original: true,
    sanskrit: true,
    romanized: true,
    ...(hidden ? { hidden } : {}),
  });
  writeWork(
    {
      slug: "tipitaka",
      title: { bn: "তিপিটক", en: "The Tipiṭaka" },
      originalTitles: [{ text: "তিপিটক", lang: "pi", script: "Beng", label: { bn: "পালি", en: "Pali" } }],
      author: { bn: "ঐতিহ্য অনুসারে বুদ্ধের বাণী, প্রথম সংগীতিতে সংকলিত", en: "By tradition, the word of the Buddha, gathered at the First Council" },
      date: { bn: "খ্রিস্টপূর্ব পঞ্চম শতক থেকে মুখে মুখে; খ্রিস্টপূর্ব প্রথম শতকে শ্রীলঙ্কায় লেখা হয়", en: "Oral from the 5th century BCE; written down in Sri Lanka in the 1st century BCE" },
      period: -400,
      about: {
        bn: "থেরবাদ বৌদ্ধধর্মের পালি ধর্মগ্রন্থ, তিনটে পিটকে (ভাগে): বিনয় (সংঘের নিয়ম), সুত্ত (বুদ্ধের উপদেশ, পাঁচটা নিকায়ে, ধম্মপদ আর জাতকসহ) আর অভিধম্ম (ধর্মের বিশ্লেষণ)। মূল পাঠ মহাসংগীতি সংস্করণের, মায়ানমারের ষষ্ঠ সংগীতির (১৯৫৪–৫৬) পাঠ ধরে। বিন্যাস এরকম: প্রতিটা সুত্ত (বা বিনয়ের প্রতিটা নিয়ম) একটা অধ্যায়, তার ওপরে বগ্গ, সংযুত্ত বা নিপাত; উদ্ধৃতিও সেভাবে, যেমন SN 12.15:2 মানে সংযুত্তনিকায়ের ১২ নম্বর সংযুত্তের ১৫ নম্বর সুত্তের দ্বিতীয় অনুচ্ছেদ। অনুচ্ছেদের পাশে পালি টেক্সট সোসাইটির (PTS) সংস্করণের খণ্ড আর পৃষ্ঠা, যেখানে সেখানে নতুন পৃষ্ঠা শুরু (যেমন S II 17)। কলামের মেনুতে আরও দুটো সংস্করণ, প্রতিটা অনুচ্ছেদের পাশে শব্দ ধরে মেলানো: শ্রীলঙ্কার বুদ্ধ জয়ন্তী সংস্করণ আর পালি টেক্সট সোসাইটির নিজের পাঠ; আর মহাসংগীতির টীকায় দেওয়া অন্য সংস্করণের পাঠভেদ। পালির পাশে বাংলা অনুবাদ, পবিত্র ত্রিপিটক থেকে, অনুচ্ছেদ ধরে মেলানো। এই তিনটে একই গ্রন্থের তিন সংস্করণ, আলাদা পাঠধারা নয়: তফাত কিছু শব্দে, অনুচ্ছেদ ভাগে আর পুনরাবৃত্তি ছোট করার ধরনে। মায়ানমারের সংস্করণে খুদ্দকনিকায়ে তিনটে বই বেশি: নেত্তিপ্পকরণ, পেটকোপদেস আর মিলিন্দপঞ্‌হ। পালি দেখানো হয় বাংলা হরফে; চাইলে দেবনাগরী বা রোমান হরফেও দেখা যায়।",
        en: "The Pali scripture of Theravāda Buddhism, in three piṭakas: the Vinaya (the rules of the Saṅgha), the Sutta (the Buddha's discourses, in five nikāyas, with the Dhammapada and the Jātaka) and the Abhidhamma (the analysis of the Dhamma). The text is the Mahāsaṅgīti edition, after the Sixth Council in Myanmar (1954–56). Each sutta (or each rule of the Vinaya) is a chapter, under its vagga, saṃyutta or nipāta, and cited by its numbers (SN 12.15:2, the second paragraph of the fifteenth sutta of the twelfth saṃyutta). Beside the paragraphs stand the volume and page of the Pali Text Society's edition where one of its pages begins (S II 17). The columns' menu has two more editions, lined up with each paragraph word by word, Sri Lanka's Buddha Jayanti edition and the Pali Text Society's own text, and the Mahāsaṅgīti's notes of the other editions' readings. Beside the Pali stands a Bengali translation, the Pabitra Tripiṭaka's, lined up paragraph by paragraph. The three are editions of one text, not recensions apart: they differ in some words, in how they part paragraphs and in how they shorten repetitions. The Burmese edition has three books more in the Khuddaka Nikāya, the Nettippakaraṇa, the Peṭakopadesa and the Milindapañha. The Pali is shown in Bengali script, or in Devanagari or Roman letters.",
      },
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: [
        pali(
          "pi",
          { bn: "পালি (মহাসংগীতি)", en: "Pali (Mahāsaṅgīti)" },
          { bn: "মহাসংগীতি তিপিটক, ষষ্ঠ সংগীতির পাঠ ধরে; সুত্তসেন্ট্রালের bilara-data-র পাঠ", en: "The Mahāsaṅgīti Tipiṭaka, after the Sixth Council's text; SuttaCentral's bilara-data" },
          "https://github.com/suttacentral/bilara-data",
          { bn: "CC0", en: "CC0" }
        ),
        {
          id: "bn",
          lang: "bn",
          script: "Beng",
          direction: "ltr",
          label: { bn: "বাংলা অনুবাদ", en: "Bengali translation" },
          edition: {
            bn: "পবিত্র ত্রিপিটক (২৫ খণ্ড), ত্রিপিটক পাবলিশিং সোসাইটি, বাংলাদেশ; নানা অনুবাদকের, ছাপা বই থেকে ইউনিকোডে আনা পাঠ। মহাসংগীতির অনুচ্ছেদের সঙ্গে মেলানো অনুচ্ছেদের নম্বর, সুত্তের শিরোনাম আর নাম ধরে, বাকিটা দৈর্ঘ্য ধরে, তাই কোথাও কোথাও এক-আধ অনুচ্ছেদ সরে থাকতে পারে। পাতিমোক্খের আলাদা অনুবাদ নেই: তার নিয়মগুলো পারাজিক আর পাচিত্তিয়ের অনুবাদ থেকে নেওয়া, যেখানে বিভঙ্গ নিয়মটা উদ্ধৃত করে অনুবাদ করেছে (ভিক্ষুণীদের যেসব নিয়ম ভিক্ষুদের সঙ্গে এক, সেগুলোর নেই)। জাতকের অনুবাদ ঈশানচন্দ্র ঘোষের, জাতকার্থবর্ণনা থেকে: এখানে তার গাথাগুলো, পালির গাথার পাশে ক্রমে বসানো (বড় জাতকে অনুবাদের দেওয়া গাথার নম্বর ধরে, নইলে লাইনের মাপে), আর গল্পটা ব্যাখ্যার মেনুতে; ধম্মপদের অনুবাদে আগে বাংলা হরফে পালি",
            en: "Pabitra Tripiṭaka (25 volumes), Tripitaka Publishing Society, Bangladesh; by many translators, the printed volumes converted to Unicode. Lined up with the Mahāsaṅgīti's paragraphs by the paragraph numbers, the suttas' headings and the names in them, the rest by length, so here and there a paragraph or so may sit a row off. The Pātimokkha has no translation of its own: its rules are taken from the Pārājika's and the Pācittiya's, where the Vibhaṅga quotes each rule and translates it (not the nuns' rules shared with the monks). The Jātaka's is Ishanchandra Ghosh's, from the Jātakatthavaṇṇanā: here its verses, set beside the Pali's in order (in the long jātakas by the translation's own verse numbers, elsewhere by their lines), and its stories in the commentary menu; the Dhammapada's gives each verse in Pali, in Bengali letters, first",
          },
          source: "",
          license: { bn: "© ত্রিপিটক পাবলিশিং সোসাইটি", en: "© Tripitaka Publishing Society" },
        },
        {
          // The Jātaka's stories, which hold its verses (bengaliJataka): told before the verses they lead to.
          id: "bn-story",
          lang: "bn",
          script: "Beng",
          direction: "ltr",
          label: { bn: "জাতকের গল্প (ঈশানচন্দ্র ঘোষ)", en: "The Jātaka's stories (Ishanchandra Ghosh)" },
          edition: {
            bn: "ঈশানচন্দ্র ঘোষের অনুবাদ, ফৌসবোলের সম্পাদিত জাতকার্থবর্ণনা থেকে; পবিত্র ত্রিপিটকে পুনর্মুদ্রিত। প্রতিটা গল্প বর্তমানের কথা, অতীতের কথা আর সমবধান নিয়ে; গাথাগুলো বাংলা অনুবাদের কলামে, পালির গাথার পাশে",
            en: "Ishanchandra Ghosh's translation of the Jātakatthavaṇṇanā in Fausbøll's edition, reprinted in the Pabitra Tripiṭaka. Each story with its story of the present, its story of the past and the identifications; its verses are in the Bengali translation's column, beside the Pali's",
          },
          source: "",
          license: { bn: "© ত্রিপিটক পাবলিশিং সোসাইটি", en: "© Tripitaka Publishing Society" },
          comments: "commentary",
        },
        pali(
          "pi-bjt",
          { bn: "পালি (বুদ্ধ জয়ন্তী)", en: "Pali (Buddha Jayanti)" },
          {
            bn: "বুদ্ধ জয়ন্তী সংস্করণ, শ্রীলঙ্কা; শ্রীলঙ্কা ত্রিপিটক প্রকল্পের ইলেকট্রনিক পাঠ (GRETIL), পাঠভেদের টীকা বাদ; মহাসংগীতির অনুচ্ছেদের সঙ্গে শব্দ ধরে মেলানো, যেখানে মিলেছে",
            en: "The Buddha Jayanti edition, Sri Lanka, in the Sri Lanka Tripitaka Project's electronic text (GRETIL), without its variant readings; lined up with the Mahāsaṅgīti's paragraphs word by word, where it matched",
          },
          "https://gretil.sub.uni-goettingen.de/gretil.html#Pali",
          { bn: "GRETIL: শুধু রেফারেন্সের জন্য; কপিরাইট মূল সংস্করণের শর্তে", en: "GRETIL: for reference only, on the source edition's terms" },
          true
        ),
        pali(
          "pts",
          { bn: "পালি (PTS)", en: "Pali (PTS)" },
          {
            bn: "পালি টেক্সট সোসাইটির সংস্করণ, ধম্মকায় ফাউন্ডেশনের ইলেকট্রনিক পাঠ; মহাসংগীতির অনুচ্ছেদের সঙ্গে শব্দ ধরে মেলানো, যেখানে মিলেছে। চূলনিদ্দেস, যমক আর পট্ঠানে নেই (সেগুলোর PTS খণ্ডে সূচিপত্র, বা অংশত ইংরেজি)",
            en: "The Pali Text Society edition, in the Dhammakaya Foundation's electronic text; lined up with the Mahāsaṅgīti's paragraphs word by word, where it matched. Not given for the Cūḷaniddesa, the Yamaka and the Paṭṭhāna, whose PTS volumes are a register or partly in English",
          },
          "https://gretil.sub.uni-goettingen.de/gretil.html#Pali",
          { bn: "CC BY-SA 4.0, © পালি টেক্সট সোসাইটি ও ধম্মকায় ফাউন্ডেশন", en: "CC BY-SA 4.0, © the Pali Text Society and the Dhammakaya Foundation" },
          true
        ),
        {
          id: "pi-variants",
          lang: "pi",
          script: "Latn",
          direction: "ltr",
          label: { bn: "পাঠভেদ", en: "Variant readings" },
          edition: {
            bn: "মহাসংগীতি পাঠের টীকায় দেওয়া অন্য সংস্করণের পাঠ, সুত্তসেন্ট্রালের মতো, রোমান হরফে: শব্দ → অন্য পাঠ (সংস্করণ: bj বুদ্ধ জয়ন্তী, pts1ed/pts2ed PTS, sya থাই, km কম্বোডীয়, mr মরম্ম)",
            en: "The other editions' readings noted in the Mahāsaṅgīti text, as SuttaCentral gives them, in roman letters: word → other reading (editions: bj Buddha Jayanti, pts1ed/pts2ed PTS, sya Thai, km Khmer, mr Burmese)",
          },
          source: "https://github.com/suttacentral/bilara-data",
          license: { bn: "CC0", en: "CC0" },
          original: true,
          hidden: true,
        },
      ],
      sections,
    },
    chapters
  );
}

if (want("tipitaka")) buildTipitaka();

/**
 * The Daodejing (道德經): the received text in 81 chapters from the Thesaurus Linguae Sericae's TEI (via its
 * Kanripo-format text), beside James Legge's English of 1891 (Project Gutenberg). It is read in its two parts, the
 * Daojing (1–37) and the Dejing (38–81), each a page with a row per chapter, cited by chapter alone (DDJ 1).
 * Legge numbers the paragraphs inside a chapter; those numbers are kept in his text.
 */
function buildDaodejing() {
  const dir = path.join(ROOT, "assets", "books", "Chinese Works", "Daodejing", "Derived");
  const tls = JSON.parse(fs.readFileSync(path.join(dir, "TLS", "Daodejing.json"), "utf8")) as { chapters: Array<{ number: number; paragraphs: string[] }> };
  const spine = JSON.parse(fs.readFileSync(path.join(dir, "EPUB extraction", "Legge", "Legge.json"), "utf8")) as { spine: Array<{ text: string }> };
  let text = spine.spine.map((item) => item.text).join("\n");
  text = text.slice(text.indexOf("Ch. 1."));
  const end = text.search(/\*\*\* ?END|End of the Project/i);
  if (end > 0) text = text.slice(0, end);
  // Each line starting with a number is a chapter (N. 1., or N. alone for a chapter of one paragraph) or a
  // paragraph in one: a lone number that is the next chapter's, and not the next paragraph's, starts a chapter.
  const english: string[] = [];
  let chapter = 0;
  let paragraph = 0;
  let current: string[] = [];
  const close = () => {
    if (chapter) english[chapter] = current.join("\n");
  };
  for (const line of text.replace(/^Ch\. /, "").split("\n")) {
    const match = line.match(/^(\d+)\.(?: (\d+)\.)?\s*/);
    const n = match ? Number(match[1]) : NaN;
    if (match && (match[2] ? n === chapter + 1 && match[2] === "1" : n === chapter + 1 && n !== paragraph + 1)) {
      close();
      chapter = n;
      paragraph = match[2] ? 1 : 0;
      current = [match[2] ? `1. ${line.slice(match[0].length)}` : line.slice(match[0].length)];
      continue;
    }
    if (match && n === paragraph + 1) paragraph = n;
    current.push(line);
  }
  close();
  // Lines set in from the margin continue a paragraph; the rest, as in verse, keep their breaks.
  const legge = (n: number) =>
    (english[n] ?? "")
      .replace(/\n {4,}/g, " ")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join("<br>");
  const missing = Array.from({ length: 81 }, (_, i) => i + 1).filter((n) => !english[n]);
  if (missing.length) console.warn(`daodejing: no Legge for chapters ${missing.join(", ")}`);
  const parts = [
    { ref: "1", from: 1, to: 37, label: { bn: "দাওজিং (১–৩৭)", en: "Daojing (1–37)" }, han: "道經" },
    { ref: "2", from: 38, to: 81, label: { bn: "দেজিং (৩৮–৮১)", en: "Dejing (38–81)" }, han: "德經" },
  ];
  const chapters: ShastraChapter[] = parts.map((part) => {
    const range = tls.chapters.filter((each) => each.number >= part.from && each.number <= part.to);
    return {
      ref: [part.ref],
      label: part.label,
      section: { bn: "দুই ভাগ", en: "The two parts" },
      cite: "",
      heading: { text: part.han, lang: "lzh", script: "Hant" },
      segments: range.map((each) => ({ lzh: each.paragraphs.map((p) => p.trim()).filter(Boolean).join("<br>"), en: legge(each.number) })),
      numbers: range.map((each) => String(each.number)),
      kinds: range.map(() => "verse" as const),
    };
  });
  writeWork(
    {
      slug: "daodejing",
      title: { bn: "দাও দে জিং", en: "Daodejing" },
      originalTitles: [{ text: "道德經", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "ঐতিহ্য অনুসারে লাওৎসে (লাওজি)", en: "By tradition, Laozi" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব চতুর্থ শতক", en: "c. 4th century BCE" },
      period: -400,
      about: {
        bn: "দাওবাদের মূল বই। দাও (পথ) আর দে (গুণ) নিয়ে একাশিটা ছোট অধ্যায়, দুই ভাগে: দাওজিং (১–৩৭) আর দেজিং (৩৮–৮১)। চীনা পাঠ প্রচলিত একাশি অধ্যায়ের রূপে, কানরিপো থেকে। পাশে জেমস লেগের ইংরেজি (১৮৯১), তাঁর অনুচ্ছেদের নম্বরসহ। মাওয়াংদুই বা গুওদিয়ানে পাওয়া পুরোনো পাণ্ডুলিপিগুলো এখানে নেই। রেফারেন্স অধ্যায়ের নম্বরে।",
        en: "The founding text of Daoism: eighty-one short chapters on the Dao (the Way) and De (its virtue), in two parts, the Daojing (1–37) and the Dejing (38–81). The Chinese is the received 81-chapter text (Thesaurus Linguae Sericae, from Kanripo), beside James Legge's English of 1891 with his paragraph numbers. The excavated Mawangdui and Guodian manuscripts aren't included. Cited by chapter.",
      },
      segmentName: { bn: "অধ্যায়", en: "Chapter" },
      versions: [
        {
          id: "lzh",
          lang: "lzh",
          script: "Hant",
          direction: "ltr",
          original: true,
          label: { bn: "চীনা", en: "Chinese" },
          edition: { bn: "প্রচলিত পাঠ, Thesaurus Linguae Sericae (Kanripo KR5c0057)", en: "Received text, Thesaurus Linguae Sericae (Kanripo KR5c0057)" },
          source: "https://www.kanripo.org/text/KR5c0057/",
          license: { bn: "CC BY-SA", en: "CC BY-SA" },
        },
        {
          id: "en",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (লেগে)", en: "English (Legge)" },
          edition: { bn: "জেমস লেগে, ১৮৯১, Project Gutenberg #216", en: "James Legge, 1891, Project Gutenberg #216" },
          source: "https://www.gutenberg.org/ebooks/216",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
        },
      ],
      sections: [
        {
          id: "parts",
          title: { bn: "দুই ভাগ", en: "The two parts" },
          list: true,
          chapters: chapters.map((each) => ({ ref: each.ref, label: each.label, number: Number(each.ref[0]), segments: each.segments.length, original: { text: each.heading!.text, lang: "lzh", script: "Hant" } })),
        },
      ],
    },
    chapters
  );
}

if (want("daodejing")) buildDaodejing();

const CHINESE_WORKS = path.join(ROOT, "assets", "books", "Chinese Works");
const romanNumber = (text: string) => {
  const values: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const value = values[text[i]];
    const next = values[text[i + 1]] ?? 0;
    n += value < next ? -value : value;
  }
  return n;
};
const kanripoVersion = (id: string, edition: Bilingual): ShastraVersion => ({
  id: "lzh",
  lang: "lzh",
  script: "Hant",
  direction: "ltr",
  original: true,
  label: { bn: "চীনা", en: "Chinese" },
  edition,
  source: `https://www.kanripo.org/text/${id}/`,
  license: { bn: "CC BY-SA", en: "CC BY-SA" },
});

/** An English translation beside a Chinese work, public domain, off until a reader adds it unless `shown`. */
const englishVersion = (id: string, label: Bilingual, edition: Bilingual, source: string, shown = false): ShastraVersion => ({
  id,
  lang: "en",
  script: "Latn",
  direction: "ltr",
  label,
  edition,
  source,
  license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
  ...(shown ? {} : { hidden: true }),
});

/**
 * Lines up a book's chapters in the standard division with a translator's, which may join or split them (Legge
 * joins the Analects' 5.1–2 and splits its 14.1). Monotonic, as both follow the same order: each step pairs one to
 * four chapters of one with one to four of the other, scored on how far the lengths stray from the book's ratio,
 * a cost for every join or split, and whether both open with the Master speaking.
 */
function alignChapters(chinese: Array<{ n: string; text: string }>, english: Array<{ n: number; text: string }>) {
  const ratio = english.reduce((sum, each) => sum + each.text.length, 0) / chinese.reduce((sum, each) => sum + each.text.length, 0);
  const moves = [[1, 1], [1, 2], [2, 1], [1, 3], [3, 1], [2, 2], [1, 4], [4, 1]];
  const cost = Array.from({ length: chinese.length + 1 }, () => new Array<number>(english.length + 1).fill(Infinity));
  const back = Array.from({ length: chinese.length + 1 }, () => new Array<[number, number] | null>(english.length + 1).fill(null));
  cost[0][0] = 0;
  for (let i = 0; i <= chinese.length; i++)
    for (let j = 0; j <= english.length; j++) {
      if (!Number.isFinite(cost[i][j])) continue;
      for (const [di, dj] of moves) {
        if (i + di > chinese.length || j + dj > english.length) continue;
        const zh = chinese.slice(i, i + di).reduce((sum, each) => sum + each.text.length, 0);
        const en = english.slice(j, j + dj).reduce((sum, each) => sum + each.text.length, 0);
        let step = Math.abs(Math.log((en + 20) / (ratio * zh + 20))) + 0.6 * (di + dj - 2);
        if (/^子曰/.test(chinese[i].text) !== /^(?:\d+\. )?The Master said/.test(english[j].text)) step += 0.5;
        if (cost[i][j] + step < cost[i + di][j + dj]) {
          cost[i + di][j + dj] = cost[i][j] + step;
          back[i + di][j + dj] = [di, dj];
        }
      }
    }
  const groups: Array<{ chinese: typeof chinese; english: typeof english }> = [];
  for (let i = chinese.length, j = english.length; i > 0 || j > 0; ) {
    const [di, dj] = back[i][j]!;
    groups.unshift({ chinese: chinese.slice(i - di, i), english: english.slice(j - dj, j) });
    i -= di;
    j -= dj;
  }
  return groups;
}

/**
 * The Analects (論語): the Chinese from Kanripo (KR1h0004), in the standard division into 20 books and their
 * chapters (1.1), beside James Legge's English (Project Gutenberg). Legge divides about half the books
 * differently, so his chapters are lined up with the standard ones (`alignChapters`): where he joins two, they
 * share a row (10.8–11); where he splits one, its row holds both. The rows that aren't one to one are printed.
 */
function buildAnalects() {
  const dir = path.join(CHINESE_WORKS, "Analects");
  const legge = (JSON.parse(fs.readFileSync(path.join(dir, "Derived", "EPUB extraction", "Legge", "Legge.json"), "utf8")) as { spine: Array<{ text: string }> }).spine
    .map((item) => item.text)
    .join("\n");
  const leggeBooks = new Map<number, Array<{ n: number; text: string }>>();
  const parts = legge.split(/\nBOOK ([IVXLC]+)\.[^\n]*\n/);
  for (let i = 1; i < parts.length; i += 2) {
    const book = romanNumber(parts[i]);
    if (leggeBooks.has(book)) continue;
    let body = parts[i + 1];
    const end = body.search(/\*\*\* ?END|End of the Project/i);
    if (end > 0) body = body.slice(0, end);
    // A chapter's mark can fall mid-line, after the last one's text, and lack its full stop (CHAP. XVII The…).
    const chunks = body.split(/\s*\bCHAP(?:TER)?\.? ([IVXLC]+)\b\.?\s*/);
    const chapters: Array<{ n: number; text: string }> = [];
    for (let j = 1; j < chunks.length; j += 2) chapters.push({ n: romanNumber(chunks[j]), text: chunks[j + 1].replace(/\s+/g, " ").trim() });
    leggeBooks.set(book, chapters);
  }
  // Legge's numbered paragraphs inside a chapter start their own lines.
  const english = (text: string) => text.replace(/ (\d+)\. (?=['A-Z(])/g, "<br>$1. ").replace(/^<br>/, "");
  const chapters: ShastraChapter[] = [];
  const odd: string[] = [];
  // Lyall's and Jennings's English, lined up with the rows as Legge's made them (scripts/chinese-translations.mts).
  const lyall = lyallAnalects(CHINESE_WORKS);
  const jennings = jenningsAnalects(CHINESE_WORKS);
  const masterSpeaks = (row: string, passage: string) => /^子曰/.test(row) === /^(?:"?[^"]{0,80}"?,?\s*)?(?:said )?the Master\b/i.test(passage.slice(0, 120));
  for (let book = 1; book <= 20; book++) {
    const source = fs.readFileSync(path.join(dir, "Originals", "Kanripo", "master", `KR1h0004_${String(book).padStart(3, "0")}.txt`), "utf8");
    let title = "";
    const chinese: Array<{ n: string; text: string }> = [];
    for (const line of source.split("\n")) {
      const heading = line.match(/^\*\* \d+ 《(.+?)》/);
      if (heading) title = heading[1].replace(/篇第.+$/, "");
      if (/^(#|\*\*)/.test(line)) continue;
      const clean = line.replace(/<pb:[^>]*>/g, "").replace(/¶/g, "").trim();
      const start = clean.match(/^(\d+)\.(\d+)(.*)$/);
      if (start && Number(start[1]) === book) chinese.push({ n: start[2], text: start[3] });
      else if (clean && chinese.length) chinese[chinese.length - 1].text += clean;
    }
    const groups = alignChapters(chinese, leggeBooks.get(book) ?? []);
    for (const group of groups)
      if (group.chinese.length !== 1 || group.english.length !== 1)
        odd.push(`${book}.${group.chinese.map((each) => each.n).join("+")} = Legge ${book}.${group.english.map((each) => each.n).join("+")}`);
    const rows = groups.map((group) => group.chinese.map((each) => each.text).join(""));
    const lyallRows = alignRows(rows, (lyall.get(book) ?? []).map((each) => each.text), { cue: masterSpeaks });
    // Jennings marks too few chapters to line up by length: his paragraphs go, in order, where Legge's and Lyall's English is most like them.
    const jenningsRows = alignByLikeness(
      groups.map((group, index) => `${group.english.map((each) => each.text).join(" ")} ${lyallRows[index] ?? ""}`),
      (jennings.get(book) ?? []).map((each) => each.text)
    );
    chapters.push({
      ref: [String(book)],
      label: { bn: `পর্ব ${bnDigits(book)}`, en: `Book ${book}` },
      section: { bn: "পর্ব", en: "Books" },
      heading: { text: title, lang: "lzh", script: "Hant" },
      segments: groups.map((group, index) => ({
        lzh: group.chinese.map((each) => each.text).join("<br>"),
        ...(group.english.length ? { en: group.english.map((each) => english(each.text)).join("<br>") } : {}),
        ...(lyallRows[index] ? { "en-lyall": lyallRows[index]! } : {}),
        ...(jenningsRows[index] ? { "en-jennings": jenningsRows[index]! } : {}),
      })),
      numbers: groups.map((group) => (group.chinese.length > 1 ? `${group.chinese[0].n}–${group.chinese.at(-1)!.n}` : group.chinese[0].n)),
      kinds: groups.map(() => "paragraph" as const),
    });
  }
  console.log(`analects: rows where Legge joins or splits the standard chapters:\n  ${odd.join("\n  ")}`);
  // Lionel Giles's selection, arranged by subject: each passage in the row whose English it is most like.
  const all = chapters.flatMap((chapter) => chapter.segments);
  const giles = placeByLikeness(
    all.map((segment) => [segment.en, segment["en-lyall"], segment["en-jennings"]].filter(Boolean).join(" ")),
    gilesAnalects(CHINESE_WORKS)
  );
  giles.placed.forEach((text, index) => {
    if (text) all[index]["en-giles"] = text;
  });
  console.log(`analects: Lionel Giles's passages placed in ${giles.placed.filter(Boolean).length} rows, ${giles.unplaced.length} not placed`);
  writeWork(
    {
      slug: "analects",
      title: { bn: "লুনইউ (কনফুসিয়াসের কথোপকথন)", en: "The Analects" },
      originalTitles: [{ text: "論語", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "কনফুসিয়াসের শিষ্য আর তাঁদের শিষ্যরা", en: "The disciples of Confucius and theirs" },
      date: { bn: "খ্রিস্টপূর্ব পঞ্চম থেকে চতুর্থ শতক", en: "5th–4th century BCE" },
      period: -450,
      about: {
        bn: "কনফুসিয়াসের কথা, আর শিষ্যদের সঙ্গে তাঁর আলাপ। শিষ্যরা এগুলো জড়ো করেছিলেন, কুড়িটা পর্বে। চীনা পাঠ প্রচলিত রূপে, কানরিপো থেকে; পাশে জেমস লেগের ইংরেজি অনুবাদ। প্রায় অর্ধেক পর্বে লেগে অধ্যায় ভাগ করেছেন অন্যভাবে: কোথাও দুটো অধ্যায় এক করেছেন, কোথাও একটাকে ভেঙে দুটো। এখানে সারিগুলো প্রচলিত ভাগ ধরে, তাই তাঁর জোড়া অধ্যায় এক সারিতে (যেমন ১০.৮–১১)। কলামের মেনু থেকে লেনার্ড লায়াল আর উইলিয়াম জেনিংসের অনুবাদও যোগ করা যায়, আর লায়োনেল জাইলসের বাছাই করা অংশ। রেফারেন্স এভাবে: ১.১ (পর্ব.অধ্যায়)।",
        en: "The sayings of Confucius and his conversations with his disciples, compiled by them and their followers, in twenty books. The Chinese is the received text (Kanripo), beside James Legge's English (Project Gutenberg). Legge divides about half the books differently, joining two standard chapters here and splitting one there; the rows follow the standard division, and chapters he joins share a row (10.8–11). Leonard Lyall's and William Jennings's English can be added beside it, lined up with the rows, and Lionel Giles's selection, each passage at the chapter it translates. Cited book.chapter (1.1).",
      },
      segmentName: { bn: "অধ্যায়", en: "Chapter" },
      versions: [
        kanripoVersion("KR1h0004", { bn: "প্রচলিত পাঠ, Kanripo KR1h0004", en: "Received text, Kanripo KR1h0004" }),
        {
          id: "en",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (লেগে)", en: "English (Legge)" },
          edition: { bn: "জেমস লেগে, Project Gutenberg #3330", en: "James Legge, Project Gutenberg #3330" },
          source: "https://www.gutenberg.org/ebooks/3330",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
        },
        englishVersion(
          "en-lyall",
          { bn: "ইংরেজি (লায়াল)", en: "English (Lyall)" },
          { bn: "লেনার্ড এ. লায়াল, দ্য সেয়িংস অফ কনফুসিয়াস (১৯০৯), Project Gutenberg #24055; প্রচলিত অধ্যায়ের সঙ্গে দৈর্ঘ্য ধরে মেলানো", en: "Leonard A. Lyall, The Sayings of Confucius (1909), Project Gutenberg #24055; lined up with the standard chapters by length" },
          "https://www.gutenberg.org/ebooks/24055"
        ),
        englishVersion(
          "en-jennings",
          { bn: "ইংরেজি (জেনিংস)", en: "English (Jennings)" },
          { bn: "উইলিয়াম জেনিংস (১৮৯৫), এপিফেনিয়াস উইলসনের চাইনিজ লিটারেচার-এ, Project Gutenberg #10056; অনুচ্ছেদ ধরে প্রচলিত অধ্যায়ের সঙ্গে মেলানো", en: "William Jennings (1895), in Epiphanius Wilson's Chinese Literature, Project Gutenberg #10056; lined up with the standard chapters paragraph by paragraph" },
          "https://www.gutenberg.org/ebooks/10056"
        ),
        englishVersion(
          "en-giles",
          { bn: "ইংরেজি (লায়োনেল জাইলস, নির্বাচিত)", en: "English (Lionel Giles, selections)" },
          { bn: "লায়োনেল জাইলস, দ্য সেয়িংস অফ কনফুসিয়াস (১৯০৭), Project Gutenberg #46389: বিষয় ধরে সাজানো নির্বাচন, প্রতিটি অংশ সেই অধ্যায়ে, যার ইংরেজির সঙ্গে সবচেয়ে মেলে", en: "Lionel Giles, The Sayings of Confucius (1907), Project Gutenberg #46389: a selection arranged by subject, each passage placed at the chapter whose English it is most like" },
          "https://www.gutenberg.org/ebooks/46389"
        ),
      ],
      sections: [
        {
          id: "books",
          title: { bn: "পর্ব", en: "Books" },
          list: true,
          chapters: chapters.map((each) => ({ ref: each.ref, label: each.label, number: Number(each.ref[0]), segments: each.segments.length, original: { text: each.heading!.text, lang: "lzh", script: "Hant" } })),
        },
      ],
    },
    chapters
  );
}

if (want("analects")) buildAnalects();

/** The Mengzi's seven books, each in two parts (1A, 1B), with their names. */
const MENGZI_BOOKS = [
  { han: "梁惠王", bn: "লিয়াং হুই ওয়াং", en: "Liang Hui Wang" },
  { han: "公孫丑", bn: "গোংসুন চৌ", en: "Gongsun Chou" },
  { han: "滕文公", bn: "তেং ওয়েন গোং", en: "Teng Wen Gong" },
  { han: "離婁", bn: "লি লৌ", en: "Li Lou" },
  { han: "萬章", bn: "ওয়ান ঝাং", en: "Wan Zhang" },
  { han: "告子", bn: "গাওজি", en: "Gaozi" },
  { han: "盡心", bn: "জিন শিন", en: "Jin Xin" },
];

/**
 * A Mengzi part's rows numbered as the text is cited: the canonical chapter and Legge's paragraph within it (7.4,
 * cited 1A.7.4), taken from his 1875 text, which marks both, as lined up with the rows (`alongside`). A row holding
 * several of his paragraphs is numbered by their range (7.1–3); a chapter in one row, by the chapter alone (5); the
 * turns of a dialogue Wikisource sets in rows of their own, all within one paragraph of his, by letters (7.4a,
 * 7.4b). A row takes the paragraphs placed in it and those it holds a fifth of the found words of; a row with none
 * found continues the one before.
 */
function mengziNumbers(legge: Array<{ chapter: number; n: number }>, placed: number[][], found: Array<Map<number, number>>): string[] {
  const total = legge.map((_, paragraph) => found.reduce((sum, row) => sum + (row.get(paragraph) ?? 0), 0));
  const inChapter = new Map<number, number>();
  for (const paragraph of legge) inChapter.set(paragraph.chapter, Math.max(inChapter.get(paragraph.chapter) ?? 0, paragraph.n));
  let chapter = 1;
  let last = 1;
  const spans = placed.map((own, row) => {
    const held = legge
      .map((_, paragraph) => paragraph)
      .filter((paragraph) => own.includes(paragraph) || (found[row].get(paragraph) ?? 0) >= Math.max(3, total[paragraph] * 0.2));
    if (!held.length) return { chapter, from: last, to: last };
    // In order: a row never goes back to an earlier chapter.
    chapter = Math.max(chapter, legge[held[0]].chapter);
    const ns = held.filter((paragraph) => legge[paragraph].chapter === chapter).map((paragraph) => legge[paragraph].n);
    const from = ns.length ? Math.min(...ns) : last;
    last = ns.length ? Math.max(...ns) : last;
    return { chapter, from, to: last };
  });
  const rowsIn = new Map<number, number>();
  for (const span of spans) rowsIn.set(span.chapter, (rowsIn.get(span.chapter) ?? 0) + 1);
  const labels = spans.map((span) =>
    rowsIn.get(span.chapter) === 1 && span.from === 1 && span.to >= (inChapter.get(span.chapter) ?? 1)
      ? String(span.chapter)
      : `${span.chapter}.${span.from}${span.to > span.from ? `–${span.to}` : ""}`
  );
  // Rows sharing one number are parts of one paragraph: lettered.
  return labels.map((label, index) => {
    if (labels[index - 1] !== label && labels[index + 1] !== label) return label;
    let first = index;
    while (first > 0 && labels[first - 1] === label) first--;
    return `${label}${String.fromCharCode(97 + Math.min(index - first, 25))}`;
  });
}

/**
 * The Mengzi (孟子): Legge's Chinese and English as Wikisource pairs them, block by block, in its fourteen parts
 * (seven books, each in two, 1A and 1B). Wikisource gives each Chinese block followed by its English, so a row is a
 * block; rows are numbered by the canonical chapters and Legge's paragraphs (1A.7.4), from his 1875 text
 * (`mengziNumbers`).
 */
function buildMengzi() {
  const dir = path.join(CHINESE_WORKS, "Mengzi", "Derived", "Wikisource");
  const wiki = (text: string) =>
    text
      .replace(/<ref[^>]*>[\s\S]*?<\/ref>|<ref[^>]*\/>/g, "")
      .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
      .replace(/'{2,}/g, "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
  const chapters: ShastraChapter[] = [];
  const popular = ollMengzi(CHINESE_WORKS);
  for (let part = 1; part <= 14; part++) {
    const book = MENGZI_BOOKS[Math.ceil(part / 2) - 1];
    const half = part % 2 ? "A" : "B";
    const source = fs.readFileSync(path.join(dir, `part-${String(part).padStart(2, "0")}.wikitext`), "utf8").replace(/\{\{header[\s\S]*?\n\}\}/, "");
    const rows: Array<{ lzh: string; en: string[] }> = [];
    for (const paragraph of source.split(/\n\s*\n/)) {
      const text = paragraph.trim();
      if (!text || /^\[\[Category|^\{\{(?!lang)/.test(text)) continue;
      const zh = text.match(/^\{\{lang\|zh\|([\s\S]*)\}\}$/);
      // The part's own title (梁惠王上, then Liang Hui Wang I) comes before its first block of text.
      if (zh && !/[。：，？！]/.test(zh[1])) continue;
      if (zh) rows.push({ lzh: zh[1].trim(), en: [] });
      else if (rows.length) rows[rows.length - 1].en.push(wiki(text));
    }
    // Legge's popular edition of 1875, each paragraph in the row its words were found in; it marks the canonical
    // chapters, and so numbers the rows.
    const legge = popular[part - 1] ?? [];
    const matched = alongside(
      rows.map((row) => row.en.join(" ")),
      legge.map((paragraph) => paragraph.text)
    );
    const earlier = matched.texts;
    const numbers = mengziNumbers(legge, matched.placed, matched.found);
    const label = `${part % 2 ? "প্রথম" : "দ্বিতীয়"} ভাগ`;
    chapters.push({
      ref: [`${Math.ceil(part / 2)}${half.toLowerCase()}`],
      label: { bn: `${book.bn}, ${label}`, en: `${book.en} ${half === "A" ? "I" : "II"}` },
      section: { bn: "পর্ব", en: "Books" },
      cite: `${Math.ceil(part / 2)}${half}`,
      heading: { text: `${book.han}${half === "A" ? "上" : "下"}`, lang: "lzh", script: "Hant" },
      segments: rows.map((row, index) => ({ lzh: row.lzh, ...(row.en.length ? { en: row.en.join("<br>") } : {}), ...(earlier[index] ? { "en-1875": earlier[index]! } : {}) })),
      numbers,
      kinds: rows.map(() => "paragraph" as const),
    });
  }
  writeWork(
    {
      slug: "mengzi",
      title: { bn: "মেংজি (মেনশিয়াস)", en: "The Mengzi (Mencius)" },
      originalTitles: [{ text: "孟子", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "মেংজি (মেনশিয়াস) আর তাঁর শিষ্যরা", en: "Mengzi (Mencius) and his disciples" },
      date: { bn: "খ্রিস্টপূর্ব চতুর্থ শতক", en: "4th century BCE" },
      period: -320,
      about: {
        bn: "কনফুসীয় দার্শনিক মেংজির কথোপকথন, রাজাদের সঙ্গে আর শিষ্যদের সঙ্গে, সাতটা পর্বে, প্রতিটা দুই ভাগে। চীনা পাঠ আর ইংরেজি দুটোই জেমস লেগের দ্য চাইনিজ ক্লাসিকস থেকে, উইকিসংকলন যেভাবে অংশ ধরে জুড়েছে। সারির নম্বর প্রচলিত অধ্যায় আর তার ভেতরে লেগের অনুচ্ছেদ ধরে (যেমন ১A.৭.৪), লেগের ১৮৭৫ সালের বই থেকে নেওয়া। একটা অনুচ্ছেদের ভেতরে কথোপকথনের পালাগুলো আলাদা সারিতে হলে, তাদের গায়ে অক্ষর বসানো (৭.৪a, ৭.৪b)। কলামের মেনু থেকে লেগের সেই ১৮৭৫ সালের জনপ্রিয় সংস্করণও যোগ করা যায়।",
        en: "The conversations of the Confucian philosopher Mengzi with kings and with his disciples, in seven books of two parts each. Both the Chinese and the English are from James Legge's The Chinese Classics, paired block by block as Wikisource gives them. Rows are numbered by the canonical chapter and Legge's paragraph within it (1A.7.4), as his popular edition of 1875 marks them; the turns of a dialogue that stand in rows of their own within one of his paragraphs are lettered (7.4a, 7.4b). That earlier edition can be added beside it.",
      },
      segmentName: { bn: "অংশ", en: "Passage" },
      versions: [
        { ...kanripoVersion("KR1h0001", { bn: "লেগের দ্য চায়নিজ ক্লাসিকস-এর চীনা পাঠ (উইকিসংকলন)", en: "The Chinese text of Legge's The Chinese Classics (Wikisource)" }), source: "https://en.wikisource.org/wiki/The_Chinese_Classics/Volume_2/The_Works_of_Mencius", license: { bn: "পাবলিক ডোমেইন", en: "Public domain" } },
        {
          id: "en",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (লেগে)", en: "English (Legge)" },
          edition: { bn: "জেমস লেগে, দ্য চায়নিজ ক্লাসিকস, দ্বিতীয় খণ্ড (উইকিসংকলন)", en: "James Legge, The Chinese Classics, volume 2 (Wikisource)" },
          source: "https://en.wikisource.org/wiki/The_Chinese_Classics/Volume_2/The_Works_of_Mencius",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
        },
        englishVersion(
          "en-1875",
          { bn: "ইংরেজি (লেগে, ১৮৭৫)", en: "English (Legge, 1875)" },
          { bn: "জেমস লেগে, দ্য লাইফ অ্যান্ড ওয়ার্কস অফ মেনশিয়াস (১৮৭৫), টীকা ছাড়া (Online Library of Liberty); পরের পাঠের সঙ্গে শব্দ ধরে মেলানো", en: "James Legge, The Life and Works of Mencius (1875), without the notes (Online Library of Liberty); matched to his later text word by word" },
          "https://oll.libertyfund.org/titles/legge-the-life-and-works-of-mencius"
        ),
      ],
      sections: [
        {
          id: "books",
          title: { bn: "পর্ব", en: "Books" },
          list: true,
          chapters: chapters.map((each, index) => ({ ref: each.ref, label: each.label, number: index + 1, segments: each.segments.length, original: { text: each.heading!.text, lang: "lzh", script: "Hant" } })),
        },
      ],
    },
    chapters
  );
}

if (want("mengzi")) buildMengzi();

/**
 * A Chinese work in its Chinese alone, from the Thesaurus Linguae Sericae's text (via Kanripo): a page per
 * chapter, a row per paragraph as TLS groups them, cited chapter.paragraph (1.5). Each chapter goes by its
 * romanised name and its Chinese title. `parts` divides the chapters under headings, as the Zhuangzi's Inner,
 * Outer and Miscellaneous chapters. Translations wait for their passages to be matched (docs/shastra-notes.md).
 */
function buildChineseOnly(options: {
  slug: string;
  folder: string;
  kanripo: string;
  names: string[];
  parts: Array<{ id: string; title: Bilingual; han: string; from: number; to: number }>;
  work: Omit<ShastraWork, "slug" | "versions" | "sections" | "segmentName">;
  /** Translations, each chapter's passages lined up with its paragraphs (`alignRows`); a selection may skip them. */
  translations?: Array<{ version: ShastraVersion; chapters: Map<number, string[]>; selection?: boolean; ratio?: number; cue?: (row: string, passage: string) => boolean | number; maxRows?: number; joinCost?: number }>;
}) {
  const tls = JSON.parse(fs.readFileSync(path.join(CHINESE_WORKS, options.folder, "Derived", "TLS", `${options.folder}.json`), "utf8")) as {
    chapters: Array<{ number: number; title: string; paragraphs: string[] }>;
  };
  const chapters: ShastraChapter[] = tls.chapters.map((chapter) => {
    const part = options.parts.find((each) => chapter.number >= each.from && chapter.number <= each.to)!;
    const paragraphs = chapter.paragraphs.map((each) => each.trim()).filter(Boolean);
    return {
      ref: [String(chapter.number)],
      label: { bn: `অধ্যায় ${bnDigits(chapter.number)}`, en: `Chapter ${chapter.number} · ${options.names[chapter.number - 1]}` },
      section: part.title,
      heading: { text: chapter.title.replace(/第[一二三四五六七八九十]+$/, ""), lang: "lzh", script: "Hant" },
      segments: (() => {
        const segments: ShastraSegment[] = paragraphs.map((text) => ({ lzh: text }));
        for (const translation of options.translations ?? []) {
          const passages = translation.chapters.get(chapter.number);
          if (!passages?.length) continue;
          alignRows(paragraphs, passages, { selection: translation.selection, ratio: translation.ratio, cue: translation.cue, maxRows: translation.maxRows, maxPassages: translation.maxRows ? 3 : undefined, joinCost: translation.joinCost }).forEach((text, index) => {
            if (text) segments[index][translation.version.id] = text;
          });
        }
        return segments;
      })(),
      numbers: paragraphs.map((_, index) => String(index + 1)),
      kinds: paragraphs.map(() => "paragraph" as const),
    };
  });
  writeWork(
    {
      ...options.work,
      slug: options.slug,
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: [
        kanripoVersion(options.kanripo, { bn: `প্রচলিত পাঠ, Thesaurus Linguae Sericae (Kanripo ${options.kanripo})`, en: `Received text, Thesaurus Linguae Sericae (Kanripo ${options.kanripo})` }),
        ...(options.translations ?? []).map((translation) => translation.version),
      ],
      sections: options.parts.map((part) => ({
        id: part.id,
        title: part.title,
        original: { text: part.han, lang: "lzh", script: "Hant" },
        list: true,
        chapters: chapters
          .filter((each) => Number(each.ref[0]) >= part.from && Number(each.ref[0]) <= part.to)
          .map((each) => ({ ref: each.ref, label: each.label, number: Number(each.ref[0]), segments: each.segments.length, original: { text: each.heading!.text, lang: "lzh", script: "Hant" } })),
      })),
    },
    chapters
  );
}

if (want("zhuangzi"))
  buildChineseOnly({
    slug: "zhuangzi",
    folder: "Zhuangzi",
    kanripo: "KR5c0126",
    names: ["Xiaoyao you", "Qiwu lun", "Yangsheng zhu", "Renjian shi", "Dechong fu", "Da zongshi", "Ying diwang", "Pianmu", "Mati", "Quqie", "Zaiyou", "Tiandi", "Tiandao", "Tianyun", "Keyi", "Shanxing", "Qiushui", "Zhile", "Dasheng", "Shanmu", "Tian Zifang", "Zhi beiyou", "Gengsang Chu", "Xu Wugui", "Zeyang", "Waiwu", "Yuyan", "Rangwang", "Dao Zhi", "Shuojian", "Yufu", "Lie Yukou", "Tianxia"],
    parts: [
      { id: "inner", title: { bn: "অন্তর্ভাগ (১–৭)", en: "Inner Chapters (1–7)" }, han: "內篇", from: 1, to: 7 },
      { id: "outer", title: { bn: "বহির্ভাগ (৮–২২)", en: "Outer Chapters (8–22)" }, han: "外篇", from: 8, to: 22 },
      { id: "mixed", title: { bn: "বিবিধ (২৩–৩৩)", en: "Miscellaneous Chapters (23–33)" }, han: "雜篇", from: 23, to: 33 },
    ],
    translations: [
      {
        version: englishVersion(
          "en",
          { bn: "ইংরেজি (হার্বার্ট জাইলস)", en: "English (Herbert Giles)" },
          { bn: "হার্বার্ট এ. জাইলস, চুয়াং ৎজু: মিস্টিক, মরালিস্ট, অ্যান্ড সোশ্যাল রিফর্মার (১৮৮৯), Project Gutenberg #59709; তাঁর টীকা আর অধ্যায়ের সারাংশ বাদ, অনুচ্ছেদ দৈর্ঘ্য ধরে মেলানো", en: "Herbert A. Giles, Chuang Tzŭ: Mystic, Moralist, and Social Reformer (1889), Project Gutenberg #59709; without his notes and chapter arguments, paragraphs lined up by length" },
          "https://www.gutenberg.org/ebooks/59709",
          true
        ),
        chapters: gilesZhuangzi(CHINESE_WORKS),
      },
    ],
    work: {
      title: { bn: "ঝুয়াংজি", en: "Zhuangzi" },
      originalTitles: [{ text: "莊子", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "ঝুয়াং ঝৌ আর তাঁর ধারার লেখকেরা", en: "Zhuang Zhou and writers of his school" },
      date: { bn: "খ্রিস্টপূর্ব চতুর্থ থেকে তৃতীয় শতক", en: "4th–3rd century BCE" },
      period: -300,
      about: {
        bn: "দাওবাদের দ্বিতীয় প্রধান বই। গল্প, উপমা আর কথোপকথনে স্বাধীনতা, বদল আর দাও নিয়ে তেত্রিশটা অধ্যায়, তিন ভাগে: ভেতরের অধ্যায় (ঐতিহ্য মতে ঝুয়াং ঝৌর নিজের লেখা), বাইরের অধ্যায় আর নানা অধ্যায়। চীনা পাঠ প্রচলিত রূপে, কানরিপো থেকে, অনুচ্ছেদ সেই পাঠের ভাগ ধরে। পাশে হার্বার্ট জাইলসের ইংরেজি (১৮৮৯)। তাঁর অনুচ্ছেদ চীনা অনুচ্ছেদের সঙ্গে দৈর্ঘ্য দেখে মেলানো, তাই কোথাও কোথাও এক সারি আগে-পিছে হতে পারে।",
        en: "The second great text of Daoism: thirty-three chapters of stories, parables and dialogues on freedom, change and the Dao, in three parts: the Inner Chapters (by tradition Zhuang Zhou's own), the Outer and the Miscellaneous. The Chinese is the received text (Thesaurus Linguae Sericae, from Kanripo), its paragraphs as that text divides them, beside Herbert Giles's English (1889), his paragraphs lined up with the Chinese ones by length, so a passage may stand a row early or late.",
      },
    },
  });

if (want("liezi"))
  buildChineseOnly({
    slug: "liezi",
    folder: "Liezi",
    kanripo: "KR5c0124",
    names: ["Tianrui", "Huangdi", "Zhou Muwang", "Zhongni", "Tangwen", "Liming", "Yang Zhu", "Shuofu"],
    parts: [{ id: "chapters", title: { bn: "অধ্যায়", en: "Chapters" }, han: "列子", from: 1, to: 8 }],
    translations: (() => {
      const forke = forkeYangZhu(CHINESE_WORKS);
      // English for Chinese, as Forke's complete chapter gives it: the length a selection's passages should have.
      const liezi = JSON.parse(fs.readFileSync(path.join(CHINESE_WORKS, "Liezi", "Derived", "TLS", "Liezi.json"), "utf8")) as { chapters: Array<{ number: number; paragraphs: string[] }> };
      const yangZhu = liezi.chapters.find((chapter) => chapter.number === 7)!.paragraphs.join("").length;
      const ratio = forke.join("").replace(/<[^>]+>/g, "").length / yangZhu;
      return [
        {
          version: englishVersion(
            "en",
            { bn: "ইংরেজি (লায়োনেল জাইলস, নির্বাচিত)", en: "English (Lionel Giles, selections)" },
            { bn: "লায়োনেল জাইলস, টাওয়িস্ট টিচিংস ফ্রম দ্য বুক অফ লিয়েহ ৎজু (১৯১২), Sacred Texts, পাদটীকা বাদ: ১–৬ আর ৮ অধ্যায় থেকে নির্বাচন, প্রতিটি অংশ ক্রম আর দৈর্ঘ্য ধরে চীনা অনুচ্ছেদের সঙ্গে মেলানো", en: "Lionel Giles, Taoist Teachings from the Book of Lieh Tzŭ (1912), Sacred Texts, without the footnotes: selections from chapters 1–6 and 8, each passage lined up with the Chinese paragraphs by order and length" },
            "https://sacred-texts.com/tao/tt/index.htm",
            true
          ),
          chapters: gilesLiezi(CHINESE_WORKS),
          selection: true,
          ratio,
          // A story can run over many of the Chinese paragraphs; the people it opens with tell where it starts.
          cue: lieziNames,
          maxRows: 20,
          joinCost: 0.15,
        },
        {
          version: englishVersion(
            "en-forke",
            { bn: "ইংরেজি (ফোরকে)", en: "English (Forke)" },
            { bn: "আলফ্রেড ফোরকে, ইয়াং চু'জ গার্ডেন অফ প্লেজার (১৯১২), Sacred Texts, পাদটীকা বাদ: সপ্তম অধ্যায় সম্পূর্ণ, উনিশ ভাগে", en: "Alfred Forke, Yang Chu's Garden of Pleasure (1912), Sacred Texts, without the footnotes: the whole seventh chapter, in nineteen sections" },
            "https://sacred-texts.com/tao/ycgp/index.htm",
            true
          ),
          chapters: new Map([[7, forke]]),
          cue: lieziNames,
          maxRows: 12,
        },
      ];
    })(),
    work: {
      title: { bn: "লিয়েজি", en: "Liezi" },
      originalTitles: [{ text: "列子", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "ঐতিহ্য অনুসারে লিয়ে ইউকৌ; প্রচলিত রূপটি পরে সংকলিত", en: "By tradition, Lie Yukou; the received text was compiled later" },
      date: { bn: "ঐতিহ্য অনুসারে খ্রিস্টপূর্ব পঞ্চম শতক; প্রচলিত রূপ আনুমানিক খ্রিস্টীয় চতুর্থ শতক", en: "By tradition 5th century BCE; the received text c. 4th century CE" },
      period: 300,
      about: {
        bn: "দাওবাদী গল্প আর কথোপকথনের বই, আটটা অধ্যায়ে। ঐতিহ্য মতে লিয়ে ইউকৌর লেখা। তবে যে রূপে বইটা আজ চলে, তা সম্ভবত জিন যুগে, খ্রিস্টীয় চতুর্থ শতকে জোড়া দেওয়া, তাই এখানে বইটা সেই সময়ে রাখা। সাত নম্বর অধ্যায়ে ইয়াং ঝুর ভোগবাদী দর্শন। চীনা পাঠ প্রচলিত রূপে, কানরিপো থেকে। পাশে লায়োনেল জাইলসের বাছাই করা অনুবাদ (১৯১২): তাতে সাত নম্বর অধ্যায় নেই, আর যে অনুচ্ছেদের অনুবাদ নেই সেখানে ফাঁকা। সাত নম্বর অধ্যায়ে আলফ্রেড ফোরকের পুরো অনুবাদ (১৯১২)।",
        en: "A collection of Daoist stories and dialogues in eight chapters, by tradition Lie Yukou's; the received text was probably compiled in the Jin dynasty (4th century CE), and it stands there. The seventh chapter is Yang Zhu's hedonist philosophy. The Chinese is the received text (Thesaurus Linguae Sericae, from Kanripo), beside Lionel Giles's selections in English (1912; the seventh chapter left out, and rows he didn't translate empty) and, for the seventh chapter, Alfred Forke's complete English (1912).",
      },
    },
  });

/**
 * The rest of the Four Books and the Five Classics (the Analects and the Mengzi are above). The Chinese is the
 * Thesaurus Linguae Sericae's text (from Kanripo); beside it, James Legge's English, read from Sacred Texts
 * (scripts/confucian-classics.mts) and lined up with the Chinese paragraphs by length (`alignRows`), except where
 * the text's own parts say where each goes (the Yijing's). The Annals' English is the University of Virginia's
 * edition of Legge. The sources are in assets/books/Chinese Works; see docs/shastra-notes.md.
 */
const CLASSICS_SACRED_TEXTS = "https://sacred-texts.com/book/";
const tlsRows = (paragraphs: string[]) => paragraphs.map((each) => each.replace(/\s+/g, "").trim()).filter(Boolean);
const withColumns = (rows: string[], columns: Record<string, Array<string | null>>): ShastraSegment[] =>
  rows.map((lzh, index) => {
    const segment: ShastraSegment = { lzh };
    for (const [id, texts] of Object.entries(columns)) if (texts[index]) segment[id] = texts[index]!;
    return segment;
  });
const numbered = (rows: string[]) => rows.map((_, index) => String(index + 1));
let lijiEnglish: Map<number, string[]> | undefined;
const leggeLijiChapters = () => (lijiEnglish ??= leggeLiji(path.join(CHINESE_WORKS, "Liji")));
const lijiLegge = (bn: string, en: string, shown: boolean, id = "en") =>
  englishVersion(
    id,
    { bn: "ইংরেজি (লেগে, ১৮৮৫)", en: "English (Legge, 1885)" },
    { bn: `জেমস লেগে, দ্য লি কি (সেক্রেড বুকস অফ দ্য ইস্ট ২৭–২৮, ১৮৮৫), Sacred Texts থেকে; তাঁর টীকা বাদ${bn}`, en: `James Legge, The Lî Kî (Sacred Books of the East 27–28, 1885), from Sacred Texts; without his notes${en}` },
    `${CLASSICS_SACRED_TEXTS}the-li-ki-the-book-of-rites-part-i`,
    shown
  );

/**
 * The Great Learning or the Doctrine of the Mean: a chapter of the Liji in its received form there, a page with a
 * row per TLS paragraph, beside Legge's English of 1893 (The Chinese Classics, in Zhu Xi's arrangement) and of 1885
 * (his Liji, in the received order). The 1885 is lined up by length; the 1893, in the Mean in the same order, by
 * length too, but in the Great Learning, which Zhu Xi rearranged, each paragraph goes to the row whose 1885 English
 * it's most like.
 */
function buildFourBook(options: { slug: string; folder: string; liji: number; source: string; rearranged: boolean; work: Omit<ShastraWork, "slug" | "versions" | "sections" | "segmentName"> }) {
  const dir = path.join(CHINESE_WORKS, options.folder);
  const received = JSON.parse(fs.readFileSync(path.join(dir, "Derived", "Liji received form", "text.json"), "utf8")) as { chapter: { title: string; paragraphs: string[] } };
  const rows = tlsRows(received.chapter.paragraphs);
  const sbe = alignRows(rows, leggeLijiChapters().get(options.liji) ?? []);
  const legge = leggeFourBook(dir);
  let en: Array<string | null>;
  if (options.rearranged) {
    const placed = placeByLikeness(
      sbe.map((each) => each ?? ""),
      legge,
      0.1
    );
    if (placed.unplaced.length) console.warn(`${options.slug}: ${placed.unplaced.length} of Legge's 1893 paragraphs not placed`);
    en = placed.placed;
  } else en = alignRows(rows, legge);
  const title = { bn: "মূল পাঠ", en: "The text" };
  const chapter: ShastraChapter = {
    ref: ["1"],
    label: title,
    section: title,
    cite: "",
    heading: { text: received.chapter.title, lang: "lzh", script: "Hant" },
    segments: withColumns(rows, { en, "en-1885": sbe }),
    numbers: numbered(rows),
    kinds: rows.map(() => "paragraph" as const),
  };
  writeWork(
    {
      ...options.work,
      slug: options.slug,
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: [
        kanripoVersion("KR1d0052", { bn: `লিচির ${bnDigits(options.liji)} নম্বর অধ্যায়, সেখানে যে রূপে আছে; Thesaurus Linguae Sericae (Kanripo KR1d0052)`, en: `The Liji's chapter ${options.liji}, as it stands there; Thesaurus Linguae Sericae (Kanripo KR1d0052)` }),
        englishVersion(
          "en",
          { bn: "ইংরেজি (লেগে, ১৮৯৩)", en: "English (Legge, 1893)" },
          options.rearranged
            ? { bn: "জেমস লেগে, দ্য চাইনিজ ক্লাসিকস (১৮৯৩), Sacred Texts থেকে; চ়ু শির সাজানো ক্রমে, তাই প্রতিটা অনুচ্ছেদ চীনা পাঠের যে অনুচ্ছেদের ১৮৮৫ সালের ইংরেজির সঙ্গে সবচেয়ে মেলে, সেখানে বসানো", en: "James Legge, The Chinese Classics (1893), from Sacred Texts; in Zhu Xi's arrangement, so each paragraph is placed at the Chinese paragraph whose 1885 English it's most like" }
            : { bn: "জেমস লেগে, দ্য চাইনিজ ক্লাসিকস (১৮৯৩), Sacred Texts থেকে; অনুচ্ছেদ দৈর্ঘ্য ধরে মেলানো", en: "James Legge, The Chinese Classics (1893), from Sacred Texts; paragraphs lined up by length" },
          options.source,
          true
        ),
        { ...lijiLegge("; লিচির অনুবাদের এই অধ্যায়, দৈর্ঘ্য ধরে মেলানো", "; this chapter of his Liji, lined up by length", false, "en-1885") },
      ],
      sections: [{ id: "text", title, chapters: [{ ref: chapter.ref, label: title, segments: rows.length }] }],
    },
    [chapter]
  );
}

if (want("daxue"))
  buildFourBook({
    slug: "daxue",
    folder: "Daxue",
    liji: 42,
    source: `${CLASSICS_SACRED_TEXTS}cfu-conf2/the-great-learning`,
    rearranged: true,
    work: {
      title: { bn: "তাশুয়ে", en: "Dàxué" },
      originalTitles: [{ text: "大學", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "ঐতিহ্য অনুসারে কনফুসিয়াস আর তাঁর শিষ্য ৎসেংৎসি", en: "By tradition, Confucius and his disciple Zengzi" },
      date: { bn: "খ্রিস্টপূর্ব পঞ্চম থেকে তৃতীয় শতক", en: "5th–3rd century BCE" },
      period: -400,
      about: {
        bn: "চার বইয়ের প্রথমটা: ভালো শাসনের শুরু নিজেকে গড়ায়। জিনিস বোঝা, জ্ঞান, আন্তরিক মন, তারপর নিজেকে, পরিবার, রাষ্ট্র আর শেষে সারা জগৎ ঠিক রাখা। আসলে লিচির একটা অধ্যায়; চ়ু শি (দ্বাদশ শতক) একে আলাদা বই করে নতুন ক্রমে সাজান। চীনা পাঠ লিচিতে যে রূপে আছে, কানরিপো থেকে। পাশে জেমস লেগের ইংরেজি (১৮৯৩), চ়ু শির ক্রমে, তাই চীনা পাঠের ক্রমে নতুন করে বসানো। মেনুতে লেগের লিচির অনুবাদের এই অধ্যায় (১৮৮৫)।",
        en: "The first of the Four Books: good government begins with oneself, from investigating things and extending knowledge, through sincere thought and a rectified mind, to the self, the family, the state and all under heaven. It is a chapter of the Liji, which Zhu Xi (12th century) made a book of its own and rearranged. The Chinese is the Liji's received text (Thesaurus Linguae Sericae, from Kanripo), beside James Legge's English (1893), in Zhu Xi's order and so set back in the Chinese order; in the menu, the chapter in Legge's Liji (1885).",
      },
    },
  });

if (want("zhongyong"))
  buildFourBook({
    slug: "zhongyong",
    folder: "Zhongyong",
    liji: 31,
    source: `${CLASSICS_SACRED_TEXTS}cfu-conf3/the-doctrine-of-the-mean`,
    rearranged: false,
    work: {
      title: { bn: "চ়োংইয়োং", en: "Zhōngyōng" },
      originalTitles: [{ text: "中庸", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "ঐতিহ্য অনুসারে কনফুসিয়াসের নাতি ৎসিসি", en: "By tradition, Zisi, Confucius's grandson" },
      date: { bn: "খ্রিস্টপূর্ব পঞ্চম থেকে তৃতীয় শতক", en: "5th–3rd century BCE" },
      period: -400,
      about: {
        bn: "চার বইয়ের একটা: মাঝপথ আর ভারসাম্য, আর আন্তরিকতা, যা মানুষকে স্বর্গ আর পৃথিবীর সঙ্গে মেলায়। আসলে লিচির একটা অধ্যায়, পরে চার বইয়ের মধ্যে আলাদা বই। চীনা পাঠ লিচিতে যে রূপে আছে, কানরিপো থেকে। পাশে জেমস লেগের ইংরেজি (১৮৯৩), অনুচ্ছেদ দৈর্ঘ্য ধরে মেলানো; মেনুতে লেগের লিচির অনুবাদের এই অধ্যায় (১৮৮৫)।",
        en: "One of the Four Books: the mean and equilibrium, and sincerity, which joins man to heaven and earth. It is a chapter of the Liji, later a book of its own among the Four Books. The Chinese is the Liji's received text (Thesaurus Linguae Sericae, from Kanripo), beside James Legge's English (1893), its paragraphs lined up by length; in the menu, the chapter in Legge's Liji (1885).",
      },
    },
  });

/** The Liji's 49 chapters' names, romanised. */
const LIJI_NAMES = [
  "Qǔ lǐ I", "Qǔ lǐ II", "Tán Gōng I", "Tán Gōng II", "Wáng zhì", "Yuè lìng", "Zēngzǐ wèn", "Wénwáng shìzǐ", "Lǐ yùn", "Lǐ qì",
  "Jiāo tè shēng", "Nèi zé", "Yù zǎo", "Míngtáng wèi", "Sāngfú xiǎo jì", "Dà zhuàn", "Shào yí", "Xué jì", "Yuè jì", "Zá jì I",
  "Zá jì II", "Sāng dà jì", "Jì fǎ", "Jì yì", "Jì tǒng", "Jīng jiě", "Āigōng wèn", "Zhòngní yàn jū", "Kǒngzǐ xián jū", "Fáng jì",
  "Zhōngyōng", "Biǎo jì", "Zī yī", "Bēn sāng", "Wèn sāng", "Fú wèn", "Jiàn zhuàn", "Sān nián wèn", "Shēn yī", "Tóu hú",
  "Rú xíng", "Dàxué", "Guàn yì", "Hūn yì", "Xiāng yǐn jiǔ yì", "Shè yì", "Yàn yì", "Pìn yì", "Sāngfú sì zhì",
];

/** The Liji (禮記): its 49 chapters, a page each with a row per TLS paragraph, beside Legge's English (1885). */
function buildLiji() {
  const tls = JSON.parse(fs.readFileSync(path.join(CHINESE_WORKS, "Liji", "Derived", "TLS", "49 chapter navigation.json"), "utf8")) as { chapters: Array<{ title: string; paragraphs: string[] }> };
  const english = leggeLijiChapters();
  const section = { bn: "অধ্যায়", en: "Chapters" };
  const chapters: ShastraChapter[] = tls.chapters.map((each, index) => {
    const n = index + 1;
    const rows = tlsRows(each.paragraphs);
    return {
      ref: [String(n)],
      label: { bn: `অধ্যায় ${bnDigits(n)}`, en: `Chapter ${n} · ${LIJI_NAMES[index]}` },
      section,
      heading: { text: each.title, lang: "lzh", script: "Hant" },
      segments: withColumns(rows, { en: alignRows(rows, english.get(n) ?? []) }),
      numbers: numbered(rows),
      kinds: rows.map(() => "paragraph" as const),
    };
  });
  writeWork(
    {
      slug: "liji",
      title: { bn: "লিচি", en: "Lǐjì" },
      originalTitles: [{ text: "禮記", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "কনফুসিয়াসের পরের অনুসারীরা; তাই ষেংয়ের সংকলন", en: "Later followers of Confucius; compiled by Dai Sheng" },
      date: { bn: "খ্রিস্টপূর্ব চতুর্থ থেকে প্রথম শতক", en: "4th–1st century BCE" },
      period: -200,
      about: {
        bn: "পাঁচ ধ্রুপদী বইয়ের একটা: রীতিনীতির বই। শিষ্টাচার, শোক, বলি, বিয়ে, শিক্ষা আর সংগীত নিয়ে ৪৯টা অধ্যায়, আর তার মধ্যে তাশুয়ে আর চ়োংইয়োং, যা পরে চার বইয়ের দুটো হয়। চীনা পাঠ প্রচলিত রূপে, কানরিপো থেকে। পাশে জেমস লেগের ইংরেজি (১৮৮৫), তাঁর টীকা বাদ। লেগে দুই ভাগের তিনটা অধ্যায়কে (ছুলি, থানকোং, ৎসাচি) এক এক বই ধরেছেন; এখানে সেগুলো তাঁর দুই অংশ ধরে আবার ভাগ করা। অনুচ্ছেদ দৈর্ঘ্য ধরে মেলানো, তাই কোথাও কোথাও এক সারি আগে-পিছে হতে পারে।",
        en: "One of the Five Classics: the Record of Rites, 49 chapters on propriety, mourning, sacrifice, marriage, education and music, among them the Great Learning and the Doctrine of the Mean, later two of the Four Books. The Chinese is the received text (Thesaurus Linguae Sericae, from Kanripo), beside James Legge's English (1885) without his notes. Legge takes the three chapters in two parts (Qu li, Tan Gong, Za ji) as one book each; here they're divided again at his two sections. Paragraphs are lined up by length, so a passage may stand a row early or late.",
      },
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: [kanripoVersion("KR1d0052", { bn: "প্রচলিত পাঠ, Thesaurus Linguae Sericae (Kanripo KR1d0052)", en: "Received text, Thesaurus Linguae Sericae (Kanripo KR1d0052)" }), lijiLegge("; অনুচ্ছেদ দৈর্ঘ্য ধরে মেলানো", "; paragraphs lined up by length", true)],
      sections: [
        {
          id: "chapters",
          title: section,
          list: true,
          chapters: chapters.map((each, index) => ({ ref: each.ref, label: each.label, number: index + 1, segments: each.segments.length, original: { text: each.heading!.text, lang: "lzh", script: "Hant" } })),
        },
      ],
    },
    chapters
  );
}

if (want("liji")) buildLiji();

/** The Shujing's 58 chapters' names, romanised. */
const SHU_NAMES = [
  "Yáo diǎn", "Shùn diǎn", "Dà Yǔ mó", "Gāo Yáo mó", "Yì Jì", "Yǔ gòng", "Gān shì", "Wǔ zǐ zhī gē", "Yìn zhēng", "Tāng shì",
  "Zhòng Huī zhī gào", "Tāng gào", "Yī xùn", "Tài Jiǎ I", "Tài Jiǎ II", "Tài Jiǎ III", "Xián yǒu yī dé", "Pán Gēng I", "Pán Gēng II", "Pán Gēng III",
  "Yuè mìng I", "Yuè mìng II", "Yuè mìng III", "Gāozōng róng rì", "Xībó kān Lí", "Wēizǐ", "Tài shì I", "Tài shì II", "Tài shì III", "Mù shì",
  "Wǔ chéng", "Hóng fàn", "Lǚ áo", "Jīn téng", "Dà gào", "Wēizǐ zhī mìng", "Kāng gào", "Jiǔ gào", "Zǐ cái", "Shào gào",
  "Luò gào", "Duō shì", "Wú yì", "Jūn Shì", "Cài Zhòng zhī mìng", "Duō fāng", "Lì zhèng", "Zhōu guān", "Jūn Chén", "Gù mìng",
  "Kāng wáng zhī gào", "Bì mìng", "Jūn Yá", "Jiǒng mìng", "Lǚ xíng", "Wén hóu zhī mìng", "Bì shì", "Qín shì",
];

/**
 * A Shujing chapter's English, lined up with its rows but for the lines of the Preface to the Documents (書序) that
 * TLS sets at the chapter's head (… 作《甘誓》, "made the Speech at Gan"), which Legge doesn't translate there.
 */
const besidePreface = (rows: string[], passages: string[]) => {
  const preface = rows.map((row) => /作《[^》]+》/.test(row) && row.length < 120);
  const placed = alignRows(
    rows.filter((_, index) => !preface[index]),
    passages
  );
  let at = 0;
  return rows.map((_, index) => (preface[index] ? null : placed[at++]));
};

/** The Shujing (書經): its 58 chapters in the four books of the dynasties, beside Legge's English (1879). */
function buildShujing() {
  const tls = JSON.parse(fs.readFileSync(path.join(CHINESE_WORKS, "Shujing", "Derived", "TLS", "58 chapters.json"), "utf8")) as { chapters: Array<{ title: string; paragraphs: string[] }> };
  const english = leggeShu(path.join(CHINESE_WORKS, "Shujing"));
  const parts = [
    { id: "yu", title: { bn: "ইউয়ের নথি (১–৫)", en: "Books of Yu (1–5)" }, han: "虞書", from: 1, to: 5 },
    { id: "xia", title: { bn: "শিয়ার নথি (৬–৯)", en: "Books of Xia (6–9)" }, han: "夏書", from: 6, to: 9 },
    { id: "shang", title: { bn: "ষাংয়ের নথি (১০–২৬)", en: "Books of Shang (10–26)" }, han: "商書", from: 10, to: 26 },
    { id: "zhou", title: { bn: "চ়োউয়ের নথি (২৭–৫৮)", en: "Books of Zhou (27–58)" }, han: "周書", from: 27, to: 58 },
  ];
  const chapters: ShastraChapter[] = tls.chapters.map((each, index) => {
    const n = index + 1;
    const rows = tlsRows(each.paragraphs);
    return {
      ref: [String(n)],
      label: { bn: `অধ্যায় ${bnDigits(n)}`, en: `Chapter ${n} · ${SHU_NAMES[index]}` },
      section: parts.find((part) => n >= part.from && n <= part.to)!.title,
      heading: { text: each.title.replace(/[《》]/g, ""), lang: "lzh", script: "Hant" },
      segments: withColumns(rows, { en: besidePreface(rows, english.get(n) ?? []) }),
      numbers: numbered(rows),
      kinds: rows.map(() => "paragraph" as const),
    };
  });
  writeWork(
    {
      slug: "shujing",
      title: { bn: "ষুচিং", en: "Shūjīng" },
      originalTitles: [{ text: "書經", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "প্রাচীন রাজসভার নথি; কিছু অধ্যায় পরে লেখা", en: "Records of the ancient courts; some chapters written later" },
      date: { bn: "খ্রিস্টপূর্ব দশম শতক থেকে; প্রচলিত ৫৮ অধ্যায়ের রূপ খ্রিস্টীয় চতুর্থ শতকের", en: "From the 10th century BCE; the received 58 chapters from the 4th century CE" },
      period: -900,
      about: {
        bn: "পাঁচ ধ্রুপদী বইয়ের একটা: নথির বই। কিংবদন্তির রাজা ইয়াও আর ষুন থেকে চ়োউ যুগ পর্যন্ত রাজাদের ঘোষণা, উপদেশ, শপথ আর মন্ত্রণা, চার রাজবংশের ভাগে। প্রচলিত ৫৮ অধ্যায়ের মধ্যে ২৫টা খ্রিস্টীয় চতুর্থ শতকে পাওয়া ‘পুরোনো হরফের’ পাঠ, যা পরে জাল বলে প্রমাণিত; এখানে প্রচলিত পাঠের সবগুলোই আছে। চীনা পাঠ কানরিপো থেকে। পাশে জেমস লেগের ইংরেজি (১৮৭৯), তাঁর ভূমিকা আর টীকা বাদ; তিন ভাগের চারটে বইয়ে তাঁর তিন অংশ ধরে ভাগ করা। অনুচ্ছেদ দৈর্ঘ্য ধরে মেলানো।",
        en: "One of the Five Classics: the Book of Documents, the announcements, instructions, oaths and counsels of rulers from the legendary Yao and Shun to the Zhou, in the books of four dynasties. Of the received 58 chapters, 25 are the 'old script' text that appeared in the 4th century CE and was later shown to be forged; all of the received text is here. The Chinese is from Kanripo (Thesaurus Linguae Sericae), beside James Legge's English (1879) without his introductions and notes, his four books in three parts divided at his sections. Paragraphs are lined up by length.",
      },
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: [
        kanripoVersion("KR1b0001", { bn: "প্রচলিত ৫৮ অধ্যায়ের পাঠ, Thesaurus Linguae Sericae (Kanripo KR1b0001)", en: "The received 58 chapters, Thesaurus Linguae Sericae (Kanripo KR1b0001)" }),
        englishVersion(
          "en",
          { bn: "ইংরেজি (লেগে)", en: "English (Legge)" },
          { bn: "জেমস লেগে, দ্য শু কিং (সেক্রেড বুকস অফ দ্য ইস্ট ৩, ১৮৭৯), Sacred Texts থেকে; তাঁর ভূমিকা আর টীকা বাদ, অনুচ্ছেদ দৈর্ঘ্য ধরে মেলানো", en: "James Legge, The Shû King (Sacred Books of the East 3, 1879), from Sacred Texts; without his introductions and notes, paragraphs lined up by length" },
          `${CLASSICS_SACRED_TEXTS}the-shu-king-shih-king-and-hsiao-king`,
          true
        ),
      ],
      sections: parts.map((part) => ({
        id: part.id,
        title: part.title,
        original: { text: part.han, lang: "lzh", script: "Hant" },
        list: true,
        chapters: chapters
          .filter((each) => Number(each.ref[0]) >= part.from && Number(each.ref[0]) <= part.to)
          .map((each) => ({ ref: each.ref, label: each.label, number: Number(each.ref[0]), segments: each.segments.length, original: { text: each.heading!.text, lang: "lzh", script: "Hant" } })),
      })),
    },
    chapters
  );
}

if (want("shujing")) buildShujing();

/** The Shijing's sections, as the poems' list (chinese-poetry's) names them, and their names here. */
const SHI_SECTIONS: Record<string, { han: string; bn: string; en: string }> = {
  周南: { han: "周南", bn: "চ়োউনান", en: "Zhōunán" },
  召南: { han: "召南", bn: "ষাওনান", en: "Shàonán" },
  邶风: { han: "邶風", bn: "পেইফেং", en: "Bèifēng" },
  鄘风: { han: "鄘風", bn: "ইয়োংফেং", en: "Yōngfēng" },
  卫风: { han: "衛風", bn: "ওয়েইফেং (衛)", en: "Wèifēng (衛)" },
  王风: { han: "王風", bn: "ওয়াংফেং", en: "Wángfēng" },
  郑风: { han: "鄭風", bn: "চ়েংফেং", en: "Zhèngfēng" },
  齐风: { han: "齊風", bn: "ছিফেং", en: "Qífēng" },
  魏风: { han: "魏風", bn: "ওয়েইফেং (魏)", en: "Wèifēng (魏)" },
  唐风: { han: "唐風", bn: "থাংফেং", en: "Tángfēng" },
  秦风: { han: "秦風", bn: "ছিনফেং", en: "Qínfēng" },
  陈风: { han: "陳風", bn: "ছ়েনফেং", en: "Chénfēng" },
  桧风: { han: "檜風", bn: "খুয়াইফেং", en: "Kuàifēng" },
  曹风: { han: "曹風", bn: "ৎসাওফেং", en: "Cáofēng" },
  豳风: { han: "豳風", bn: "পিনফেং", en: "Bīnfēng" },
  鹿鸣之什: { han: "鹿鳴之什", bn: "লুমিং দশক", en: "Lùmíng decade" },
  南有嘉鱼之什: { han: "南有嘉魚之什", bn: "নানইয়োউ চিয়াইউ দশক", en: "Nányǒu jiāyú decade" },
  鸿雁之什: { han: "鴻鴈之什", bn: "হোংইয়েন দশক", en: "Hóngyàn decade" },
  节南山之什: { han: "節南山之什", bn: "চিয়েনানষান দশক", en: "Jiénánshān decade" },
  谷风之什: { han: "谷風之什", bn: "কুফেং দশক", en: "Gǔfēng decade" },
  甫田之什: { han: "甫田之什", bn: "ফুথিয়েন দশক", en: "Fǔtián decade" },
  鱼藻之什: { han: "魚藻之什", bn: "ইউৎসাও দশক", en: "Yúzǎo decade" },
  文王之什: { han: "文王之什", bn: "ওয়েনওয়াং দশক", en: "Wénwáng decade" },
  生民之什: { han: "生民之什", bn: "ষেংমিন দশক", en: "Shēngmín decade" },
  荡之什: { han: "蕩之什", bn: "তাং দশক", en: "Dàng decade" },
  清庙之什: { han: "清廟之什", bn: "ছিংমিয়াও দশক", en: "Qīngmiào decade" },
  臣工之什: { han: "臣工之什", bn: "ছ়েনকোং দশক", en: "Chéngōng decade" },
  闵予小子之什: { han: "閔予小子之什", bn: "মিনইউ শিয়াওৎসি দশক", en: "Mǐnyǔ xiǎozǐ decade" },
  駉之什: { han: "駉之什", bn: "চিয়োং", en: "Jiōng" },
  那之什: { han: "那之什", bn: "না", en: "Nà" },
};
const SHI_GROUPS: Record<string, { bn: string; en: string }> = {
  国风: { bn: "রাজ্যের গান (國風)", en: "Airs of the States (Guófēng 國風)" },
  小雅: { bn: "ছোট দরবারি গান (小雅)", en: "Lesser Court Hymns (Xiǎoyǎ 小雅)" },
  大雅: { bn: "বড় দরবারি গান (大雅)", en: "Greater Court Hymns (Dàyǎ 大雅)" },
  周颂: { bn: "চ়োউয়ের স্তোত্র (周頌)", en: "Hymns of Zhou (Zhōusòng 周頌)" },
  鲁颂: { bn: "লুয়ের স্তোত্র (魯頌)", en: "Hymns of Lu (Lǔsòng 魯頌)" },
  商颂: { bn: "ষাংয়ের স্তোত্র (商頌)", en: "Hymns of Shang (Shāngsòng 商頌)" },
};

/**
 * The Shijing (詩經): its 305 poems, a page each with a row per stanza, in its sections (the airs of the states,
 * the decades of the court hymns and the hymns), beside Legge's English in verse (1876). The poems are the TLS
 * text's, cut out of it by scripts/shijing-poems.py, without the Mao prefaces and the notes on the stanzas.
 */
function buildShijing() {
  const poems = (JSON.parse(fs.readFileSync(path.join(CHINESE_WORKS, "Shijing", "Derived", "Poems", "poems.json"), "utf8")) as { poems: Array<{ number: number; title: string; group: string; section: string; stanzas: string[] }> }).poems;
  const english = leggePoems(path.join(CHINESE_WORKS, "Shijing"));
  const sections: ShastraSection[] = [];
  const chapters: ShastraChapter[] = poems.map((poem, index) => {
    const name = SHI_SECTIONS[poem.section];
    if (!name) throw new Error(`Shijing: no name for section ${poem.section}`);
    const title = { bn: name.bn, en: name.en };
    let section = sections.find((each) => each.original?.text === name.han);
    if (!section) {
      section = { id: `s${sections.length + 1}`, title, group: SHI_GROUPS[poem.group], original: { text: name.han, lang: "lzh", script: "Hant" }, list: true, chapters: [] };
      sections.push(section);
    }
    const rows = poem.stanzas;
    const chapter: ShastraChapter = {
      ref: [String(poem.number)],
      label: { bn: `কবিতা ${bnDigits(poem.number)}`, en: `Poem ${poem.number}` },
      section: title,
      heading: { text: poem.title, lang: "lzh", script: "Hant" },
      segments: withColumns(rows, { en: alignRows(rows, english[index], { maxPassages: 3 }) }),
      numbers: numbered(rows),
      kinds: rows.map(() => "verse" as const),
    };
    section.chapters.push({ ref: chapter.ref, label: chapter.label, number: poem.number, segments: rows.length, original: chapter.heading });
    return chapter;
  });
  writeWork(
    {
      slug: "shijing",
      title: { bn: "ষিচিং", en: "Shījīng" },
      originalTitles: [{ text: "詩經", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "নানা অজানা কবি; ঐতিহ্য মতে কনফুসিয়াসের বাছাই", en: "Many unknown poets; by tradition chosen by Confucius" },
      date: { bn: "খ্রিস্টপূর্ব একাদশ থেকে সপ্তম শতক", en: "11th–7th century BCE" },
      period: -800,
      about: {
        bn: "পাঁচ ধ্রুপদী বইয়ের একটা, চীনের সবচেয়ে পুরোনো কবিতার সংকলন: ৩০৫টা কবিতা। নানা রাজ্যের লোকগান, দরবারের গান আর মন্দিরের স্তোত্র, চার ভাগে। আরও ছয়টা কবিতার শুধু নাম টিকে আছে, কথা নেই; সেগুলো এখানে নেই। চীনা পাঠ কানরিপো থেকে, মাও সংস্করণের প্রতিটা কবিতার ভূমিকা আর স্তবকের হিসাব বাদ। পাশে জেমস লেগের ছন্দে অনুবাদ (১৮৭৬); তাঁর স্তবক চীনা স্তবকের সঙ্গে দৈর্ঘ্য দেখে মেলানো, আর ছন্দের অনুবাদ বলে সব সময় স্তবকে স্তবকে মেলে না।",
        en: "One of the Five Classics and China's oldest anthology of poetry: 305 poems, airs of the states, court hymns and temple hymns, in four parts. Six more survive as titles only, without words, and aren't here. The Chinese is from Kanripo (Thesaurus Linguae Sericae), without the Mao edition's preface to each poem and its count of the stanzas, beside James Legge's verse translation (1876); his stanzas are lined up with the Chinese ones by length, and being in verse they don't always match stanza for stanza.",
      },
      segmentName: { bn: "স্তবক", en: "Stanza" },
      versions: [
        kanripoVersion("KR1c0001", { bn: "মাওয়ের পাঠ, Thesaurus Linguae Sericae (Kanripo KR1c0001); কবিতার ভাগ chinese-poetry প্রকল্পের তালিকা ধরে", en: "The Mao text, Thesaurus Linguae Sericae (Kanripo KR1c0001); the poems divided after the chinese-poetry project's list" }),
        englishVersion(
          "en",
          { bn: "ইংরেজি (লেগে, ছন্দে)", en: "English (Legge, in verse)" },
          { bn: "জেমস লেগে, দ্য বুক অফ পোয়েট্রি (১৮৭৬), ছন্দে অনুবাদ, Sacred Texts থেকে; কবিতার শিরোনাম আর সারকথা বাদ", en: "James Legge, The Book of Poetry (1876), his verse translation, from Sacred Texts; without each poem's title and argument" },
          `${CLASSICS_SACRED_TEXTS}the-book-of-poetry`,
          true
        ),
      ],
      sections,
    },
    chapters
  );
}

if (want("shijing")) buildShijing();

/** The 64 hexagrams' names, romanised, and the Ten Wings' chapters that stand apart. */
const YI_NAMES = [
  "Qián", "Kūn", "Zhūn", "Méng", "Xū", "Sòng", "Shī", "Bǐ", "Xiǎo xù", "Lǚ", "Tài", "Pǐ", "Tóng rén", "Dà yǒu", "Qiān", "Yù",
  "Suí", "Gǔ", "Lín", "Guān", "Shì kè", "Bì", "Bō", "Fù", "Wú wàng", "Dà xù", "Yí", "Dà guò", "Kǎn", "Lí", "Xián", "Héng",
  "Dùn", "Dà zhuàng", "Jìn", "Míng yí", "Jiā rén", "Kuí", "Jiǎn", "Xiè", "Sǔn", "Yì", "Guài", "Gòu", "Cuì", "Shēng", "Kùn", "Jǐng",
  "Gé", "Dǐng", "Zhèn", "Gèn", "Jiàn", "Guī mèi", "Fēng", "Lǚ", "Xùn", "Duì", "Huàn", "Jié", "Zhōng fú", "Xiǎo guò", "Jì jì", "Wèi jì",
];
const YI_WINGS = [
  { bn: "শিৎসি, প্রথম ভাগ", en: "Xìcí I" },
  { bn: "শিৎসি, দ্বিতীয় ভাগ", en: "Xìcí II" },
  { bn: "ষুয়োকুয়া", en: "Shuō guà" },
  { bn: "শুকুয়া", en: "Xù guà" },
  { bn: "ৎসাকুয়া", en: "Zá guà" },
];

/**
 * The Yijing (易經): a page per hexagram, with a row per TLS paragraph (its figure, King Wen's judgment, the Tuan
 * and the Xiang commentaries, and each line's statement and its Xiang, as the received text interleaves them; and
 * the Wen Yan on the first two), then the Ten Wings' chapters that stand apart. Legge (1882) gives the text and the
 * commentaries apart, so his are put by what each row is: the judgment by the judgment, the n-th line's by the n-th
 * line, the Tuan's and the Xiang's by theirs; the Wen Yan and the separate chapters are lined up by length.
 */
function buildYijing() {
  const tls = JSON.parse(fs.readFileSync(path.join(CHINESE_WORKS, "Yijing", "Derived", "TLS", "text.json"), "utf8")) as { chapters: Array<{ title: string; paragraphs: string[] }> };
  const legge = leggeYi(path.join(CHINESE_WORKS, "Yijing"));
  const lineRow = /^(初[九六]|[九六][二三四五]|上[九六]|用[九六])/;
  const parts = [
    { id: "upper", title: { bn: "প্রথম খণ্ড (১–৩০)", en: "Upper Canon (1–30)" }, han: "上經", from: 1, to: 30 },
    { id: "lower", title: { bn: "দ্বিতীয় খণ্ড (৩১–৬৪)", en: "Lower Canon (31–64)" }, han: "下經", from: 31, to: 64 },
    { id: "wings", title: { bn: "দশ ডানার আলাদা অধ্যায়", en: "The Ten Wings' separate chapters" }, han: "十翼", from: 65, to: 69 },
  ];
  const chapters: ShastraChapter[] = tls.chapters.map((each, index) => {
    const n = index + 1;
    const rows = tlsRows(each.paragraphs);
    const en: Array<string | null> = rows.map(() => null);
    if (n <= 64) {
      const hexagram = legge.hexagrams[index];
      let line = 0;
      let image = 0;
      const wenyan = rows.findIndex((row) => row.startsWith("《文言》"));
      rows.forEach((row, at) => {
        if (wenyan >= 0 && at >= wenyan) return;
        if (at === 1) en[at] = hexagram.judgment;
        else if (row.startsWith("《彖》")) en[at] = hexagram.tuan;
        else if (row.startsWith("《象》")) {
          // The first Xiang is on the figure; the rest, each after a line, on that line. The first hexagram's is
          // all in one paragraph, after its lines.
          if (n === 1) en[at] = [hexagram.image, ...hexagram.lineImages].join("<br>");
          else en[at] = image === 0 ? hexagram.image : (hexagram.lineImages[image - 1] ?? null);
          image++;
        } else if (lineRow.test(row)) en[at] = hexagram.lines[line++] ?? null;
      });
      if (wenyan >= 0) alignRows(rows.slice(wenyan), legge.wenyan[n - 1]).forEach((text, at) => (en[wenyan + at] = text));
    } else {
      const passages = [legge.xici[0], legge.xici[1], legge.shuogua, legge.xugua, legge.zagua][n - 65];
      alignRows(rows, passages).forEach((text, at) => (en[at] = text));
    }
    const name = each.title.replace(/[《》（(]/g, "").replace(/第[一二三四五六七八九十]+$/, "");
    return {
      ref: [String(n)],
      label: n <= 64 ? { bn: `হেক্সাগ্রাম ${bnDigits(n)}`, en: `Hexagram ${n} · ${YI_NAMES[index]}` } : YI_WINGS[n - 65],
      section: parts.find((part) => n >= part.from && n <= part.to)!.title,
      heading: { text: name, lang: "lzh", script: "Hant" },
      segments: withColumns(rows, { en }),
      numbers: numbered(rows),
      kinds: rows.map(() => "paragraph" as const),
    };
  });
  writeWork(
    {
      slug: "yijing",
      title: { bn: "ইচিং", en: "Yìjīng" },
      originalTitles: [{ text: "易經", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "ঐতিহ্য অনুসারে ফুশি, রাজা ওয়েন, চ়োউয়ের ডিউক আর কনফুসিয়াস", en: "By tradition, Fu Xi, King Wen, the Duke of Zhou and Confucius" },
      date: { bn: "মূল অংশ আনুমানিক খ্রিস্টপূর্ব নবম শতক; দশ ডানা খ্রিস্টপূর্ব চতুর্থ থেকে দ্বিতীয় শতক", en: "Its core c. 9th century BCE; the Ten Wings 4th–2nd century BCE" },
      period: -850,
      about: {
        bn: "পাঁচ ধ্রুপদী বইয়ের একটা: বদলের বই। ছয়টা গোটা বা ভাঙা রেখার ৬৪টা হেক্সাগ্রাম, প্রতিটার ওপর রাজা ওয়েনের রায় আর প্রতিটা রেখার ওপর চ়োউয়ের ডিউকের কথা; ভবিষ্যৎ জানার বই, পরে দর্শনের। সঙ্গে ‘দশ ডানা’ নামের ব্যাখ্যা, ঐতিহ্য মতে কনফুসিয়াসের। চীনা পাঠ প্রচলিত রূপে, কানরিপো থেকে, যেখানে কয়েকটা ব্যাখ্যা প্রতিটা হেক্সাগ্রামের ভেতরে বসানো। পাশে জেমস লেগের ইংরেজি (১৮৮২): তিনি মূল পাঠ আর ব্যাখ্যা আলাদা দিয়েছেন, এখানে সেগুলো চীনা পাঠের নিজের নিজের জায়গায় বসানো।",
        en: "One of the Five Classics: the Book of Changes. Sixty-four hexagrams of six whole or broken lines, King Wen's judgment on each and the Duke of Zhou's words on each line; a book of divination, and later of philosophy. With it, the commentaries called the Ten Wings, by tradition Confucius's. The Chinese is the received text (Thesaurus Linguae Sericae, from Kanripo), which sets some of the commentaries within each hexagram, beside James Legge's English (1882), who gives the text and the commentaries apart: here each is put in its place in the Chinese.",
      },
      segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
      versions: [
        kanripoVersion("KR1a0001", { bn: "প্রচলিত পাঠ, Thesaurus Linguae Sericae (Kanripo KR1a0001)", en: "Received text, Thesaurus Linguae Sericae (Kanripo KR1a0001)" }),
        englishVersion(
          "en",
          { bn: "ইংরেজি (লেগে)", en: "English (Legge)" },
          { bn: "জেমস লেগে, দ্য ই কিং (সেক্রেড বুকস অফ দ্য ইস্ট ১৬, ১৮৮২), Sacred Texts থেকে; তাঁর টীকা বাদ। মূল পাঠ আর প্রথম দুই পরিশিষ্ট (থুয়ান আর শিয়াং) চীনা পাঠের যার যার সারিতে; বাকি পরিশিষ্ট দৈর্ঘ্য ধরে মেলানো", en: "James Legge, The Yî King (Sacred Books of the East 16, 1882), from Sacred Texts; without his notes. The text and the first two appendixes (the Tuan and the Xiang) in their own rows of the Chinese; the other appendixes lined up by length" },
          `${CLASSICS_SACRED_TEXTS}the-i-ching`,
          true
        ),
      ],
      sections: parts.map((part) => ({
        id: part.id,
        title: part.title,
        original: { text: part.han, lang: "lzh", script: "Hant" },
        list: true,
        chapters: chapters
          .filter((each) => Number(each.ref[0]) >= part.from && Number(each.ref[0]) <= part.to)
          .map((each) => ({ ref: each.ref, label: each.label, number: Number(each.ref[0]) - part.from + 1, segments: each.segments.length, original: { text: each.heading!.text, lang: "lzh", script: "Hant" } })),
      })),
    },
    chapters
  );
}

if (want("yijing")) buildYijing();

const CHUNQIU_DUKES = ["Yǐn", "Huán", "Zhuāng", "Mǐn", "Xī", "Wén", "Xuān", "Chéng", "Xiāng", "Zhāo", "Dìng", "Āi"];

/**
 * The Chunqiu (春秋): the Annals of Lu, a page per duke with a row per entry, numbered by the year of his reign and
 * the entry in it (3.2), cited with the duke (1.3.2). The Chinese is TLS's, the Annals' entries without the Zuo
 * commentary, ending at the capture of the lin (獲麟) in Duke Ai's 14th year; beside it, Legge's English in the
 * University of Virginia's edition, which gives each entry's Chinese with it: a year's entries are lined up with
 * TLS's by length, the closer the two Chinese texts the better.
 */
function buildChunqiu() {
  const tls = JSON.parse(fs.readFileSync(path.join(CHINESE_WORKS, "Chunqiu", "Derived", "TLS Annals only", "text.json"), "utf8")) as { chapters: Array<{ title: string; years: Array<{ paragraphs: string[] }> }> };
  const uva = uvaAnnals(path.join(CHINESE_WORKS, "Chunqiu"));
  const section = { bn: "শাসক", en: "The dukes" };
  const han = (text: string) => new Set(text.replace(/[^㐀-鿿]/g, ""));
  const chapters: ShastraChapter[] = tls.chapters.map((duke, index) => {
    const n = index + 1;
    const rows: string[] = [];
    const numbers: string[] = [];
    const en: Array<string | null> = [];
    duke.years.forEach((year, y) => {
      const entries = tlsRows(year.paragraphs).map((each) => each.replace(/^[A-Z]\d+\.\d+\.\d+\s*/, ""));
      const theirs = uva[index]?.[y] ?? [];
      const chinese = new Map(theirs.map((entry) => [entry.en, han(entry.zh)]));
      const cue = (row: string, passage: string) => {
        const a = han(row);
        const b = chinese.get(passage) ?? new Set<string>();
        let shared = 0;
        for (const char of a) if (b.has(char)) shared++;
        return shared / Math.max(1, Math.max(a.size, b.size));
      };
      const placed = alignRows(entries, theirs.map((entry) => entry.en), { cue });
      entries.forEach((entry, k) => {
        rows.push(entry);
        numbers.push(`${y + 1}.${k + 1}`);
        en.push(placed[k]);
      });
    });
    return {
      ref: [String(n)],
      label: { bn: `পর্ব ${bnDigits(n)}`, en: `Book ${n} · Duke ${CHUNQIU_DUKES[index]}` },
      section,
      heading: { text: duke.title, lang: "lzh", script: "Hant" },
      segments: withColumns(rows, { en }),
      numbers,
      kinds: rows.map(() => "paragraph" as const),
    };
  });
  writeWork(
    {
      slug: "chunqiu",
      title: { bn: "ছ়ুন্‌ছিউ", en: "Chūnqiū" },
      originalTitles: [{ text: "春秋", lang: "lzh", script: "Hant", label: { bn: "চীনা", en: "Chinese" } }],
      author: { bn: "লু রাজ্যের দরবারের লিপিকারেরা; ঐতিহ্য মতে কনফুসিয়াসের সম্পাদনা", en: "The scribes of the state of Lu; by tradition edited by Confucius" },
      date: { bn: "খ্রিস্টপূর্ব ৭২২ থেকে ৪৮১ সালের ঘটনা", en: "Events of 722–481 BCE" },
      period: -480,
      about: {
        bn: "পাঁচ ধ্রুপদী বইয়ের একটা: বসন্ত আর শরতের বৃত্তান্ত। লু রাজ্যের বারোজন শাসকের আমলের ২৪২ বছরের ছোট ছোট দিনলিপি: যুদ্ধ, চুক্তি, মৃত্যু, গ্রহণ আর অদ্ভুত ঘটনা। পরের ঐতিহ্য প্রতিটা শব্দের বাছাইয়ে কনফুসিয়াসের প্রশংসা বা নিন্দা দেখেছে। চীনা পাঠ কানরিপো থেকে, ৎসুও ব্যাখ্যা (左傳) বাদ, শাসক আইয়ের চোদ্দতম বছরে লিন ধরার ঘটনায় শেষ। পাশে জেমস লেগের ইংরেজি, ভার্জিনিয়া বিশ্ববিদ্যালয়ের সংস্করণে (২০০৪, অ্যান্ড্রু মিলারের প্রতিলিপিতে)। রেফারেন্স শাসক, বছর আর ঘটনার নম্বরে।",
        en: "One of the Five Classics: the Spring and Autumn Annals, the terse court chronicle of the state of Lu over 242 years and twelve dukes: wars, covenants, deaths, eclipses and portents. Later tradition read Confucius's praise and blame in each choice of word. The Chinese is from Kanripo (Thesaurus Linguae Sericae), without the Zuo commentary, ending at the capture of the lin in Duke Ai's 14th year, beside James Legge's English in the University of Virginia's edition (2004, with Andrew Miller's transliteration). Cited by duke, year and entry.",
      },
      segmentName: { bn: "ঘটনা", en: "Entry" },
      versions: [
        kanripoVersion("KR1e0001", { bn: "বৃত্তান্তের পাঠ, ৎসুও ব্যাখ্যা বাদ; Thesaurus Linguae Sericae (Kanripo KR1e0001)", en: "The Annals' text, without the Zuo commentary; Thesaurus Linguae Sericae (Kanripo KR1e0001)" }),
        {
          ...englishVersion(
            "en",
            { bn: "ইংরেজি (লেগে)", en: "English (Legge)" },
            { bn: "জেমস লেগে, দ্য চাইনিজ ক্লাসিকস, খণ্ড ৫ (১৮৭২), ভার্জিনিয়া বিশ্ববিদ্যালয়ের ইলেকট্রনিক সংস্করণ (২০০৪), অ্যান্ড্রু মিলারের সংশোধিত প্রতিলিপিতে (২০০৭); প্রতিটা বছরের ঘটনা চীনা পাঠের সঙ্গে মেলানো", en: "James Legge, The Chinese Classics, vol. 5 (1872), the University of Virginia's electronic edition (2004), with Andrew Miller's revised transliteration (2007); each year's entries lined up with the Chinese" },
            "https://www2.iath.virginia.edu/xwomen/texts/chunqiu.xml",
            true
          ),
          license: { bn: "লেগের অনুবাদ পাবলিক ডোমেইনে; ইলেকট্রনিক সংস্করণ © ভার্জিনিয়া বিশ্ববিদ্যালয়", en: "Legge's translation public domain; the electronic edition © University of Virginia" },
        },
      ],
      sections: [
        {
          id: "dukes",
          title: section,
          list: true,
          chapters: chapters.map((each, index) => ({ ref: each.ref, label: each.label, number: index + 1, segments: each.segments.length, original: { text: each.heading!.text, lang: "lzh", script: "Hant" } })),
        },
      ],
    },
    chapters
  );
}

if (want("chunqiu")) buildChunqiu();

/** The Guru Granth Sahib's sections (Jap, the raags, the closing works) in Bengali, in the source's order. */
const GGS_SECTIONS_BN = [
  "জপ", "সো দর", "সো পুরখ", "সোহিলা", "সিরি রাগ", "রাগ মাঝ", "রাগ গউড়ী", "রাগ আসা", "রাগ গুজরী", "রাগ দেবগন্ধারী",
  "রাগ বিহাগড়া", "রাগ বডহংস", "রাগ সোরঠি", "রাগ ধনাসরী", "রাগ জৈতসরী", "রাগ টোডী", "রাগ বৈরাড়ী", "রাগ তিলং", "রাগ সূহী", "রাগ বিলাবল",
  "রাগ গোন্ড", "রাগ রামকলী", "রাগ নট নারায়ণ", "রাগ মালী গউড়া", "রাগ মারূ", "রাগ তুখারী", "রাগ কেদারা", "রাগ ভৈরউ", "রাগ বসন্ত", "রাগ সারং",
  "রাগ মলার", "রাগ কানড়া", "রাগ কল্যাণ", "রাগ প্রভাতী", "রাগ জৈজাবন্তী", "সলোক সহসকৃতী", "গাথা, মহলা ৫", "ফুনহে, মহলা ৫", "চউবোলে, মহলা ৫", "সলোক কবীর জী",
  "সলোক ফরীদ জী", "সবইয়ে শ্রীমুখবাক, মহলা ৫", "সবইয়ে, মহলা ১", "সবইয়ে, মহলা ২", "সবইয়ে, মহলা ৩", "সবইয়ে, মহলা ৪", "সবইয়ে, মহলা ৫", "সলোক বারাঁ তে বধীক", "সলোক, মহলা ৯", "মুন্দাবণী, মহলা ৫",
  "রাগমালা",
];

/**
 * The Guru Granth Sahib: Shabad OS's text (a local package of its data, assets/books/Guru Granth Sahib), in its
 * 1,430 angs (pages), each a chapter with a row per line of the source, cited ang.line (2.5, the fifth line of
 * the source on ang 2). The Gurmukhi is beside Sant Singh Khalsa's English, with Manmohan Singh's English in the
 * menus. The Punjabi translations and teekas and the Spanish are left out for now, as they would take the chapters
 * past the host's size limit (docs/shastra-notes.md). Angs stand under the section (Jap, a raag) their first line
 * is in; a section that begins and ends inside one ang, as So Dar, is under the one before it.
 */
function buildGuruGranthSahib() {
  const dir = path.join(ROOT, "assets", "books", "Guru Granth Sahib");
  const metadata = JSON.parse(fs.readFileSync(path.join(dir, "metadata.json"), "utf8")) as { sections: Array<{ id: string; name: { Latn: string } }> };
  const sectionIndex = new Map(metadata.sections.map((section, index) => [section.id, index]));
  const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const chapters: Array<ShastraChapter & { sectionId: string }> = [];
  for (let ang = 1; ang <= 1430; ang++) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, "angs", `${String(ang).padStart(4, "0")}.json`), "utf8")) as {
      lines: Array<{ text: string; section: string; translations: Record<string, string> }>;
    };
    const lines = [...data.lines].sort((a, b) => (a as unknown as { order: number }).order - (b as unknown as { order: number }).order);
    const index = sectionIndex.get(lines[0].section) ?? 0;
    const section = metadata.sections[index];
    chapters.push({
      sectionId: slug(section.name.Latn),
      ref: [String(ang)],
      label: { bn: `অঙ্গ ${bnDigits(ang)}`, en: `Ang ${ang}` },
      section: { bn: GGS_SECTIONS_BN[index], en: section.name.Latn },
      cite: String(ang),
      segments: lines.map((line) => ({
        pa: line.text,
        ...(line.translations["DSSK-en"] ? { en: line.translations["DSSK-en"] } : {}),
        ...(line.translations["SBMS-en"] ? { "en-ms": line.translations["SBMS-en"] } : {}),
      })),
      numbers: lines.map((_, i) => String(i + 1)),
      kinds: lines.map(() => "verse" as const),
    });
  }
  const sections: ShastraSection[] = [];
  for (const chapter of chapters) {
    let section = sections.find((each) => each.id === chapter.sectionId);
    if (!section) sections.push((section = { id: chapter.sectionId, title: chapter.section, chapters: [] }));
    section.chapters.push({ ref: chapter.ref, label: chapter.label, number: Number(chapter.ref[0]), segments: chapter.segments.length });
  }
  const english = (id: string, label: Bilingual, edition: Bilingual, hidden = false): ShastraVersion => ({
    id,
    lang: "en",
    script: "Latn",
    direction: "ltr",
    label,
    edition,
    source: "https://github.com/shabados/database",
    license: { bn: "আবার প্রকাশের অনুমতি আছে কি না, যাচাই হয়নি", en: "Redistribution rights not verified" },
    ...(hidden ? { hidden: true } : {}),
  });
  writeWork(
    {
      slug: "guru-granth-sahib",
      title: { bn: "গুরু গ্রন্থ সাহিব", en: "Guru Granth Sahib" },
      originalTitles: [{ text: "ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ", lang: "pa", script: "Guru", label: { bn: "গুরমুখী", en: "Gurmukhi" } }],
      author: { bn: "শিখ গুরুরা, আর কবীর, ফরীদ, নামদেব, রবিদাস প্রমুখ ভক্ত", en: "The Sikh Gurus, with Kabir, Farid, Namdev, Ravidas and other bhagats" },
      date: { bn: "১৬০৪ (আদি গ্রন্থ), ১৭০৬ (চূড়ান্ত রূপ)", en: "1604 (the Adi Granth), 1706 (its final form)" },
      period: 1604,
      about: {
        bn: "শিখ ধর্মের গ্রন্থ, শিখরা যাকে গুরু বলে মানেন। এতে আছে শিখ গুরুদের আর নানা ভক্তের বাণী, ১,৪৩০ পৃষ্ঠায় (অঙ্গে)। শুরু জপজি দিয়ে, তারপর একত্রিশটা রাগ, শেষে সলোক, সবইয়ে আর রাগমালা। গুরু অর্জন ১৬০৪ সালে আদি গ্রন্থ সংকলন করেন। গুরু গোবিন্দ সিংহ ১৭০৬ সালে তাতে গুরু তেগ বাহাদুরের বাণী যোগ করেন। গুরমুখী পাঠ শবদ ওএস থেকে, পাশে সন্ত সিংহ খালসার ইংরেজি; মনমোহন সিংহের ইংরেজিও আছে। প্রতিটা অঙ্গ এক পাতায়, মূলের প্রতিটা লাইন এক সারিতে। রেফারেন্স এভাবে: ২.৫ (অঙ্গ.লাইন)।",
        en: "The scripture of the Sikhs, revered as the living Guru: the hymns of the Sikh Gurus and of bhagats of many traditions, in 1,430 angs (pages), opening with the Jap, then in thirty-one raags, closing with saloks, svaiyay and the Raagmala. Guru Arjan compiled the Adi Granth in 1604; Guru Gobind Singh added Guru Tegh Bahadur's hymns in 1706. The Gurmukhi is from Shabad OS, beside Sant Singh Khalsa's English, with Manmohan Singh's English too. Each ang is a page and each line of the source a row; cited ang.line (2.5).",
      },
      segmentName: { bn: "লাইন", en: "Line" },
      versions: [
        {
          id: "pa",
          lang: "pa",
          script: "Guru",
          direction: "ltr",
          original: true,
          label: { bn: "গুরমুখী", en: "Gurmukhi" },
          edition: { bn: "শবদ ওএস, প্রচলিত ১,৪৩০ পাতার (অঙ্গ) বিন্যাস", en: "Shabad OS, the standard 1,430-ang arrangement" },
          source: "https://github.com/shabados/database",
          license: { bn: "শবদ ওএস", en: "Shabad OS" },
        },
        english("en", { bn: "ইংরেজি (সন্ত সিংহ খালসা)", en: "English (Sant Singh Khalsa)" }, { bn: "সন্ত সিংহ খালসা, ২০১৩", en: "Sant Singh Khalsa, 2013" }),
        english("en-ms", { bn: "ইংরেজি (মনমোহন সিংহ)", en: "English (Manmohan Singh)" }, { bn: "মনমোহন সিংহ, এসজিপিসি, অমৃতসর", en: "Manmohan Singh, SGPC, Amritsar" }, true),
      ],
      sections,
    },
    chapters.map((chapter) => {
      const { sectionId, ...rest } = chapter;
      void sectionId; // only for grouping above, not part of the chapter
      return rest;
    })
  );
}

if (want("guru-granth-sahib")) buildGuruGranthSahib();

// Tamil names in ISO 15919 (Kaṭavuḷ vāḻttu) and in Bengali script, as the reader's layers write the text.
const tamilToLatin = (text: string) => tamilTo(text, "latn");
const tamilToBengali = (text: string) => tamilTo(text, "beng");
/** A Tamil name as a label: Bengali script and ISO 15919, the first letter capital. */
const tamilLabel = (tamil: string): Bilingual => {
  const latin = tamilToLatin(tamil);
  return { bn: tamilToBengali(tamil), en: latin.charAt(0).toUpperCase() + latin.slice(1) };
};

const TAMIL_LICENSE = { bn: "প্রজেক্ট মদুরাই: শিরোনামের পাতা না বদলে বিনা মূল্যে বিলি করা যায়", en: "Project Madurai: free to distribute with its header page kept intact" };
const tamilVersion = (source: string, edition: Bilingual): ShastraVersion => ({
  id: "ta",
  lang: "ta",
  script: "Taml",
  direction: "ltr",
  label: { bn: "তামিল", en: "Tamil" },
  edition,
  source,
  license: TAMIL_LICENSE,
  original: true,
});

/**
 * The Tirukkuṟaḷ: Project Madurai's Tamil (PM0001), 1,330 couplets in 133 chapters of ten, beside V. R. Ramachandra
 * Dikshitar's English (Adyar Library, 1949; Project Madurai PM0665). Three books (pāl), each a section; their parts
 * (iyal) head the chapters, as Dikshitar's table of contents divides them, which the Tamil's own numbering
 * (2.2.7…) follows. Each chapter is a page, cited by the couplet's number in the whole work (Kural 1046).
 */
function buildTirukkural() {
  const dir = path.join(ROOT, "assets", "books", "Tirukkural");
  const tamil = JSON.parse(fs.readFileSync(path.join(dir, "Derived", "Tamil - PM0001", "Tirukkural - Tamil - 1330 couplets.json"), "utf8")) as {
    chapters: Array<{ number: number; book: number; source_heading: string; couplets: Array<{ number: number; lines: string[] }> }>;
  };
  // Dikshitar's English: blocks between lines of dashes, each the couplet's number with its romanised Tamil ("1. akaram
  // mutala…", from 801 "801<tab>paḻaimai…"), then the English after the number again ("1. All the letters…"; 1046 once
  // without the full stop). The dashes aren't always there, so the lines are read in order from the first chapter:
  // a couplet's English is the last line of the first run of lines to start with its number.
  const text = fs.readFileSync(path.join(dir, "Derived", "Dikshitar English - PM0665", "Tirukkural - Dikshitar English with Tamil transliteration.txt"), "utf8").replace(/\r/g, "");
  const english = new Map<number, string>();
  const body = text.slice(text.search(/CHAPTER 1\s*[—-]/));
  // Of a run's lines, the English is the one that reads as English (common words, none of the letters only romanised
  // Tamil has): the source once repeats the Tamil after it (594), once puts the English first (909).
  const isEnglish = (line: string) => !/[ṉḻṟḷ]/.test(line) && /\b(?:the|of|and|is|to|in|his|who|are|not|will|one|be|with)\b/i.test(line);
  let run: { n: number; lines: string[] } | null = null;
  const close = () => {
    if (run && !english.has(run.n)) english.set(run.n, run.lines.filter(isEnglish).at(-1) ?? run.lines.at(-1)!);
  };
  for (const line of body.split("\n")) {
    const match = line.match(/^(\d{1,4})(?:\.|\t|\s)\s*(\S.*)$/);
    if (!match || /CHAPTER/i.test(line)) continue;
    const n = Number(match[1]);
    if (n < 1 || n > 1330) continue;
    if (run && run.n !== n) close();
    if (!run || run.n !== n) run = { n, lines: [] };
    run.lines.push(match[2].trim());
  }
  close();
  const missing = Array.from({ length: 1330 }, (_, i) => i + 1).filter((n) => !english.has(n));
  if (missing.length) throw new Error(`Tirukkural: no English for couplets ${missing.join(", ")}`);
  // Romanised Tamil taken for English would show its letters (ṉ ḻ ṟ ḷ), which Dikshitar's English never has.
  const roman = [...english].filter(([, line]) => /[ṉḻṟḷ]/.test(line)).map(([n]) => n);
  if (roman.length) throw new Error(`Tirukkural: romanised Tamil as English for couplets ${roman.join(", ")}`);
  // Each chapter's English title, from the translation's headings (… - CHAPTER 39— ON MAJESTY).
  const titles = new Map<number, string>();
  for (const match of text.matchAll(/^(\d{1,3})\.\s.*?CHAPTER\s*\d+\s*[—-]+\s*(.+)$/gm)) {
    const title = match[2].trim().toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, space: string, letter: string) => space + letter.toUpperCase());
    titles.set(Number(match[1]), title.replace(/\b(Of|The|On|In|And|To|A|An|With|From|For|By|After|Against)\b/g, (word, _w, at: number) => (at === 0 ? word : word.toLowerCase())));
  }
  // Where a chapter's heading gives none, its title in the table of contents: the chapter's number and name, then
  // its title on the next line (44. Kuŗŗam Kaţital / On Restraining Faults).
  const contents = text.slice(0, text.search(/CHAPTER 1\s*[—-]/));
  for (const match of contents.matchAll(/^(\d{1,3})\.\s+[^\n]+\n([A-Z][^\n]+)$/gm)) {
    const n = Number(match[1]);
    if (n >= 1 && n <= 133 && !titles.has(n)) titles.set(n, match[2].trim());
  }
  const BOOKS = [
    { id: "arattuppal", tamil: "அறத்துப்பால்", meaning: { bn: "ধর্ম", en: "Virtue" } },
    { id: "porutpal", tamil: "பொருட்பால்", meaning: { bn: "অর্থ", en: "Wealth" } },
    { id: "kamattuppal", tamil: "காமத்துப்பால்", meaning: { bn: "কাম", en: "Love" } },
  ];
  // The parts (iyal), by their last chapter.
  const PARTS: Array<[number, string]> = [
    [4, "பாயிரம்"], [24, "இல்லறவியல்"], [37, "துறவறவியல்"], [38, "ஊழியல்"],
    [63, "அரசியல்"], [73, "அமைச்சியல்"], [95, "அங்கவியல்"], [108, "ஒழிபியல்"],
    [115, "களவியல்"], [133, "கற்பியல்"],
  ];
  if (tamil.chapters.length !== 133) throw new Error(`Tirukkural: ${tamil.chapters.length} chapters`);
  const chapters: ShastraChapter[] = tamil.chapters.map((chapter) => {
    const book = BOOKS[chapter.book - 1];
    const name = chapter.source_heading.replace(/\s+/g, " ").trim().split(/\s*\d+(?:\s*\.+\s*\d+)+\.?\s*/).filter(Boolean).at(-1)!.trim();
    const part = PARTS.find(([last]) => chapter.number <= last)![1];
    const label = tamilLabel(name);
    return {
      ref: [String(chapter.number)],
      label,
      section: { ...tamilLabel(book.tamil) },
      cite: "",
      heading: { text: name, lang: "ta", script: "Taml", ...(titles.get(chapter.number) ? { gloss: { bn: titles.get(chapter.number)!, en: titles.get(chapter.number)! } } : {}) },
      levels: [tamilLabel(part)],
      segments: chapter.couplets.map((couplet) => ({ ta: couplet.lines.map((line) => line.replace(/\s+/g, " ").trim()).join("<br>"), en: english.get(couplet.number)! })),
      numbers: chapter.couplets.map((couplet) => String(couplet.number)),
      kinds: chapter.couplets.map(() => "verse" as const),
    };
  });
  const sections: ShastraSection[] = BOOKS.map((book, index) => ({
    id: book.id,
    title: tamilLabel(book.tamil),
    original: { text: book.tamil, lang: "ta", script: "Taml" },
    list: true,
    chapters: tamil.chapters
      .filter((chapter) => chapter.book === index + 1)
      .map((chapter) => {
        const built = chapters[chapter.number - 1];
        return { ref: built.ref, label: built.label, number: chapter.number, segments: built.segments.length, original: { text: built.heading!.text, lang: "ta", script: "Taml" }, levels: built.levels };
      }),
  }));
  writeWork(
    {
      slug: "tirukkural",
      title: { bn: "তিরুক্কুরল়", en: "Tirukkuṟaḷ" },
      originalTitles: [{ text: "திருக்குறள்", lang: "ta", script: "Taml", label: { bn: "তামিল", en: "Tamil" } }],
      author: { bn: "তিরুৱল্লুৱর", en: "Tiruvaḷḷuvar" },
      date: { bn: "আনুমানিক খ্রিস্টীয় পঞ্চম শতক (প্রচলিত মতে আরও আগে)", en: "Ca. 5th century CE (earlier by tradition)" },
      period: 450,
      about: {
        bn: "তামিল ভাষার নীতিকাব্য। দুই লাইনের ১,৩৩০টা কবিতা (কুরল়), ১৩৩টা অধ্যায়ে দশটা করে, তিন ভাগে: ধর্ম (অরত্তুপ্পাল়), অর্থ (পোরুট্পাল়) আর কাম (কামত্তুপ্পাল়)। প্রতিটা ভাগ আবার কয়েকটা অংশে (ইয়লে) ভাগ করা। তামিল পাঠ প্রজেক্ট মদুরাই থেকে (PM0001), পাশে ভি. আর. রামচন্দ্র দীক্ষিতরের ইংরেজি অনুবাদ (আদ্যার লাইব্রেরি, ১৯৪৯; প্রজেক্ট মদুরাই PM0665)। প্রতিটা অধ্যায় এক পাতায়। কুরলের রেফারেন্স পুরো বইয়ে তার ক্রমিক নম্বরে (যেমন ১০৪৬)।",
        en: "The Tamil classic of ethics: 1,330 two-line couplets (kuṟaḷ) in 133 chapters of ten, in three books: Virtue (Aṟattuppāl), Wealth (Poruṭpāl) and Love (Kāmattuppāl), each divided into parts (iyal). The Tamil is Project Madurai's (PM0001), beside V. R. Ramachandra Dikshitar's English translation (Adyar Library, 1949; Project Madurai PM0665). Each chapter is a page; a couplet is cited by its number in the whole work (1046).",
      },
      segmentName: { bn: "কুরল়", en: "Couplet" },
      versions: [
        tamilVersion("https://www.projectmadurai.org/pm_etexts/utf8/pmuni0001.html", { bn: "প্রজেক্ট মদুরাই, PM0001", en: "Project Madurai, PM0001" }),
        {
          id: "en",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (দীক্ষিতর)", en: "English (Dikshitar)" },
          edition: { bn: "ভি. আর. রামচন্দ্র দীক্ষিতর, আদ্যার লাইব্রেরি, ১৯৪৯; প্রজেক্ট মদুরাই PM0665", en: "V. R. Ramachandra Dikshitar, The Adyar Library, 1949; Project Madurai PM0665" },
          source: "https://www.projectmadurai.org/pm_etexts/utf8/pmuni0665.html",
          license: TAMIL_LICENSE,
        },
      ],
      sections,
    },
    chapters
  );
}

if (want("tirukkural")) buildTirukkural();

/**
 * The Tolkāppiyam, the oldest Tamil grammar: Project Madurai's Tamil (PM0100), its prefatory poem (the ciṟappuppāyiram)
 * and its three books (atikāram), on letters, words and matter, each of nine chapters (iyal), each a page of its
 * sūtras (nūṟpā), numbered within the chapter as the source numbers them; cited book.chapter.sūtra (1.1.1).
 */
function buildTolkappiyam() {
  const source = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "books", "Tolkappiyam", "Derived", "Tolkappiyam - Tamil - section-numbered.json"), "utf8")) as {
    prefatory_verse: string;
    sections: Array<{ division: string; division_tamil: string; section: number; heading: string; entries: Array<{ number: number; text: string }> }>;
  };
  const verse = (text: string) => text.split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line && !/^\d+$/.test(line)).join("<br>");
  const divisions = [...new Set(source.sections.map((section) => section.division))];
  const preface = "சிறப்புப் பாயிரம்";
  const chapters: ShastraChapter[] = [
    {
      ref: ["payiram"],
      label: tamilLabel(preface),
      section: tamilLabel("பாயிரம்"),
      heading: { text: preface, lang: "ta", script: "Taml" },
      segments: [{ ta: verse(source.prefatory_verse) }],
      numbers: [null],
      kinds: ["verse"],
    },
  ];
  for (const section of source.sections) {
    const book = divisions.indexOf(section.division) + 1;
    const name = section.heading.replace(/^\s*\d+\.\s*/, "").trim();
    chapters.push({
      ref: [String(book), String(section.section)],
      label: tamilLabel(name),
      section: tamilLabel(section.division_tamil),
      cite: `${book}.${section.section}`,
      heading: { text: name, lang: "ta", script: "Taml" },
      segments: section.entries.map((entry) => ({ ta: verse(entry.text) })),
      numbers: section.entries.map((entry) => String(entry.number)),
      kinds: section.entries.map(() => "verse" as const),
    });
  }
  const sections: ShastraSection[] = [
    { id: "payiram", title: tamilLabel("பாயிரம்"), original: { text: "பாயிரம்", lang: "ta", script: "Taml" }, chapters: [{ ref: ["payiram"], label: chapters[0].label, segments: 1 }] },
    ...divisions.map((division, index) => {
      const tamilName = source.sections.find((section) => section.division === division)!.division_tamil;
      return {
        id: String(index + 1),
        title: tamilLabel(tamilName),
        original: { text: tamilName, lang: "ta", script: "Taml" },
        list: true,
        chapters: chapters
          .filter((chapter) => chapter.ref[0] === String(index + 1))
          .map((chapter) => ({ ref: chapter.ref, label: chapter.label, number: Number(chapter.ref[1]), segments: chapter.segments.length, original: { text: chapter.heading!.text, lang: "ta", script: "Taml" } })),
      };
    }),
  ];
  writeWork(
    {
      slug: "tolkappiyam",
      title: { bn: "তোল্কাপ্পিয়ম", en: "Tolkāppiyam" },
      originalTitles: [{ text: "தொல்காப்பியம்", lang: "ta", script: "Taml", label: { bn: "তামিল", en: "Tamil" } }],
      author: { bn: "প্রচলিত মতে তোল্কাপ্পিয়র", en: "By tradition, Tolkāppiyar" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব দ্বিতীয় শতক থেকে খ্রিস্টীয় পঞ্চম শতক (প্রাচীনতম স্তর আগের; তারিখ নিয়ে মতভেদ আছে)", en: "Ca. 2nd century BCE to 5th century CE (its oldest layers earlier; much disputed)" },
      period: -100,
      about: {
        bn: "তামিল ভাষার সবচেয়ে পুরোনো ব্যাকরণ আর কাব্যতত্ত্বের বই, সূত্রে (নূর্পা) লেখা, তিন ভাগে (অধিকারে): এল়ুত্তু (অক্ষর আর ধ্বনি), চোল্ (শব্দ) আর পোরুল় (বিষয়: প্রেম আর যুদ্ধের কবিতা, ছন্দ, অলংকার, রীতিনীতি)। প্রতিটা ভাগে নয়টা অধ্যায় (ইয়ল); শুরুতে একটা প্রশংসার কবিতা (চির়প্পুপ্পায়িরম্)। পাঠ প্রজেক্ট মদুরাই থেকে (PM0100), শুধু মূল সূত্র, ভাষ্য নেই। প্রতিটা ইয়ল এক পাতায়; সূত্রের নম্বর ইয়লের ভেতরে, মূলের মতো। রেফারেন্স এভাবে: ১.১.১ (অধিকার.ইয়ল.সূত্র)।",
        en: "The oldest grammar of Tamil, and its poetics, in sūtras (nūṟpā), in three books (atikāram): Eḻuttu, on letters and sounds; Col, on words; and Poruḷ, on matter: the poetry of love and of war, prosody, figures and conventions. Each book is of nine chapters (iyal), after a prefatory poem in its praise (the ciṟappuppāyiram). The text is Project Madurai's (PM0100), the sūtras alone, without the commentaries. Each chapter is a page, its sūtras numbered within it as the source numbers them; cited book.chapter.sūtra (1.1.1).",
      },
      segmentName: { bn: "সূত্র", en: "Sūtra" },
      versions: [tamilVersion("https://www.projectmadurai.org/pm_etexts/utf8/pmuni0100.html", { bn: "প্রজেক্ট মদুরাই, PM0100", en: "Project Madurai, PM0100" })],
      sections,
    },
    chapters
  );
}

if (want("tolkappiyam")) buildTolkappiyam();

/**
 * Pāṇini's Aṣṭādhyāyī: the sūtrapāṭha of Ashtadhyayi.com (its data repository, pinned commit), 3,983 sūtras in eight
 * chapters (adhyāya) of four quarters (pāda). Each adhyāya is a section, each pāda a page, each sūtra a row, cited
 * adhyāya.pāda.sūtra (1.1.1). Only the sūtras: the source's modern aids (word divisions, anuvṛtti, the sūtras'
 * places in the Siddhāntakaumudī and other primers) aren't Pāṇini's and are left out.
 */
function buildAshtadhyayi() {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "books", "Ashtadhyayi", "Originals", "Ashtadhyayi.com - Devanagari", "Sutrapatha - original data.json"), "utf8")) as {
    data: Array<{ a: string; p: string; n: string; s: string }>;
  };
  if (data.data.length !== 3983) throw new Error(`Ashtadhyayi: ${data.data.length} sūtras`);
  const ordinal = ["প্রথম", "দ্বিতীয়", "তৃতীয়", "চতুর্থ", "পঞ্চম", "ষষ্ঠ", "সপ্তম", "অষ্টম"];
  const chapters: ShastraChapter[] = [];
  for (let a = 1; a <= 8; a++) {
    for (let p = 1; p <= 4; p++) {
      const sutras = data.data.filter((sutra) => Number(sutra.a) === a && Number(sutra.p) === p).sort((x, y) => Number(x.n) - Number(y.n));
      chapters.push({
        ref: [String(a), String(p)],
        label: { bn: `${ordinal[a - 1]} অধ্যায়, ${["প্রথম", "দ্বিতীয়", "তৃতীয়", "চতুর্থ"][p - 1]} পাদ`, en: `Adhyāya ${a}, Pāda ${p}` },
        section: { bn: `${ordinal[a - 1]} অধ্যায়`, en: `Adhyāya ${a}` },
        segments: sutras.map((sutra) => ({ sa: sutra.s.replace(/\s+/g, " ").trim() })),
        numbers: sutras.map((sutra) => sutra.n),
        kinds: sutras.map(() => "paragraph" as const),
      });
    }
  }
  const sections = sectionsOf(chapters, (chapter) => chapter.ref[0]);
  writeWork(
    {
      slug: "ashtadhyayi",
      title: { bn: "অষ্টাধ্যায়ী", en: "Aṣṭādhyāyī" },
      originalTitles: [{ text: "অষ্টাধ্যায়ী", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
      author: { bn: "পাণিনি", en: "Pāṇini" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব চতুর্থ শতক", en: "Ca. 4th century BCE" },
      period: -350,
      about: {
        bn: "পাণিনির লেখা সংস্কৃত ব্যাকরণ। আটটা অধ্যায়, প্রতিটা চার ভাগে (পাদে), সব মিলিয়ে প্রায় চার হাজার সূত্র। খুব ছোট ছোট সূত্রে এতে বলা আছে সংস্কৃতে, বৈদিক আর পরের যুগের দুটোতেই, ধ্বনি, শব্দ আর বাক্য কীভাবে গড়ে ওঠে। সূত্রগুলো অষ্টাধ্যায়ী.কম থেকে নেওয়া (৩,৯৮৩টা)। সেখানে আধুনিক কালের যে সহায়ক টীকা আছে, সেগুলো পাণিনির লেখা নয়, তাই বাদ দেওয়া হয়েছে। প্রতিটা পাদ এক পাতায়। রেফারেন্স এভাবে: ১.১.১ (অধ্যায়.পাদ.সূত্র)। সংস্কৃত দেখানো হয় বাংলা হরফে; চাইলে দেবনাগরী বা রোমান হরফেও দেখা যায়।",
        en: "Pāṇini's grammar of Sanskrit: nearly four thousand sūtras in eight chapters (adhyāya) of four quarters (pāda), binding the sounds, words and sentences of Vedic and classical Sanskrit into rules of the utmost brevity. The sūtrapāṭha is Ashtadhyayi.com's (3,983 sūtras); its modern aids (word divisions, anuvṛtti, the sūtras' places in the Siddhāntakaumudī and other primers) aren't Pāṇini's and are left out. Each pāda is a page; cited adhyāya.pāda.sūtra (1.1.1). The Sanskrit is shown in Bengali script, or in Devanagari or Roman letters.",
      },
      segmentName: { bn: "সূত্র", en: "Sūtra" },
      versions: [
        {
          id: "sa",
          lang: "sa",
          script: "Deva",
          direction: "ltr",
          label: { bn: "সংস্কৃত", en: "Sanskrit" },
          edition: { bn: "অষ্টাধ্যায়ী.কম-এর সূত্রপাঠ", en: "The sūtrapāṭha of Ashtadhyayi.com" },
          source: "https://github.com/ashtadhyayi-com/data",
          license: { bn: "অষ্টাধ্যায়ী.কম: উৎস উল্লেখ করে ব্যবহার করা যায়", en: "Ashtadhyayi.com: free to use with credit" },
          original: true,
          sanskrit: true,
        },
      ],
      sections,
    },
    chapters
  );
}

if (want("ashtadhyayi")) buildAshtadhyayi();

/**
 * Gilgameš, on a shelf under the Standard Babylonian epic's own title, Ša nagba īmuru ("He who saw the Deep"), each
 * version of it a work there: the Sumerian poems of Bilgames (ETCSL), the Old Babylonian version, the Middle
 * Babylonian tablets from Babylonia to Ḫattuša and the Levant, the Standard Babylonian epic in twelve tablets, and
 * two Neo-Assyrian fragments from Aššur (eBL's editions, by Andrew R. George). Their sources, which aren't in the
 * repository (`.gitignore`), are in assets/books/Gilgamesh.
 *
 * eBL gives each line in George's normalised Akkadian, his English, and the line as each manuscript has it, sign by
 * sign. The cuneiform is the best-kept manuscript's line (the most signs on the clay), turned into signs by Cuneify
 * (scripts/cuneify.mts), with restored signs faded; it's shown in a font of that manuscript's hand (`font`, src/lib/
 * fonts/onDemand.ts): Neo-Assyrian in Assurbanipal, Babylonian of the first millennium in Esagil, Old Babylonian in
 * Santakku, the Sumerian poems in SantakkuM (the Old Babylonian monumental hand), the Middle Babylonian tablets of
 * Ḫattuša, written by the Hittite capital's scribes, in Ullikummi, after the Hittite hand, and the other Middle
 * Babylonian tablets, which have no font of their own hand here, in Esagil; Cuneiform OB fills in any sign a hand
 * lacks. The Standard Babylonian epic has two columns of cuneiform, its Assyrian and its Babylonian manuscripts',
 * each with its manuscript's transliteration (siglum, column and line first) in a column of its own. Titles are in
 * cuneiform too: the shelf's and each version's (ša nagba īmuru as the manuscripts spell it, the Old Babylonian
 * šūtur eli šarrī from the Pennsylvania tablet's catch-line), and each tablet's or poem's first line. Only English is
 * taken of the translations.
 */
const GILGAMESH = path.join(ROOT, "assets", "books", "Gilgamesh");
const GILGAMESH_SHELF: ShastraShelf = { id: "gilgamesh", title: { bn: "শা নগ্‌বা ঈমুরু", en: "Ša nagba īmuru" }, order: 3 };
const EBL_LICENSE = { bn: "eBL: CC BY-NC-SA 4.0", en: "eBL: CC BY-NC-SA 4.0" };
const EBL_EDITION = { bn: "অ্যান্ড্রু আর. জর্জের সম্পাদনা, eBL-এর দলের সংশোধনসহ", en: "Andrew R. George's edition, revised by the eBL team" };
const EBL_SOURCE = "https://www.ebl.lmu.de/corpus/L/1/4";

type Hand = "na" | "nb" | "ob" | "obm" | "hit";

interface EblManuscript {
  id: number;
  siglumDisambiguator: string;
  period: string;
  provenance: string;
  type: string;
}

interface EblChapter {
  id: { stage: string; name: string };
  title: Array<{ text: string }>;
  manuscripts: EblManuscript[];
  lines: Array<{
    number: { number: number; hasPrime: boolean; prefixModifier: string | null; suffixModifier: string | null } | { start: EblLineNumber; end: EblLineNumber };
    variants: Array<{
      reconstruction: Array<{ type: string; value: string }>;
      manuscripts: Array<{ manuscriptId: number; labels: string[]; line: { prefix?: string; content?: Array<{ value: string }> } | null }>;
    }>;
    translation: Array<{ language: string; parts: Array<{ type: string; text: string }> }>;
  }>;
}

// eBL's sigla: the place, the period and the kind of manuscript, then its number (NinNA1a, BabNBQuo1, HatMB1).
const EBL_PLACE: Record<string, string> = { Nineveh: "Nin", Kalḫu: "Kal", Babylon: "Bab", Uruk: "Urk", Babylonia: "Baba", Aššur: "Ašš", Nippur: "Nip", Ḫuzirina: "Huz", Assyria: "Assa", Ḫattuša: "Hat", Emar: "Emr", Megiddo: "Meg", Ugarit: "Uga", Ur: "Ur", Šaduppûm: "Šad", Nērebtum: "Nēr", Sippar: "Sip", Kiš: "Kiš", Borsippa: "Bor", Meturan: "Met" };
const EBL_PERIOD: Record<string, string> = { "Neo-Assyrian": "NA", "Neo-Babylonian": "NB", "Late Babylonian": "LB", Persian: "Per", Parthian: "Par", "Middle Babylonian": "MB", "Old Babylonian": "OB", "Middle Assyrian": "MA" };
const EBL_TYPE: Record<string, string> = { Library: "", Quotation: "Quo", School: "Sch", Commentary: "Com" };
const siglumOf = (manuscript: EblManuscript) =>
  `${EBL_PLACE[manuscript.provenance] ?? manuscript.provenance}${EBL_PERIOD[manuscript.period] ?? manuscript.period}${EBL_TYPE[manuscript.type] ?? manuscript.type}${manuscript.siglumDisambiguator}`;

/**
 * The hand a manuscript is written in, for its font: a Middle Babylonian tablet from Ḫattuša in the Hittite hand, any
 * other in the Neo-Babylonian, the nearest there is a font of.
 */
const handOf = (manuscript: EblManuscript): Hand | null => {
  if (manuscript.period === "Neo-Assyrian") return "na";
  if (["Neo-Babylonian", "Late Babylonian", "Persian", "Parthian"].includes(manuscript.period)) return "nb";
  if (manuscript.period === "Old Babylonian") return "ob";
  if (manuscript.provenance === "Ḫattuša") return "hit";
  if (manuscript.period === "Middle Babylonian") return "nb";
  return null;
};

/** A line's cuneiform as a name (a tablet's first line): its signs, restored ones too, without what fades them. */
const cuneiformName = (markup: string) =>
  markup
    .split("<br>")
    .map((line) => line.replace(/<\/?s>/g, "").replace(/\s+/g, " ").trim())
    .find((line) => /[\u{12000}-\u{1254F}]/u.test(line)) ?? "";

/** The font each hand's cuneiform is shown in, for the versions' notes. */
const HAND_FONTS: Record<Hand, Bilingual> = {
  na: { bn: "নব্য-আসিরীয় হরফে (আশুরবানিপাল ফন্ট)", en: "in the Neo-Assyrian hand (the Assurbanipal font)" },
  nb: { bn: "নব্য-ব্যাবিলনীয় হরফে (এসাগিল ফন্ট)", en: "in the Neo-Babylonian hand (the Esagil font)" },
  ob: { bn: "প্রাচীন ব্যাবিলনীয় টানা হরফে (সান্তাক্কু ফন্ট)", en: "in the Old Babylonian cursive hand (the Santakku font)" },
  obm: { bn: "প্রাচীন ব্যাবিলনীয় খোদাই-লিপির হরফে (সান্তাক্কু এম ফন্ট)", en: "in the Old Babylonian monumental hand (the SantakkuM font)" },
  hit: { bn: "হিট্টীয় হরফে (উল্লিকুম্মি ফন্ট)", en: "in the Hittite hand (the Ullikummi font)" },
};

/** A line's number as eBL writes it (1′, 37a, a+1; a range of lines, 1–2), from its parts. */
type EblLineNumber = { number: number; hasPrime: boolean; prefixModifier: string | null; suffixModifier: string | null };
const eblNumberOf = (number: EblLineNumber) => `${number.prefixModifier ? `${number.prefixModifier}+` : ""}${number.number}${number.suffixModifier ?? ""}${number.hasPrime ? "′" : ""}`;
const eblNumber = (number: EblChapter["lines"][number]["number"]) =>
  "start" in number ? `${eblNumberOf(number.start)}–${eblNumberOf(number.end)}` : eblNumberOf(number);

/** Angle brackets (a sign the scribe left out, an editor's emendation) as ⟨ ⟩, so they're never read as markup. */
const angles = (text: string) => text.replace(/<+/g, "⟨").replace(/>+/g, "⟩");

/**
 * George's normalised Akkadian, as eBL gives it: words with the edition's brackets, without the metrical marks (|),
 * the caesura (||) as a wide space.
 */
const eblAkkadian = (tokens: Array<{ type: string; value: string }>) =>
  angles(
    tokens
      .filter((token) => !["LanguageShift", "MetricalFootSeparator", "LineBreak"].includes(token.type))
      .map((token) => (token.type === "Caesura" ? " " : token.value))
      .join(" ")
      .replace(/ *  */g, " ")
      .replace(/([[(<⸢]) +/g, "$1")
      .replace(/ +([\])>⸣])/g, "$1")
      .replace(/\.\.\./g, "…")
      .replace(/ {2,}/g, " ")
      .trim()
  );

const eblEnglish = (line: EblChapter["lines"][number]) =>
  (line.translation.find((each) => each.language === "en")?.parts ?? [])
    .map((part) => (part.type === "EmphasisPart" ? `<i>${part.text}</i>` : part.text))
    .join("")
    .replace(/\s+/g, " ")
    .trim();

const readEbl = (file: string) => JSON.parse(fs.readFileSync(file, "utf8")) as EblChapter;

/** Each manuscript of a line, in cuneiform and as transliterated (siglum, column and line, then the signs). */
function eblWitnesses(chapter: EblChapter, line: EblChapter["lines"][number], cuneify: ReturnType<typeof loadCuneify>) {
  const byId = new Map(chapter.manuscripts.map((manuscript) => [manuscript.id, manuscript]));
  return line.variants
    .flatMap((variant) => variant.manuscripts)
    // A commentary cites a line to explain it, in part or abridged: it isn't a copy of the poem.
    .filter((each) => each.line?.content?.length && byId.has(each.manuscriptId) && byId.get(each.manuscriptId)!.type !== "Commentary")
    .map((each) => {
      const manuscript = byId.get(each.manuscriptId)!;
      const content = each.line!.content!;
      // eBL's codes for a change of language (%n, %sb) and for a quotation (!qt) aren't the tablet's.
      const words = (content as Array<{ value: string; type?: string }>).filter((word) => !["LanguageShift", "CommentaryProtocol"].includes(word.type ?? ""));
      const where = [...each.labels, each.line!.prefix ?? ""].filter(Boolean).join(" ");
      return {
        hand: handOf(manuscript),
        cuneiform: cuneify.eblLine(content as Parameters<typeof cuneify.eblLine>[0]),
        transliteration: angles(`${siglumOf(manuscript)} ${where} ${words.map((word) => word.value).join(" ")}`.replace(/\s+/g, " ").trim()),
      };
    });
}

/** Of a line's manuscripts, the one with the most signs on the clay; none where nothing of it is. */
const bestKept = <T extends { cuneiform: { present: number } }>(witnesses: T[]) =>
  witnesses.reduce<T | undefined>((best, each) => (each.cuneiform.present > (best?.cuneiform.present ?? 0) ? each : best), undefined);

/** Lines no Neo-Assyrian copy keeps: the Babylonian tablet's, in the Neo-Assyrian column, said so. */
const BABYLONIAN_STANDS_IN = { id: "xnb", note: { bn: "এই লাইন শুধু ব্যাবিলনীয় ফলকে আছে", en: "Only on a Babylonian tablet" } };

const cuneiformVersion = (id: string, label: Bilingual, edition: Bilingual, font?: Hand, hidden = false): ShastraVersion => ({
  id,
  lang: "akk",
  script: "Xsux",
  direction: "ltr",
  label,
  edition,
  source: EBL_SOURCE,
  license: EBL_LICENSE,
  original: true,
  ...(font ? { font } : {}),
  ...(hidden ? { hidden: true } : {}),
});

const transliterationVersion = (id: string, label: Bilingual, edition: Bilingual): ShastraVersion => ({
  id,
  lang: "akk",
  script: "Latn",
  direction: "ltr",
  label,
  edition,
  source: EBL_SOURCE,
  license: EBL_LICENSE,
  original: true,
  hidden: true,
});

const AKKADIAN: ShastraVersion = {
  id: "akk",
  lang: "akk",
  script: "Latn",
  direction: "ltr",
  label: { bn: "আক্কাদীয়", en: "Akkadian" },
  edition: { bn: `${EBL_EDITION.bn}, উচ্চারণ ধরে লেখা রূপ (ভাঙা অংশের পুনর্গঠন বন্ধনীতে)`, en: `${EBL_EDITION.en}, normalised (restorations in brackets)` },
  source: EBL_SOURCE,
  license: EBL_LICENSE,
  original: true,
};

const GEORGE_ENGLISH: ShastraVersion = {
  id: "en",
  lang: "en",
  script: "Latn",
  direction: "ltr",
  label: { bn: "ইংরেজি (জর্জ)", en: "English (George)" },
  edition: { bn: "অ্যান্ড্রু আর. জর্জের অনুবাদ, eBL", en: "Andrew R. George's translation, eBL" },
  source: EBL_SOURCE,
  license: EBL_LICENSE,
};

const CUNEIFY_NOTE = { bn: "eBL-এর প্রতিলিপি থেকে কিউনিফাই দিয়ে বানানো (অ্যান্ড্রু সিনিয়রের টুল, ORACC-এর চিহ্নের তালিকা ধরে); ভাঙা অংশের পুনর্গঠন হালকা রঙে", en: "Made from eBL's transliteration with Cuneify (Andrew Senior, after the ORACC Global Sign List); restorations faded" };

/** The cuneiform's note, with the hands it's shown in: "…; in the Hittite hand (the Ullikummi font) for Ḫattuša's tablets". */
const withHands = (hands: Array<Hand | [Hand, Bilingual]>, note: Bilingual = CUNEIFY_NOTE): Bilingual => {
  const each = hands.map((hand) => (Array.isArray(hand) ? { bn: `${hand[1].bn} ${HAND_FONTS[hand[0]].bn}`, en: `${HAND_FONTS[hand[0]].en} ${hand[1].en}` } : HAND_FONTS[hand]));
  return { bn: `${note.bn}; ${each.map((part) => part.bn).join(", ")}`, en: `${note.en}; ${each.map((part) => part.en).join(", ")}` };
};

/** The epic's first words, its title, as its Assyrian manuscripts write them (ša₂ nag-ba i-mu-ru). */
const assyrianIncipit = (cuneify: ReturnType<typeof loadCuneify>) =>
  `${cuneify.sign("ša2")} ${cuneify.sign("nag")}${cuneify.sign("ba")} ${cuneify.sign("i")}${cuneify.sign("mu")}${cuneify.sign("ru")}`;

/** The Standard Babylonian epic: a page to each tablet, a row to each line. */
function buildGilgameshSb(cuneify: ReturnType<typeof loadCuneify>) {
  const dir = path.join(GILGAMESH, "01 - Standard Babylonian (eBL JSON)");
  const files = fs.readdirSync(dir).filter((file) => file.endsWith(".json")).sort();
  if (files.length !== 12) throw new Error(`Gilgameš SB: ${files.length} tablets`);
  const chapters: ShastraChapter[] = files.map((file, index) => {
    const tablet = readEbl(path.join(dir, file));
    const segments: ShastraSegment[] = [];
    for (const line of tablet.lines) {
      const segment: ShastraSegment = {};
      const akkadian = eblAkkadian(line.variants[0].reconstruction);
      if (akkadian) segment.akk = akkadian;
      const witnesses = eblWitnesses(tablet, line, cuneify);
      const assyrian = bestKept(witnesses.filter((each) => each.hand === "na"));
      const babylonian = bestKept(witnesses.filter((each) => each.hand === "nb"));
      if (assyrian) Object.assign(segment, { xna: assyrian.cuneiform.text, tna: assyrian.transliteration });
      if (babylonian) Object.assign(segment, { xnb: babylonian.cuneiform.text, tnb: babylonian.transliteration });
      const english = eblEnglish(line);
      if (english) segment.en = english;
      segments.push(segment);
    }
    const name = tablet.id.name;
    // The tablet's name: its first line in cuneiform, from whichever of its Assyrian and Babylonian manuscripts keeps
    // more of it on the clay (signs outside <s>).
    const opening = segments.find((segment) => segment.xna || segment.xnb)!;
    const onClay = (markup = "") => [...markup.replace(/<s>[\s\S]*?<\/s>/g, "")].filter((char) => /[\u{12000}-\u{1254F}]/u.test(char)).length;
    const [first, hand] = onClay(opening.xna) >= onClay(opening.xnb) && opening.xna ? [cuneiformName(opening.xna), "na"] : [cuneiformName(opening.xnb), "nb"];
    const title = tablet.title.map((part) => part.text).join("").trim();
    return {
      ref: [String(index + 1)],
      label: { bn: `ফলক ${bnDigits(index + 1)}`, en: `Tablet ${name}` },
      section: { bn: "ফলক", en: "Tablets" },
      cite: `SB ${name} `,
      heading: { text: first, lang: "akk", script: "Xsux", font: hand, gloss: { bn: title, en: title } },
      segments,
      numbers: tablet.lines.map((line) => eblNumber(line.number)),
      kinds: tablet.lines.map(() => "verse" as const),
    };
  });
  const sections: ShastraSection[] = [
    {
      id: "tablets",
      title: { bn: "ফলক", en: "Tablets" },
      list: true,
      chapters: chapters.map((chapter, index) => ({ ref: chapter.ref, label: chapter.label, number: index + 1, segments: chapter.segments.length, original: { text: chapter.heading!.text, lang: "akk", script: "Xsux", font: chapter.heading!.font } })),
    },
  ];
  writeWork(
    {
      slug: "gilgamesh-sb",
      title: { bn: "গিলগামেশ মহাকাব্য", en: "The Epic of Gilgameš" },
      originalTitles: [
        { text: assyrianIncipit(cuneify), lang: "akk", script: "Xsux", label: { bn: "আক্কাদীয়", en: "Akkadian" }, font: "na" },
        { text: "ša nagba īmuru", lang: "akk", script: "Latn", label: { bn: "আক্কাদীয়, প্রতিলিপি", en: "Akkadian, transliterated" } },
      ],
      author: { bn: "ঐতিহ্য অনুসারে উরুকের পণ্ডিত সিন-লেকি-উন্নিন্নি", en: "Sîn-lēqi-unninni, a scholar of Uruk, by tradition" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব ১২০০ থেকে ১০০০ সালে সংকলিত; পাণ্ডুলিপি খ্রিস্টপূর্ব সপ্তম শতক থেকে", en: "Compiled ca. 1200–1000 BCE; its manuscripts from the 7th century BCE on" },
      period: -1100,
      about: {
        bn: "উরুকের রাজা গিলগামেশের কাহিনি: তাঁর বন্ধু এনকিদু, দেবদারু বনের রক্ষী হুম্বাবা, স্বর্গের ষাঁড়, এনকিদুর মৃত্যু, অমর হওয়ার খোঁজে উতা-নাপিশতির কাছে যাত্রা, আর মহাপ্লাবনের গল্প। আক্কাদীয় ভাষার মহাকাব্য, বারোটা মাটির ফলকে। তখনকার নাম এর প্রথম শব্দগুলো: শা নগ্‌বা ঈমুরু, মানে “যিনি গভীরকে দেখেছিলেন”। পাঠ eBL (ইলেকট্রনিক ব্যাবিলনিয়ান লিটারেচার) প্রকল্পে অ্যান্ড্রু আর. জর্জের সম্পাদনা। প্রতিটা লাইন আক্কাদীয় পাঠে, ফলকের ভাঙা জায়গায় যা আন্দাজে বসানো তা বন্ধনীতে, পাশে তাঁর ইংরেজি। কীলকলিপির দুটো কলাম প্রতিটা লাইনের সবচেয়ে ভালো অবস্থার ফলক থেকে: একটা নব্য-আসিরীয় (বেশিরভাগই নিনেভেতে আশুরবানিপালের গ্রন্থাগারের), একটা ব্যাবিলনীয় (ব্যাবিলন, উরুক), প্রতিটা তার যুগের হরফে; আন্দাজে বসানো চিহ্ন হালকা করে দেখানো। কলামের মেনুতে সেই ফলকগুলোর প্রতিলিপি। প্রতিটা ফলক এক পাতায়। রেফারেন্স এভাবে: SB I ১।",
        en: "Gilgameš, king of Uruk, his friend Enkidu, Ḫumbaba the guardian of the Cedar Forest, the Bull of Heaven, Enkidu's death, the journey to Ūta-napišti in search of life everlasting, and the Flood: the Akkadian epic in twelve clay tablets, named of old by its first words, Ša nagba īmuru (“He who saw the Deep”). The text is Andrew R. George's edition in the electronic Babylonian Library (eBL): each line in normalised Akkadian, with restorations in brackets, beside his English. The two columns of cuneiform are each line's best-kept manuscript, one Neo-Assyrian (mostly from Ashurbanipal's library at Nineveh), one Babylonian (Babylon, Uruk), each in a font of its hand, restored signs faded; the columns' menus give those manuscripts' transliterations. Each tablet is a page, cited as SB I 1.",
      },
      segmentName: { bn: "পঙ্‌ক্তি", en: "Line" },
      versions: [
        // The cuneiform first, as the text itself; the normalised Akkadian beside it.
        { ...cuneiformVersion("xna", { bn: "কীলকলিপি (নব্য-আসিরীয়)", en: "Cuneiform (Neo-Assyrian)" }, withHands(["na"]), "na"), standIn: BABYLONIAN_STANDS_IN },
        AKKADIAN,
        cuneiformVersion("xnb", { bn: "কীলকলিপি (ব্যাবিলনীয়)", en: "Cuneiform (Babylonian)" }, withHands(["nb"]), "nb", true),
        transliterationVersion("tna", { bn: "প্রতিলিপি (নব্য-আসিরীয়)", en: "Transliteration (Neo-Assyrian)" }, { bn: "নব্য-আসিরীয় কলাম যে পাণ্ডুলিপি থেকে, eBL-এর পাঠে", en: "The Neo-Assyrian column's manuscript, as eBL reads it" }),
        transliterationVersion("tnb", { bn: "প্রতিলিপি (ব্যাবিলনীয়)", en: "Transliteration (Babylonian)" }, { bn: "ব্যাবিলনীয় কলাম যে পাণ্ডুলিপি থেকে, eBL-এর পাঠে", en: "The Babylonian column's manuscript, as eBL reads it" }),
        GEORGE_ENGLISH,
      ],
      sections,
      shelf: [GILGAMESH_SHELF],
      shelfTitle: { bn: "প্রমিত ব্যাবিলনীয় পাঠ", en: "Standard Babylonian Version" },
    },
    chapters
  );
}

/**
 * A version eBL keeps apart from the epic (Old Babylonian, Middle Babylonian, Neo-Assyrian): a page to each tablet
 * or fragment, in the order given, each in the font of its manuscripts' hand.
 */
function buildGilgameshStage(
  cuneify: ReturnType<typeof loadCuneify>,
  folder: string,
  order: Array<[file: string, ref: string, label: Bilingual]>,
  work: Omit<ShastraWork, "versions" | "sections" | "segmentName">,
  /** The hands the tablets' cuneiform is shown in, for its note. */
  hands: Parameters<typeof withHands>[0]
) {
  const dir = path.join(GILGAMESH, "02 - Early & Peripheral Recensions (eBL JSON)", folder);
  const files = fs.readdirSync(dir).filter((file) => file.endsWith(".json"));
  const unordered = files.filter((file) => !order.some(([each]) => each === file));
  if (unordered.length || files.length !== order.length) throw new Error(`Gilgameš ${folder}: not in the order ${unordered.join(", ")}`);
  const chapters: ShastraChapter[] = order.map(([file, ref, label]) => {
    const tablet = readEbl(path.join(dir, file));
    const hands = new Set(tablet.manuscripts.map(handOf));
    const hand = hands.size === 1 ? [...hands][0] : null;
    const segments: ShastraSegment[] = tablet.lines.map((line) => {
      const segment: ShastraSegment = {};
      const akkadian = eblAkkadian(line.variants[0].reconstruction);
      if (akkadian) segment.akk = akkadian;
      const kept = bestKept(eblWitnesses(tablet, line, cuneify));
      if (kept) Object.assign(segment, { xsux: kept.cuneiform.text, tr: kept.transliteration });
      const english = eblEnglish(line);
      if (english) segment.en = english;
      return segment;
    });
    const title = tablet.title.map((part) => part.text).join("").trim();
    return {
      ref: [ref],
      label,
      section: { bn: "ফলক", en: "Tablets" },
      cite: `${EBL_PERIOD[tablet.id.stage] ?? tablet.id.stage} ${tablet.id.name} `,
      // The tablet's name: its first line in cuneiform.
      heading: { text: cuneiformName(segments.find((segment) => segment.xsux)?.xsux ?? ""), lang: "akk", script: "Xsux", ...(hand ? { font: hand } : {}), gloss: { bn: title, en: title } },
      ...(hand ? { fonts: { xsux: hand } } : {}),
      segments,
      numbers: tablet.lines.map((line) => eblNumber(line.number)),
      kinds: tablet.lines.map(() => "verse" as const),
    };
  });
  writeWork(
    {
      ...work,
      segmentName: { bn: "পঙ্‌ক্তি", en: "Line" },
      versions: [
        cuneiformVersion("xsux", { bn: "কীলকলিপি", en: "Cuneiform" }, withHands(hands)),
        AKKADIAN,
        transliterationVersion("tr", { bn: "প্রতিলিপি", en: "Transliteration" }, { bn: "কীলকলিপির কলাম যে পাণ্ডুলিপি থেকে, eBL-এর পাঠে", en: "The cuneiform column's manuscript, as eBL reads it" }),
        GEORGE_ENGLISH,
      ],
      sections: [
        {
          id: "tablets",
          title: { bn: "ফলক", en: "Tablets" },
          list: true,
          chapters: chapters.map((chapter, index) => ({ ref: chapter.ref, label: chapter.label, number: index + 1, segments: chapter.segments.length, original: { text: chapter.heading!.text, lang: "akk", script: "Xsux", font: chapter.heading!.font } })),
        },
      ],
    },
    chapters
  );
}

/** Subscript digits for ETCSL's <sub> indices (lu<sub>2</sub> as lu₂), and ₓ for an unknown one. */
const subscriptOf = (text: string) => text.replace(/\d/g, (digit) => "₀₁₂₃₄₅₆₇₈₉"[Number(digit)]).replace(/x/g, "ₓ");

/** Removes ETCSL's variant notes, "(2 mss. have instead: …)", spans within spans and all. */
function withoutVariantNotes(html: string): string {
  let out = "";
  let at = 0;
  for (const match of html.matchAll(/<span\s+class=\s*"var">\s*\(/g)) {
    if (match.index! < at) continue;
    out += html.slice(at, match.index);
    let depth = 0;
    const tags = /<span\b[^>]*>|<\/span>/g;
    tags.lastIndex = match.index!;
    for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
      depth += tag[0].startsWith("</") ? -1 : 1;
      if (depth === 0) {
        at = tag.index + tag[0].length;
        break;
      }
    }
  }
  return out + html.slice(at);
}

/**
 * ETCSL's transliteration as it's read: š for its c, ĝ for its j, indices as subscripts, determinatives raised, its
 * half-brackets / \ around damaged signs as ⸢ ⸣, its notes in italics; the names it tags, as plain text.
 */
function etcslTransliteration(html: string): string {
  let italic = false;
  return html
    .split(/(<[^>]+>)/)
    .map((piece) => {
      if (piece.startsWith("<")) {
        if (/^<em\b/i.test(piece)) {
          italic = true;
          return "<i>";
        }
        if (/^<\/em>/i.test(piece)) {
          italic = false;
          return "</i>";
        }
        return /^<\/?(sub|sup)>$/i.test(piece) ? piece.toLowerCase() : "";
      }
      return italic ? piece : piece.replace(/c/g, "š").replace(/C/g, "Š").replace(/j/g, "ĝ").replace(/J/g, "Ĝ").replace(/\//g, "⸢").replace(/\\/g, "⸣");
    })
    .join("")
    .replace(/<sub>([^<]*)<\/sub>/g, (_, index: string) => subscriptOf(index))
    .replace(/\s+/g, " ")
    .trim();
}

const etcslText = (html: string) =>
  html
    .replace(/<em\b[^>]*>/gi, "<i>")
    .replace(/<\/em>/gi, "</i>")
    .replace(/<(?!\/?i>)[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The Sumerian poems of Bilgames (Gilgameš), from ETCSL: a page to each poem, a row to each paragraph of its English
 * with the lines it translates (lines link to their paragraphs in the composite text), each line in transliteration
 * and in cuneiform, in the Old Babylonian hand of the poems' manuscripts. A version's or a segment's heading in
 * the composite (A version from Nibru, Segment A) is a title row. Its variant notes stay in the transliteration and
 * the English, but not in the cuneiform, which is the composite's own reading.
 */
function buildBilgames(cuneify: ReturnType<typeof loadCuneify>) {
  const dir = path.join(GILGAMESH, "03 - Sumerian Bilgames Cycle (ETCSL Oxford)");
  const POEMS: Array<[number: string, bn: string, en: string]> = [
    ["1.8.1.1", "গিলগামেশ ও আগা", "Gilgameš and Aga"],
    ["1.8.1.2", "গিলগামেশ ও স্বর্গের বৃষ", "Gilgameš and the Bull of Heaven"],
    ["1.8.1.3", "গিলগামেশের মৃত্যু", "The Death of Gilgameš"],
    ["1.8.1.4", "গিলগামেশ, এনকিদু ও পাতাল", "Gilgameš, Enkidu and the Netherworld"],
    ["1.8.1.5", "গিলগামেশ ও হুওয়াওয়া (পাঠ ক)", "Gilgameš and Ḫuwawa (Version A)"],
    ["1.8.1.5.1", "গিলগামেশ ও হুওয়াওয়া (পাঠ খ)", "Gilgameš and Ḫuwawa (Version B)"],
  ];
  const read = (folder: string, number: string) => {
    const file = fs.readdirSync(path.join(dir, folder)).find((name) => name.startsWith(`${number} - `))!;
    const html = fs.readFileSync(path.join(dir, folder, file), "utf8").replace(/\r\n?/g, "\n");
    return html.slice(html.indexOf("</h1>") + 5, html.search(/<h3>\s*Revision history/i));
  };
  const chapters: ShastraChapter[] = POEMS.map(([number, bn, en], index) => {
    // The English, by paragraph: its anchor, the lines it covers (1-8), its text.
    const english = new Map<string, { range: string; text: string }>();
    for (const match of read("English Translation", number).matchAll(/<a name="(para[^"]*)"[^>]*>\s*<sup>([^<]*)<\/sup>\s*<\/a>([\s\S]*?)<\/p>/g)) {
      english.set(match[1], { range: match[2].trim().replace(/-/g, "–"), text: etcslText(match[3]) });
    }
    const segments: ShastraSegment[] = [];
    const numbers: Array<string | null> = [];
    const kinds: SegmentKind[] = [];
    let headings: string[] = [];
    let current: { lines: string[]; cuneiform: string[]; para: string; prefix: string } | null = null;
    let notes: string[] = [];
    const close = () => {
      if (!current) return;
      const paragraph = english.get(current.para);
      segments.push({ sux: current.lines.join("<br>"), ...(current.cuneiform.some(Boolean) ? { xsux: current.cuneiform.join("<br>") } : {}), ...(paragraph ? { en: paragraph.text } : {}) });
      const range = paragraph?.range ?? current.para.replace(/^para/, "");
      numbers.push(current.prefix ? `${current.prefix}·${range}` : range);
      kinds.push("verse");
      current = null;
    };
    for (const block of read("Composite Transliteration", number).split(/(<h[23]>[\s\S]*?<\/h[23]>)|<br>|<\/?p>/)) {
      if (!block?.trim()) continue;
      const heading = block.match(/^<h[23]>([\s\S]*?)<\/h[23]>$/);
      if (heading) {
        close();
        const text = etcslText(heading[1]).replace(/^SEGMENT\b/, "Segment");
        headings.push(text);
        continue;
      }
      const line = block.trim().match(/^(?:<a name="line([^"]*)"\s+href="[^"#]*#(para[^"]*)"\s*>)?\s*<sup>([^<]+)<\/sup>(?:\s*<\/a>)?([\s\S]*)$/);
      if (!line) {
        // A note between lines, such as "unknown no. of lines missing".
        const note = etcslText(block).replace(/<\/?i>/g, "");
        if (note) notes.push(`<i>${note}</i>`);
        continue;
      }
      const [, anchor, para, label, raw] = line;
      // A line's match in another version (= Vn A 287C) is a note, like the variant notes.
      const rest = raw.replace(/<sup>\s*(=[^<]*)<\/sup>/g, (_, note: string) => `<em>(${note.replace(/\s+/g, " ").trim()})</em>`);
      if (para || !current) {
        // Lines are numbered within a version's segment (1A1, 1A15): the paragraph's number takes that prefix.
        const before = (current as { prefix: string } | null)?.prefix ?? "";
        close();
        if (headings.length) {
          const title = headings.join(" · ");
          segments.push({ sux: title, en: title });
          numbers.push(null);
          kinds.push("closing");
          headings = [];
        }
        current = { lines: [], cuneiform: [], para: para ?? "", prefix: anchor ? anchor.slice(0, anchor.length - label.trim().length) : before };
      }
      for (const note of notes) {
        current!.lines.push(note);
        current!.cuneiform.push("");
      }
      notes = [];
      current!.lines.push(`${label.trim()}. ${etcslTransliteration(rest)}`);
      current!.cuneiform.push(cuneify.etcslLine(withoutVariantNotes(rest)).text);
    }
    close();
    return {
      ref: [String(index + 1)],
      label: { bn, en },
      section: { bn: "কাব্য", en: "Poems" },
      cite: `ETCSL ${number} `,
      // The poem's name: its first line in cuneiform.
      heading: { text: cuneiformName(segments.find((segment) => segment.xsux && cuneiformName(segment.xsux))?.xsux ?? ""), lang: "sux", script: "Xsux", font: "obm" },
      fonts: { xsux: "obm" },
      segments,
      numbers,
      kinds,
    };
  });
  writeWork(
    {
      slug: "bilgames",
      title: { bn: "বিলগামেশের সুমেরীয় কাব্য", en: "The Sumerian Poems of Bilgames" },
      originalTitles: [{ text: `${cuneify.sign("d")}${cuneify.sign("gilgameš2")}`, lang: "sux", script: "Xsux", label: { bn: "সুমেরীয়", en: "Sumerian" }, font: "obm" }],
      author: { bn: "অজ্ঞাত সুমেরীয় কবি, সম্ভবত উর-এর তৃতীয় রাজবংশের দরবারে", en: "Unknown Sumerian poets, probably at the court of the Third Dynasty of Ur" },
      date: { bn: "রচনা আনুমানিক খ্রিস্টপূর্ব একবিংশ শতকে; পাণ্ডুলিপি খ্রিস্টপূর্ব অষ্টাদশ শতকের", en: "Composed ca. the 21st century BCE; the manuscripts of the 18th" },
      period: -2100,
      about: {
        bn: "গিলগামেশকে নিয়ে সুমেরীয় ভাষার ছয়টা আলাদা কবিতা। সুমেরীয়তে তাঁর নাম বিলগামেশ। এগুলো আক্কাদীয় মহাকাব্যের চেয়ে পুরোনো, আর কয়েকটার গল্প পরে মহাকাব্যে ঢুকেছে: আগার সঙ্গে যুদ্ধ, স্বর্গের ষাঁড়, গিলগামেশের মৃত্যু, পাতাল থেকে এনকিদুর ফেরা (এর আক্কাদীয় অনুবাদই মহাকাব্যের বারো নম্বর ফলক), আর হুওয়াওয়ার বিরুদ্ধে অভিযানের দুটো রূপ। পাঠ অক্সফোর্ডের ETCSL (সুমেরীয় সাহিত্যের ইলেকট্রনিক সংগ্রহ) থেকে, কয়েকটা ফলক মিলিয়ে তৈরি, পাশে তাদের ইংরেজি। প্রতিটা সারিতে ইংরেজির একটা অনুচ্ছেদ আর তার লাইনগুলো, কীলকলিপিতেও, প্রাচীন ব্যাবিলনীয় যুগের খোদাই করা হরফে। প্রতিটা কবিতা এক পাতায়। রেফারেন্স ETCSL-এর নম্বরে: ETCSL ১.৮.১.১।",
        en: "Six separate Sumerian poems about Gilgameš (Bilgames in Sumerian), older than the Akkadian epic, some of whose stories it took in: the war with Aga, the Bull of Heaven, the death of Gilgameš, Enkidu's return from the Netherworld (whose Akkadian translation is the epic's twelfth tablet), and two versions of the expedition against Ḫuwawa. The text is the composite of Oxford's Electronic Text Corpus of Sumerian Literature (ETCSL) beside its English; each row is a paragraph of the English with the lines it translates, also in cuneiform, in the Old Babylonian monumental hand. Each poem is a page, cited by ETCSL's number (ETCSL 1.8.1.1).",
      },
      segmentName: { bn: "অনুচ্ছেদ", en: "Passage" },
      versions: [
        // The cuneiform first, as the text itself; the transliteration beside it.
        {
          id: "xsux",
          lang: "sux",
          script: "Xsux",
          direction: "ltr",
          label: { bn: "কীলকলিপি", en: "Cuneiform" },
          edition: withHands(["obm"], { bn: "ETCSL-এর পাঠ থেকে কিউনিফাই দিয়ে বানানো (অ্যান্ড্রু সিনিয়রের টুল, ORACC-এর চিহ্নের তালিকা ধরে); ভাঙা অংশের পুনর্গঠন হালকা রঙে", en: "Made from ETCSL's text with Cuneify (Andrew Senior, after the ORACC Global Sign List); restorations faded" }),
          source: "https://etcsl.orinst.ox.ac.uk/section1/c1811.htm",
          license: { bn: "ETCSL, অক্সফোর্ড বিশ্ববিদ্যালয়", en: "ETCSL, University of Oxford" },
          original: true,
        },
        {
          id: "sux",
          lang: "sux",
          script: "Latn",
          direction: "ltr",
          label: { bn: "সুমেরীয়", en: "Sumerian" },
          edition: { bn: "ETCSL-এর সংকলিত পাঠের প্রতিলিপি", en: "ETCSL's composite text, transliterated" },
          source: "https://etcsl.orinst.ox.ac.uk/section1/c1811.htm",
          license: { bn: "ETCSL, অক্সফোর্ড বিশ্ববিদ্যালয়", en: "ETCSL, University of Oxford" },
          original: true,
        },
        {
          id: "en",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (ETCSL)", en: "English (ETCSL)" },
          edition: { bn: "ETCSL-এর অনুবাদ", en: "ETCSL's translation" },
          source: "https://etcsl.orinst.ox.ac.uk/section1/tr1811.htm",
          license: { bn: "ETCSL, অক্সফোর্ড বিশ্ববিদ্যালয়", en: "ETCSL, University of Oxford" },
        },
      ],
      sections: [
        {
          id: "poems",
          title: { bn: "কাব্য", en: "Poems" },
          list: true,
          chapters: chapters.map((chapter, index) => ({ ref: chapter.ref, label: chapter.label, number: index + 1, segments: chapter.segments.length, original: { text: chapter.heading!.text, lang: "sux", script: "Xsux", font: "obm" } })),
        },
      ],
      shelf: [GILGAMESH_SHELF],
      shelfTitle: { bn: "সুমেরীয় কাব্য", en: "The Sumerian Poems" },
    },
    chapters
  );
}

function buildGilgamesh() {
  const cuneify = loadCuneify();
  // The shelf's name in cuneiform: the epic's title as its Assyrian manuscripts write it.
  GILGAMESH_SHELF.original = { text: assyrianIncipit(cuneify), lang: "akk", script: "Xsux", font: "na" };
  const shelved = { shelf: [GILGAMESH_SHELF] };
  // A version's title as one of its own tablets writes it: that line's best-kept manuscript, in cuneiform.
  const titleFrom = (file: string, number: string) => {
    const tablet = readEbl(path.join(GILGAMESH, "02 - Early & Peripheral Recensions (eBL JSON)", file));
    const line = tablet.lines.find((each) => eblNumber(each.number) === number)!;
    return cuneiformName(bestKept(eblWitnesses(tablet, line, cuneify))!.cuneiform.text);
  };
  const akkadian = { bn: "আক্কাদীয়", en: "Akkadian" };
  const transliterated = { bn: "আক্কাদীয়, প্রতিলিপি", en: "Akkadian, transliterated" };
  if (want("bilgames")) buildBilgames(cuneify);
  if (want("gilgamesh-ob"))
    buildGilgameshStage(
      cuneify,
      "Old Babylonian",
      [
        ["II.json", "ii", { bn: "দ্বিতীয় ফলক (পেনসিলভানিয়া)", en: "Tablet II (Pennsylvania)" }],
        ["III.json", "iii", { bn: "তৃতীয় ফলক (ইয়েল)", en: "Tablet III (Yale)" }],
        ["Schøyen_1.json", "schoyen-1", { bn: "শ্যোয়েন ১", en: "Schøyen 1" }],
        ["UM.json", "um", { bn: "ইউএম (পেনসিলভানিয়া জাদুঘর)", en: "UM (Penn Museum)" }],
        ["Schøyen_2.json", "schoyen-2", { bn: "শ্যোয়েন ২", en: "Schøyen 2" }],
        ["Harmal_1.json", "harmal-1", { bn: "হারমাল ১", en: "Harmal 1" }],
        ["Schøyen_3.json", "schoyen-3", { bn: "শ্যোয়েন ৩", en: "Schøyen 3" }],
        ["CUNES.json", "cunes", { bn: "কর্নেল (CUNES)", en: "Cornell (CUNES)" }],
        ["Nippur.json", "nippur", { bn: "নিপ্পুর", en: "Nippur" }],
        ["Ishchali.json", "ishchali", { bn: "ইশচালি", en: "Ishchali" }],
        ["Harmal_2.json", "harmal-2", { bn: "হারমাল ২", en: "Harmal 2" }],
        ["IM.json", "im", { bn: "ইরাক জাদুঘর (IM)", en: "Iraq Museum (IM)" }],
        ["SM.json", "sm", { bn: "সুলায়মানিয়া জাদুঘর (SM)", en: "Sulaymaniyah Museum (SM)" }],
        ["VA_BM.json", "va-bm", { bn: "সিপ্পার (VA+BM)", en: "Sippar (VA+BM)" }],
      ],
      {
        slug: "gilgamesh-ob",
        title: { bn: "গিলগামেশ মহাকাব্য: প্রাচীন ব্যাবিলনীয় পাঠ", en: "The Epic of Gilgameš: Old Babylonian Version" },
        // Šūtur eli šarrī as the Pennsylvania tablet's catch-line writes it (OB II 242).
        originalTitles: [
          { text: titleFrom("Old Babylonian/II.json", "242"), lang: "akk", script: "Xsux", label: akkadian, font: "ob" },
          { text: "šūtur eli šarrī", lang: "akk", script: "Latn", label: transliterated },
        ],
        author: { bn: "অজ্ঞাত ব্যাবিলনীয় কবি", en: "Unknown Babylonian poets" },
        date: { bn: "আনুমানিক খ্রিস্টপূর্ব অষ্টাদশ শতক", en: "Ca. 18th century BCE" },
        period: -1750,
        about: {
          bn: "গিলগামেশ মহাকাব্যের সবচেয়ে পুরোনো আক্কাদীয় রূপ। তখনকার নামও এর প্রথম শব্দগুলো: শুতুর এলি শাররী, মানে “সব রাজার ওপরে”। এটা টুকরো টুকরো ফলকে টিকে আছে। প্রতিটা ফলকের নাম যে সংগ্রহে আছে বা যেখানে পাওয়া গেছে তার নামে, আর ফলকগুলো যতটা সম্ভব গল্পের ক্রমে সাজানো: এনকিদুর আসা আর দুজনের বন্ধুত্ব থেকে দেবদারু বনের অভিযান, আর সিপ্পারের ফলকে মৃত্যুর পরের খোঁজ। পাঠ eBL-এ অ্যান্ড্রু আর. জর্জের সম্পাদনা: আক্কাদীয় পাঠ, ফলকের কীলকলিপি প্রাচীন ব্যাবিলনীয় হরফে (আন্দাজে বসানো চিহ্ন হালকা করে), পাশে তাঁর ইংরেজি। কলামের মেনুতে ফলকের প্রতিলিপি।",
          en: "The oldest Akkadian version of the epic, named of old by its first words, Šūtur eli šarrī (“Surpassing all other kings”): tablets and fragments, each by its collection or the place it was found, in the story's order as far as it can be told, from Enkidu's coming and the friends' friendship to the Cedar Forest, and the search after death in the Sippar tablet. The text is Andrew R. George's edition in eBL: normalised Akkadian, the tablet's cuneiform in the Old Babylonian hand (restored signs faded), and his English; the columns' menus give the tablet's transliteration.",
        },
        ...shelved,
        shelfTitle: { bn: "প্রাচীন ব্যাবিলনীয় পাঠ", en: "Old Babylonian Version" },
      },
      ["ob"]
    );
  if (want("gilgamesh-mb"))
    buildGilgameshStage(
      cuneify,
      "Middle Babylonian",
      [
        ["Priv_1.json", "priv-1", { bn: "ব্যাবিলোনিয়া (ব্যক্তিগত সংগ্রহ)", en: "Babylonia (private collection)" }],
        ["Nippur.json", "nippur", { bn: "নিপ্পুর", en: "Nippur" }],
        ["Ur.json", "ur", { bn: "উর", en: "Ur" }],
        ["Boğ_1.json", "hattusa-1", { bn: "হাত্তুশা ১", en: "Ḫattuša 1" }],
        ["Boğ_2.json", "hattusa-2", { bn: "হাত্তুশা ২", en: "Ḫattuša 2" }],
        ["Boğ_3.json", "hattusa-3", { bn: "হাত্তুশা ৩", en: "Ḫattuša 3" }],
        ["Emar_1.json", "emar-1", { bn: "এমার ১", en: "Emar 1" }],
        ["Emar_2.json", "emar-2", { bn: "এমার ২", en: "Emar 2" }],
        ["Ug_1.json", "ugarit-1", { bn: "উগারিত ১", en: "Ugarit 1" }],
        ["Ug_2.json", "ugarit-2", { bn: "উগারিত ২", en: "Ugarit 2" }],
        ["Megiddo.json", "megiddo", { bn: "মেগিদ্দো", en: "Megiddo" }],
      ],
      {
        slug: "gilgamesh-mb",
        title: { bn: "গিলগামেশ মহাকাব্য: মধ্য ব্যাবিলনীয় পাঠ", en: "The Epic of Gilgameš: Middle Babylonian Versions" },
        // Ša nagba īmuru as the Ugarit tablet opens with it ([š]a na-ag-ba i-mu-ru, MB Ug₁ 1).
        originalTitles: [
          { text: `${cuneify.sign("ša")} ${cuneify.sign("na")}${cuneify.sign("ag")}${cuneify.sign("ba")} ${cuneify.sign("i")}${cuneify.sign("mu")}${cuneify.sign("ru")}`, lang: "akk", script: "Xsux", label: akkadian, font: "nb" },
          { text: "ša nagba īmuru", lang: "akk", script: "Latn", label: transliterated },
        ],
        author: { bn: "অজ্ঞাত লিপিকার, ব্যাবিলোনিয়া থেকে আনাতোলিয়া আর লেভান্ট পর্যন্ত", en: "Unknown scribes, from Babylonia to Anatolia and the Levant" },
        date: { bn: "আনুমানিক খ্রিস্টপূর্ব চতুর্দশ থেকে দ্বাদশ শতক", en: "Ca. 14th–12th century BCE" },
        period: -1300,
        about: {
          bn: "মধ্য ব্যাবিলনীয় যুগের ফলক। তখন মহাকাব্যটা ব্যাবিলোনিয়া ছাড়িয়ে আরও দূরে পৌঁছে গিয়েছিল: হিত্তীয়দের রাজধানী হাত্তুশায় (বোগাজকোয়), সিরিয়ার এমার আর উগারিতে, আর কেনানের মেগিদ্দোয়। প্রতিটা ফলকের নাম যেখানে পাওয়া গেছে সেই জায়গার নামে; আগে ব্যাবিলোনিয়ার ফলক, পরে পশ্চিমের। পাঠ eBL-এ অ্যান্ড্রু আর. জর্জের সম্পাদনা: আক্কাদীয় পাঠ আর ফলকের কীলকলিপি, পাশে তাঁর ইংরেজি। হাত্তুশার ফলকগুলো হিত্তীয় লিপিকারদের লেখা, তাই সেগুলোর কীলকলিপি হিত্তীয় হরফে। বাকিগুলো নব্য-ব্যাবিলনীয় হরফে, কারণ মধ্য ব্যাবিলনীয় হরফের কোনো ফন্ট নেই, আর এটাই তার সবচেয়ে কাছাকাছি। কলামের মেনুতে ফলকের প্রতিলিপি।",
          en: "Tablets of the Middle Babylonian period, when the epic had travelled beyond Babylonia to the scribes of Ḫattuša (Boğazköy), the Hittite capital, of Emar and Ugarit in Syria, and of Megiddo in Canaan: each by the place it was found, Babylonia's first, then the west's. The text is Andrew R. George's edition in eBL: normalised Akkadian, the tablet's cuneiform (Ḫattuša's tablets, written by the Hittite capital's scribes, in the Hittite hand; the rest in the Neo-Babylonian, the nearest there is a font of, as there's none of the Middle Babylonian hand), and his English; the columns' menus give the tablet's transliteration.",
        },
        ...shelved,
        shelfTitle: { bn: "মধ্য ব্যাবিলনীয় পাঠ", en: "Middle Babylonian Versions" },
      },
      [["hit", { bn: "হাত্তুশার ফলক", en: "for Ḫattuša's tablets" }], ["nb", { bn: "বাকিগুলো", en: "for the rest" }]]
    );
  if (want("gilgamesh-sb")) buildGilgameshSb(cuneify);
  if (want("gilgamesh-na"))
    buildGilgameshStage(
      cuneify,
      "Neo-Assyrian",
      [
        ["x.json", "x", { bn: "আশুর x", en: "Aššur x" }],
        ["y.json", "y", { bn: "আশুর y", en: "Aššur y" }],
      ],
      {
        slug: "gilgamesh-na",
        title: { bn: "গিলগামেশ মহাকাব্য: নব্য-আসিরীয় খণ্ড", en: "The Epic of Gilgameš: Neo-Assyrian Fragments" },
        originalTitles: [
          { text: assyrianIncipit(cuneify), lang: "akk", script: "Xsux", label: akkadian, font: "na" },
          { text: "ša nagba īmuru", lang: "akk", script: "Latn", label: transliterated },
        ],
        author: { bn: "অজ্ঞাত আসিরীয় লিপিকার", en: "Unknown Assyrian scribes" },
        date: { bn: "খ্রিস্টপূর্ব প্রথম সহস্রাব্দ, নব্য-আসিরীয় যুগ", en: "The first millennium BCE, the Neo-Assyrian period" },
        period: -750,
        about: {
          bn: "আশুর শহরে পাওয়া দুটো নব্য-আসিরীয় টুকরো। এদের পাঠ প্রমিত ব্যাবিলনীয় মহাকাব্যের থেকে আলাদা, তাই eBL এদের আলাদা রাখে। পাঠ eBL-এ অ্যান্ড্রু আর. জর্জের সম্পাদনা: আক্কাদীয় পাঠ, টুকরোর কীলকলিপি নব্য-আসিরীয় হরফে (আন্দাজে বসানো চিহ্ন হালকা করে), পাশে তাঁর ইংরেজি। কলামের মেনুতে টুকরোর প্রতিলিপি।",
          en: "Two Neo-Assyrian fragments from Aššur whose text differs from the Standard Babylonian epic's, so eBL keeps them apart. The text is Andrew R. George's edition in eBL: normalised Akkadian, the fragment's cuneiform in the Neo-Assyrian hand (restored signs faded), and his English; the columns' menus give the fragment's transliteration.",
        },
        ...shelved,
        shelfTitle: { bn: "নব্য-আসিরীয় খণ্ড", en: "Neo-Assyrian Fragments" },
      },
      ["na"]
    );
  if (cuneify.missed.size) console.log(`Gilgameš: readings with no sign: ${[...cuneify.missed].map(([reading, count]) => `${reading} (${count})`).join(", ")}`);
}

if (["bilgames", "gilgamesh-ob", "gilgamesh-mb", "gilgamesh-sb", "gilgamesh-na"].some(want) && fs.existsSync(GILGAMESH)) buildGilgamesh();

/**
 * Enūma eliš, the Babylonian Poem of Creation, in seven tablets, from eBL's edition (Adrian C. Heinrich, revised by
 * Zsombor J. Földi and Enrique Jiménez; English by Benjamin R. Foster) as eBL's texts API gives it, with L. W. King's
 * English of 1902 beside it in the columns' menus for Tablets I–IV, where his line numbers are the edition's (in the
 * same-numbered lines he and Foster share a name over half the time, against a fifth or less a line or two off;
 * of V–VII he knew only fragments, numbered by themselves). Built as the Standard Babylonian Gilgameš is: George's
 * kind of normalised Akkadian, the line's best-kept Neo-Assyrian and Babylonian manuscripts in cuneiform, each in its
 * hand's font, and their transliterations. The texts API writes what the corpus API gives as tokens as ATF (the
 * reconstruction, the translation), so readEblText turns a tablet into the shape the Gilgameš helpers read. Its
 * sources, not in the repository, are in assets/books/Enuma Elish.
 */
const ENUMA_ELISH = path.join(ROOT, "assets", "books", "Enuma Elish");

/** A tablet from eBL's texts API, in the shape of its corpus API's (EblChapter), so the Gilgameš helpers read it. */
function readEblText(file: string): EblChapter & { english: Map<string, string> } {
  const tablet = JSON.parse(fs.readFileSync(file, "utf8")) as {
    stage: string;
    name: string;
    manuscripts: EblManuscript[];
    lines: Array<{ number: string; translation: string; variants: Array<{ reconstruction: string; manuscripts: Array<{ manuscriptId: number; labels: string[]; number: string; atfTokens: Array<{ value: string }> }> }> }>;
  };
  // A line number as the corpus API has it: 62a, 12′, a+1 (a line of a passage not yet placed), 109-110 (lines given
  // together, too broken to tell apart).
  const one = (number: string): EblLineNumber => {
    const match = number.match(/^(?:([a-z])\+)?(\d+)([a-z]?)('|′)?$/);
    if (!match) throw new Error(`eBL line number: ${number}`);
    return { number: Number(match[2]), hasPrime: Boolean(match[4]), prefixModifier: match[1] ?? null, suffixModifier: match[3] || null };
  };
  const numberOf = (number: string): EblChapter["lines"][number]["number"] => {
    const range = number.match(/^(.+?)-(.+)$/);
    return range && !/\+$/.test(range[1]) ? { start: one(range[1]), end: one(range[2]) } : one(number);
  };
  // The reconstruction's first line is the verse (notes and parallels follow it): its words, metrical marks and caesuras.
  const tokensOf = (atf: string) =>
    atf
      .split("\n")[0]
      .split(/\s+/)
      .filter(Boolean)
      .map((value) => ({ type: /^%/.test(value) ? "LanguageShift" : /^\(?\|\|\)?$/.test(value) ? "Caesura" : /^\(?\|\)?$/.test(value) ? "MetricalFootSeparator" : "AkkadianWord", value }));
  const english = new Map<string, string>();
  const lines = tablet.lines.map((line) => {
    const en = line.translation.match(/^#tr\.en:\s*(.*)$/m)?.[1]?.replace(/@i\{([^}]*)\}/g, "<i>$1</i>").trim();
    if (en) english.set(line.number, en);
    return {
      number: numberOf(line.number),
      variants: line.variants.map((variant) => ({
        reconstruction: tokensOf(variant.reconstruction),
        manuscripts: variant.manuscripts.map((each) => ({ manuscriptId: each.manuscriptId, labels: each.labels, line: { prefix: `${each.number}.`, content: each.atfTokens } })),
      })),
      translation: en ? [{ language: "en", parts: [{ type: "StringPart", text: en }] }] : [],
    };
  });
  return { id: { stage: tablet.stage, name: tablet.name }, title: [], manuscripts: tablet.manuscripts, lines, english };
}

/** King's English of 1902, by tablet and line number ("1. When in the height heaven was not named,"). */
function readKing(file: string): Map<number, Map<string, string>> {
  const text = fs.readFileSync(file, "utf8");
  const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh"];
  const starts = ORDINALS.map((ordinal) => text.indexOf(`\nThe ${ordinal} Tablet\n`));
  const tablets = new Map<number, Map<string, string>>();
  starts.forEach((at, index) => {
    const slice = text.slice(at, starts[index + 1] > 0 ? starts[index + 1] : at + 40000);
    const lines = new Map<string, string>();
    // A line's number, a dot (once "22 ."), its English; the print's page numbers ([p. 6]) left out.
    for (const match of slice.matchAll(/^(\d+)\s*\.\s+(.+)$/gm)) if (!lines.has(match[1])) lines.set(match[1], match[2].replace(/\[p\. \d+\]/g, "").replace(/\s+/g, " ").trim());
    tablets.set(index + 1, lines);
  });
  return tablets;
}

/**
 * A line of an eBL text as a row: its normalised Akkadian, its best-kept Neo-Assyrian and Babylonian manuscripts in
 * cuneiform and transliterated, its English.
 */
function eblTextSegment(tablet: EblChapter, line: EblChapter["lines"][number], cuneify: ReturnType<typeof loadCuneify>): ShastraSegment {
  const segment: ShastraSegment = {};
  const akkadian = eblAkkadian(line.variants[0].reconstruction);
  if (akkadian) segment.akk = akkadian;
  const witnesses = eblWitnesses(tablet, line, cuneify);
  const assyrian = bestKept(witnesses.filter((each) => each.hand === "na"));
  const babylonian = bestKept(witnesses.filter((each) => each.hand === "nb"));
  if (assyrian) Object.assign(segment, { xna: assyrian.cuneiform.text, tna: assyrian.transliteration });
  if (babylonian) Object.assign(segment, { xnb: babylonian.cuneiform.text, tnb: babylonian.transliteration });
  const english = eblEnglish(line);
  if (english) segment.en = english;
  return segment;
}

/** A text's first line in cuneiform, as a heading, and its hand: from whichever of its two copies has more on the clay. */
function eblOpening(segments: ShastraSegment[]): [string, Hand] {
  const opening = segments.find((segment) => segment.xna || segment.xnb)!;
  const onClay = (markup = "") => [...markup.replace(/<s>[\s\S]*?<\/s>/g, "")].filter((char) => /[\u{12000}-\u{1254F}]/u.test(char)).length;
  return onClay(opening.xna) >= onClay(opening.xnb) && opening.xna ? [cuneiformName(opening.xna), "na"] : [cuneiformName(opening.xnb!), "nb"];
}

function buildEnumaElish() {
  const cuneify = loadCuneify();
  const dir = path.join(ENUMA_ELISH, "01 - eBL Scholarly Edition", "Originals");
  const king = readKing(path.join(ENUMA_ELISH, "02 - King 1902 English", "Local derivatives", "The Seven Tablets of Creation - UTF-8 normalized newlines.txt"));
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
  const KING_TABLETS = 4;
  const chapters: ShastraChapter[] = ROMAN.map((name, index) => {
    const tablet = readEblText(path.join(dir, `Tablet ${name}.json`));
    const kingLines = index < KING_TABLETS ? king.get(index + 1)! : new Map<string, string>();
    const segments: ShastraSegment[] = tablet.lines.map((line) => {
      const segment = eblTextSegment(tablet, line, cuneify);
      const kings = "start" in line.number || line.number.suffixModifier ? undefined : kingLines.get(String(line.number.number));
      if (kings) segment["en-king"] = kings;
      return segment;
    });
    const [first, hand] = eblOpening(segments);
    const gloss = tablet.english.get("1") ?? "";
    return {
      ref: [String(index + 1)],
      label: { bn: `ফলক ${bnDigits(index + 1)}`, en: `Tablet ${name}` },
      section: { bn: "ফলক", en: "Tablets" },
      cite: `Ee ${name} `,
      heading: { text: first, lang: "akk", script: "Xsux", font: hand, ...(gloss ? { gloss: { bn: gloss.replace(/<\/?i>/g, ""), en: gloss.replace(/<\/?i>/g, "") } } : {}) },
      segments,
      numbers: tablet.lines.map((line) => eblNumber(line.number)),
      kinds: tablet.lines.map(() => "verse" as const),
    };
  });
  // The poem's first words, its name, as the Assyrian copy of Tablet I has them (e-nu-ma e-liš).
  const name = `${cuneify.sign("e")}${cuneify.sign("nu")}${cuneify.sign("ma")} ${cuneify.sign("e")}${cuneify.sign("liš")}`;
  writeWork(
    {
      slug: "enuma-elish",
      title: { bn: "এনুমা এলিশ", en: "Enūma eliš" },
      originalTitles: [
        { text: name, lang: "akk", script: "Xsux", label: { bn: "আক্কাদীয়", en: "Akkadian" }, font: "na" },
        { text: "enūma eliš", lang: "akk", script: "Latn", label: { bn: "আক্কাদীয়, প্রতিলিপি", en: "Akkadian, transliterated" } },
      ],
      author: { bn: "অজ্ঞাত ব্যাবিলনীয় কবি", en: "An unknown Babylonian poet" },
      date: { bn: "সম্ভবত খ্রিস্টপূর্ব দ্বাদশ শতকে রচিত; পাণ্ডুলিপি খ্রিস্টপূর্ব প্রথম সহস্রাব্দের", en: "Composed probably in the 12th century BCE; its manuscripts of the first millennium BCE" },
      period: -1100,
      about: {
        bn: "ব্যাবিলনের সৃষ্টির কাব্য। নাম এর প্রথম দুটো শব্দ, মানে “যখন ওপরে”। এতে আছে আদি জলরাশি আপসু আর তিয়ামত থেকে দেবতাদের জন্ম, তিয়ামতের সঙ্গে মারদুকের যুদ্ধ, তিয়ামতের দেহ থেকে আকাশ আর পৃথিবী বানানো, মানুষের সৃষ্টি, আর শেষে দেবতাদের রাজা মারদুকের পঞ্চাশটা নামের স্তুতি। সাতটা মাটির ফলকে লেখা। পাঠ eBL প্রকল্পের: আদ্রিয়ান সি. হাইনরিখের সম্পাদনা, জোম্বর জে. ফোলদি আর এনরিকে হিমেনেসের সংশোধন। আক্কাদীয় পাঠে ফলকের ভাঙা জায়গায় যা আন্দাজে বসানো, তা বন্ধনীতে। পাশে বেঞ্জামিন আর. ফস্টারের ইংরেজি। কীলকলিপির দুটো কলাম প্রতিটা লাইনের সবচেয়ে ভালো অবস্থার ফলক থেকে, একটা নব্য-আসিরীয়, একটা ব্যাবিলনীয়, প্রতিটা তার যুগের হরফে; আন্দাজে বসানো চিহ্ন হালকা করে দেখানো। কলামের মেনুতে সেই ফলকগুলোর প্রতিলিপি, আর প্রথম চারটে ফলকে এল. ডব্লিউ. কিংয়ের ইংরেজি (১৯০২)। প্রতিটা ফলক এক পাতায়। রেফারেন্স এভাবে: Ee I ১।",
        en: "The Babylonian Poem of Creation, named by its first words, “When on high”: the birth of the gods from the primeval waters, Apsû and Tiāmat, Marduk's battle with Tiāmat, the making of heaven and earth from her body, the creation of mankind, and the praise of Marduk, king of the gods, under fifty names, in seven clay tablets. The text is the edition of the electronic Babylonian Library (eBL), by Adrian C. Heinrich, revised by Zsombor J. Földi and Enrique Jiménez: normalised Akkadian, with restorations in brackets, beside Benjamin R. Foster's English. The two columns of cuneiform are each line's best-kept manuscript, one Neo-Assyrian, one Babylonian, each in a font of its hand, restored signs faded; the columns' menus give those manuscripts' transliterations, and for the first four tablets L. W. King's English of 1902. Each tablet is a page, cited as Ee I 1.",
      },
      segmentName: { bn: "পঙ্‌ক্তি", en: "Line" },
      versions: [
        { ...cuneiformVersion("xna", { bn: "কীলকলিপি (নব্য-আসিরীয়)", en: "Cuneiform (Neo-Assyrian)" }, withHands(["na"]), "na"), standIn: BABYLONIAN_STANDS_IN },
        {
          ...AKKADIAN,
          edition: { bn: "আদ্রিয়ান সি. হাইনরিখের সম্পাদনা, জোম্বর জে. ফোলদি আর এনরিকে হিমেনেসের সংশোধনসহ, eBL; উচ্চারণ ধরে লেখা রূপ (ভাঙা অংশের পুনর্গঠন বন্ধনীতে)", en: "Adrian C. Heinrich's edition, revised by Zsombor J. Földi and Enrique Jiménez, eBL; normalised (restorations in brackets)" },
          source: "https://www.ebl.lmu.de/corpus/L/1/2",
        },
        cuneiformVersion("xnb", { bn: "কীলকলিপি (ব্যাবিলনীয়)", en: "Cuneiform (Babylonian)" }, withHands(["nb"]), "nb", true),
        transliterationVersion("tna", { bn: "প্রতিলিপি (নব্য-আসিরীয়)", en: "Transliteration (Neo-Assyrian)" }, { bn: "নব্য-আসিরীয় কলাম যে পাণ্ডুলিপি থেকে, eBL-এর পাঠে", en: "The Neo-Assyrian column's manuscript, as eBL reads it" }),
        transliterationVersion("tnb", { bn: "প্রতিলিপি (ব্যাবিলনীয়)", en: "Transliteration (Babylonian)" }, { bn: "ব্যাবিলনীয় কলাম যে পাণ্ডুলিপি থেকে, eBL-এর পাঠে", en: "The Babylonian column's manuscript, as eBL reads it" }),
        { ...GEORGE_ENGLISH, label: { bn: "ইংরেজি (ফস্টার)", en: "English (Foster)" }, edition: { bn: "বেঞ্জামিন আর. ফস্টারের অনুবাদ, eBL", en: "Benjamin R. Foster's translation, eBL" }, source: "https://www.ebl.lmu.de/corpus/L/1/2" },
        {
          id: "en-king",
          lang: "en",
          script: "Latn",
          direction: "ltr",
          label: { bn: "ইংরেজি (কিং, ১৯০২)", en: "English (King, 1902)" },
          edition: { bn: "এল. ডব্লিউ. কিং, দ্য সেভেন ট্যাবলেটস অব ক্রিয়েশন, লন্ডন, ১৯০২; প্রথম চার ফলক, যেখানে তাঁর লাইনের নম্বর সম্পাদনার সঙ্গে মেলে", en: "L. W. King, The Seven Tablets of Creation, London, 1902; the first four tablets, where his line numbers are the edition's" },
          source: "https://www.sacred-texts.com/ane/stc/",
          license: { bn: "পাবলিক ডোমেইন", en: "Public domain" },
          hidden: true,
        },
      ],
      sections: [
        {
          id: "tablets",
          title: { bn: "ফলক", en: "Tablets" },
          list: true,
          chapters: chapters.map((chapter, index) => ({ ref: chapter.ref, label: chapter.label, number: index + 1, segments: chapter.segments.length, original: { text: chapter.heading!.text, lang: "akk", script: "Xsux", font: chapter.heading!.font } })),
        },
      ],
    },
    chapters
  );
  if (cuneify.missed.size) console.log(`Enūma eliš: readings with no sign: ${[...cuneify.missed].map(([reading, count]) => `${reading} (${count})`).join(", ")}`);
}

if (want("enuma-elish") && fs.existsSync(ENUMA_ELISH)) buildEnumaElish();

/**
 * Nāgārjuna's six works on a shelf of his own, from GRETIL's editions (scripts/nagarjuna.mts): the
 * Mūlamadhyamakakārikā, the Vigrahavyāvartanī with his own commentary, the Ratnāvalī (what survives of its Sanskrit),
 * the Suhṛllekha and the Śūnyatāsaptati (Sanskrit restored from the Tibetan at the Central Institute of Higher Tibetan
 * Studies), and the Yuktiṣaṣṭikā (the surviving fragments beside a modern reconstruction). Each work's editions are
 * lined up by their Sanskrit and numbered as the first one listed numbers them; each is a column of its own,
 * Sanskrit stored in Devanagari and shown, as the site's Sanskrit is, in Bengali script. A colophon (iti … samāptā,
 * … nāma caturthaḥ paricchedaḥ) is a title row after its verse. Sources in assets/books/Nagarjuna.
 */
const NAGARJUNA = path.join(ROOT, "assets", "books", "Nagarjuna");
const NAGARJUNA_SHELF: ShastraShelf = { id: "nagarjuna", title: { bn: "নাগার্জুন", en: "Nāgārjuna" }, order: 5 };
const NAGARJUNA_SLUGS = ["mulamadhyamakakarika", "vigrahavyavartani", "ratnavali", "suhrllekha", "yuktisastika", "sunyatasaptati"];

function buildNagarjuna() {
  const gretil = (folder: string) => readGretil(path.join(NAGARJUNA, folder, "Originals", "Text - GRETIL TEI.xml"));
  /** Sanskrit in IAST as the site shows Sanskrit: in Bengali script (stored in Devanagari, shown as the reader sets). */
  const beng = (iast: string) => devaToBeng(iastToDeva(iast));
  const capital = (iast: string) => iast.charAt(0).toUpperCase() + iast.slice(1);
  const GRETIL_LICENSE = { bn: "GRETIL: CC BY-NC-SA 4.0", en: "GRETIL: CC BY-NC-SA 4.0" };
  const COLOPHON = /\b(samāpt|paricched|parivarta|iti\b)/;

  interface Edition {
    id: string;
    folder: string;
    label: Bilingual;
    edition: Bilingual;
    source: string;
    hidden?: boolean;
    /** Prose after its verses is a commentary, shown in a column of its own. */
    commentary?: Bilingual;
  }

  /** A work's chapters from its editions' rows: each edition's verse in its column, colophons as title rows. */
  const chaptersOf = (
    rows: EditionRow[],
    editions: Edition[],
    chapterOf: (chapter: string) => { ref: string[]; label: Bilingual; section: Bilingual; cite: string }
  ): ShastraChapter[] => {
    const byChapter = new Map<string, EditionRow[]>();
    for (const row of rows) byChapter.set(row.chapter, [...(byChapter.get(row.chapter) ?? []), row]);
    return [...byChapter].map(([chapter, chapterRows]) => {
      const segments: ShastraSegment[] = [];
      const numbers: Array<string | null> = [];
      const kinds: SegmentKind[] = [];
      for (const row of chapterRows) {
        const segment: ShastraSegment = {};
        const colophon: ShastraSegment = {};
        row.verses.forEach((verse, k) => {
          if (!verse) return;
          const edition = editions[k];
          segment[edition.id] = joinLines(verse.lines.map((line) => iastToDeva(line)), { dandas: true, close: true });
          const prose = verse.prose.filter((text) => !/^%+$|copyright|^\s*$/i.test(text));
          if (edition.commentary && prose.length) segment[`${edition.id}-vrtti`] = prose.map((text) => iastToDeva(text)).join("<br>");
          // A bare "iti //" closes nothing worth a row.
          const closing = prose.filter((text) => COLOPHON.test(text) && !/^\s*iti\s*[/|]*\s*$/.test(text) && !edition.commentary);
          if (closing.length) colophon[edition.id] = closing.map((text) => iastToDeva(text)).join("<br>");
        });
        segments.push(segment);
        numbers.push(row.number);
        kinds.push("verse");
        if (Object.keys(colophon).length) {
          segments.push(colophon);
          numbers.push(null);
          kinds.push("closing");
        }
      }
      return { ...chapterOf(chapter), segments, numbers, kinds };
    });
  };

  const versionsOf = (editions: Edition[]): ShastraVersion[] =>
    editions.flatMap((edition, index) => [
      { ...sanskrit(edition.edition, edition.source, GRETIL_LICENSE), id: edition.id, label: edition.label, ...(edition.hidden || index > 0 && edition.hidden !== false ? { hidden: true } : {}) },
      ...(edition.commentary
        ? [{ ...sanskrit(edition.commentary, edition.source, GRETIL_LICENSE), id: `${edition.id}-vrtti`, label: { bn: "স্ববৃত্তি (নাগার্জুনের নিজের টীকা)", en: "Svavṛtti (Nāgārjuna's own commentary)" } }]
        : []),
    ]);

  const work = (
    slug: string,
    iast: string,
    title: Bilingual,
    meta: { about: Bilingual; date?: Bilingual; author?: Bilingual },
    editions: Edition[],
    chapters: ShastraChapter[],
    sections: ShastraSection[]
  ) =>
    writeWork(
      {
        slug,
        title,
        originalTitles: [{ text: beng(iast), lang: "sa", script: "Beng", label: { bn: "সংস্কৃত", en: "Sanskrit" } }],
        author: meta.author ?? { bn: "নাগার্জুন", en: "Nāgārjuna" },
        date: meta.date ?? { bn: "আনুমানিক খ্রিস্টীয় দ্বিতীয় শতক", en: "Ca. 2nd century CE" },
        period: 200,
        about: meta.about,
        segmentName: { bn: "কারিকা", en: "Verse" },
        versions: versionsOf(editions),
        sections,
        shelf: [NAGARJUNA_SHELF],
        shelfTitle: title,
      },
      chapters
    );
  const oneSection = (id: string, title: Bilingual, chapters: ShastraChapter[], list = false): ShastraSection => ({
    id,
    title,
    ...(list ? { list: true } : {}),
    chapters: chapters.map((chapter, index) => ({ ref: chapter.ref, label: chapter.label, number: index + 1, segments: chapter.segments.length })),
  });
  /** A one-page work: its verses on a page of their own. */
  const single = (cite: string, label: Bilingual) => () => ({ ref: ["1"], label, section: label, cite });

  if (want("mulamadhyamakakarika")) {
    const editions: Edition[] = [
      { id: "sa", folder: "01 - Mulamadhyamakakarika/Bachman and Mahoney", label: { bn: "সংস্কৃত", en: "Sanskrit" }, edition: { bn: "ডগলাস বাখম্যানের টাইপ করা, রিচার্ড মাহোনির সংশোধিত পাঠ (GRETIL)", en: "Typed by Douglas Bachman, revised by Richard Mahoney (GRETIL)" }, source: "https://gretil.sub.uni-goettingen.de/gretil/corpustei/transformations/html/sa_nAgArjuna-mUlamadhyamakakArikA.htm" },
      { id: "sa-vaidya", folder: "01 - Mulamadhyamakakarika/Vaidya 1960 - root verses", label: { bn: "সংস্কৃত (বৈদ্য)", en: "Sanskrit (Vaidya)" }, edition: { bn: "পি. এল. বৈদ্য, মধ্যমকশাস্ত্র, দ্বারভাঙ্গা, ১৯৬০ (প্রণতি-শ্লোকসহ)", en: "P. L. Vaidya, Madhyamakaśāstra, Darbhanga, 1960 (with the verses of homage)" }, source: "https://gretil.sub.uni-goettingen.de/" },
    ];
    const texts = editions.map((edition) => gretil(edition.folder));
    const titles = texts[1].titles;
    const chapters = chaptersOf(mergeEditions(texts.map((text) => text.verses)), editions, (chapter) => {
      const name = titles.get(chapter) ?? "";
      return { ref: [chapter], label: name ? { bn: beng(name), en: capital(name) } : { bn: `প্রকরণ ${bnDigits(chapter)}`, en: `Chapter ${chapter}` }, section: { bn: "প্রকরণ", en: "Chapters" }, cite: `MMK ${chapter}` };
    });
    work(
      "mulamadhyamakakarika",
      "mūlamadhyamakakārikā",
      { bn: "মূলমধ্যমককারিকা", en: "Mūlamadhyamakakārikā" },
      {
        about: {
          bn: "মধ্যমক দর্শনের মূল বই, নাগার্জুনের লেখা। সাতাশটা অধ্যায়ে (প্রকরণে) প্রায় সাড়ে চারশো শ্লোক (কারিকা)। কারণ আর ফল, চলাফেরা, ইন্দ্রিয়, স্কন্ধ, সময়, তথাগত আর নির্বাণ, সব কিছুকে একে একে পরখ করে দেখানো হয়েছে যে কোনো কিছুরই নিজস্ব স্বতন্ত্র সত্তা (স্বভাব) নেই। সবই শূন্য, সবই অন্য কিছুর ওপর নির্ভর করে জন্মায়। পাঠ GRETIL-এর (ডগলাস বাখম্যান আর রিচার্ড মাহোনি)। কলামের মেনুতে পি. এল. বৈদ্যের সংস্করণ (১৯৬০), যার শুরুতে প্রণামের দুটো শ্লোক; দুটো সংস্করণ সংস্কৃত মিলিয়ে পাশাপাশি সাজানো। অধ্যায়ের নাম বৈদ্যের সংস্করণ থেকে। প্রতিটা অধ্যায় এক পাতায়। রেফারেন্স এভাবে: MMK ২৪.১৮।",
          en: "The root text of the Madhyamaka: some four hundred and fifty verses in twenty-seven chapters, examining causation, motion, the senses, the aggregates, time, the Tathāgata and nirvāṇa, to show that none has an own-being (svabhāva): all are empty, dependently arisen. The text is GRETIL's (typed by Douglas Bachman, revised by Richard Mahoney), with P. L. Vaidya's edition (1960), which opens with two verses of homage, in the columns' menus; the two are lined up verse by verse by their Sanskrit. The chapters' names are from Vaidya's edition. Each chapter is a page, cited as MMK 24.18.",
        },
      },
      editions,
      chapters,
      [oneSection("chapters", { bn: "প্রকরণ", en: "Chapters" }, chapters, true)]
    );
  }

  if (want("vigrahavyavartani")) {
    const editions: Edition[] = [
      { id: "sa", folder: "02 - Vigrahavyavartani/Yonezawa 2008 - verses and prose commentary", label: { bn: "সংস্কৃত", en: "Sanskrit" }, edition: { bn: "ইয়োশিইয়াসু ইয়োনেজাওয়া, জার্নাল অব নারিতাসান ইনস্টিটিউট ফর বুদ্ধিস্ট স্টাডিজ ৩১ (২০০৮), সংস্কৃত পাণ্ডুলিপি থেকে", en: "Yoshiyasu Yonezawa, Journal of Naritasan Institute for Buddhist Studies 31 (2008), from the Sanskrit manuscript" }, source: "https://gretil.sub.uni-goettingen.de/", commentary: { bn: "নাগার্জুনের নিজের গদ্য টীকা, ইয়োনেজাওয়ার সংস্করণে (২০০৮)", en: "Nāgārjuna's own prose commentary, in Yonezawa's edition (2008)" } },
      { id: "sa-mahoney", folder: "02 - Vigrahavyavartani/Mahoney - verses", label: { bn: "সংস্কৃত (মাহোনি)", en: "Sanskrit (Mahoney)" }, edition: { bn: "রিচার্ড মাহোনির টাইপ করা কারিকা (GRETIL)", en: "The verses as typed by Richard Mahoney (GRETIL)" }, source: "https://gretil.sub.uni-goettingen.de/" },
      { id: "sa-vaidya", folder: "02 - Vigrahavyavartani/Vaidya - alternate verses", label: { bn: "সংস্কৃত (বৈদ্য)", en: "Sanskrit (Vaidya)" }, edition: { bn: "পি. এল. বৈদ্য, মধ্যমকশাস্ত্র, দ্বারভাঙ্গা, ১৯৬০, পৃ. ২৭৭–২৯৫", en: "P. L. Vaidya, Madhyamakaśāstra, Darbhanga, 1960, pp. 277–295" }, source: "https://gretil.sub.uni-goettingen.de/" },
    ];
    const texts = editions.map((edition) => gretil(edition.folder));
    const title = { bn: "বিগ্রহব্যাবর্তনী", en: "Vigrahavyāvartanī" };
    const chapters = chaptersOf(mergeEditions(texts.map((text) => text.verses)), editions, single("VV ", title));
    work(
      "vigrahavyavartani",
      "vigrahavyāvartanī",
      title,
      {
        about: {
          bn: "“তর্কের নিষ্পত্তি”। শূন্যতার বিরুদ্ধে ন্যায় আর অভিধর্ম দর্শনের আপত্তি: জ্ঞানের উপায় আর জানার বিষয় নিয়ে প্রশ্ন। তার জবাবে নাগার্জুন বলেন, তাঁর নিজের কোনো দাবিই (প্রতিজ্ঞা) নেই। সত্তরটা শ্লোক, সঙ্গে তাঁর নিজের গদ্য টীকা (স্ববৃত্তি)। পাঠ ইয়োশিইয়াসু ইয়োনেজাওয়ার সংস্করণ (২০০৮), পাণ্ডুলিপি থেকে তৈরি; শ্লোক আর টীকা আলাদা কলামে। কলামের মেনুতে রিচার্ড মাহোনি আর পি. এল. বৈদ্যের শ্লোক, সংস্কৃত মিলিয়ে সাজানো। ইয়োনেজাওয়ার নম্বরে ৪০ নেই; সেখানে মাহোনির ৪০ আর বৈদ্যের ৪১। পুরোটা এক পাতায়। রেফারেন্স এভাবে: VV ১।",
          en: "“The Dispeller of Disputes”: the objections of the Naiyāyikas and Ābhidharmikas to emptiness, on the means and objects of knowledge, and Nāgārjuna's reply that he has no thesis of his own, in seventy verses with his own prose commentary (svavṛtti). The text is Yoshiyasu Yonezawa's edition (2008), from the manuscript, verses and commentary in columns of their own; the columns' menus offer the verses as Richard Mahoney and P. L. Vaidya give them, lined up by their Sanskrit (Yonezawa's numbers skip 40; Mahoney's 40 and Vaidya's 41 stand there). One page, cited as VV 1.",
        },
      },
      editions,
      chapters,
      [oneSection("text", title, chapters)]
    );
  }

  if (want("ratnavali")) {
    const editions: Edition[] = [
      { id: "sa", folder: "03 - Ratnavali/Vaidya - PARTIAL Sanskrit", label: { bn: "সংস্কৃত", en: "Sanskrit" }, edition: { bn: "পি. এল. বৈদ্য, মধ্যমকশাস্ত্র, দ্বারভাঙ্গা, ১৯৬১, পৃ. ২৯৬–৩১০: ১–২.৪৬ আর ৪ (সংস্কৃতে ২.৪৭–৯৫ আর ৩ হারানো)", en: "P. L. Vaidya, Madhyamakaśāstra, Darbhanga, 1961, pp. 296–310: 1–2.46 and 4 (the Sanskrit of 2.47–95 and 3 lost)" }, source: "https://gretil.sub.uni-goettingen.de/" },
      { id: "sa-tucci", folder: "03 - Ratnavali/Tucci - PARTIAL Sanskrit", label: { bn: "সংস্কৃত (তুচ্চি)", en: "Sanskrit (Tucci)" }, edition: { bn: "জুজেপ্পে তুচ্চি, জার্নাল অব দ্য রয়াল এশিয়াটিক সোসাইটি, ১৯৩৪ ও ১৯৩৬: পরিচ্ছেদ ১, ২, ৪", en: "Giuseppe Tucci, Journal of the Royal Asiatic Society, 1934 and 1936: chapters 1, 2 and 4" }, source: "https://gretil.sub.uni-goettingen.de/" },
    ];
    const texts = editions.map((edition) => gretil(edition.folder));
    const rows = mergeEditions(texts.map((text) => text.verses));
    // Each chapter's name from its colophon (… rājavṛttopadeśo nāma caturthaḥ paricchedaḥ).
    const names = new Map<string, string>();
    for (const row of rows) for (const verse of row.verses) for (const text of verse?.prose ?? []) {
      const match = text.match(/(\S+?)\s+nāma\s+\S+\s+paricchedaḥ/);
      // The name in the colophon's case (rājavṛttopadeśo, rājavṛttopadeśe), as its stem.
      if (match && !names.has(row.chapter)) names.set(row.chapter, match[1].toLowerCase().replace(/(?:o|e|aḥ)$/, "a"));
    }
    const chapters = chaptersOf(rows, editions, (chapter) => {
      const name = names.get(chapter);
      return { ref: [chapter], label: name ? { bn: beng(name), en: capital(name) } : { bn: `পরিচ্ছেদ ${bnDigits(chapter)}`, en: `Chapter ${chapter}` }, section: { bn: "পরিচ্ছেদ", en: "Chapters" }, cite: `RĀ ${chapter}` };
    });
    work(
      "ratnavali",
      "ratnāvalī",
      { bn: "রত্নাবলী", en: "Ratnāvalī" },
      {
        about: {
          bn: "“রত্নের মালা”। এক রাজাকে নাগার্জুনের উপদেশ, পাঁচটা অধ্যায়ে (পরিচ্ছেদে): এই জীবনের সুখ আর মুক্তি, শূন্যতা, বোধিসত্ত্বের পথ, আর ধর্ম মেনে রাজ্য চালানো। পুরো বইটা শুধু তিব্বতি আর চীনা অনুবাদে টিকে আছে। মূল সংস্কৃতের যতটুকু পাওয়া গেছে, তা এখানে: প্রথম অধ্যায়, দ্বিতীয় অধ্যায়ের ৪৬টা শ্লোক, আর চতুর্থ অধ্যায়। পাঠ পি. এল. বৈদ্যের সংস্করণ। কলামের মেনুতে জুজেপ্পে তুচ্চির সংস্করণ (১৯৩৪–৩৬), সংস্কৃত মিলিয়ে পাশাপাশি সাজানো। প্রতিটা অধ্যায় এক পাতায়। রেফারেন্স এভাবে: RĀ ১.১।",
          en: "“The Garland of Jewels”: Nāgārjuna's counsel to a king, on happiness in this life and liberation, on emptiness, the bodhisattva's path and righteous rule, in five chapters. The whole survives only in Tibetan and Chinese translation; what has been found of the Sanskrit is here: the first chapter, the second to its 46th verse, and the fourth. The text is P. L. Vaidya's edition, with Giuseppe Tucci's (1934–36) in the columns' menus, lined up by their Sanskrit. Each chapter is a page, cited as RĀ 1.1.",
        },
      },
      editions,
      chapters,
      [oneSection("chapters", { bn: "পরিচ্ছেদ", en: "Chapters" }, chapters, true)]
    );
  }

  if (want("suhrllekha")) {
    const editions: Edition[] = [{ id: "sa", folder: "04 - Suhrllekha/Padma Tendzin - CIHTS 2002", label: { bn: "সংস্কৃত (পুনর্গঠন)", en: "Sanskrit (restored)" }, edition: { bn: "পদ্ম তেনজিন, সুহৃল্লেখ, বারাণসী: সেন্ট্রাল ইনস্টিটিউট অব হায়ার টিবেটান স্টাডিজ, ২০০২", en: "Padma Tendzin, Suhṛllekha, Varanasi: Central Institute of Higher Tibetan Studies, 2002" }, source: "https://gretil.sub.uni-goettingen.de/" }];
    const title = { bn: "সুহৃল্লেখ", en: "Suhṛllekha" };
    const chapters = chaptersOf(mergeEditions([gretil(editions[0].folder).verses]), editions, single("SL ", title));
    work(
      "suhrllekha",
      "suhṛllekha",
      title,
      {
        about: {
          bn: "“বন্ধুকে লেখা চিঠি”। এক রাজাকে লেখা নাগার্জুনের চিঠি: গৃহীর জীবনের নীতি, ছয়টা অনুস্মৃতি, দশটা ভালো কাজ, সংসারের দুঃখ আর মুক্তির পথ। প্রায় একশো তেইশটা শ্লোক, আর্যা ছন্দে। এর সংস্কৃত মূল হারিয়ে গেছে; বইটা টিকে আছে তিব্বতি আর চীনা অনুবাদে। এখানকার সংস্কৃত বারাণসীর সেন্ট্রাল ইনস্টিটিউট অব হায়ার টিবেটান স্টাডিজের সংস্করণ (পদ্ম তেনজিন, ২০০২): তিব্বতি থেকে আবার সংস্কৃতে ফিরিয়ে আনা পাঠ, নাগার্জুনের নিজের শব্দ নয়। পুরোটা এক পাতায়। রেফারেন্স এভাবে: SL ১।",
          en: "“Letter to a Friend”: Nāgārjuna's letter to a king, on a householder's ethics, the six recollections, the ten wholesome deeds, the sufferings of saṃsāra and the way out, in some hundred and twenty-three verses in āryā metre. Its Sanskrit original is lost; the work survives in Tibetan and Chinese translation. The Sanskrit here is the Central Institute of Higher Tibetan Studies' edition (Padma Tendzin, 2002), a restoration into Sanskrit from the Tibetan, not Nāgārjuna's own words. One page, cited as SL 1.",
        },
      },
      editions,
      chapters,
      [oneSection("text", title, chapters)]
    );
  }

  if (want("yuktisastika")) {
    const editions: Edition[] = [
      { id: "sa-frag", folder: "05 - Yuktisastika/Sanskrit FRAGMENTS", label: { bn: "সংস্কৃত (টিকে থাকা খণ্ড)", en: "Sanskrit (surviving fragments)" }, edition: { bn: "অন্য বইয়ে উদ্ধৃতি হয়ে টিকে থাকা মূল সংস্কৃত কারিকা, রিচার্ড মাহোনির টাইপ করা (GRETIL)", en: "The original Sanskrit verses that survive, quoted in other works, as typed by Richard Mahoney (GRETIL)" }, source: "https://gretil.sub.uni-goettingen.de/", hidden: false },
      { id: "sa", folder: "05 - Yuktisastika/B Kumar 1993 - Sanskrit RECONSTRUCTION", label: { bn: "সংস্কৃত (পুনর্গঠন)", en: "Sanskrit (reconstruction)" }, edition: { bn: "বি. কুমার, “দ্য ক্রিটিক্যাল এডিশন অব যুক্তিষষ্টিকা-কারিকা”, দ্য টিবেট জার্নাল ১৮.৩ (১৯৯৩): তিব্বতি থেকে সংস্কৃতে পুনর্গঠন", en: "B. Kumar, “The Critical Edition of Yuktiṣaṣṭika-Kārikā”, The Tibet Journal 18.3 (1993): a reconstruction into Sanskrit from the Tibetan" }, source: "https://gretil.sub.uni-goettingen.de/", hidden: false },
    ];
    const [fragments, reconstruction] = editions.map((edition) => gretil(edition.folder));
    // The reconstruction numbers every verse, the fragments by the verses they are: lined up by number, not likeness,
    // since a reconstruction and an original of one verse can differ more than two editions do.
    const rows: EditionRow[] = reconstruction.verses.map((verse) => ({ chapter: "", number: verse.label || null, verses: [fragments.verses.find((each) => each.label && each.label === verse.label) ?? null, verse] }));
    const title = { bn: "যুক্তিষষ্টিকা", en: "Yuktiṣaṣṭikā" };
    const chapters = chaptersOf(rows, editions, single("YṢ ", title));
    work(
      "yuktisastika",
      "yuktiṣaṣṭikā",
      title,
      {
        about: {
          bn: "“যুক্তির ষাটটা শ্লোক”। থাকা আর না-থাকা, সংসার আর নির্বাণ, এই দুই চরম মত পেরিয়ে যাওয়ার যুক্তি। পুরো বইটা টিকে আছে তিব্বতি আর চীনা অনুবাদে। মূল সংস্কৃতের মাত্র বারোটা শ্লোক টিকে আছে, অন্য বইয়ে উদ্ধৃতি হয়ে। এখানে দুটোই আছে, আলাদা কলামে: টিকে থাকা মূল টুকরোগুলো, আর বি. কুমারের পুনর্গঠন (১৯৯৩), মানে তিব্বতি থেকে সংস্কৃতে ফিরিয়ে আনা পুরো পাঠ, যা নাগার্জুনের নিজের শব্দ নয়। পুরোটা এক পাতায়। রেফারেন্স এভাবে: YṢ ১।",
          en: "“Sixty Verses of Reasoning”: the reasoning that goes beyond both extremes, being and non-being, saṃsāra and nirvāṇa, in sixty verses. The whole survives in Tibetan and Chinese translation; of the Sanskrit only twelve verses survive, quoted in other works. Both are here, in columns of their own: the surviving original fragments, and beside them B. Kumar's reconstruction (1993), the whole put back into Sanskrit from the Tibetan, which is not Nāgārjuna's own words. One page, cited as YṢ 1.",
        },
      },
      editions,
      chapters,
      [oneSection("text", title, chapters)]
    );
  }

  if (want("sunyatasaptati")) {
    const editions: Edition[] = [{ id: "sa", folder: "06 - Sunyatasaptati/Sempa Dorje - CIHTS 1985", label: { bn: "সংস্কৃত (পুনর্গঠন)", en: "Sanskrit (restored)" }, edition: { bn: "আচার্য সেম্পা দোর্জে, শূন্যতাসপ্ততি, সারনাথ: সেন্ট্রাল ইনস্টিটিউট অব হায়ার টিবেটান স্টাডিজ, ১৯৮৫", en: "Acarya Sempa Dorje, Śūnyatāsaptati, Sarnath: Central Institute of Higher Tibetan Studies, 1985" }, source: "https://gretil.sub.uni-goettingen.de/" }];
    const title = { bn: "শূন্যতাসপ্ততি", en: "Śūnyatāsaptati" };
    const chapters = chaptersOf(mergeEditions([gretil(editions[0].folder).verses]), editions, single("ŚS ", title));
    work(
      "sunyatasaptati",
      "śūnyatāsaptati",
      title,
      {
        about: {
          bn: "“শূন্যতা নিয়ে সত্তরটা শ্লোক”। জন্ম, টিকে থাকা আর বিনাশ, কারণ আর ফল, যা কিছু তৈরি হয় আর যা তৈরি হয় না, কোনো কিছুরই নিজস্ব সত্তা নেই; এসব কেবল লোকব্যবহারের ভাষায় বলা কথা। সত্তরের কিছু বেশি শ্লোকে। এর সংস্কৃত মূল হারিয়ে গেছে; বইটা টিকে আছে তিব্বতি অনুবাদে। এখানকার সংস্কৃত সারনাথের সেন্ট্রাল ইনস্টিটিউট অব হায়ার টিবেটান স্টাডিজের সংস্করণ (আচার্য সেম্পা দোর্জে, ১৯৮৫): তিব্বতি থেকে আবার সংস্কৃতে ফিরিয়ে আনা পাঠ, নাগার্জুনের নিজের শব্দ নয়। এতে ৭৩টা শ্লোক। পুরোটা এক পাতায়। রেফারেন্স এভাবে: ŚS ১।",
          en: "“Seventy Verses on Emptiness”: arising, abiding and ceasing, cause and effect, the conditioned and the unconditioned, all empty of own-being, spoken of only by conventional truth, in some seventy verses. Its Sanskrit original is lost; the work survives in Tibetan translation. The Sanskrit here is the Central Institute of Higher Tibetan Studies' edition (Acarya Sempa Dorje, 1985), a restoration into Sanskrit from the Tibetan, not Nāgārjuna's own words; it numbers 73 verses. One page, cited as ŚS 1.",
        },
      },
      editions,
      chapters,
      [oneSection("text", title, chapters)]
    );
  }
}

if (NAGARJUNA_SLUGS.some(want) && fs.existsSync(NAGARJUNA)) buildNagarjuna();

/**
 * Three works of Mesopotamian wisdom, each standing on its own: the Babylonian Theodicy and the Dialogue of Pessimism
 * from eBL's editions (built as Enūma eliš is: normalised Akkadian, the line's best-kept Neo-Assyrian and Babylonian
 * manuscripts in cuneiform, Foster's English), and the Sumerian "A Man and His God" from ETCSL (built as the Bilgames
 * poems are: a row to each paragraph of its English, the lines in transliteration and in cuneiform in the Old
 * Babylonian hand). eBL's Arabic and Latin translations are left out. Sources in assets/books/Mesopotamian Wisdom.
 */
const MESOPOTAMIAN_WISDOM = path.join(ROOT, "assets", "books", "Mesopotamian Wisdom");
const WISDOM_SLUGS = ["babylonian-theodicy", "dialogue-of-pessimism", "man-and-his-god"];

function buildMesopotamianWisdom() {
  const cuneify = loadCuneify();
  const signs = (readings: string) => readings.split(" ").map((word) => word.split("-").map((reading) => cuneify.sign(reading)).join("")).join(" ");

  /** A one-tablet eBL text as a one-page work. */
  const eblWork = (
    slug: string,
    folder: string,
    meta: {
      title: Bilingual;
      originalTitles: ShastraWork["originalTitles"];
      author: Bilingual;
      date: Bilingual;
      period: number;
      about: Bilingual;
      cite: string;
      edition: Bilingual;
      source: string;
      /** Stanzas of eleven lines, each by the sign all its lines begin with (the Theodicy's acrostic). */
      stanzas?: string[];
    }
  ) => {
    const tablet = readEblText(path.join(MESOPOTAMIAN_WISDOM, folder, "Originals", "eBL Standard Babylonian text.json"));
    const lineSegments = tablet.lines.map((line) => eblTextSegment(tablet, line, cuneify));
    const [first, hand] = eblOpening(lineSegments);
    // A stanza's heading before its first line: its number in the margin, and the sign of its acrostic, in cuneiform
    // and in transliteration, where its lines' first signs stand.
    const segments: ShastraSegment[] = [];
    const numbers: Array<string | null> = [];
    const kinds: SegmentKind[] = [];
    const titles: Array<Bilingual | null> = [];
    tablet.lines.forEach((line, at) => {
      const start = "start" in line.number ? line.number.start : line.number;
      const stanza = meta.stanzas && !start.prefixModifier && (start.number - 1) % 11 === 0 ? (start.number - 1) / 11 : -1;
      if (stanza >= 0 && meta.stanzas![stanza]) {
        const syllable = meta.stanzas![stanza];
        const sign = cuneify.sign(syllable) ?? "";
        segments.push({ xna: sign, xnb: sign, akk: `${syllable}-` });
        numbers.push(null);
        kinds.push("closing");
        titles.push({ bn: `স্তবক ${bnDigits(stanza + 1)}`, en: `Stanza ${stanza + 1}` });
      }
      segments.push(lineSegments[at]);
      numbers.push(eblNumber(line.number));
      kinds.push("verse");
      titles.push(null);
    });
    const gloss = (tablet.english.get("1") ?? "").replace(/<\/?i>/g, "");
    const chapter: ShastraChapter = {
      ref: ["1"],
      label: meta.title,
      section: meta.title,
      cite: meta.cite,
      heading: { text: first, lang: "akk", script: "Xsux", font: hand, ...(gloss ? { gloss: { bn: gloss, en: gloss } } : {}) },
      segments,
      numbers,
      kinds,
      ...(titles.some(Boolean) ? { titles } : {}),
    };
    const own = { source: meta.source };
    writeWork(
      {
        slug,
        title: meta.title,
        originalTitles: meta.originalTitles,
        author: meta.author,
        date: meta.date,
        period: meta.period,
        about: meta.about,
        segmentName: { bn: "পঙ্‌ক্তি", en: "Line" },
        versions: [
          { ...cuneiformVersion("xna", { bn: "কীলকলিপি (নব্য-আসিরীয়)", en: "Cuneiform (Neo-Assyrian)" }, withHands(["na"]), "na"), standIn: BABYLONIAN_STANDS_IN, ...own },
          { ...AKKADIAN, edition: { bn: `${meta.edition.bn}; উচ্চারণ ধরে লেখা রূপ (ভাঙা অংশের পুনর্গঠন বন্ধনীতে)`, en: `${meta.edition.en}; normalised (restorations in brackets)` }, ...own },
          { ...cuneiformVersion("xnb", { bn: "কীলকলিপি (ব্যাবিলনীয়)", en: "Cuneiform (Babylonian)" }, withHands(["nb"]), "nb", true), ...own },
          { ...transliterationVersion("tna", { bn: "প্রতিলিপি (নব্য-আসিরীয়)", en: "Transliteration (Neo-Assyrian)" }, { bn: "নব্য-আসিরীয় কলাম যে পাণ্ডুলিপি থেকে, eBL-এর পাঠে", en: "The Neo-Assyrian column's manuscript, as eBL reads it" }), ...own },
          { ...transliterationVersion("tnb", { bn: "প্রতিলিপি (ব্যাবিলনীয়)", en: "Transliteration (Babylonian)" }, { bn: "ব্যাবিলনীয় কলাম যে পাণ্ডুলিপি থেকে, eBL-এর পাঠে", en: "The Babylonian column's manuscript, as eBL reads it" }), ...own },
          { ...GEORGE_ENGLISH, label: { bn: "ইংরেজি (ফস্টার)", en: "English (Foster)" }, edition: { bn: "বেঞ্জামিন আর. ফস্টারের অনুবাদ, eBL", en: "Benjamin R. Foster's translation, eBL" }, ...own },
        ],
        sections: [{ id: "text", title: meta.title, chapters: [{ ref: chapter.ref, label: chapter.label, number: 1, segments: lineSegments.length }] }],
      },
      [chapter]
    );
  };

  if (want("babylonian-theodicy"))
    eblWork("babylonian-theodicy", "01 - Babylonian Theodicy", {
      title: { bn: "ব্যাবিলনীয় থিওডিসি", en: "The Babylonian Theodicy" },
      // Its ancient name is its first line, as a Babylonian commentary (a-hu? it-pe-šu₂) and a Babylonian quotation of
      // it (… it-pe-šu₂ [ga-n]a lu-uq-[bi]-ka) write it.
      originalTitles: [
        { text: signs("a-hu it-pe-šu2 ga-na lu-uq-bi-ka"), lang: "akk", script: "Xsux", label: { bn: "আক্কাদীয়, প্রথম পঙ্‌ক্তি", en: "Akkadian, its first line" }, font: "nb" },
        { text: "a-hu? it-pe-šu₂ ga-na lu-uq-bi-ka", lang: "akk", script: "Latn", label: { bn: "আক্কাদীয়, প্রতিলিপি", en: "Akkadian, transliterated" } },
      ],
      author: { bn: "সাগ্গিল-কীনাম-উব্বিব (শ্লোকগুলোর প্রথম অক্ষর মিলিয়ে কবির নাম পাওয়া যায়)", en: "Saggil-kīnam-ubbib (named in the poem's acrostic)" },
      date: { bn: "আনুমানিক খ্রিস্টপূর্ব একাদশ শতক; পাণ্ডুলিপি খ্রিস্টপূর্ব প্রথম সহস্রাব্দের", en: "Ca. 11th century BCE; its manuscripts of the first millennium BCE" },
      period: -1000,
      cite: "Theod. ",
      // a-na-ku sa-ag-gi-il-ki-i-na-am-ub-bi-ib ma-aš-ma-šu ka-ri-bu ša i-li u šar-ri: “I, Saggil-kīnam-ubbib, the
      // incantation priest, am adorant of the god and the king”, a sign to each stanza.
      stanzas: ["a", "na", "ku", "sa", "ag", "gi", "il", "ki", "i", "na", "am", "ub", "bi", "ib", "ma", "aš", "ma", "šu", "ka", "ri", "bu", "ša", "i", "li", "u", "šar", "ri"],
      edition: { bn: "আদ্রিয়ান সি. হাইনরিখ আর টোনিও মিত্তোর সম্পাদনা, এনরিকে হিমেনেসের সংশোধনসহ, eBL", en: "Adrian C. Heinrich and Tonio Mitto's edition, revised by Enrique Jiménez, eBL" },
      source: "https://www.ebl.lmu.de/corpus/L/2/1",
      about: {
        bn: "এক দুঃখী মানুষ আর তার বন্ধুর কথোপকথন: দেবতারা কি ন্যায়বিচার করেন? একজন বলে, ভালো মানুষ কষ্ট পায় আর খারাপ লোকের উন্নতি হয়। অন্যজন দেবতাদের পক্ষ নেয়। শেষে দুজনেই মেনে নেয়, মানুষকে মিথ্যা আর অন্যায়ের দিকে ঝোঁক দেবতারাই দিয়েছেন। কবিতাটা সাতাশটা স্তবকে, প্রতিটায় এগারো লাইন, আর একটা স্তবকের সব লাইন একই অক্ষরে শুরু। সেই অক্ষরগুলো ওপর থেকে পড়লে কবির নাম বেরোয়: “আমি, সাগ্গিল-কীনাম-উব্বিব, মন্ত্রপাঠক পুরোহিত, দেবতা আর রাজার ভক্ত।” পাঠ eBL (ইলেকট্রনিক ব্যাবিলনিয়ান লিটারেচার) প্রকল্পের: আদ্রিয়ান সি. হাইনরিখ আর টোনিও মিত্তোর সম্পাদনা, এনরিকে হিমেনেসের সংশোধন। আক্কাদীয় পাঠে ফলকের ভাঙা জায়গায় যা আন্দাজে বসানো, তা বন্ধনীতে। পাশে বেঞ্জামিন আর. ফস্টারের ইংরেজি। কীলকলিপির দুটো কলাম প্রতিটা লাইনের সবচেয়ে ভালো অবস্থার ফলক থেকে নেওয়া, একটা নব্য-আসিরীয়, একটা ব্যাবিলনীয়; আন্দাজে বসানো চিহ্ন হালকা করে দেখানো। ১০৯ থেকে ১১৯ লাইনের প্রায় কিছুই টিকে নেই, তাই সম্পাদনায় সেগুলো দুটো সারিতে। পুরোটা এক পাতায়। রেফারেন্স এভাবে: Theod. ১।",
        en: "A sufferer and his friend in dialogue on the justice of the gods: the one says the pious suffer and the wicked thrive, the other defends the gods, and at the last both grant that the gods made men prone to lies and wrong. In twenty-seven stanzas of eleven lines, each line of a stanza beginning with the same sign; read downwards, those signs give the poet's name: “I, Saggil-kīnam-ubbib, the incantation priest, am adorant of the god and the king.” The text is the edition of the electronic Babylonian Library (eBL), by Adrian C. Heinrich and Tonio Mitto, revised by Enrique Jiménez: normalised Akkadian, with restorations in brackets, beside Benjamin R. Foster's English. The two columns of cuneiform are each line's best-kept manuscript, one Neo-Assyrian, one Babylonian, restored signs faded. Of lines 109–119 almost nothing survives; the edition gives them as two rows. One page, cited as Theod. 1.",
      },
    });

  if (want("dialogue-of-pessimism"))
    eblWork("dialogue-of-pessimism", "02 - Dialogue of Pessimism", {
      title: { bn: "হতাশার সংলাপ", en: "The Dialogue of Pessimism" },
      // The master's call that opens each strophe, as the best-kept Assyrian copy writes it (39: IR₃ mi-tan-gur-an-ni).
      originalTitles: [
        { text: signs("ir3 mi-tan-gur-an-ni"), lang: "akk", script: "Xsux", label: { bn: "আক্কাদীয়", en: "Akkadian" }, font: "na" },
        { text: "arad mitanguranni", lang: "akk", script: "Latn", label: { bn: "আক্কাদীয়, প্রতিলিপি", en: "Akkadian, transliterated" } },
      ],
      author: { bn: "অজ্ঞাত", en: "Unknown" },
      date: { bn: "সম্ভবত খ্রিস্টপূর্ব দ্বিতীয় সহস্রাব্দের শেষার্ধে রচিত; পাণ্ডুলিপি খ্রিস্টপূর্ব প্রথম সহস্রাব্দের", en: "Composed probably in the second half of the 2nd millennium BCE; its manuscripts of the first millennium BCE" },
      period: -1200,
      cite: "Dial. ",
      edition: { bn: "আনমার এ. ফাদিলের সম্পাদনা, eBL-এর দলের সংশোধনসহ", en: "Anmar A. Fadhil's edition, revised by the eBL team" },
      source: "https://www.ebl.lmu.de/corpus/L/2/4",
      about: {
        bn: "এক মনিব আর তার চাকরের কথোপকথন, দশটা স্তবকে। প্রতিবার মনিব ডাকে, “চাকর, আমার কথা শোন্‌!” তারপর বলে সে কিছু একটা করবে: রাজপ্রাসাদে যাবে, ভোজ খাবে, বিয়ে করবে, দেবতার পুজো দেবে। চাকর সেটার প্রশংসা করে। তারপর মনিব বলে, না, করবে না। চাকর তখন সমান উৎসাহে সেটারও প্রশংসা করে। শেষে মনিব জানতে চায়, তাহলে ভালো কী? চাকর বলে, মৃত্যু। পাঠ eBL প্রকল্পের: আনমার এ. ফাদিলের সম্পাদনা, eBL দলের সংশোধন। আক্কাদীয় পাঠে ফলকের ভাঙা জায়গায় যা আন্দাজে বসানো, তা বন্ধনীতে। পাশে বেঞ্জামিন আর. ফস্টারের ইংরেজি। কীলকলিপির দুটো কলাম প্রতিটা লাইনের সবচেয়ে ভালো অবস্থার ফলক থেকে: আশুর আর নিনেভের নব্য-আসিরীয় ফলক, আর একটা ব্যাবিলনীয় ফলক, যার পাঠ অনেক জায়গায় আলাদা। আন্দাজে বসানো চিহ্ন হালকা করে দেখানো। a+১ থেকে a+৭ লাইন শুধু ব্যাবিলনীয় ফলকে আছে, ৩৮-এর পরে। পুরোটা এক পাতায়। রেফারেন্স এভাবে: Dial. ১।",
        en: "A master and his slave in ten strophes: each time the master calls, “Slave, listen to me,” and says he will do something (drive to the palace, dine, marry, sacrifice to his god), and the slave praises it; then the master says he will not, and the slave praises that as warmly. At the last the master asks what, then, is good, and the slave answers: death. The text is the edition of the electronic Babylonian Library (eBL), by Anmar A. Fadhil, revised by the eBL team: normalised Akkadian, with restorations in brackets, beside Benjamin R. Foster's English. The two columns of cuneiform are each line's best-kept manuscript: the Neo-Assyrian tablets from Aššur and Nineveh, and a Babylonian one, whose text differs in many places; restored signs faded. Lines a+1–7, after 38, are the Babylonian tablet's alone. One page, cited as Dial. 1.",
      },
    });

  if (want("man-and-his-god")) {
    const dir = path.join(MESOPOTAMIAN_WISDOM, "03 - A Man and His God - Sumerian", "Local derivatives");
    const rows = (JSON.parse(fs.readFileSync(path.join(dir, "Sumerian composite - reading data.json"), "utf8")) as { rows: Array<{ label: string; text: string; source_html: string }> }).rows;
    const paragraphs = (JSON.parse(fs.readFileSync(path.join(dir, "English translation - reading data.json"), "utf8")) as { paragraphs: string[] }).paragraphs.map((paragraph) => {
      const match = paragraph.match(/^(\d+)(?:-(\d+))?\.\s+([\s\S]*)$/)!;
      return { start: Number(match[1]), end: Number(match[2] ?? match[1]), text: match[3].replace(/\s+/g, " ").trim() };
    });
    // ETCSL's notes (where a line is cited, how the tablet sets it out) are English: in italics, not in the cuneiform.
    // So is what a manuscript has instead of the composite's sign (ur₅(source: IR)).
    const notes = (html: string) => html.replace(/\(\s*<span class="note">([\s\S]*?)<\/span>\s*\)/g, "<em>($1)</em>").replace(/\((source:[^)]*)\)/g, "<em>($1)</em>");
    // The Unicode rendering's ĝ and ḫ as ETCSL's ASCII has them (j, h), the way Cuneify reads ETCSL; a sign read with
    // an unknown index, by its name (šeĝₓ(IM.A)), as that name.
    const ascii = (html: string) =>
      html
        .replace(/[^\s<>()[\]-]+<sub>x<\/sub>\(([^)]+)\)/g, "$1")
        .replace(/ĝ/g, "j")
        .replace(/Ĝ/g, "J")
        .replace(/ḫ/g, "h")
        .replace(/Ḫ/g, "H");
    const segments: ShastraSegment[] = [];
    const numbers: string[] = [];
    let current: { start: number; end: number; translated: boolean; lines: string[]; cuneiform: string[] } | null = null;
    const close = () => {
      if (!current) return;
      const paragraph = current.translated ? paragraphs.find((each) => each.start === current!.start) : undefined;
      segments.push({ ...(current.cuneiform.some(Boolean) ? { xsux: current.cuneiform.join("<br>") } : {}), sux: current.lines.join("<br>"), ...(paragraph ? { en: paragraph.text } : {}) });
      numbers.push(current.start === current.end ? String(current.start) : `${current.start}–${current.end}`);
      current = null;
    };
    for (const row of rows) {
      if (!row.label) {
        // A gap ("5 lines missing") is a note in the lines' row, and counts in its numbers.
        if (row.text && current) {
          current.lines.push(`<i>${row.text}</i>`);
          current.cuneiform.push("");
          current.end += Number(row.text.match(/^(\d+) lines? missing/)?.[1] ?? 0);
        }
        continue;
      }
      const n = Number(row.label.replace(/\.$/, ""));
      // A row to each paragraph of the English; the lines it leaves untranslated (82–96, too broken), a row of their own.
      const paragraph = paragraphs.find((each) => each.start <= n && n <= each.end);
      if (!current || (paragraph ? !current.translated || paragraph.start !== current.start : current.translated)) {
        close();
        current = { start: paragraph?.start ?? n, end: paragraph?.end ?? n, translated: Boolean(paragraph), lines: [], cuneiform: [] };
      }
      current.end = Math.max(current.end, n);
      const html = notes(row.source_html);
      current.lines.push(`${n}. ${etcslTransliteration(html)}`);
      current.cuneiform.push(cuneify.etcslLine(ascii(html)).text);
    }
    close();
    const firstSentence = paragraphs[0].text.split(/(?<=\.)\s/)[0];
    const incipit = cuneify.etcslLine(ascii("lu<sub>2</sub>-ulu<sub>3</sub> nam-maḫ diĝir-ra-na")).text;
    const title = { bn: "এক মানুষ ও তার দেবতা", en: "A Man and His God" };
    const ETCSL = { license: { bn: "ETCSL, অক্সফোর্ড বিশ্ববিদ্যালয়", en: "ETCSL, University of Oxford" } };
    const chapter: ShastraChapter = {
      ref: ["1"],
      label: title,
      section: title,
      cite: "ETCSL 5.2.4 ",
      heading: { text: cuneiformName(segments[0].xsux ?? ""), lang: "sux", script: "Xsux", font: "obm", gloss: { bn: firstSentence, en: firstSentence } },
      fonts: { xsux: "obm" },
      segments,
      numbers,
      kinds: segments.map(() => "verse" as const),
    };
    writeWork(
      {
        slug: "man-and-his-god",
        title,
        originalTitles: [
          { text: incipit, lang: "sux", script: "Xsux", label: { bn: "সুমেরীয়, প্রথম শব্দে", en: "Sumerian, by its first words" }, font: "obm" },
          { text: "lu₂-ulu₃ nam-maḫ diĝir-ra-na", lang: "sux", script: "Latn", label: { bn: "সুমেরীয়, প্রতিলিপি", en: "Sumerian, transliterated" } },
        ],
        author: { bn: "অজ্ঞাত সুমেরীয় কবি", en: "An unknown Sumerian poet" },
        date: { bn: "পাণ্ডুলিপি প্রাচীন ব্যাবিলনীয় যুগের, আনুমানিক খ্রিস্টপূর্ব ১৮০০", en: "Its manuscripts Old Babylonian, ca. 1800 BCE" },
        period: -1800,
        about: {
          bn: "এক যুবকের বিলাপ। সে কোনো অন্যায় না করেও রোগে, দুঃখে আর বন্ধুদের বিশ্বাসঘাতকতায় ভুগছে। সে তার দেবতার কাছে কাঁদে, নিজের অজানা পাপ স্বীকার করে, আর দেবতা তার কান্না শুনে দুঃখকে আনন্দে বদলে দেন। সুমেরীয় ভাষায় লেখা, ১৪৬ লাইনের একটা এরশাগ্নেশা, মানে দেবতার মন শান্ত করার বিলাপ। “ভালো মানুষ কেন কষ্ট পায়”, এই প্রশ্ন নিয়ে মেসোপটেমিয়ার সবচেয়ে পুরোনো লেখাগুলোর একটা। পাঠ অক্সফোর্ডের ETCSL (৫.২.৪) থেকে, কয়েকটা ফলক মিলিয়ে তৈরি, পাশে তার ইংরেজি। প্রতিটা সারিতে ইংরেজির একটা অনুচ্ছেদ, আর তার লাইনগুলো প্রতিলিপিতে আর কীলকলিপিতে, প্রাচীন ব্যাবিলনীয় হরফে। ৮২ থেকে ৯৬ লাইনের ইংরেজি নেই, তার পাঁচটা লাইন হারিয়ে গেছে। পুরোটা এক পাতায়। রেফারেন্স এভাবে: ETCSL 5.2.4 ১।",
          en: "The lament of a young man who, though he has done no wrong, suffers sickness, grief and the betrayal of his friends: he weeps before his god, confesses sins he does not know, and his god hears him and turns his suffering into joy. In Sumerian, an eršaĝneša (a lament to soothe a god's heart) of 146 lines; one of Mesopotamia's earliest works on the suffering of the righteous. The text is the composite text and English of the Electronic Text Corpus of Sumerian Literature, Oxford (ETCSL 5.2.4): a row to each paragraph of the English, with its lines beside it in transliteration and in cuneiform, in the Old Babylonian hand; lines 82–96 have no English, and five of them are lost. One page, cited as ETCSL 5.2.4 1.",
        },
        segmentName: { bn: "অনুচ্ছেদ", en: "Paragraph" },
        versions: [
          {
            id: "xsux",
            lang: "sux",
            script: "Xsux",
            direction: "ltr",
            label: { bn: "কীলকলিপি", en: "Cuneiform" },
            edition: withHands(["obm"], { bn: "ETCSL-এর পাঠ থেকে কিউনিফাই দিয়ে বানানো (অ্যান্ড্রু সিনিয়রের টুল, ORACC-এর চিহ্নের তালিকা ধরে); ভাঙা অংশের পুনর্গঠন হালকা রঙে", en: "Made from ETCSL's text with Cuneify (Andrew Senior, after the ORACC Global Sign List); restorations faded" }),
            source: "https://etcsl.orinst.ox.ac.uk/section5/c524.htm",
            ...ETCSL,
            original: true,
          },
          { id: "sux", lang: "sux", script: "Latn", direction: "ltr", label: { bn: "সুমেরীয়", en: "Sumerian" }, edition: { bn: "ETCSL-এর সংকলিত পাঠের প্রতিলিপি", en: "ETCSL's composite text, transliterated" }, source: "https://etcsl.orinst.ox.ac.uk/section5/c524.htm", ...ETCSL, original: true },
          { id: "en", lang: "en", script: "Latn", direction: "ltr", label: { bn: "ইংরেজি (ETCSL)", en: "English (ETCSL)" }, edition: { bn: "ETCSL-এর অনুবাদ", en: "ETCSL's translation" }, source: "https://etcsl.orinst.ox.ac.uk/section5/tr524.htm", ...ETCSL },
        ],
        sections: [{ id: "text", title, chapters: [{ ref: chapter.ref, label: chapter.label, number: 1, segments: segments.length }] }],
      },
      [chapter]
    );
  }
  if (cuneify.missed.size) console.log(`Mesopotamian wisdom: readings with no sign: ${[...cuneify.missed].map(([reading, count]) => `${reading} (${count})`).join(", ")}`);
}

if (WISDOM_SLUGS.some(want) && fs.existsSync(MESOPOTAMIAN_WISDOM)) buildMesopotamianWisdom();

/**
 * The Caryāpada, the songs of the Buddhist siddhas in Old Bengali, from Bengali Wikisource's transcription of
 * Haraprasad Shastri's edition (second printing, 1951; scripts/caryapada.mts): a page to each song, a row to each
 * couplet, in the 1951 printing's revised reading (Taraprasanna Bhattacharya's) and, in the columns' menu, the
 * 1916 edition's reading of the manuscript; then a row with the Bengali explanation, Munidatta's Sanskrit
 * commentary and the footnotes. Song 24 is lost with its leaf; of 25 and 48 only the commentary survives, and 23
 * is cut short: those songs and lines are given in Bagchi's Sanskrit reconstruction (data/caryapada-reconstructions.json).
 * And Nirmal Das's চর্যাগীতি পরিক্রমা (readParikrama) and Atindra Majumdar's চর্যাপদ (readAtindra), each the same way:
 * the author's reading, a column; his meaning, a commentary; his variants and notes, beside the footnotes. And two
 * verse translations into modern Bengali, columns: Jyotirmoy Nandy's and Subrata Augustine Gomes's. The commentary stays in the Bengali script it's typed in: turned into Devanagari, every ব would be
 * ba, the Bengali script not telling va from it. Sources in assets/books/Caryapada.
 */
const CARYAPADA = path.join(ROOT, "assets", "books", "Caryapada");

function buildCaryapada() {
  const dir = path.join(CARYAPADA, "Local derivatives", "Per song");
  const songs = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => readSong(path.join(dir, file))!);
  // Names in Latin letters, from the Bengali spelling (ISO 15919, as Bengali writes them: ব as b).
  const latin = (bengali: string) => {
    const text = aksharamukha(bengali, "Bengali", "ISO").replace(/ẏ/g, "y").replace(/ē/g, "e").replace(/ō/g, "o").replace(/r̥/g, "ṛ").replace(/yy/g, "y");
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  const SOURCE = "https://bn.wikisource.org/wiki/হাজার_বছরের_পুরাণ_বাঙ্গালা_ভাষায়_বৌদ্ধগান_ও_দোহা_(১৯৫১)/চর্য্যাচর্য্যবিনিশ্চয়";
  const LICENSE = { bn: "বাংলা উইকিসংকলন: CC BY-SA 4.0; মূল বই পাবলিক ডোমেইনে", en: "Bengali Wikisource: CC BY-SA 4.0; the book in the public domain" };
  const EDITION = {
    bn: "হরপ্রসাদ শাস্ত্রী সম্পাদিত, হাজার বছরের পুরাণ বাঙ্গালা ভাষায় বৌদ্ধগান ও দোহা, বঙ্গীয় সাহিত্য পরিষৎ, দ্বিতীয় মুদ্রণ, ১৩৫৮ (১৯৫১); বাংলা উইকিসংকলনের প্রতিলিপি",
    en: "Haraprasad Shastri, ed., Hajar Bacharer Puran Bangala Bhasay Bauddhagan o Doha, Bangiya Sahitya Parishat, second printing, 1951; Bengali Wikisource's transcription",
  };
  // The songs whose words are lost, by their poets: 24 as the Tibetan translation of the songs gives it, 25 and 48
  // as their commentaries name them (ময়া তন্ত্রীপাদেন, কুক্কুরীপাদেন).
  const LOST_POETS: Record<number, string> = { 24: "কাহ্নুপাদ", 25: "তন্ত্রীপাদ", 48: "কুক্কুরীপাদ" };
  // Song 24 is lost with the manuscript's leaves 35–38: its page holds the editor's note on that, which the source
  // gives as a footnote to the end of 23 (whose mark there goes with it).
  const GAP_NOTE = "১. এইখানে পুথির চারিটি পাতা নাই। ৩৪ পাতার পর একেবারে ৩৯ পাতা।";
  // What the manuscript lost (the end of 23; 24, 25 and 48), in Prabodh Chandra Bagchi's Sanskrit reconstruction
  // from the Tibetan, with a likely Bengali rendering of it, as চর্যাগীতি পরিক্রমা's appendix gives them: its
  // couplets after the song's own, and the rendering in the row after the song.
  const reconstructed = (
    JSON.parse(fs.readFileSync(path.join(ROOT, "data", "caryapada-reconstructions.json"), "utf8")) as {
      songs: Record<string, { from: number; lines: string[]; meaning: string; heading?: string; gloss?: string }>;
    }
  ).songs;
  // Nirmal Das's চর্যাগীতি পরিক্রমা (its মূল পাঠ): his reading of each song, a column of its own, and his apparatus:
  // the meaning and inner meaning as a commentary, the variants and notes on the readings beside Shastri's footnotes.
  const parikramaFile = path.join(CARYAPADA, "Charyagiti Parikrama", "চর্যাগীতি_পরিক্রমা.md");
  const parikrama = fs.existsSync(parikramaFile) ? readParikrama(parikramaFile) : new Map<number, ParikramaSong>();
  // Atindra Majumdar's চর্যাপদ: his reading, a column; his rendering and figurative meaning, a commentary; his variants
  // and glosses, beside the footnotes. And two modern Bengali translations in verse, columns: Jyotirmoy Nandy's (with
  // his glosses of starred words) and Subrata Augustine Gomes's (bdnews24, 2008).
  const atindraFile = path.join(CARYAPADA, "Atindra Majumdar", "carya-atindra.md");
  const atindra = fs.existsSync(atindraFile) ? readAtindra(atindraFile) : new Map<number, AtindraSong>();
  // Where each line of the song ends in his rendering, which he prints as a paragraph.
  const atindraEnds = (JSON.parse(fs.readFileSync(path.join(ROOT, "data", "caryapada-atindra-lines.json"), "utf8")) as { songs: Record<string, Array<string | null>> }).songs;
  const nandyFile = path.join(CARYAPADA, "Jyotirmoy Nandy", "02 - Structured Corpus", "caryapada_complete.json");
  const nandy = fs.existsSync(nandyFile) ? readNandy(nandyFile) : new Map<number, TranslatedSong>();
  const gomesFile = path.join(CARYAPADA, "bdnews24 (Subrata Augustine Gomes)", "02 - Structured Corpus", "caryapada_subrata_augustine_gomes.json");
  const gomes = fs.existsSync(gomesFile) ? readGomes(gomesFile) : new Map<number, TranslatedSong>();
  // Where a translation's lines don't fall evenly to the couplets, by sense: lines to each couplet. Gomes's 13 and
  // 16 spread the opening couplets over more lines; Nandy leaves out 50's fourth couplet (জোহ্নাবাড়ী … আকাশফুলিআ).
  // The verses Nandy didn't translate, in the site editor's translation after his manner: shown in his column where
  // it has none, each couplet noted as the editor's (data/caryapada-editor-translation.json).
  const editorTranslation = (
    JSON.parse(fs.readFileSync(path.join(ROOT, "data", "caryapada-editor-translation.json"), "utf8")) as {
      songs: Record<string, { couplets: Record<string, string[]>; glosses: string[] }>;
    }
  ).songs;
  // The songs in Tibetan, as the Tibetan translation of Munidatta's commentary quotes them (Toh. 2293), all but 36,
  // which it doesn't quote; 24, 25 and 48, lost in the manuscript, among them.
  const tengyurFile = path.join(CARYAPADA, "Tibetan Tengyur (Toh 2293)", "02 - Extracted Toh 2293 (Caryagitikosavrtti)", "toh_2293_caryagitikosavrtti.json");
  const tengyur = fs.existsSync(tengyurFile) ? readTengyur(tengyurFile) : new Map<number, string[]>();
  const TRANSLATION_SPLITS: Record<string, Record<number, number[]>> = {
    "bn-gomes": { 13: [4, 4, 2, 2, 2], 16: [2, 2, 3, 3, 2] },
    "bn-nandy": { 50: [2, 2, 2, 0, 2, 2, 2] },
    // The Tibetan puts 23's last words (ভুসুকুপাদের রাত্রি প্রভাত হল) on a line of their own, and has no fourth couplet
    // in 50, as Nandy hasn't; where its lines are short, two to a line of the song, they divide evenly.
    bo: { 23: [2, 2, 2, 2, 3], 50: [2, 2, 2, 0, 2, 2, 2] },
  };
  const before = songs.find((song) => song.number === 23);
  if (before && before.notes.includes(GAP_NOTE) && !songs.some((song) => song.number === 24)) {
    before.notes = before.notes.filter((note) => note !== GAP_NOTE);
    const unmark = (text: string) => text.replace(/<sup>১<\/sup>/g, "");
    before.original = before.original.map((couplet) => couplet.map(unmark));
    before.commentary = unmark(before.commentary);
    songs.splice(songs.indexOf(before) + 1, 0, { number: 24, raga: "", poetHeading: "", poet: "", revised: [], original: [], explanation: "", commentary: "", notes: [GAP_NOTE] });
  }
  const chapters: ShastraChapter[] = songs.map((song) => {
    const segments: ShastraSegment[] = [];
    const numbers: Array<string | null> = [];
    const kinds: SegmentKind[] = [];
    const das = parikrama.get(song.number);
    const dasCouplets = das?.lines.length ? coupletsOf(das.lines, song.revised.length) : [];
    if (das?.lines.length && dasCouplets.length !== song.revised.length) console.log(`Caryāpada ${song.number}: Das's reading has ${dasCouplets.length} couplets, the revised reading ${song.revised.length}`);
    song.revised.forEach((couplet, index) => {
      const original = song.original[index];
      const own = dasCouplets[index];
      segments.push({ cp: couplet.join("<br>"), ...(original ? { "cp-1916": original.join("<br>") } : {}), ...(own ? { "cp-das": own.join("<br>") } : {}) });
      numbers.push(String(index + 1));
      kinds.push("verse");
    });
    const lost = reconstructed[String(song.number)];
    for (let at = 0; lost && at < lost.lines.length; at += 2) {
      segments.push({ "sa-bagchi": lost.lines.slice(at, at + 2).join("<br>") });
      numbers.push(String(lost.from + at / 2));
      kinds.push("verse");
    }
    // The rows of verse: the song's couplets, then the reconstruction's (23's end; all of 24, 25, 48).
    const verseRows = kinds.flatMap((kind, at) => (kind === "verse" ? [at] : []));
    // Atindra's reading: by the song's couplets; on 25, whose last four lines alone he gives, the last rows.
    const majumdar = atindra.get(song.number);
    if (majumdar?.lines.length) {
      const own = coupletsOf(majumdar.lines, song.revised.length || majumdar.lines.length / 2);
      if (song.revised.length && own.length !== song.revised.length) console.log(`Caryāpada ${song.number}: Atindra Majumdar's reading has ${own.length} couplets, the revised reading ${song.revised.length}`);
      const rows = song.revised.length ? verseRows.slice(0, own.length) : verseRows.slice(-own.length);
      own.forEach((couplet, at) => rows[at] !== undefined && (segments[rows[at]]["cp-atindra"] = couplet.join("<br>")));
    }
    for (const [id, translations] of [["bn-nandy", nandy], ["bn-gomes", gomes]] as const) {
      const translated = translations.get(song.number);
      if (!translated || !song.revised.length) continue;
      const couplets = translationCouplets(translated.lines, song.revised.length, TRANSLATION_SPLITS[id][song.number]);
      if (!couplets) {
        console.log(`Caryāpada ${song.number}: ${id} has ${translated.lines.length} lines for ${song.revised.length} couplets; left out`);
        continue;
      }
      placeGlosses(couplets, translated.glosses).forEach((lines, at) => lines.length && (segments[verseRows[at]][id] = lines.join("<br>")));
    }
    // The Tibetan, by the rows of verse (the reconstruction's too: the lost songs, 23's end), each line ending in a
    // shad, after ག with a space as Tibetan writes it.
    const tibetan = tengyur.get(song.number);
    if (tibetan?.length) {
      const couplets = translationCouplets(tibetan, verseRows.length, TRANSLATION_SPLITS.bo[song.number]);
      if (!couplets) console.log(`Caryāpada ${song.number}: the Tibetan has ${tibetan.length} lines for ${verseRows.length} couplets; left out`);
      else couplets.forEach((lines, at) => lines.length && (segments[verseRows[at]].bo = lines.map((line) => `${line}${line.endsWith("ག") ? " །" : "།"}`).join("<br>")));
    }
    // Atindra's rendering, line by line under the rows of verse (from the Tibetan where the reconstruction stands in);
    // as his paragraph, with the figurative meaning, where it can't be.
    const rendering = majumdar?.parts.filter((part) => part.kind === "rendering").flatMap((part) => part.paragraphs).join(" ");
    const renderingLines = rendering && atindraEnds[String(song.number)] ? atindraLines(rendering, atindraEnds[String(song.number)], song.number) : undefined;
    if (renderingLines && renderingLines.length !== verseRows.length * 2) console.log(`Caryāpada ${song.number}: Atindra Majumdar's rendering has ${renderingLines.length} lines for ${verseRows.length} couplets; left a paragraph`);
    const renderingPlaced = Boolean(renderingLines && renderingLines.length === verseRows.length * 2);
    if (renderingPlaced)
      verseRows.forEach((row, at) => {
        const lines = renderingLines!.slice(at * 2, at * 2 + 2).filter(Boolean);
        if (lines.length) segments[row]["bn-atindra"] = lines.join("<br>");
      });
    const editor = editorTranslation[String(song.number)];
    if (editor) {
      const numbered = Object.entries(editor.couplets);
      placeGlosses(numbered.map(([, lines]) => lines), editor.glosses).forEach((lines, at) => {
        const row = verseRows.find((index) => numbers[index] === numbered[at][0]);
        if (row === undefined) console.log(`Caryāpada ${song.number}: the editor's translation has a couplet ${numbered[at][0]} the song hasn't`);
        else if (segments[row]["bn-nandy"]) console.log(`Caryāpada ${song.number}.${numbered[at][0]}: Nandy translates it; the editor's translation isn't needed`);
        else segments[row]["bn-editor"] = lines.join("<br>");
      });
    }
    const after: ShastraSegment = {};
    if (song.explanation) after.bn = song.explanation;
    if (song.commentary) after["sa-tika"] = song.commentary;
    // Das's meaning and inner meaning, and his appendix's meaning of Bagchi's reconstruction where there's one.
    const dasMeaning = [
      ...(das?.meaning.length ? [`বাচ্যার্থ ॥ ${das.meaning.join("<br><br>")}`] : []),
      ...(das?.inner.length ? [`গূঢ়ার্থ ব্যাখ্যা ॥ ${das.inner.join("<br><br>")}`] : []),
      ...(lost ? [`বাচ্যার্থ, বাগচীর সংস্কৃত পুনর্গঠনের (পরিশিষ্ট) ॥ ${lost.meaning}`] : []),
    ];
    if (dasMeaning.length) after.das = dasMeaning.join("<br><br>");
    // Atindra's figurative meaning (and his rendering, where it isn't by the lines), each under his label; his
    // variants, glosses and notes, under the poet and rāga as he heads the song and the book's pages.
    if (majumdar) {
      const labelled = (part: AtindraSong["parts"][number]) => (part.label ? `${part.label} ॥ ` : "") + part.paragraphs.join("<br><br>");
      const reading = majumdar.parts.filter((part) => part.kind === "figurative" || (part.kind === "rendering" && !renderingPlaced));
      if (reading.length) after.atindra = reading.map(labelled).join("<br><br>");
      const [from, to] = majumdar.pages.map((page) => bnDigits(String(page)));
      const head = [majumdar.poet, majumdar.raga, `চর্যাপদ, পৃ. ${from === to ? from : `${from}–${to}`}`].filter(Boolean).join(" · ");
      const apparatus = majumdar.parts.filter((part) => part.kind !== "rendering" && part.kind !== "figurative");
      if (apparatus.length) after["atindra-notes"] = [head, ...apparatus.map(labelled)].join("<br><br>");
    }
    // Shastri's footnotes are of two kinds, each for marks in its own texts: those on the revised reading's
    // explanation (ব্যাখ্যা ১…), marked in it and in the revised reading; the rest, on the manuscript, marked in
    // Munidatta's commentary and the 1916 reading.
    const onExplanation = song.notes.filter((note) => /^ব্যাখ্যা/.test(note));
    const onManuscript = song.notes.filter((note) => !/^ব্যাখ্যা/.test(note));
    if (onManuscript.length) after.notes = onManuscript.join("<br>");
    if (onExplanation.length) after["notes-bn"] = onExplanation.join("<br>");
    // His apparatus: the manuscript's leaf, his heading and the book's pages; the variants, which his reading's raised
    // numbers point to; his notes on the readings and the words; and on a lost song, what's known of it.
    if (das) {
      const [from, to] = das.pages.map((page) => bnDigits(String(page)));
      const head = [das.leaf && `পুথির পাতা ${das.leaf}`, das.heading, `চর্যাগীতি পরিক্রমা, পৃ. ${from === to ? from : `${from}–${to}`}`].filter(Boolean).join(" · ");
      after["das-notes"] = [
        head,
        ...(das.variants.length ? [`পাঠান্তর ॥<br>${das.variants.join("<br>")}`] : []),
        ...(das.notes.length ? [`পাঠবিচার ও শাব্দিক টীকা ॥ ${das.notes.join("<br><br>")}`] : []),
        ...(das.other.length ? [das.other.join("<br>")] : []),
      ].join("<br><br>");
    }
    if (Object.keys(after).length) {
      segments.push(after);
      numbers.push(null);
      kinds.push("commentary");
    }
    const n = String(song.number);
    const poet = song.poet || LOST_POETS[song.number] || "";
    // The page is named by the song and its poet; the contents list, which numbers the songs itself, by the poet.
    const label = { bn: `চর্যা ${bnDigits(n)} · ${poet}`, en: `Caryā ${n} · ${latin(poet)}` };
    return {
      ref: [n],
      label,
      section: { bn: "চর্যা", en: "Songs" },
      cite: { bn: `চর্যা ${bnDigits(n)}`, en: `Caryā ${n}` },
      ...(song.raga
        ? { heading: { text: `রাগ ${song.raga} · ${song.poetHeading}`, lang: "bn-x-old", script: "Beng", gloss: { bn: `Rāga ${latin(song.raga)}; by ${latin(song.poet)}`, en: `Rāga ${latin(song.raga)}; by ${latin(song.poet)}` } } }
        : lost?.heading
          ? { heading: { text: lost.heading, lang: "sa", script: "Beng", gloss: { bn: lost.gloss!, en: lost.gloss! } } }
          : {}),
      segments,
      numbers,
      kinds,
    };
  });
  const version = (id: string, lang: string, label: Bilingual, edition: Bilingual, extra: Partial<ShastraVersion> = {}): ShastraVersion => ({ id, lang, script: "Beng", direction: "ltr", label, edition, source: SOURCE, license: LICENSE, ...extra });
  // Nirmal Das's book: his reading and apparatus (its মূল পাঠ, pp. 113–226), and the Sanskrit reconstruction with its
  // meaning from its appendix (pp. 227–229; data/caryapada-reconstructions.json).
  const PARIKRAMA = {
    reading: {
      bn: "ড. নির্মল দাশ, চর্যাগীতি পরিক্রমা, মূল পাঠ (পৃ. ১১৩–২২৬): পুথি দেখে তাঁর পাঠ; ওপরে ছোট করে লেখা সংখ্যাগুলো তাঁর পাঠান্তরের নম্বর",
      en: "Nirmal Das, Caryāgīti Parikramā, the text (pp. 113–226): his reading of the manuscript; the raised numbers are his variants'",
    },
    meaning: {
      bn: "ড. নির্মল দাশ, চর্যাগীতি পরিক্রমা: বাচ্যার্থ আর গূঢ়ার্থ ব্যাখ্যা (পৃ. ১১৩–২২৬); হারানো গান আর লাইনে বাগচীর সংস্কৃত পুনর্গঠনের বাচ্যার্থ (পরিশিষ্ট, পৃ. ২২৭–২২৯)",
      en: "Nirmal Das, Caryāgīti Parikramā: the literal and the inner meaning (pp. 113–226), and for the lost songs and lines the meaning of Bagchi's Sanskrit reconstruction (appendix, pp. 227–229)",
    },
    apparatus: {
      bn: "ড. নির্মল দাশ, চর্যাগীতি পরিক্রমা: পাঠান্তর (শাস্ত্রী, বাগচী, শহীদুল্লাহ, সেন, পুথি আর টীকার পাঠ) আর পাঠবিচার ও শাব্দিক টীকা (পৃ. ১১৩–২২৬)",
      en: "Nirmal Das, Caryāgīti Parikramā: the variants (the readings of Shastri, Bagchi, Shahidullah, Sen, the manuscript and the commentary) and his notes on the readings and the words (pp. 113–226)",
    },
    reconstruction: {
      bn: "প্রবোধচন্দ্র বাগচী, গানগুলোর তিব্বতি অনুবাদ থেকে হারানো গান আর লাইনের সংস্কৃত রূপ; ড. নির্মল দাশ, চর্যাগীতি পরিক্রমা, পরিশিষ্ট, পৃ. ২২৭–২২৯",
      en: "Prabodh Chandra Bagchi's Sanskrit rendering of the lost songs and lines, from the Tibetan translation of the songs; Nirmal Das, Caryāgīti Parikramā, appendix, pp. 227–229",
    },
    own: { source: "https://sahityaparikrama.weebly.com", license: { bn: "চর্যাগীতি পরিক্রমা থেকে", en: "From Caryāgīti Parikramā" } },
  };
  const MAJUMDAR = {
    reading: {
      bn: "অতীন্দ্র মজুমদার, চর্যাপদ, মূল ও অনুবাদ (পৃ. ১১৯–১৮৪): তাঁর সংশোধিত পাঠ; ওপরে ছোট করে লেখা সংখ্যাগুলো তাঁর পাঠান্তরের নম্বর",
      en: "Atindra Majumdar, Caryāpada, text and translation (pp. 119–184): his revised reading; the raised numbers are his variants'",
    },
    rendering: {
      bn: "অতীন্দ্র মজুমদার, চর্যাপদ: আধুনিক বাংলায় রূপান্তর। তিনি প্রতিটি গানের রূপান্তর এক অনুচ্ছেদে লিখেছেন, এখানে তা গানের লাইন ধরে ভাগ করা। হারানো গানে আর ২৩-এর শেষে তিব্বতি অনুবাদ থেকে তাঁর রূপান্তর, বাগচীর সংস্কৃত পুনর্গঠনের লাইন ধরে। ১১-র সপ্তম লাইন তাঁর রূপান্তরে নেই",
      en: "Atindra Majumdar, Caryāpada: the rendering in modern Bengali, which he gives as a paragraph a song, divided here by the song's lines; for the lost songs and 23's end, his rendering from the Tibetan, by the lines of Bagchi's Sanskrit reconstruction. His rendering leaves out 11's seventh line",
    },
    meaning: {
      bn: "অতীন্দ্র মজুমদার, চর্যাপদ: রূপকার্থ",
      en: "Atindra Majumdar, Caryāpada: the figurative meaning",
    },
    apparatus: {
      bn: "অতীন্দ্র মজুমদার, চর্যাপদ: পাঠান্তর আর শব্দার্থ ও টীকা",
      en: "Atindra Majumdar, Caryāpada: the variants, and the words and notes",
    },
    own: { source: "", license: { bn: "অতীন্দ্র মজুমদারের চর্যাপদ থেকে", en: "From Atindra Majumdar's Caryāpada" } },
  };
  const TRANSLATIONS = {
    nandy: {
      bn: "জ্যোতির্ময় নন্দী, “চর্যাপদ: আধুনিক বাংলায়” (তাঁর ওয়েবসাইটে, নয় কিস্তিতে): লাইন ধরে ছন্দে অনুবাদ, তারা দেওয়া শব্দের অর্থ নিচে। তিনি যা অনুবাদ করেননি (১৭, ১৮, ২৩, ৫০-এর চতুর্থ জোড়, আর হারানো ২৪, ২৫, ৪৮), সেখানে সাইটের সম্পাদকের অনুবাদ, প্রতিটিতে সেটা বলা আছে",
      en: "Jyotirmoy Nandy, “Caryāpada: in modern Bengali” (on his website, in nine parts): a line-by-line verse translation, the starred words glossed below. Where he has none (17, 18, 23, 50's fourth couplet, and the lost 24, 25 and 48), the site editor's translation, each place noted",
    },
    gomes: {
      bn: "সুব্রত অগাস্টিন গোমেজ, “চর্যাপদ থেকে অনুবাদ”, বিডিনিউজ২৪, ১৬ মার্চ ২০০৮: ছন্দে অনুবাদ",
      en: "Subrata Augustine Gomes, “Translations from the Caryāpada”, bdnews24, 16 March 2008: a verse translation",
    },
    tibetan: {
      bn: "কীর্তিচন্দ্র আর গ্রাগস পা গ্যালৎসেনের তিব্বতি অনুবাদ, মুনিদত্তের টীকার অনুবাদের ভেতরে গানগুলো যেমন আছে (চর্যাগীতিকোষবৃত্তি, তোহোকু ২২৯৩; দের্গে তেঙ্গ্যুর, খণ্ড ཞི, পাতা ১৫৮খ–২০৬খ); হারানো ২৪, ২৫, ৪৮ নম্বরও আছে, ৩৬ নম্বর তিব্বতিতে উদ্ধৃত নেই। কলামের মেনুতে বাংলা লিপিতেও, অক্ষরমুখের নিয়মে অক্ষর ধরে",
      en: "Kīrticandra and Grags pa rgyal mtshan's Tibetan translation, the songs as the translation of Munidatta's commentary quotes them (Caryāgītikoṣavṛtti, Toh. 2293; Derge Tengyur, vol. ཞི, ff. 158b–206b); the lost 24, 25 and 48 among them, 36 not quoted in the Tibetan. In the columns' menu also in Bengali script, letter by letter by Aksharamukha's rules",
    },
    tibetanOwn: { source: "https://github.com/Esukhia/derge-tengyur", license: { bn: "এসুখিয়ার ডিজিটাল দের্গে তেঙ্গ্যুর থেকে", en: "From Esukhia's digital Derge Tengyur" } },
    editor: {
      bn: "এই সাইটের সম্পাদকের অনুবাদ, জ্যোতির্ময় নন্দীর ধরনে, যেসব লাইন তিনি অনুবাদ করেননি সেগুলোর; নির্মল দাশ, অতীন্দ্র মজুমদার আর তারাপ্রসন্ন ভট্টাচার্যের অর্থ মিলিয়ে, হারানো গানে প্রবোধচন্দ্র বাগচীর সংস্কৃত পুনর্গঠন থেকে",
      en: "The site editor's translation, in Jyotirmoy Nandy's manner, of the lines he didn't translate: from the meanings of Nirmal Das, Atindra Majumdar and Taraprasanna Bhattacharya, and for the lost songs from Prabodh Chandra Bagchi's Sanskrit reconstruction",
    },
    editorOwn: { source: "", license: { bn: "এই সাইটের", en: "This site's" } },
    nandyOwn: { source: "https://jyotirmoynandy.com/", license: { bn: "জ্যোতির্ময় নন্দীর ওয়েবসাইট থেকে", en: "From Jyotirmoy Nandy's website" } },
    gomesOwn: { source: "https://bangla.bdnews24.com/arts/অনুবাদ-কবিতা/1234", license: { bn: "বিডিনিউজ২৪ থেকে", en: "From bdnews24" } },
  };
  writeWork(
    {
      slug: "caryapada",
      title: { bn: "চর্যাপদ", en: "Caryāpada" },
      originalTitles: [
        { text: "চর্য্যাচর্য্যবিনিশ্চয়", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত, শাস্ত্রীর দেওয়া নাম", en: "Sanskrit, as Shastri named it" } },
        { text: "আশ্চর্য্যচর্য্যাচয়", lang: "sa", script: "Beng", label: { bn: "সংস্কৃত, মুনিদত্তের টীকায়", en: "Sanskrit, as Munidatta's commentary calls it" } },
      ],
      author: { bn: "লুইপাদ, কাহ্নুপাদ, ভুসুকুপাদ, সরহপাদ প্রমুখ বৌদ্ধ সিদ্ধাচার্য", en: "Luipāda, Kāhnupāda, Bhusukupāda, Sarahapāda and other Buddhist siddhas" },
      date: { bn: "আনুমানিক খ্রিস্টীয় অষ্টম থেকে দ্বাদশ শতক", en: "Ca. 8th–12th century CE" },
      period: 1000,
      about: {
        bn: "বাংলা ভাষার সবচেয়ে পুরোনো লেখা। বৌদ্ধ সহজিয়া সিদ্ধাচার্যদের সাধনার গান: প্রতিটা গান একটা রাগে গাওয়ার জন্য, শেষ পদে কবির নাম। নৌকা, শবরী, ডোম্বী, ইঁদুরের মতো রূপকের আড়ালে সাধনার কথা বলা। হরপ্রসাদ শাস্ত্রী ১৯০৭ সালে নেপালের রাজদরবারের গ্রন্থাগারে এর পুথি খুঁজে পান। তাতে ছিল সাড়ে ছেচল্লিশটা গান, সঙ্গে মুনিদত্তের সংস্কৃত টীকা। ১৯১৬ সালে তিনি এগুলো ছাপেন “হাজার বছরের পুরাণ বাঙ্গালা ভাষায় বৌদ্ধগান ও দোহা” নামে। এখানকার পাঠ সেই বইয়ের দ্বিতীয় মুদ্রণ (১৯৫১) থেকে, বাংলা উইকিসংকলনে যেমন তোলা আছে। প্রতিটা গান এক পাতায়, প্রতিটা পদ এক সারিতে, তারাপ্রসন্ন ভট্টাচার্যের সংশোধিত পাঠে। কলামের মেনুতে ১৯১৬ সালের বইয়ে পুথির যে পাঠ ছিল, সেটাও আছে। গানের পরে আলাদা একটা ঘরে বাংলা ব্যাখ্যা। ওপরের আলাদা মেনু থেকে ব্যাখ্যার জায়গায় মুনিদত্তের সংস্কৃত টীকা বা অন্যদের ব্যাখ্যা দেখা যায়, বা কোনোটাই না। পাদটীকা আসে যে লেখার জন্য সেটা দেখালে, তার নিচে: ব্যাখ্যার পাদটীকা ব্যাখ্যার সঙ্গে, পুথির পাদটীকা টীকা বা ১৯১৬ সালের পাঠের সঙ্গে। পুথির চারটে পাতা হারিয়ে যাওয়ায় ২৪ নম্বর গান নেই; তিব্বতি অনুবাদ থেকে জানা যায়, গানটা কাহ্নুপাদের। ২৫ (তন্ত্রীপাদের) আর ৪৮ (কুক্কুরীপাদের) নম্বরের শুধু টীকা আছে, কবির নাম টীকাতেই। ২৩ নম্বর গানের শেষ চার লাইনও নেই। এই গান আর লাইনগুলোর জায়গায় আছে প্রবোধচন্দ্র বাগচীর সংস্কৃত পুনর্গঠন, গানগুলোর তিব্বতি অনুবাদ থেকে করা। এর সঙ্গে আছে ড. নির্মল দাশের “চর্যাগীতি পরিক্রমা” বই পুরোটা: কলামের মেনুতে পুথি দেখে তাঁর নিজের পাঠ; ব্যাখ্যার মেনুতে তাঁর বাচ্যার্থ আর গূঢ়ার্থ ব্যাখ্যা, হারানো অংশে বাগচীর পুনর্গঠনের বাচ্যার্থসহ; আর তাঁর পাঠান্তর আর পাঠবিচার ও শাব্দিক টীকা, যা তাঁর পাঠ দেখালে নিচে আসে। তাঁর পাঠে ওপরে ছোট করে লেখা সংখ্যাগুলো পাঠান্তরের নম্বর। অতীন্দ্র মজুমদারের “চর্যাপদ” বইও আছে একইভাবে: কলামের মেনুতে তাঁর পাঠ আর আধুনিক বাংলায় রূপান্তর (লাইন ধরে ভাগ করা), ব্যাখ্যার মেনুতে রূপকার্থ, তাঁর পাঠ দেখালে পাঠান্তর আর শব্দার্থ ও টীকা। গানের পাশে অনুবাদ জ্যোতির্ময় নন্দীর (লাইন ধরে, ছন্দে); যেসব লাইন তিনি অনুবাদ করেননি (১৭, ১৮, ২৩, ৫০-এর একটি জোড়, আর হারানো ২৪, ২৫, ৪৮), সেখানে তাঁর ধরনে সাইটের সম্পাদকের অনুবাদ, প্রতিটিতে সেটা বলা আছে; কলামের মেনুতে সুব্রত অগাস্টিন গোমেজের ছন্দে অনুবাদও আছে, সব গানের; আর গানগুলোর তিব্বতি অনুবাদ, দের্গে তেঙ্গ্যুরে মুনিদত্তের টীকার অনুবাদে যেমন আছে (হারানো ২৪, ২৫, ৪৮ নম্বরসহ, ৩৬ নম্বর বাদে), তিব্বতি লিপিতে আর বাংলা লিপিতে। রেফারেন্স এভাবে: চর্যা ১.২।",
        en: "The earliest writing in the Bengali language: the songs of the Buddhist Sahajiyā siddhas, each to a rāga and signed by its poet in its last couplet, speaking of their practice in figures (a boat, a Śabara girl, a Ḍombī, a mouse). Haraprasad Shastri found the manuscript in the Nepalese royal library in 1907, forty-six and a half songs with Munidatta's Sanskrit commentary, and published them in 1916 in Hajar Bacharer Puran Bangala Bhasay Bauddhagan o Doha. The text is Bengali Wikisource's transcription of that book's second printing (1951): a page to each song, a row to each couplet, in Taraprasanna Bhattacharya's revised reading, with the 1916 edition's reading of the manuscript in the columns' menu. After the song, set apart in a box, the Bengali explanation; a menu above the text shows Munidatta's Sanskrit commentary or another's explanation instead, or none. Footnotes come with the text they annotate, when it's shown: those on the explanation with it, those on the manuscript with the commentary or the 1916 reading. Song 24 is lost with four leaves of the manuscript; the Tibetan translation of the songs gives it to Kāhnupāda. Of 25 (Tantrīpāda's) and 48 (Kukkurīpāda's) only the commentary survives, which names their poets, and 23 lacks its last four lines. In their place is Prabodh Chandra Bagchi's Sanskrit reconstruction from the Tibetan translation. With it, the whole of Nirmal Das's Caryāgīti Parikramā: his own reading of the manuscript in the columns' menu; his literal and inner meaning in the commentary menu, with the meaning of Bagchi's reconstruction for the lost parts; and, when his reading is shown, his variants and notes on the readings. The raised numbers in his reading are his variants'. Atindra Majumdar's Caryāpada is here the same way: his reading and his modern Bengali rendering (divided by the lines) in the columns' menu, his figurative meaning in the commentary menu, his variants and glosses with his reading. Beside the songs, Jyotirmoy Nandy's line-by-line verse translation into modern Bengali; where he has none (17, 18, 23, a couplet of 50, and the lost 24, 25 and 48), the site editor's, in his manner, each place noted; and in the columns' menu Subrata Augustine Gomes's verse translation of every song, and the songs' Tibetan translation as the Derge Tengyur's translation of Munidatta's commentary has them (the lost 24, 25 and 48 too, all but 36), in Tibetan script and in Bengali. Cited as Caryā 1.2.",
      },
      segmentName: { bn: "পদ", en: "Couplet" },
      versions: [
        version("cp", "bn-x-old", { bn: "চর্যা (সংশোধিত পাঠ, ১৯৫১)", en: "Caryā (revised reading, 1951)" }, { bn: `${EDITION.bn}; পরিশিষ্টে তারাপ্রসন্ন ভট্টাচার্যের সংশোধিত পাঠ`, en: `${EDITION.en}; Taraprasanna Bhattacharya's revised reading, in its appendix` }, {
          original: true,
          // 23's last lines, lost with the manuscript's leaves, in the Sanskrit reconstruction.
          standIn: { id: "sa-bagchi", note: { bn: "পুথিতে নেই: প্রবোধচন্দ্র বাগচীর সংস্কৃত পুনর্গঠন, তিব্বতি অনুবাদ থেকে", en: "Not in the manuscript: Prabodh Chandra Bagchi's Sanskrit reconstruction, from the Tibetan" } },
        }),
        version("cp-1916", "bn-x-old", { bn: "চর্যা (পুথির পাঠ, ১৯১৬)", en: "Caryā (the manuscript's reading, 1916)" }, { bn: `${EDITION.bn}; শাস্ত্রীর প্রথম সংস্করণের (১৯১৬) পুথির পাঠ`, en: `${EDITION.en}; Shastri's reading of the manuscript, as in the first edition (1916)` }, { original: true, hidden: true }),
        version("sa-bagchi", "sa", { bn: "সংস্কৃত পুনর্গঠন (প্রবোধচন্দ্র বাগচী)", en: "Sanskrit reconstruction (Prabodh Chandra Bagchi)" }, PARIKRAMA.reconstruction, { original: true, hidden: true, ...PARIKRAMA.own }),
        version("cp-das", "bn-x-old", { bn: "চর্যা (নির্মল দাশের পাঠ)", en: "Caryā (Nirmal Das's reading)" }, PARIKRAMA.reading, { original: true, hidden: true, ...PARIKRAMA.own }),
        version("cp-atindra", "bn-x-old", { bn: "চর্যা (অতীন্দ্র মজুমদারের পাঠ)", en: "Caryā (Atindra Majumdar's reading)" }, MAJUMDAR.reading, { original: true, hidden: true, ...MAJUMDAR.own }),
        version("bn-nandy", "bn", { bn: "আধুনিক বাংলায় (জ্যোতির্ময় নন্দী)", en: "Modern Bengali (Jyotirmoy Nandy)" }, TRANSLATIONS.nandy, {
          ...TRANSLATIONS.nandyOwn,
          standIn: { id: "bn-editor", always: true, note: { bn: "জ্যোতির্ময় নন্দী এই লাইনগুলো অনুবাদ করেননি; এই অনুবাদ সাইটের সম্পাদকের", en: "Not translated by Jyotirmoy Nandy: the site editor's translation" } },
        }),
        version("bn-gomes", "bn", { bn: "আধুনিক বাংলায় (সুব্রত অগাস্টিন গোমেজ)", en: "Modern Bengali (Subrata Augustine Gomes)" }, TRANSLATIONS.gomes, { hidden: true, ...TRANSLATIONS.gomesOwn }),
        version("bn-atindra", "bn", { bn: "আধুনিক বাংলায় (অতীন্দ্র মজুমদার)", en: "Modern Bengali (Atindra Majumdar)" }, MAJUMDAR.rendering, { hidden: true, ...MAJUMDAR.own }),
        version("bo", "bo", { bn: "তিব্বতি অনুবাদ (দের্গে তেঙ্গ্যুর)", en: "Tibetan translation (Derge Tengyur)" }, TRANSLATIONS.tibetan, { script: "Tibt", hidden: true, ...TRANSLATIONS.tibetanOwn }),
        version("bn-editor", "bn", { bn: "আধুনিক বাংলায় (সম্পাদকের অনুবাদ)", en: "Modern Bengali (the editor's translation)" }, TRANSLATIONS.editor, { hidden: true, ...TRANSLATIONS.editorOwn }),
        version("bn", "bn", { bn: "বাংলা ব্যাখ্যা", en: "Bengali explanation" }, { bn: `${EDITION.bn}; তারাপ্রসন্ন ভট্টাচার্যের ব্যাখ্যা (বন্ধনীতে টীকা অনুসারে ব্যাখ্যা, তৃতীয় বন্ধনীতে যোগ করা শব্দ)`, en: `${EDITION.en}; Taraprasanna Bhattacharya's explanation (in round brackets what the commentary takes a word to mean, in square brackets words supplied)` }, { comments: "commentary" }),
        version("sa-tika", "sa", { bn: "সংস্কৃত টীকা (মুনিদত্ত)", en: "Sanskrit commentary (Munidatta)" }, { bn: `${EDITION.bn}; পুথির পাঠে মুনিদত্তের টীকা, বাংলা লিপিতে`, en: `${EDITION.en}; Munidatta's commentary as the manuscript has it, in Bengali script` }, { hidden: true, comments: "commentary" }),
        version("das", "bn", { bn: "বাচ্যার্থ ও গূঢ়ার্থ (নির্মল দাশ)", en: "Meaning and inner meaning (Nirmal Das)" }, PARIKRAMA.meaning, { comments: "commentary", ...PARIKRAMA.own }),
        version("atindra", "bn", { bn: "রূপকার্থ (অতীন্দ্র মজুমদার)", en: "Figurative meaning (Atindra Majumdar)" }, MAJUMDAR.meaning, { comments: "commentary", ...MAJUMDAR.own }),
        version("notes", "bn", { bn: "পাদটীকা (পুথি আর টীকা নিয়ে)", en: "Footnotes (on the manuscript and commentary)" }, { bn: `${EDITION.bn}; সম্পাদকের পাদটীকা, পুথির পাঠ আর মুনিদত্তের টীকা নিয়ে; নম্বরগুলো টীকায় আর ১৯১৬ সালের পাঠে`, en: `${EDITION.en}; the editors' footnotes on the manuscript's readings and Munidatta's commentary; marked in the commentary and the 1916 reading` }, { comments: "notes", annotates: ["sa-tika", "cp-1916"] }),
        version("notes-bn", "bn", { bn: "পাদটীকা (ব্যাখ্যা নিয়ে)", en: "Footnotes (on the explanation)" }, { bn: `${EDITION.bn}; সংশোধিত পাঠ আর তার বাংলা ব্যাখ্যার পাদটীকা (ব্যাখ্যা ১…); নম্বরগুলো ব্যাখ্যায় আর সংশোধিত পাঠে`, en: `${EDITION.en}; the footnotes to the revised reading and its Bengali explanation (ব্যাখ্যা 1…); marked in the explanation and the revised reading` }, { comments: "notes", annotates: ["bn", "cp"] }),
        version("das-notes", "bn", { bn: "পাঠান্তর ও পাঠবিচার (নির্মল দাশ)", en: "Variants and notes on the readings (Nirmal Das)" }, PARIKRAMA.apparatus, { comments: "notes", annotates: ["cp-das"], ...PARIKRAMA.own }),
        version("atindra-notes", "bn", { bn: "পাঠান্তর ও শব্দার্থ (অতীন্দ্র মজুমদার)", en: "Variants and glosses (Atindra Majumdar)" }, MAJUMDAR.apparatus, { comments: "notes", annotates: ["cp-atindra"], ...MAJUMDAR.own }),
      ],
      sections: [
        {
          id: "songs",
          title: { bn: "চর্যা", en: "Songs" },
          list: true,
          chapters: chapters.map((chapter) => {
            const n = Number(chapter.ref[0]);
            const poet = songs.find((song) => song.number === n)?.poet || LOST_POETS[n] || "";
            return { ref: chapter.ref, label: { bn: poet, en: latin(poet) }, number: n, segments: chapter.segments.length };
          }),
        },
      ],
    },
    chapters
  );
}

if (want("caryapada") && fs.existsSync(CARYAPADA)) buildCaryapada();

/**
 * The Avesta, on a shelf of its own, each of its books a work: the Yasna (its Gāθās and Yasna Haptaŋhāiti marked
 * as texts within it), the Visperad, the Vīdēvdād, the Yašts, the Khorda Avesta, and the smaller texts and
 * fragments. Read by scripts/avesta.mts. Each row is one of Geldner's verses (Y 28.1), his text the base, as TITUS
 * gives it complete: Cantera's newer corpus (CAB) leaves repetitions out, and so lacks a quarter of the Yasna and of
 * the Yašts and most of the Khorda Avesta. Shown first, the Avestan script, made from Geldner's transcription letter
 * by letter (src/lib/shastra/avestan.ts); beside it the transcription and the English; in the columns' menus, CAB's
 * text, in transcription and in the script, for the verses it has. The English is the Sacred Books of the East's
 * (Mills, Darmesteter) and others' as avesta.org gives them, by their verse numbers, which are Geldner's but where a
 * translator numbers otherwise (Yašt 4, Vīdēvdād 7; placeEnglish finds where); verses it has none for are without.
 */
const AVESTA = path.join(ROOT, "assets", "books", "Avesta");
// The Avesta has no name in Avestan: its name is Middle Persian abestāg, in Book Pahlavi ʾpstʾk, here in Unicode's
// Inscriptional Pahlavi letters, as Book Pahlavi has none of its own.
const AVESTA_SHELF: ShastraShelf = {
  id: "avesta",
  title: { bn: "আবেস্তা", en: "The Avesta" },
  order: 4,
  original: { text: "𐭠𐭯𐭮𐭲𐭠𐭪", lang: "pal", script: "Phli" },
};
const AVESTA_SLUGS = ["avesta-yasna", "avesta-visperad", "avesta-videvdad", "avesta-yashts", "avesta-khorda", "avesta-fragments"];

function buildAvesta() {
  const titus = readGeldner(path.join(AVESTA, "TITUS", "texte", "etcs", "iran", "airan", "avesta"));
  const cab = readCab(path.join(AVESTA, "CAB", "Linguistic", "CABLinguisticCorpus.xml"));
  // avesta.org's pages are in UTF-8 or Windows-1252, whichever reads.
  const page = (file: string) => {
    const bytes = fs.readFileSync(path.join(AVESTA, "Avesta.org", file));
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("windows-1252").decode(bytes);
    }
  };
  const english = (file: string, chapter: RegExp | null, options?: Parameters<typeof readEnglish>[2]) => readEnglish(page(file), chapter, options);
  const single = (file: string, options?: Parameters<typeof readEnglish>[2]) => english(file, null, options).get("") ?? new Map<string, string>();
  const angles = (text: string) => text.replace(/</g, "⟨").replace(/>/g, "⟩");
  const geldnerLicense = { bn: "TITUS: গেল্ডনারের সংস্করণ (১৮৮৬–৯৬), ইয়োস্ট গিপের্ট ও অন্যদের ইলেকট্রনিক পাঠ", en: "TITUS: Geldner's edition (1886–96), electronic text by Jost Gippert and others" };
  const cabLicense = { bn: "CAB, আলবের্তো কান্তেরা: CC BY-NC-SA 4.0", en: "CAB, Alberto Cantera: CC BY-NC-SA 4.0" };
  const versions = (englishEdition: Bilingual, englishLabel: Bilingual = { bn: "ইংরেজি", en: "English" }): ShastraVersion[] => [
    {
      id: "avst",
      lang: "ae",
      script: "Avst",
      direction: "rtl",
      label: { bn: "আবেস্তা হরফ", en: "Avestan script" },
      edition: { bn: "গেল্ডনারের পাঠ, তাঁর প্রতিলিপি থেকে অক্ষর ধরে আবেস্তা হরফে", en: "Geldner's text, from his transcription into the Avestan script letter by letter" },
      source: "https://titus.fkidg1.uni-frankfurt.de/texte/etcs/iran/airan/avesta/avest.htm",
      license: geldnerLicense,
      original: true,
    },
    {
      id: "ae",
      lang: "ae",
      script: "Latn",
      direction: "ltr",
      label: { bn: "আবেস্তীয়, প্রতিলিপি", en: "Avestan, transcribed" },
      edition: { bn: "কার্ল ফ্রিডরিখ গেল্ডনারের সংস্করণ (১৮৮৬–৯৬), TITUS-এর পাঠে, গেল্ডনারের যতিচিহ্নসহ", en: "Karl Friedrich Geldner's edition (1886–96), as TITUS gives it, with Geldner's punctuation" },
      source: "https://titus.fkidg1.uni-frankfurt.de/texte/etcs/iran/airan/avesta/avest.htm",
      license: geldnerLicense,
      original: true,
    },
    {
      id: "cab-avst",
      lang: "ae",
      script: "Avst",
      direction: "rtl",
      label: { bn: "আবেস্তা হরফ (CAB)", en: "Avestan script (CAB)" },
      edition: { bn: "কান্তেরার করপুস আভেস্তিকুম বেরোলিনেনসের পাঠ, অক্ষর ধরে আবেস্তা হরফে; বারবার ফিরে আসা শ্লোকগুলো বাদ", en: "Cantera's Corpus Avesticum Berolinense, letter by letter into the Avestan script; without the repeated verses" },
      source: "https://cab.geschkult.fu-berlin.de/",
      license: cabLicense,
      original: true,
      hidden: true,
    },
    {
      id: "cab",
      lang: "ae",
      script: "Latn",
      direction: "ltr",
      label: { bn: "আবেস্তীয়, প্রতিলিপি (CAB)", en: "Avestan, transcribed (CAB)" },
      edition: { bn: "আলবের্তো কান্তেরার করপুস আভেস্তিকুম বেরোলিনেনসে (ভাষাতাত্ত্বিক করপাস); বারবার ফিরে আসা শ্লোকগুলো বাদ", en: "Alberto Cantera's Corpus Avesticum Berolinense (the linguistic corpus); without the repeated verses" },
      source: "https://cab.geschkult.fu-berlin.de/",
      license: cabLicense,
      original: true,
      hidden: true,
    },
    {
      id: "en",
      lang: "en",
      script: "Latn",
      direction: "ltr",
      label: englishLabel,
      edition: englishEdition,
      source: "https://www.avesta.org/",
      license: { bn: "avesta.org-এর পাঠ; মূল অনুবাদ পাবলিক ডোমেইনে", en: "avesta.org's text; the translations themselves in the public domain" },
    },
  ];
  // CAB's book codes, where they differ from TITUS's.
  const CAB_BOOK: Record<string, string> = { Vd: "V" };

  /** A chapter of Geldner's: a row to each verse with text, its English by number, moved where the numbering differs. */
  const chapterOf = (
    source: GeldnerChapter,
    ref: string[],
    label: Bilingual,
    section: Bilingual,
    cite: string,
    en: Map<string, string> = new Map(),
    extra: Partial<ShastraChapter> = {}
  ): ShastraChapter => {
    const verses = source.verses.filter((verse) => verse.lines.length);
    const englishOf = placeEnglish(verses, en).texts;
    const segments: ShastraSegment[] = verses.map((verse) => {
      const cabText = cab.get(`${CAB_BOOK[source.book] ?? source.book} ${source.chapter}.${verse.paragraph}`);
      return {
        avst: verse.lines.map(avestanScript).join("<br>"),
        ae: angles(verse.lines.join("\n")).replace(/\n/g, "<br>"),
        ...(cabText ? { "cab-avst": cabText.split("<br>").map(avestanScript).join("<br>"), cab: angles(cabText.replace(/<br>/g, "\n")).replace(/\n/g, "<br>") } : {}),
        ...(englishOf.get(verse.paragraph) ? { en: englishOf.get(verse.paragraph)! } : {}),
      };
    });
    return { ref, label, section, cite, segments, numbers: verses.map((verse) => verse.paragraph), kinds: verses.map(() => "verse" as const), ...extra };
  };
  const book = (code: string) => {
    const chapters = titus.get(code);
    if (!chapters?.length) throw new Error(`Avesta: TITUS has no ${code}`);
    return chapters;
  };
  const byNumber = (code: string, chapter: string) => book(code).find((each) => each.chapter === chapter)!;
  const listOf = (id: string, title: Bilingual, chapters: ShastraChapter[], list = false): ShastraSection => ({
    id,
    title,
    ...(list ? { list: true } : {}),
    chapters: chapters.map((chapter) => {
      const number = Number(chapter.ref.at(-1));
      return { ref: chapter.ref, label: chapter.label, ...(Number.isInteger(number) ? { number } : {}), segments: chapter.segments.length, ...(chapter.within ? { within: chapter.within } : {}) };
    }),
  });
  const work = (slug: string, meta: Omit<ShastraWork, "slug" | "versions" | "sections" | "segmentName" | "shelf">, edition: Bilingual, sections: ShastraSection[], chapters: ShastraChapter[], label?: Bilingual) =>
    writeWork({ slug, ...meta, segmentName: { bn: "শ্লোক", en: "Verse" }, versions: versions(edition, label), sections, shelf: [AVESTA_SHELF] }, chapters);

  // The Yasna: its 73 chapters (hā, 0–72), with Mills's English; the Gāθās and the Yasna Haptaŋhāiti within it.
  if (want("avesta-yasna")) {
    const INNER: Array<[id: string, bn: string, en: string, from: number, to: number, aboutBn: string, aboutEn: string]> = [
      ["ahunavaiti", "আহুনবৈতী গাথা", "Ahunavaitī Gāθā", 28, 34, "পাঁচ গাথার প্রথমটি, সাত হায়: জরথুশ্ত্রের নিজের রচনা বলে মানা গাথাগুলো প্রাচীন আবেস্তীয় ভাষায়, আহুন বৈর্য প্রার্থনার ছন্দে।", "The first of the five Gāθās, in seven hās: the hymns held to be Zarathuštra's own, in Old Avestan, in the metre of the Ahuna Vairiia."],
      ["haptanghaiti", "যস্ন হপ্তংহাইতি", "Yasna Haptaŋhāiti", 35, 41, "সাত হায়ের প্রার্থনা, গাথাগুলোর মতোই প্রাচীন আবেস্তীয়তে, তবে গদ্যে।", "The worship of the seven chapters, in Old Avestan like the Gāθās, but in prose."],
      ["ushtavaiti", "উশ্তবৈতী গাথা", "Uštavaitī Gāθā", 43, 46, "দ্বিতীয় গাথা, চার হায়।", "The second Gāθā, in four hās."],
      ["spentamainyu", "স্পেন্তা-মৈন্যু গাথা", "Spəṇtā.mainyū Gāθā", 47, 50, "তৃতীয় গাথা, চার হায়।", "The third Gāθā, in four hās."],
      ["vohukhshathra", "বোহু-ক্ষথ্রা গাথা", "Vohu.xšaϑrā Gāθā", 51, 51, "চতুর্থ গাথা, এক হা।", "The fourth Gāθā, in one hā."],
      ["vahishtoishti", "বহিশ্তোইশ্তি গাথা", "Vahištōišti Gāθā", 53, 53, "পঞ্চম গাথা, এক হা।", "The fifth Gāθā, in one hā."],
    ];
    const en = english("yasna/yasna.htm", /<H2 id=y(\d+)>/i);
    const chapters = book("Y").map((source) => {
      const n = Number(source.chapter);
      const inner = INNER.find(([, , , from, to]) => n >= from && n <= to);
      return chapterOf(source, [source.chapter], { bn: `হা ${bnDigits(n)}`, en: `Yasna ${n}` }, { bn: "যস্ন", en: "Yasna" }, `Y ${n}`, en.get(source.chapter), inner ? { within: { id: inner[0], title: { bn: inner[1], en: inner[2] }, number: n - inner[3] + 1 } } : {});
    });
    work(
      "avesta-yasna",
      {
        title: { bn: "যস্ন", en: "The Yasna" },
        originalTitles: [{ text: avestanScript("yasna"), lang: "ae", script: "Avst", label: { bn: "আবেস্তীয়", en: "Avestan" } }],
        author: { bn: "ঐতিহ্য অনুসারে জরথুশ্ত্র (গাথা) ও তাঁর অনুসারীরা", en: "Zarathuštra by tradition (the Gāθās), and his followers" },
        date: { bn: "গাথা আনুমানিক খ্রিস্টপূর্ব ১২০০ থেকে ১০০০; বাকিটা পরের নবীন আবেস্তীয় যুগের", en: "The Gāθās ca. 1200–1000 BCE; the rest of the later Young Avestan period" },
        period: -1100,
        about: {
          bn: "জরথুশ্ত্রীয় উপাসনার প্রধান বই, যজ্ঞের সময় পড়া হয়, ৭২টা অধ্যায়ে (হা)। এতে আছে হোম আর আগুনের স্তব, আহুরা মাজদা আর আমেশা স্পেন্তাদের ডাকা, আর এর মাঝখানে জরথুশ্ত্রের নিজের লেখা পাঁচটা গাথা আর যস্ন হপ্তংহাইতি, আবেস্তীয় ভাষার সবচেয়ে পুরোনো রূপে। পাঠ কার্ল ফ্রিডরিখ গেল্ডনারের সংস্করণ থেকে (TITUS), আবেস্তা হরফে আর প্রতিলিপিতে, পাশে এল. এইচ. মিলসের ইংরেজি (সেক্রেড বুকস অব দি ইস্ট)। কলামের মেনুতে আলবের্তো কান্তেরার নতুন পাঠও আছে (CAB)। প্রতিটা হা এক পাতায়। রেফারেন্স গেল্ডনারের নম্বরে: Y ২৮.১।",
          en: "The chief book of Zoroastrian worship, the 72 chapters (hā) recited at the sacrifice: praise of Haoma and of the Fire, invocations of Ahura Mazdā and the Aməṣ̌a Spəṇtas, and at its heart Zarathuštra's own five Gāθās and the Yasna Haptaŋhāiti, in Old Avestan. The text is Karl Friedrich Geldner's edition (from TITUS), in the Avestan script and in transcription, beside L. H. Mills's English (Sacred Books of the East); the columns' menus offer Alberto Cantera's newer text (CAB). Each hā is a page, cited by Geldner's numbers (Y 28.1).",
        },
        inner: INNER.map(([id, bn, en, from, to, aboutBn, aboutEn]) => ({ id, title: { bn, en }, about: { bn: aboutBn, en: aboutEn }, from: [String(from)], to: [String(to)] })),
        shelfTitle: { bn: "যস্ন", en: "Yasna" },
      },
      { bn: "এল. এইচ. মিলসের অনুবাদ (সেক্রেড বুকস অব দি ইস্ট, খণ্ড ৩১), avesta.org-এর পাঠে; হা ০ ধল্লার অনুবাদে", en: "L. H. Mills's translation (Sacred Books of the East, vol. 31), as avesta.org gives it; Yasna 0 in Dhalla's" },
      [listOf("yasna", { bn: "হা", en: "Chapters" }, chapters)],
      chapters,
      { bn: "ইংরেজি (মিলস)", en: "English (Mills)" }
    );
  }

  // The Visperad: 24 chapters (karde), with Mills's English.
  if (want("avesta-visperad")) {
    const en = english("visperad/vrsbe.htm", /<H3 id=chap(\d+)>/i);
    const chapters = book("Vr").map((source) => chapterOf(source, [source.chapter], { bn: `কর্দে ${bnDigits(source.chapter)}`, en: `Karde ${source.chapter}` }, { bn: "ভিস্পেরদ", en: "Visperad" }, `Vr ${source.chapter}`, en.get(source.chapter)));
    work(
      "avesta-visperad",
      {
        title: { bn: "ভিস্পেরদ", en: "The Visperad" },
        originalTitles: [{ text: avestanScript("vīspe. ratauuō."), lang: "ae", script: "Avst", label: { bn: "আবেস্তীয়", en: "Avestan" } }],
        author: { bn: "নবীন আবেস্তীয় যুগের পুরোহিতেরা", en: "Priests of the Young Avestan period" },
        date: { bn: "নবীন আবেস্তীয় যুগ, আনুমানিক খ্রিস্টপূর্ব প্রথম সহস্রাব্দের মাঝামাঝি", en: "The Young Avestan period, ca. the middle of the first millennium BCE" },
        period: -800,
        about: {
          bn: "যস্নের সঙ্গে জুড়ে পড়া একটা অংশ, বড় উৎসবের (গাহাম্বার) দিনে পড়া হয়। এতে “সব প্রভুকে” (বীস্পে রতবো) ডাকা হয়, নামও সেখান থেকে। পাঠ গেল্ডনারের সংস্করণ থেকে (TITUS), আবেস্তা হরফে আর প্রতিলিপিতে, পাশে মিলসের ইংরেজি। কলামের মেনুতে কান্তেরার পাঠও আছে (CAB)। প্রতিটা অধ্যায় (কর্দে) এক পাতায়। রেফারেন্স এভাবে: Vr ১.১।",
          en: "Additions to the Yasna, recited with it at the great feasts (gāhāmbār): invocations of “all the lords” (vīspe ratauuō), whence its name. The text is Geldner's edition (from TITUS), in the Avestan script and in transcription, beside Mills's English; the columns' menus offer Cantera's text (CAB). Each chapter (karde) is a page, cited as Vr 1.1.",
        },
        shelfTitle: { bn: "ভিস্পেরদ", en: "Visperad" },
      },
      { bn: "এল. এইচ. মিলসের অনুবাদ (সেক্রেড বুকস অব দি ইস্ট, খণ্ড ৩১), avesta.org-এর পাঠে", en: "L. H. Mills's translation (Sacred Books of the East, vol. 31), as avesta.org gives it" },
      [listOf("visperad", { bn: "কর্দে", en: "Chapters" }, chapters)],
      chapters,
      { bn: "ইংরেজি (মিলস)", en: "English (Mills)" }
    );
  }

  // The Vīdēvdād: 22 fargards, with Darmesteter's English.
  if (want("avesta-videvdad")) {
    const chapters = book("Vd").map((source) => {
      const en = english(`vendidad/vd${source.chapter}sbe.htm`, /<H3>\s*FARGARD\s+(\d+)/i).get(source.chapter);
      return chapterOf(source, [source.chapter], { bn: `ফরগর্দ ${bnDigits(source.chapter)}`, en: `Fargard ${source.chapter}` }, { bn: "ভীদেবদাদ", en: "Vīdēvdād" }, `Vd ${source.chapter}`, en);
    });
    work(
      "avesta-videvdad",
      {
        title: { bn: "ভীদেবদাদ", en: "The Vīdēvdād" },
        // Its name in the Avesta: the law against the daēuuas, as the Yasna's litany worships it and the Vīdēvdād
        // names itself (Y 6.12, Y 71.5; Vd 5.22 aētəm dātəm yim vīdōiiūm); Middle Persian jud-dēw-dād comes from it.
        originalTitles: [{ text: avestanScript("dātəm. vīdōiiūm."), lang: "ae", script: "Avst", label: { bn: "আবেস্তীয়", en: "Avestan" } }],
        author: { bn: "নবীন আবেস্তীয় যুগের পুরোহিতেরা", en: "Priests of the Young Avestan period" },
        date: { bn: "আনুমানিক খ্রিস্টপূর্ব প্রথম সহস্রাব্দের দ্বিতীয়ার্ধ", en: "Ca. the second half of the first millennium BCE" },
        period: -600,
        about: {
          bn: "“দেবদের বিরুদ্ধে বিধান”। আহুরা মাজদা আর জরথুশ্ত্রের প্রশ্নোত্তরের রূপে লেখা: শুদ্ধি আর অশুচি, মৃতদেহ, প্রায়শ্চিত্ত আর আইনের নিয়ম। সঙ্গে আছে সৃষ্টির ষোলোটা দেশের কথা আর য়িমার বর (আশ্রয়) বানানোর কাহিনি। সব মিলিয়ে বাইশটা অধ্যায় (ফরগর্দ)। পাঠ গেল্ডনারের সংস্করণ থেকে (TITUS), আবেস্তা হরফে আর প্রতিলিপিতে, পাশে জেমস দারমেস্তেতেরের ইংরেজি (সেক্রেড বুকস অব দি ইস্ট)। কলামের মেনুতে কান্তেরার পাঠও আছে (CAB)। প্রতিটা ফরগর্দ এক পাতায়। রেফারেন্স এভাবে: Vd ১.১।",
          en: "“The law against the daēuuas”: laws of purity and impurity, of the dead, of atonement and of justice, as questions of Zarathuštra and answers of Ahura Mazdā, with the sixteen lands of the creation and the story of Yima's enclosure, in twenty-two fargards (chapters). The text is Geldner's edition (from TITUS), in the Avestan script and in transcription, beside James Darmesteter's English (Sacred Books of the East); the columns' menus offer Cantera's text (CAB). Each fargard is a page, cited as Vd 1.1.",
        },
        shelfTitle: { bn: "ভীদেবদাদ", en: "Vīdēvdād" },
      },
      { bn: "জেমস দারমেস্তেতেরের অনুবাদ (সেক্রেড বুকস অব দি ইস্ট, খণ্ড ৪), avesta.org-এর পাঠে", en: "James Darmesteter's translation (Sacred Books of the East, vol. 4), as avesta.org gives it" },
      [listOf("videvdad", { bn: "ফরগর্দ", en: "Fargards" }, chapters)],
      chapters,
      { bn: "ইংরেজি (দারমেস্তেতের)", en: "English (Darmesteter)" }
    );
  }

  // The Yašts: 21 hymns, each by its name, with Darmesteter's English (Yašt 20, the Hōm Yašt, is Y 9–11; it has none).
  if (want("avesta-yashts")) {
    const NAMES: Array<[bn: string, en: string]> = [
      ["হোরমজদ যশ্ত", "Hōrmazd Yašt"], ["হফ্ত আমশাস্পন্দ যশ্ত", "Haft Amahraspand Yašt"], ["অর্দবহিশ্ত যশ্ত", "Ardwahišt Yašt"], ["হোরদাদ যশ্ত", "Hordād Yašt"],
      ["আবান যশ্ত", "Ābān Yašt"], ["খোরশেদ যশ্ত", "Xwaršēd Yašt"], ["মাহ যশ্ত", "Māh Yašt"], ["তিশ্তর যশ্ত", "Tištar Yašt"], ["দ্রুবাস্প যশ্ত", "Druwāsp Yašt"],
      ["মিহর যশ্ত", "Mihr Yašt"], ["স্রোশ যশ্ত হাদোখ্ত", "Srōš Yašt Hādōxt"], ["রশ্ন যশ্ত", "Rašn Yašt"], ["ফ্রবর্দিন যশ্ত", "Frawardīn Yašt"], ["বহরাম যশ্ত", "Wahrām Yašt"],
      ["রাম যশ্ত", "Rām Yašt"], ["দেন যশ্ত", "Dēn Yašt"], ["অর্দ যশ্ত", "Ard Yašt"], ["আশ্তাদ যশ্ত", "Aštād Yašt"], ["জমিয়াদ যশ্ত", "Zamyād Yašt"],
      ["হোম যশ্ত", "Hōm Yašt"], ["বনন্দ যশ্ত", "Wanand Yašt"],
    ];
    const chapters = book("Yt").map((source) => {
      const n = Number(source.chapter);
      const file = `ka/yt${n}sbe.htm`;
      const en = fs.existsSync(path.join(AVESTA, "Avesta.org", file)) ? single(file) : undefined;
      const [bn, name] = NAMES[n - 1];
      return chapterOf(source, [source.chapter], { bn, en: name }, { bn: "যশ্ত", en: "Yašts" }, `Yt ${n}`, en);
    });
    work(
      "avesta-yashts",
      {
        title: { bn: "যশ্ত", en: "The Yašts" },
        // No Avestan name for the collection: the word its name comes from, yešti- "worship" (Y 2.1 āiiese yešti).
        originalTitles: [{ text: avestanScript("yešti."), lang: "ae", script: "Avst", label: { bn: "আবেস্তীয়, যে শব্দ থেকে নাম", en: "Avestan, the word the name comes from" } }],
        author: { bn: "নবীন আবেস্তীয় যুগের কবি ও পুরোহিতেরা", en: "Poets and priests of the Young Avestan period" },
        date: { bn: "নবীন আবেস্তীয় যুগ, কিছু পুরাণকথা তার চেয়েও পুরোনো", en: "The Young Avestan period, some of the myths older still" },
        period: -800,
        about: {
          bn: "একুশটা স্তোত্র, প্রতিটা এক একজন দেবতার (যজত) উদ্দেশে: অরেদ্বী সূরা অনাহিতা, মিথ্র, তিশ্ত্রিয়, বেরেথ্রগ্ন, প্রয়াত পুণ্যবানদের আত্মা (ফ্রবশি) আর অন্যরা। এগুলোতে ইরানের প্রাচীন বীর আর রাজাদের কাহিনিও আছে। পাঠ গেল্ডনারের সংস্করণ থেকে (TITUS), আবেস্তা হরফে আর প্রতিলিপিতে, পাশে দারমেস্তেতেরের ইংরেজি (সেক্রেড বুকস অব দি ইস্ট)। বিশ নম্বর, হোম যশ্ত, আসলে যস্নের ৯ থেকে ১১ অধ্যায়, তাই তার আলাদা অনুবাদ নেই। কলামের মেনুতে কান্তেরার পাঠও আছে (CAB)। প্রতিটা যশ্ত এক পাতায়। রেফারেন্স এভাবে: Yt ১০.১।",
          en: "Twenty-one hymns, each to a divinity (yazata): Arəduuī Sūrā Anāhitā, Miϑra, Tištriia, Vərəϑraγna, the Frauuašis of the righteous dead and others, with the tales of Iran's ancient heroes and kings. The text is Geldner's edition (from TITUS), in the Avestan script and in transcription, beside Darmesteter's English (Sacred Books of the East; the twentieth, the Hōm Yašt, is Yasna 9–11, and has none of its own here); the columns' menus offer Cantera's text (CAB). Each Yašt is a page, cited as Yt 10.1.",
        },
        shelfTitle: { bn: "যশ্ত", en: "Yašts" },
      },
      { bn: "জেমস দারমেস্তেতেরের অনুবাদ (সেক্রেড বুকস অব দি ইস্ট, খণ্ড ২৩), avesta.org-এর পাঠে", en: "James Darmesteter's translation (Sacred Books of the East, vol. 23), as avesta.org gives it" },
      [listOf("yashts", { bn: "যশ্ত", en: "Yašts" }, chapters, true)],
      chapters,
      { bn: "ইংরেজি (দারমেস্তেতের)", en: "English (Darmesteter)" }
    );
  }

  // The Khorda Avesta: the Nyāyišns, Gāhs, Sīrōzas, Āfrīnagāns and short prayers.
  if (want("avesta-khorda")) {
    const ny = english("ka/niyayesh.htm", /<A NAME="ny(\d+)">/i, { besideAvestan: true });
    const gahs = english("ka/gahs.htm", /<H3 id=g(\d+)>/i, { besideAvestan: true });
    const GROUPS: Array<{ code: string; id: string; title: Bilingual; names: Array<[string, string]>; en: (chapter: string) => Map<string, string> | undefined }> = [
      { code: "Ny", id: "ny", title: { bn: "নিয়ায়িশ", en: "Nyāyišns" }, names: [["খোরশেদ নিয়ায়িশ", "Xwaršēd Nyāyišn"], ["মিহর নিয়ায়িশ", "Mihr Nyāyišn"], ["মাহ নিয়ায়িশ", "Māh Nyāyišn"], ["আবান নিয়ায়িশ", "Ābān Nyāyišn"], ["আতশ নিয়ায়িশ", "Ātaš Nyāyišn"]], en: (chapter) => ny.get(chapter) },
      { code: "G", id: "gah", title: { bn: "গাহ", en: "Gāhs" }, names: [["হাবন গাহ", "Hāwan Gāh"], ["রপিথ্বিন গাহ", "Rapiϑwin Gāh"], ["উজিরিন গাহ", "Uzayeirin Gāh"], ["অইবিস্রুথ্রিম গাহ", "Aiwisrūϑrim Gāh"], ["উশহিন গাহ", "Ušahin Gāh"]], en: (chapter) => gahs.get(chapter) },
      { code: "S", id: "siroza", title: { bn: "সীরোজা", en: "Sīrōzas" }, names: [["সীরোজা ১", "Sīrōza 1"], ["সীরোজা ২", "Sīrōza 2"]], en: (chapter) => single(`ka/s${chapter}sbe.htm`, { headingVerses: true }) },
      { code: "A", id: "afrinagan", title: { bn: "আফ্রিনগান", en: "Āfrīnagāns" }, names: [["আফ্রিনগান দহমান", "Āfrīnagān Dahmān"], ["আফ্রিনগান গাহাম্বার", "Āfrīnagān Gāhāmbār"], ["আফ্রিনগান গাথা", "Āfrīnagān Gāθā"], ["আফ্রিনগান রপিথ্বিন", "Āfrīnagān Rapiϑwin"]], en: (chapter) => single(`ka/a${chapter}sbe.htm`) },
    ];
    const chapters: ShastraChapter[] = [];
    const sections: ShastraSection[] = [];
    for (const group of GROUPS) {
      const built = book(group.code).map((source) => {
        const [bn, en] = group.names[Number(source.chapter) - 1];
        return chapterOf(source, [group.id, source.chapter], { bn, en }, group.title, `${group.code} ${source.chapter}`, group.en(source.chapter));
      });
      chapters.push(...built);
      sections.push(listOf(group.id, group.title, built, true));
    }
    const PRAYERS: Array<[code: string, ref: string, bn: string, en: string]> = [
      ["SrB", "srosh-baj", "স্রোশ বাজ", "Srōš Bāj"],
      ["Hb", "hoshbam", "হোশবাম", "Hōšbām"],
      ["NkB", "kusti", "নীরঙ্গ-ই কুস্তি বস্তন", "Nīrang ī kustīg bastan"],
    ];
    const prayers = PRAYERS.map(([code, ref, bn, en]) => chapterOf(book(code)[0], ["prayer", ref], { bn, en }, { bn: "প্রার্থনা", en: "Prayers" }, `${code} `));
    chapters.push(...prayers);
    sections.push(listOf("prayer", { bn: "প্রার্থনা", en: "Prayers" }, prayers, true));
    work(
      "avesta-khorda",
      {
        title: { bn: "খোর্দা আবেস্তা", en: "The Khorda Avesta" },
        originalTitles: [],
        author: { bn: "নানা যুগের পুরোহিতেরা, আবেস্তার নানা অংশ থেকে সংকলিত", en: "Priests of many ages, gathered from across the Avesta" },
        date: { bn: "পাঠ নবীন আবেস্তীয় যুগের; সংকলন সাসানীয় যুগে", en: "Its texts of the Young Avestan period; compiled in Sasanian times" },
        period: -500,
        about: {
          bn: "“ছোট আবেস্তা”, রোজকার প্রার্থনার বই। এতে আছে সূর্য, মিথ্র, চাঁদ, জল আর আগুনের স্তব (নিয়ায়িশ), দিনের পাঁচ ভাগের প্রার্থনা (গাহ), মাসের তিরিশ দিনের দেবতাদের প্রার্থনা (সীরোজা), আফ্রিনগান, আর স্রোশ বাজের মতো ছোট প্রার্থনা। পাঠ গেল্ডনারের সংস্করণ থেকে (TITUS), আবেস্তা হরফে আর প্রতিলিপিতে। পাশে ইংরেজি: গাহ আর সীরোজা দারমেস্তেতেরের, নিয়ায়িশ ধল্লার (১৯০৮), আফ্রিনগান avesta.org থেকে। কলামের মেনুতে কান্তেরার পাঠও আছে (CAB)। প্রতিটা প্রার্থনা এক পাতায়।",
          en: "“The little Avesta”, the book of daily prayer: the litanies (nyāyišn) to the Sun, Miϑra, the Moon, the Waters and the Fire, the Gāhs of the day's five watches, the Sīrōzas of the thirty days' divinities, the Āfrīnagāns and short prayers such as the Srōš Bāj. The text is Geldner's edition (from TITUS), in the Avestan script and in transcription, beside the English: Darmesteter's for the Gāhs and Sīrōzas, Dhalla's (1908) for the Nyāyišns, and avesta.org's for the Āfrīnagāns; the columns' menus offer Cantera's text (CAB). Each prayer is a page.",
        },
        shelfTitle: { bn: "খোর্দা আবেস্তা", en: "Khorda Avesta" },
      },
      { bn: "গাহ ও সীরোজা জেমস দারমেস্তেতেরের অনুবাদ (সেক্রেড বুকস অব দি ইস্ট, খণ্ড ২৩), নিয়ায়িশ এম. এন. ধল্লার (১৯০৮), আফ্রিনগান avesta.org-এর পাঠ", en: "The Gāhs and Sīrōzas in James Darmesteter's translation (Sacred Books of the East, vol. 23), the Nyāyišns in M. N. Dhalla's (1908), the Āfrīnagāns as avesta.org gives them" },
      sections,
      chapters
    );
  }

  // The smaller texts and fragments.
  if (want("avesta-fragments")) {
    const TEXTS: Array<{ code: string; id: string; title: Bilingual; en?: Map<string, Map<string, string>> | Map<string, string> }> = [
      { code: "H", id: "hadokht", title: { bn: "হাদোখ্ত নস্ক", en: "Hādōxt Nask" }, en: english("fragment/hsbe.htm", /<H3[^>]*>\s*\[(\d+)\]/i) },
      { code: "Vyt", id: "vishtasp", title: { bn: "বিশ্তাস্প যশ্ত", en: "Vištāsp Yašt" }, en: english("fragment/vytsbe.htm", /<H4[^>]*>\s*\[(\d+)\]/i) },
      { code: "Aog", id: "aogemadaeca", title: { bn: "আওগেমদএচা", en: "Aogəmadaēcā" }, en: single("fragment/aogsbe.htm") },
      { code: "AZ", id: "afrin-zardusht", title: { bn: "আফ্রিন-ই জরদুশ্ত", en: "Āfrīn ī Zardušt" }, en: single("fragment/azsbe.htm") },
      { code: "Vn_(FrK)", id: "vaetha-nask", title: { bn: "বএথ নস্ক", en: "Vaēθa Nask" }, en: single("fragment/vneng.htm") },
      { code: "FrW", id: "westergaard", title: { bn: "ভেস্টারগার্ডের খণ্ড", en: "Westergaard Fragments" } },
      { code: "N", id: "nerangestan", title: { bn: "নেরঙ্গেস্তান", en: "Nērangestān" } },
      { code: "P", id: "pursishniha", title: { bn: "পুরসিশনীহা", en: "Pursišnīhā" } },
    ];
    const chapters: ShastraChapter[] = [];
    const sections: ShastraSection[] = [];
    for (const text of TEXTS) {
      const sources = book(text.code);
      const built = sources.map((source) => {
        const one = sources.length === 1;
        const ref = one ? [text.id] : [text.id, source.chapter];
        const label = one ? text.title : { bn: `${text.title.bn} ${bnDigits(source.chapter)}`, en: `${text.title.en} ${source.chapter}` };
        const en = text.en instanceof Map && [...text.en.values()][0] instanceof Map ? (text.en as Map<string, Map<string, string>>).get(source.chapter) : (text.en as Map<string, string> | undefined);
        const abbreviation = text.code.replace(/_.*$/, "");
        return chapterOf(source, ref, label, text.title, one ? `${abbreviation} ` : `${abbreviation} ${source.chapter}`, en);
      });
      chapters.push(...built);
      sections.push(listOf(text.id, text.title, built, sources.length > 1));
    }
    work(
      "avesta-fragments",
      {
        title: { bn: "আবেস্তার ক্ষুদ্র গ্রন্থ ও খণ্ড", en: "Smaller Avestan Texts and Fragments" },
        originalTitles: [],
        author: { bn: "নবীন আবেস্তীয় যুগের পুরোহিতেরা", en: "Priests of the Young Avestan period" },
        date: { bn: "নবীন আবেস্তীয় যুগ; পাহলবি টীকার ভেতরে টিকে থাকা অংশগুলো পরের", en: "The Young Avestan period; the passages kept within Pahlavi commentaries, later" },
        period: -600,
        about: {
          bn: "হারিয়ে যাওয়া নস্কগুলোর (আবেস্তার বই) যেটুকু টিকে আছে, আর কয়েকটা ছোট লেখা: মৃত্যুর পর আত্মার যাত্রা নিয়ে হাদোখ্ত নস্ক, বিশ্তাস্প যশ্ত, মৃত্যু নিয়ে আওগেমদএচা, আফ্রিন-ই জরদুশ্ত, বএথ নস্ক, ভেস্টারগার্ডের জড়ো করা টুকরো, পুরোহিতদের নিয়মের বই নেরঙ্গেস্তান, আর প্রশ্নোত্তরের বই পুরসিশনীহা। শেষের দুটোর শুধু আবেস্তীয় অংশ আছে, পাহলবি টীকা বাদ। পাঠ গেল্ডনারের আর অন্যদের সংস্করণ থেকে, TITUS-এর পাঠে, আবেস্তা হরফে আর প্রতিলিপিতে। যেখানে পাওয়া গেছে, পাশে ইংরেজি: দারমেস্তেতেরের, আর বএথ নস্কের জামাস্পাসা ও হুমবাখের (১৯৬৯)।",
          en: "What survives of the lost nasks, and smaller texts: the Hādōxt Nask on the soul's journey after death, the Vištāsp Yašt, the Aogəmadaēcā on death, the Āfrīn ī Zardušt, the Vaēθa Nask, the fragments Westergaard gathered, and the priestly law of the Nērangestān and the questions and answers of the Pursišnīhā (their Avestan only, without the Pahlavi commentary). The text is Geldner's edition and others, as TITUS gives them, in the Avestan script and in transcription, beside the English where there is one: Darmesteter's, and Jamaspasa and Humbach's (1969) for the Vaēθa Nask.",
        },
        shelfTitle: { bn: "ক্ষুদ্র গ্রন্থ ও খণ্ড", en: "Smaller Texts and Fragments" },
      },
      { bn: "জেমস দারমেস্তেতেরের অনুবাদ (সেক্রেড বুকস অব দি ইস্ট, খণ্ড ২৩); বএথ নস্ক কে. এম. জামাস্পাসা ও হেলমুট হুমবাখের (১৯৬৯); avesta.org-এর পাঠে", en: "James Darmesteter's translation (Sacred Books of the East, vol. 23); the Vaēθa Nask in K. M. JamaspAsa and Helmut Humbach's (1969); as avesta.org gives them" },
      sections,
      chapters
    );
  }
}

if (AVESTA_SLUGS.some(want) && fs.existsSync(AVESTA)) buildAvesta();

const PERSIAN = path.join(ROOT, "assets", "books", "Classical Persian", "poets");

/** A part of a poet's work: a category of Ganjoor's (its folder under the poet's), or some loose poems of one. */
interface PersianPart {
  path: string;
  id: string;
  title: Bilingual;
  group?: Bilingual;
  subgroup?: Bilingual;
  /** What a poem in it is called, rather than what its title says (غزل, رباعی, بخش…). */
  unit?: Bilingual;
  /** Only these poems of the folder, each with its name: the loose poems beside a poet's categories. */
  poems?: Record<string, Bilingual>;
}

interface PersianWork {
  slug: string;
  title: Bilingual;
  originalTitles: ShastraWork["originalTitles"];
  author: Bilingual;
  date: Bilingual;
  period: number;
  about: Bilingual;
  segmentName: Bilingual;
  parts: PersianPart[];
  /** Books inside the work, from the first chapter of one part to the last of another. */
  inner?: Array<{ id: string; title: Bilingual; about: Bilingual; from: string; to: string }>;
}

/** The kind of poem a Ganjoor title starts with. */
const PERSIAN_UNITS: Array<[RegExp, Bilingual]> = [
  [/^غزل/, { bn: "গজল", en: "Ghazal" }],
  [/^رباعی/, { bn: "রুবাই", en: "Rubāʿī" }],
  [/^قصیده/, { bn: "কাসিদা", en: "Qaṣīda" }],
  [/^قطعه/, { bn: "কিতআ", en: "Qiṭʿa" }],
  [/^بخش/, { bn: "অংশ", en: "Part" }],
  [/^حکایت/, { bn: "কাহিনি", en: "Story" }],
  [/^حکمت/, { bn: "নীতিকথা", en: "Maxim" }],
  [/^فصل/, { bn: "পরিচ্ছেদ", en: "Discourse" }],
  [/^مناجات/, { bn: "মুনাজাত", en: "Prayer" }],
  [/^ترجیع/, { bn: "তরজিবন্দ", en: "Tarjīʿ-band" }],
  [/^(?:پاره|تکه)/, { bn: "টুকরো", en: "Fragment" }],
  [/^شعر/, { bn: "কবিতা", en: "Poem" }],
];

const DIVAN = { bn: "দিওয়ান", en: "Dīvān" };
const PROSE = { bn: "গদ্য", en: "Prose" };
const MAVAEZ = { bn: "উপদেশ (মাওয়াইজ)", en: "Counsels (Mavāʿez)" };
const HAZL = { bn: "রসিকতা আর অশ্লীল কবিতা", en: "Jests and Obscenities" };
const RUDAKI_MASNAVI = { bn: "মসনবির টুকরো", en: "Fragments of the Mathnavīs" };
const PERSIAN_VERSION: ShastraVersion = {
  id: "fa",
  lang: "fa",
  script: "Aran",
  direction: "rtl",
  label: { bn: "ফারসি", en: "Persian" },
  edition: {
    bn: "গঞ্জুরের পাঠ (ganjoor.net), তাদের উন্মুক্ত তথ্যভান্ডার ganjoor-data থেকে; প্রতিটা কবিতার পাঠ কোন উৎসের, তা গঞ্জুরে লেখা আছে",
    en: "Ganjoor's text (ganjoor.net), from its open export, ganjoor-data; where each poem's text comes from, Ganjoor says",
  },
  source: "https://github.com/ganjoor/ganjoor-data",
  license: { bn: "মূল পাঠ পাবলিক ডোমেইনে", en: "The texts themselves in the public domain" },
  original: true,
};

const SHAHNAMEH_PARTS: Array<[string, string, string]> = [
  ["aghaz", "সূচনা", "The Opening"],
  ["qmars", "কিয়ুমর্স", "Kayumars"],
  ["hushang", "হুশং", "Hushang"],
  ["tahmoores", "তহমুরস", "Tahmuras"],
  ["jamshid", "জমশিদ", "Jamshid"],
  ["zahak", "জহাক", "Zahhak"],
  ["fereydoon", "ফেরেদুন", "Fereydun"],
  ["manoochehr", "মনুচেহর", "Manuchehr"],
  ["nozar", "নওজরের রাজত্ব", "The Reign of Nowzar"],
  ["zutahmasb", "জাভ তহমাস্পের রাজত্ব", "The Reign of Zav Tahmasp"],
  ["garshasp", "গর্শাস্পের রাজত্ব", "The Reign of Garshasp"],
  ["kqobad", "কেই কোবাদ", "Kay Qobad"],
  ["kkavoos", "কেই কাউসের রাজত্ব আর মাজান্দারান অভিযান", "Kay Kavus and the Expedition to Mazandaran"],
  ["hamavaran", "হামাভারানের রাজার সঙ্গে কাউসের যুদ্ধ", "Kavus's War with the King of Hamavaran"],
  ["sohrab", "সোহরাব", "Sohrab"],
  ["siavosh", "সিয়াবশের কাহিনি", "The Story of Siyavash"],
  ["kkhosro", "কেই খসরুর রাজত্ব", "The Reign of Kay Khosrow"],
  ["forood", "ফরুদের কাহিনি", "The Story of Forud"],
  ["kamoos", "কাশানের কামুসের কাহিনি", "The Story of Kamus of Kashan"],
  ["khaghan", "চীনের খাকানের কাহিনি", "The Story of the Khaqan of Chin"],
  ["akvan", "আকভান দেবের কাহিনি", "The Story of the Div Akvan"],
  ["bizhan", "বিজন আর মানিজে", "Bizhan and Manizheh"],
  ["12rokh", "বারো বীরের কাহিনি", "The Twelve Champions"],
  ["mahmood", "আফরাসিয়াবের সঙ্গে কেই খসরুর মহাযুদ্ধ", "Kay Khosrow's Great War with Afrasiyab"],
  ["lohrasp", "লোহরাস্পের রাজত্ব", "The Reign of Lohrasp"],
  ["goshtasp", "গোশতাস্পের রাজত্ব", "The Reign of Goshtasp"],
  ["7esfandyar", "এসফান্দিয়ারের সাত পরীক্ষা", "The Seven Trials of Esfandiyar"],
  ["esfandyar", "রুস্তম আর এসফান্দিয়ার", "Rostam and Esfandiyar"],
  ["shqad", "রুস্তম আর শাগাদ", "Rostam and Shaghad"],
  ["bahman", "বাহমানের রাজত্ব", "The Reign of Bahman"],
  ["homa", "হোমায় চেহরজাদের রাজত্ব", "The Reign of Homay Chehrzad"],
  ["darab", "দারাবের রাজত্ব", "The Reign of Darab"],
  ["dara", "দারার রাজত্ব", "The Reign of Dara"],
  ["eskandar", "সিকান্দারের রাজত্ব", "The Reign of Eskandar (Alexander)"],
  ["ashkanian", "আশকানিদের রাজত্ব", "The Ashkanians"],
  ["ardeshir", "আর্দাশিরের রাজত্ব", "The Reign of Ardashir"],
  ["shapoor", "আর্দাশিরের ছেলে শাপুর", "Shapur, Son of Ardashir"],
  ["oormazd", "ওরমাজদ", "Ormazd"],
  ["bahram", "ওরমাজদের ছেলে বাহরাম", "Bahram, Son of Ormazd"],
  ["bahram19", "বাহরামের ছেলে বাহরাম", "Bahram, Son of Bahram"],
  ["bahramian", "বাহরাম বাহরামিয়ান", "Bahram Bahramiyan"],
  ["nrsi", "বাহরামের ছেলে নরসি", "Narsi, Son of Bahram"],
  ["oorner", "নরসির ছেলে ওরমাজদ", "Ormazd, Son of Narsi"],
  ["zolaktaf", "শাপুর জুল-আকতাফ", "Shapur Dhu'l-Aktaf"],
  ["nekookar", "সৎ আর্দাশির", "Ardashir the Good"],
  ["shapoor3", "তৃতীয় শাপুর", "Shapur III"],
  ["bahpoor", "শাপুরের ছেলে বাহরাম", "Bahram, Son of Shapur"],
  ["bezehgar", "পাপী ইয়াজদগির্দ", "Yazdegerd the Sinner"],
  ["bahgoor", "বাহরাম গুর", "Bahram Gur"],
  ["yazdgerd", "বাহরাম গুরের ছেলে ইয়াজদগির্দ", "Yazdegerd, Son of Bahram Gur"],
  ["qobad", "কোবাদ", "Qobad"],
  ["anooshirvan", "খসরু নওশিরওয়ান", "Khosrow Anushirvan"],
  ["hormozd", "হরমুজ", "Hormozd"],
  ["parviz", "খসরু পারভিজ", "Khosrow Parviz"],
  ["shirooye", "শিরুয়ে", "Shiruy"],
  ["ardeshiroo", "শিরুয়ের ছেলে আর্দাশির", "Ardashir, Son of Shiruy"],
  ["farayeen", "ফারায়িন", "Farayin"],
  ["pooran", "পুরানদোখত", "Purandokht"],
  ["azarmdokht", "আজারমিদোখত", "Azarmidokht"],
  ["farrokh", "ফররুখজাদ", "Farrokhzad"],
  ["yazdgerd3", "তৃতীয় ইয়াজদগির্দ", "Yazdegerd III"],
];
/** The Shahnameh's three ages after its opening, each from its first part. */
const SHAHNAMEH_AGES: Array<[string, Bilingual]> = [
  ["qmars", { bn: "পিশদাদি রাজারা", en: "The Pishdadian Kings" }],
  ["kqobad", { bn: "কেয়ানি রাজারা আর বীরেরা", en: "The Kayanian Kings and the Heroes" }],
  ["eskandar", { bn: "সিকান্দার থেকে সাসানিদের পতন", en: "From Alexander to the Fall of the Sasanians" }],
];
const shahnamehAge = (id: string) => {
  const at = SHAHNAMEH_PARTS.findIndex(([part]) => part === id);
  return SHAHNAMEH_AGES.findLast(([from]) => SHAHNAMEH_PARTS.findIndex(([part]) => part === from) <= at)?.[1];
};

const GOLESTAN_CHAPTERS: Array<[string, string]> = [
  ["রাজাদের চালচলন", "The Manners of Kings"],
  ["দরবেশদের চরিত্র", "The Morals of Dervishes"],
  ["অল্পে তুষ্টির গুণ", "The Excellence of Contentment"],
  ["চুপ থাকার উপকার", "The Benefits of Silence"],
  ["প্রেম আর যৌবন", "Love and Youth"],
  ["দুর্বলতা আর বার্ধক্য", "Weakness and Old Age"],
  ["শিক্ষার প্রভাব", "The Effect of Education"],
  ["সঙ্গের আদব", "The Rules of Company"],
];
const BUSTAN_CHAPTERS: Array<[string, string]> = [
  ["ন্যায়, শাসন আর বিচারবুদ্ধি", "Justice, Statecraft and Judgement"],
  ["দয়া", "Kindness"],
  ["প্রেম, মত্ততা আর আবেগ", "Love, Ecstasy and Passion"],
  ["বিনয়", "Humility"],
  ["মেনে নেওয়া", "Resignation"],
  ["অল্পে তুষ্টি", "Contentment"],
  ["শিক্ষা", "Education"],
  ["সুস্থতার জন্য কৃতজ্ঞতা", "Gratitude for Well-being"],
  ["অনুতাপ আর সঠিক পথ", "Repentance and the Right Way"],
  ["প্রার্থনা আর বইয়ের শেষ", "Prayer, and the Book's End"],
];
const numberedChapter = (n: number, [bn, en]: [string, string]) => ({ bn: `অধ্যায় ${bnDigits(n)}: ${bn}`, en: `Chapter ${n}: ${en}` });
const GOLESTAN = { bn: "গুলিস্তাঁ", en: "The Golestan" };
const BUSTAN = { bn: "বুস্তাঁ", en: "The Bustan" };
const SILSILA = { bn: "সিলসিলাতুজ জাহাব", en: "Silsilat al-Dhahab (The Chain of Gold)" };
const SIX_MASNAVIS = { bn: "বাকি ছয় মসনবি", en: "The Other Six Mathnavīs" };
const SHAMS = { bn: "দিওয়ান-ই শামস", en: "The Dīvān-e Shams" };
const persianTitle = (text: string) => [{ text, lang: "fa", script: "Aran", label: { bn: "ফারসি", en: "Persian" } }];

const PERSIAN_WORKS: PersianWork[] = [
  {
    slug: "shahnameh",
    title: { bn: "শাহনামা", en: "The Shahnameh" },
    originalTitles: persianTitle("شاهنامه"),
    author: { bn: "আবুল কাসেম ফেরদৌসি (৯৪০–১০২০)", en: "Abu'l-Qasem Ferdowsi (940–1020)" },
    date: { bn: "১০১০ সালে শেষ", en: "Completed 1010" },
    period: 1010,
    about: {
      bn: "ইরানের জাতীয় মহাকাব্য: পৃথিবীর প্রথম রাজা কিয়ুমর্স থেকে সপ্তম শতকে আরবদের হাতে সাসানি সাম্রাজ্যের পতন পর্যন্ত ইরানের রাজাদের কাহিনি, প্রায় পঞ্চাশ হাজার বয়েতে। তুসের কবি ফেরদৌসি ত্রিশ বছরের বেশি সময় ধরে এটা লেখেন, পুরোনো পাহলবি আর ফারসি গদ্যের ইতিহাস থেকে। এর প্রথম ভাগ পুরাণ (জমশিদ, জহাক, ফেরেদুন), মাঝের ভাগ বীরদের যুগ (রুস্তম, সোহরাব, সিয়াবশ, এসফান্দিয়ার), শেষ ভাগ ইতিহাস। প্রায় পুরোটাই খাঁটি ফারসি শব্দে লেখা, আরবি শব্দ খুব কম; ফারসি ভাষাকে টিকিয়ে রাখার কৃতিত্ব একে দেওয়া হয়। এখানে প্রতিটা সারি একটা বয়েত, তার দুই চরণ দুই লাইনে। অনুবাদ নেই।",
      en: "Iran's national epic: the story of the kings of Iran from Kayumars, the first king of the world, to the fall of the Sasanian empire to the Arabs in the seventh century, in some fifty thousand couplets. Ferdowsi, a poet of Tus, wrote it over more than thirty years, from older histories in Pahlavi and Persian prose. Its first part is myth (Jamshid, Zahhak, Fereydun), its middle the age of the heroes (Rostam, Sohrab, Siyavash, Esfandiyar), its last history. It is written almost wholly in Persian words, with very few Arabic ones, and is credited with keeping the Persian language alive. Here each row is a couplet, its two hemistichs on two lines. There is no translation.",
    },
    segmentName: { bn: "বয়েত", en: "Couplet" },
    parts: [
      ...SHAHNAMEH_PARTS.map(([id, bn, en]) => ({ path: `ferdousi/shahname/${id}`, id, title: { bn, en }, ...(shahnamehAge(id) ? { group: shahnamehAge(id) } : {}) })),
      { path: "ferdousi", id: "hajv", title: { bn: "আরোপিত লেখা", en: "Attributed" }, poems: { hajvname: { bn: "ব্যঙ্গকাব্য (হাজভনামা)", en: "The Satire (Hajvnāma)" } } },
    ],
  },
  {
    slug: "divan-hafez",
    title: { bn: "দিওয়ান-ই হাফিজ", en: "The Dīvān of Hafez" },
    originalTitles: persianTitle("دیوان حافظ"),
    author: { bn: "শামসুদ্দিন মুহাম্মদ হাফিজ শিরাজি (আনুমানিক ১৩১৫–১৩৯০)", en: "Shams al-Din Muhammad Hafez of Shiraz (ca. 1315–1390)" },
    date: { bn: "চতুর্দশ শতক; তাঁর মৃত্যুর পর সংকলিত", en: "Fourteenth century; gathered after his death" },
    period: 1370,
    about: {
      bn: "শিরাজের কবি হাফিজের কবিতা, তাঁর মৃত্যুর পর তাঁর বন্ধু মুহাম্মদ গোলান্দামের সংকলন বলে প্রচলিত। মূল অংশ প্রায় পাঁচশো গজল: প্রেম, মদ, সাকি আর প্রিয়ার কথায় লেখা ছোট গীতিকবিতা, যা একই সঙ্গে জাগতিক আর আধ্যাত্মিক অর্থে পড়া হয়। ফারসিভাষীদের কাছে হাফিজ সবচেয়ে প্রিয় কবি; তাঁর দিওয়ান খুলে ভাগ্য জানার (ফাল-ই হাফিজ) রীতি আজও চলে। এখানে গজলের পরে কিতআ, রুবাই, কাসিদা, মসনবি আর সাকিনামা, আর তাঁর নামে চলা কিন্তু সন্দেহজনক কবিতা। প্রতিটা সারি একটা বয়েত। অনুবাদ নেই।",
      en: "The poems of Hafez of Shiraz, by tradition gathered after his death by his friend Muhammad Golandam. Their heart is some five hundred ghazals: short lyrics of love, wine, the cupbearer and the beloved, read at once in a worldly and a mystical sense. Hafez is the best loved of poets among Persian speakers, and the custom of opening his Dīvān to read one's fortune (fāl-e Hāfez) lives still. After the ghazals come the qiṭʿas, rubāʿīs, qaṣīdas, a mathnavī and the Sāqīnāma, and the poems ascribed to him on doubtful grounds. Each row is a couplet. There is no translation.",
    },
    segmentName: { bn: "বয়েত", en: "Couplet" },
    parts: [
      { path: "hafez", id: "preface", title: { bn: "সংকলকের ভূমিকা", en: "The Compiler's Preface" }, poems: { dibache: { bn: "ভূমিকা", en: "Preface" } } },
      { path: "hafez/ghazal", id: "ghazal", title: { bn: "গজল", en: "Ghazals" } },
      { path: "hafez/ghete", id: "qita", title: { bn: "কিতআ", en: "Qiṭʿas" } },
      { path: "hafez/robaee2", id: "rubai", title: { bn: "রুবাই", en: "Rubāʿīs" } },
      { path: "hafez/ghaside", id: "qasida", title: { bn: "কাসিদা", en: "Qaṣīdas" } },
      { path: "hafez", id: "masnavi", title: { bn: "মসনবি আর সাকিনামা", en: "Mathnavīs" }, poems: { masnavi: { bn: "মসনবি (আলা আই আহু-ই ওয়াহশি)", en: "Mathnavī (Alā ay āhū-ye vaḥshī)" }, saghiname: { bn: "সাকিনামা", en: "Sāqīnāma" } } },
      { path: "hafez/montasab", id: "attributed", title: { bn: "আরোপিত কবিতা", en: "Attributed Poems" }, unit: { bn: "কবিতা", en: "Poem" } },
    ],
  },
  {
    slug: "rubaiyat-khayyam",
    title: { bn: "খৈয়ামের রুবাইয়াত", en: "The Rubāʿiyāt of Omar Khayyam" },
    originalTitles: persianTitle("رباعیات خیام"),
    author: { bn: "ওমর খৈয়াম (১০৪৮–১১৩১), নামে চলা", en: "Ascribed to Omar Khayyam (1048–1131)" },
    date: { bn: "একাদশ থেকে দ্বাদশ শতক; সংকলন পরের", en: "Eleventh to twelfth century; the collections later" },
    period: 1100,
    about: {
      bn: "নিশাপুরের গণিতবিদ আর জ্যোতির্বিদ ওমর খৈয়ামের নামে চলা রুবাই: চার চরণের ছোট কবিতা, জীবনের অনিশ্চয়তা, মৃত্যু, মদ আর এই মুহূর্তটুকু উপভোগ করার কথা। এর কতগুলো সত্যিই খৈয়ামের, তা নিয়ে পণ্ডিতদের মতভেদ আছে; তাঁর নামে শত শত রুবাই চলে। উনিশ শতকে এডওয়ার্ড ফিটজেরাল্ডের ইংরেজি রূপান্তর এদের বিশ্বজোড়া খ্যাতি দেয়; বাংলায় কাজী নজরুল ইসলাম আর কান্তিচন্দ্র ঘোষের অনুবাদ সুপরিচিত। এখানে গঞ্জুরের ১৭৮টা রুবাই, পঞ্চাশটা করে এক এক অধ্যায়ে, প্রতিটা সারি একটা রুবাই; তারপর নওরোজনামা, ইরানি নববর্ষ নিয়ে খৈয়ামের নামে চলা একটা গদ্য বই। অনুবাদ নেই।",
      en: "The rubāʿīs ascribed to Omar Khayyam, the mathematician and astronomer of Nishapur: quatrains on the uncertainty of life, on death, wine and the moment to be enjoyed. How many are truly his scholars dispute; hundreds go under his name. Edward FitzGerald's English version of the nineteenth century made them famous the world over. Here are Ganjoor's 178, fifty to a chapter, each row a rubāʿī; then the Nowruznāma, a prose book on the Persian new year ascribed to Khayyam. There is no translation.",
    },
    segmentName: { bn: "রুবাই", en: "Rubāʿī" },
    parts: [
      { path: "khayyam/robaee", id: "rubai", title: { bn: "রুবাই", en: "Rubāʿīs" } },
      { path: "khayyam/nouroozname", id: "nowruznama", title: { bn: "নওরোজনামা (আরোপিত)", en: "The Nowruznāma (Ascribed)" } },
    ],
  },
  {
    slug: "rumi",
    title: { bn: "রুমির রচনাবলি", en: "The Works of Rumi" },
    // The shelf shows the first: the poet's name, as the shelf's Bengali names him; his two books follow on its page.
    originalTitles: [
      { text: "جلال‌الدین رومی", lang: "fa", script: "Aran", label: { bn: "ফারসি", en: "Persian" } },
      { text: "مثنوی معنوی", lang: "fa", script: "Aran", label: { bn: "মসনবি", en: "The Masnavi" } },
      { text: "دیوان شمس", lang: "fa", script: "Aran", label: { bn: "দিওয়ান-ই শামস", en: "The Dīvān-e Shams" } },
    ],
    author: { bn: "জালালুদ্দিন মুহাম্মদ রুমি, মৌলানা (১২০৭–১২৭৩)", en: "Jalal al-Din Muhammad Rumi, Mowlana (1207–1273)" },
    date: { bn: "ত্রয়োদশ শতক; মসনবি আনুমানিক ১২৫৮–১২৭৩", en: "Thirteenth century; the Masnavi ca. 1258–1273" },
    period: 1260,
    about: {
      bn: "বলখে জন্মানো, আনাতোলিয়ার কোনিয়ায় থাকা সুফি কবি আর আলেম রুমির রচনা। দরবেশ শামস-ই তাবরিজির সঙ্গে দেখা তাঁর জীবন বদলে দেয়; তাঁর নামে লেখা দিওয়ান-ই শামসে তিন হাজারের বেশি গজল আর প্রায় দুই হাজার রুবাই, প্রেমে আর বিরহে মত্ত গান। মসনবি-ই মানাভি ছয় দফতরে প্রায় পঁচিশ হাজার বয়েতের কাব্য: কাহিনি, উপমা আর কোরানের ব্যাখ্যার ভেতর দিয়ে ঈশ্বরের দিকে আত্মার যাত্রার কথা; একে বলা হয় \"ফারসি ভাষার কোরান\"। সঙ্গে আছে গদ্যে তাঁর আলাপ ফিহি মা ফিহি আর সাতটা উপদেশ, মাজালিস-ই সাবআ। এখানে প্রতিটা সারি একটা বয়েত বা গদ্যের একটা অনুচ্ছেদ। অনুবাদ নেই।",
      en: "The works of Rumi, the Sufi poet and scholar born in Balkh who lived at Konya in Anatolia. His meeting with the dervish Shams of Tabriz changed his life, and the Dīvān-e Shams, written in his name, has more than three thousand ghazals and nearly two thousand rubāʿīs, songs drunk with love and parting. The Masnavi-ye Maʿnavi is a poem of some twenty-five thousand couplets in six books, of the soul's journey towards God told in stories, parables and readings of the Qurʾān; it has been called \"the Qurʾān in Persian\". With them are his talks in prose, Fīhi mā fīhi, and seven sermons, the Majāles-e Sabʿa. Each row is a couplet or a paragraph of prose. There is no translation.",
    },
    segmentName: { bn: "বয়েত বা অনুচ্ছেদ", en: "Couplet or paragraph" },
    parts: [
      ...[1, 2, 3, 4, 5, 6].map((n) => ({ path: `moulavi/masnavi/daftar${n}`, id: `daftar${n}`, title: { bn: `দফতর ${bnDigits(n)}`, en: `Book ${n}` }, group: { bn: "মসনবি", en: "The Masnavi" } })),
      { path: "moulavi/shams/ghazalsh", id: "ghazal", title: { bn: "গজল", en: "Ghazals" }, group: SHAMS },
      { path: "moulavi/shams/mostadrakat", id: "addenda", title: { bn: "সংযোজন", en: "Addenda" }, group: SHAMS },
      { path: "moulavi/shams/tarjeeat", id: "tarji", title: { bn: "তরজিবন্দ", en: "Tarjīʿ-bands" }, group: SHAMS, unit: { bn: "তরজিবন্দ", en: "Tarjīʿ-band" } },
      { path: "moulavi/shams/robaeesh", id: "rubai", title: { bn: "রুবাই", en: "Rubāʿīs" }, group: SHAMS },
      { path: "moulavi/fhmfh", id: "fihi", title: { bn: "ফিহি মা ফিহি", en: "Fīhi mā fīhi" }, group: PROSE },
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ path: `moulavi/7m/m${n}`, id: `majlis${n}`, title: { bn: `মজলিস ${bnDigits(n)}`, en: `Sermon ${n}` }, group: PROSE, subgroup: { bn: "মাজালিস-ই সাবআ", en: "Majāles-e Sabʿa" } })),
    ],
    inner: [
      {
        id: "masnavi",
        title: { bn: "মসনবি-ই মানাভি", en: "The Masnavi-ye Maʿnavi" },
        about: { bn: "ছয় দফতরের মসনবি, \"বাঁশির গান\" দিয়ে শুরু: বাঁশবন থেকে কেটে আনা বাঁশি বিচ্ছেদের কথা বলে।", en: "The Masnavi in six books, opening with \"the song of the reed\": the reed cut from its reed-bed tells of separation." },
        from: "daftar1",
        to: "daftar6",
      },
      {
        id: "shams",
        title: SHAMS,
        about: { bn: "শামস-ই তাবরিজির নামে লেখা গজল, তরজিবন্দ আর রুবাই।", en: "The ghazals, tarjīʿ-bands and rubāʿīs written in the name of Shams of Tabriz." },
        from: "ghazal",
        to: "rubai",
      },
    ],
  },
  {
    slug: "saadi",
    title: { bn: "সাদির রচনাবলি", en: "The Works of Saadi" },
    originalTitles: persianTitle("کلیات سعدی"),
    author: { bn: "মুশাররিফুদ্দিন সাদি শিরাজি (আনুমানিক ১২১০–১২৯১)", en: "Mosharref al-Din Saadi of Shiraz (ca. 1210–1291)" },
    date: { bn: "ত্রয়োদশ শতক; বুস্তাঁ ১২৫৭, গুলিস্তাঁ ১২৫৮", en: "Thirteenth century; the Bustan 1257, the Golestan 1258" },
    period: 1258,
    about: {
      bn: "শিরাজের কবি সাদির রচনা, তাঁর মৃত্যুর পর সংকলিত। গুলিস্তাঁ (ফুলবাগান) গদ্য আর পদ্য মেশানো আটটা অধ্যায়ের ছোট ছোট কাহিনি আর নীতিকথা; বুস্তাঁ (ফলবাগান) দশ অধ্যায়ের নীতিকাব্য। দুটোই শত শত বছর ধরে ইরান থেকে ভারতবর্ষ পর্যন্ত ফারসি শেখার প্রথম পাঠ ছিল, বাংলাতেও। সাদির দিওয়ানে আছে প্রেমের গজল, উপদেশের কবিতা (মাওয়াইজ), কাসিদা, শোকগাথা আর আরবি কবিতা; সঙ্গে তাঁর গদ্য লেখা আর তাঁর নামে চলা রসিকতার লেখা। এখানে প্রতিটা সারি একটা বয়েত বা গদ্যের একটা অনুচ্ছেদ। অনুবাদ নেই।",
      en: "The works of Saadi of Shiraz, gathered after his death. The Golestan (the rose garden) is short stories and maxims in eight chapters of prose and verse together; the Bustan (the orchard) is moral verse in ten. For centuries both were the first books one read in learning Persian, from Iran to India, Bengal too. Saadi's Dīvān has love ghazals, poems of counsel (mavāʿez), qaṣīdas, elegies and poems in Arabic; with them his prose writings and the jests that go under his name. Each row is a couplet or a paragraph of prose. There is no translation.",
    },
    segmentName: { bn: "বয়েত বা অনুচ্ছেদ", en: "Couplet or paragraph" },
    parts: [
      { path: "saadi/golestan", id: "golestan-preface", title: { bn: "ভূমিকা", en: "Preface" }, group: GOLESTAN, poems: { dibache: { bn: "ভূমিকা", en: "Preface" } } },
      ...GOLESTAN_CHAPTERS.map((names, at) => ({ path: `saadi/golestan/gbab${at + 1}`, id: `golestan${at + 1}`, title: numberedChapter(at + 1, names), group: GOLESTAN })),
      { path: "saadi/boostan/niyayesh", id: "bustan-praise", title: { bn: "ঈশ্বরের স্তুতি", en: "In Praise of God" }, group: BUSTAN },
      ...BUSTAN_CHAPTERS.map((names, at) => ({ path: `saadi/boostan/bab${at + 1}`, id: `bustan${at + 1}`, title: numberedChapter(at + 1, names), group: BUSTAN })),
      { path: "saadi", id: "divan-preface", title: { bn: "সংকলকের ভূমিকা", en: "The Compiler's Preface" }, group: DIVAN, poems: { bistoon: { bn: "আলি ইবনে আহমদ বিস্তুনের ভূমিকা", en: "The Preface of Ali ibn Ahmad Bistun" } } },
      { path: "saadi/divan/ghazals", id: "ghazal", title: { bn: "গজল", en: "Ghazals" }, group: DIVAN },
      { path: "saadi/divan", id: "tarji", title: { bn: "তরজিবন্দ", en: "Tarjīʿ-band" }, group: DIVAN, poems: { "tarjee-band": { bn: "তরজিবন্দ", en: "Tarjīʿ-band" } } },
      { path: "saadi/divan/robaees", id: "rubai", title: { bn: "রুবাই", en: "Rubāʿīs" }, group: DIVAN },
      { path: "saadi/divan/ghetes", id: "qita", title: { bn: "কিতআ", en: "Qiṭʿas" }, group: DIVAN },
      { path: "saadi/divan/molhaghat", id: "appended", title: { bn: "সংযোজন আর একক বয়েত", en: "Additions and Single Couplets" }, group: DIVAN, unit: { bn: "কবিতা", en: "Poem" } },
      { path: "saadi/mavaez", id: "trilingual", title: { bn: "মুসাল্লাসাত", en: "Mosallasāt" }, group: MAVAEZ, poems: { mo3at: { bn: "মুসাল্লাসাত", en: "Mosallasāt" } } },
      { path: "saadi/mavaez/ghazal2", id: "counsel-ghazal", title: { bn: "গজল", en: "Ghazals" }, group: MAVAEZ },
      { path: "saadi/mavaez/ghasides", id: "qasida", title: { bn: "কাসিদা", en: "Qaṣīdas" }, group: MAVAEZ },
      { path: "saadi/mavaez/marasi", id: "elegy", title: { bn: "শোকগাথা", en: "Elegies" }, group: MAVAEZ, unit: { bn: "শোকগাথা", en: "Elegy" } },
      { path: "saadi/mavaez/ghete2", id: "counsel-qita", title: { bn: "কিতআ", en: "Qiṭʿas" }, group: MAVAEZ, unit: { bn: "কিতআ", en: "Qiṭʿa" } },
      { path: "saadi/mavaez/masnaviat", id: "masnavi", title: { bn: "মসনবি", en: "Mathnavīs" }, group: MAVAEZ, unit: { bn: "মসনবি", en: "Mathnavī" } },
      { path: "saadi/mavaez/robaees2", id: "counsel-rubai", title: { bn: "রুবাই", en: "Rubāʿīs" }, group: MAVAEZ },
      { path: "saadi/mavaez/arabi", id: "arabic", title: { bn: "আরবি কাসিদা আর কিতআ", en: "Arabic Qaṣīdas and Qiṭʿas" }, group: MAVAEZ, unit: { bn: "কবিতা", en: "Poem" } },
      { path: "saadi/mavaez/mofradat", id: "single", title: { bn: "একক বয়েত", en: "Single Couplets" }, group: MAVAEZ, unit: { bn: "বয়েত", en: "Couplet" } },
      { path: "saadi/nasr", id: "prose", title: { bn: "গদ্য রিসালা", en: "Prose Treatises" }, group: PROSE, unit: { bn: "রিসালা", en: "Treatise" } },
      { path: "saadi/majales5", id: "sermons", title: { bn: "পাঁচ মজলিস", en: "The Five Sermons" }, group: PROSE, unit: { bn: "মজলিস", en: "Sermon" } },
      { path: "saadi/hazl/khabisat", id: "khabithat", title: { bn: "খবিসাত", en: "Khabīthāt" }, group: HAZL, unit: { bn: "কবিতা", en: "Poem" } },
      { path: "saadi/hazl/majales", id: "jest-sermons", title: { bn: "রসিকতার মজলিস", en: "Sermons in Jest" }, group: HAZL, unit: { bn: "মজলিস", en: "Sermon" } },
      { path: "saadi/hazl/mozhekat", id: "jests", title: { bn: "হাসির কবিতা", en: "Comic Poems" }, group: HAZL, unit: { bn: "কবিতা", en: "Poem" } },
    ],
    inner: [
      {
        id: "golestan",
        title: GOLESTAN,
        about: { bn: "আট অধ্যায়ে গদ্য আর পদ্যের কাহিনি আর নীতিকথা: রাজা, দরবেশ, প্রেম, বার্ধক্য, শিক্ষা আর সঙ্গ নিয়ে।", en: "Stories and maxims in prose and verse, in eight chapters: of kings, dervishes, love, old age, education and company." },
        from: "golestan-preface",
        to: "golestan8",
      },
      {
        id: "bustan",
        title: BUSTAN,
        about: { bn: "দশ অধ্যায়ের নীতিকাব্য: ন্যায়, দয়া, প্রেম, বিনয়, অল্পে তুষ্টি আর অনুতাপ নিয়ে।", en: "Moral verse in ten chapters: of justice, kindness, love, humility, contentment and repentance." },
        from: "bustan-praise",
        to: "bustan10",
      },
    ],
  },
  {
    slug: "haft-awrang",
    title: { bn: "হফত আওরং", en: "The Haft Awrang" },
    originalTitles: persianTitle("هفت اورنگ"),
    author: { bn: "নুরুদ্দিন আবদুর রহমান জামি (১৪১৪–১৪৯২)", en: "Nur al-Din Abd al-Rahman Jami (1414–1492)" },
    date: { bn: "আনুমানিক ১৪৬৮–১৪৮৫", en: "Ca. 1468–1485" },
    period: 1480,
    about: {
      bn: "হেরাতের কবি আর সুফি জামির সাতটা মসনবি, নাম সপ্তর্ষিমণ্ডলের ফারসি নাম থেকে (\"সাত সিংহাসন\")। তিনটে নীতি আর সুফি তত্ত্বের কাব্য (সিলসিলাতুজ জাহাব, তুহফাতুল আহরার, সুবহাতুল আবরার), তিনটে প্রেমের কাহিনি (সালামান ও আবসাল, ইউসুফ ও জুলেখা, লায়লি ও মজনু), আর একটা সিকান্দারের জ্ঞানের বই। ইউসুফ ও জুলেখা সবচেয়ে বিখ্যাত; বাংলায় শাহ মুহম্মদ সগিরের ইউসুফ-জোলেখা এই কাহিনিরই আরেক রূপ। জামিকে ধ্রুপদী ফারসি কবিতার শেষ বড় কবি বলা হয়। প্রতিটা সারি একটা বয়েত। অনুবাদ নেই।",
      en: "The seven mathnavīs of Jami, poet and Sufi of Herat, named after the Persian name of the Great Bear (\"the seven thrones\"). Three are poems of ethics and Sufi teaching (the Silsilat al-Dhahab, the Tuḥfat al-Aḥrār, the Subḥat al-Abrār), three are tales of love (Salāmān and Absāl, Yusuf and Zulaykha, Layli and Majnun), and one is a book of Alexander's wisdom. Yusuf and Zulaykha is the best known. Jami is called the last great poet of classical Persian poetry. Each row is a couplet. There is no translation.",
    },
    segmentName: { bn: "বয়েত", en: "Couplet" },
    parts: [
      { path: "jami/7ourang/7-1/sd1", id: "silsila1", title: { bn: "দফতর ১", en: "Book 1" }, group: SILSILA },
      { path: "jami/7ourang/7-1/sd12", id: "silsila-creed", title: { bn: "আকিদানামা", en: "The Creed" }, group: SILSILA },
      { path: "jami/7ourang/7-1/sd2", id: "silsila2", title: { bn: "দফতর ২", en: "Book 2" }, group: SILSILA },
      { path: "jami/7ourang/7-1/sd3", id: "silsila3", title: { bn: "দফতর ৩", en: "Book 3" }, group: SILSILA },
      { path: "jami/7ourang/7-2", id: "salaman", title: { bn: "সালামান ও আবসাল", en: "Salāmān and Absāl" }, group: SIX_MASNAVIS },
      { path: "jami/7ourang/7-3", id: "tuhfa", title: { bn: "তুহফাতুল আহরার", en: "Tuḥfat al-Aḥrār (The Gift of the Free)" }, group: SIX_MASNAVIS },
      { path: "jami/7ourang/7-4", id: "subha", title: { bn: "সুবহাতুল আবরার", en: "Subḥat al-Abrār (The Rosary of the Pious)" }, group: SIX_MASNAVIS },
      { path: "jami/7ourang/7-5-yusof-zoleykha", id: "yusuf", title: { bn: "ইউসুফ ও জুলেখা", en: "Yusuf and Zulaykha" }, group: SIX_MASNAVIS },
      { path: "jami/7ourang/7-6-leyli-majnoon", id: "layli", title: { bn: "লায়লি ও মজনু", en: "Layli and Majnun" }, group: SIX_MASNAVIS },
      { path: "jami/7ourang/7-7", id: "kheradnama", title: { bn: "খিরাদনামা-ই সিকান্দারি", en: "Kheradnāma-ye Eskandari (Alexander's Book of Wisdom)" }, group: SIX_MASNAVIS },
    ],
  },
  {
    slug: "naser-khosrow",
    title: { bn: "নাসির খসরুর রচনাবলি", en: "The Works of Naser Khosrow" },
    originalTitles: persianTitle("ناصرخسرو"),
    author: { bn: "আবু মুইন নাসির খসরু কুবাদিয়ানি (১০০৪–আনুমানিক ১০৮৮)", en: "Abu Moʿin Naser Khosrow Qobadiyani (1004–ca. 1088)" },
    date: { bn: "একাদশ শতক; সফরনামা ১০৫২-র পরে", en: "Eleventh century; the Safarnāma after 1052" },
    period: 1060,
    about: {
      bn: "খোরাসানের কবি, পর্যটক আর ইসমাইলি দার্শনিক নাসির খসরুর রচনা। চল্লিশ বছর বয়সে এক স্বপ্ন দেখে তিনি সাত বছরের যাত্রায় বেরোন: মক্কা, জেরুজালেম আর ফাতিমিদের কায়রো ঘুরে আসার সেই বিবরণ, সফরনামা, ফারসি গদ্যের এক ধ্রুপদী বই। ফিরে এসে তিনি ইসমাইলি মতের প্রচারক হন, তাড়া খেয়ে পামিরের ইউমগানে শেষ জীবন কাটান। তাঁর দিওয়ানের কাসিদাগুলো জ্ঞান আর নীতির কবিতা; ওয়াজহ-ই দিন, খোয়ান-উল ইখওয়ান, জাদ-উল মুসাফিরিন আর জামিউল হিকমাতাইন তাঁর দর্শন আর ধর্মতত্ত্বের গদ্য। প্রতিটা সারি একটা বয়েত বা গদ্যের একটা অনুচ্ছেদ। অনুবাদ নেই।",
      en: "The works of Naser Khosrow, poet, traveller and Ismaili philosopher of Khorasan. At forty a dream sent him on a journey of seven years, to Mecca, Jerusalem and the Fatimids' Cairo, and his account of it, the Safarnāma, is a classic of Persian prose. Back home he preached the Ismaili faith, and, hounded out, spent his last years at Yumgan in the Pamirs. The qaṣīdas of his Dīvān are poems of wisdom and ethics; the Wajh-e Din, Khwān al-Ikhwān, Zād al-Musāfirin and Jāmiʿ al-Ḥikmatayn are his philosophy and theology in prose. Each row is a couplet or a paragraph of prose. There is no translation.",
    },
    segmentName: { bn: "বয়েত বা অনুচ্ছেদ", en: "Couplet or paragraph" },
    parts: [
      { path: "naserkhosro/divann/ghaside-naser", id: "qasida", title: { bn: "কাসিদা", en: "Qaṣīdas" }, group: DIVAN },
      { path: "naserkhosro/divann", id: "mosammat", title: { bn: "মুসাম্মাত", en: "Mosammaṭ" }, group: DIVAN, poems: { mosammat: { bn: "মুসাম্মাত", en: "Mosammaṭ" } } },
      { path: "naserkhosro/divann/robaeen", id: "rubai", title: { bn: "রুবাই", en: "Rubāʿīs" }, group: DIVAN },
      { path: "naserkhosro/safarname", id: "safarnama", title: { bn: "সফরনামা", en: "The Safarnāma" }, group: PROSE },
      { path: "naserkhosro/vajh-e-din", id: "wajh", title: { bn: "ওয়াজহ-ই দিন", en: "Wajh-e Din (The Face of Religion)" }, group: PROSE },
      { path: "naserkhosro/khan-ekhvan", id: "khwan", title: { bn: "খোয়ান-উল ইখওয়ান", en: "Khwān al-Ikhwān (The Brethren's Table)" }, group: PROSE },
      { path: "naserkhosro/zad", id: "zad", title: { bn: "জাদ-উল মুসাফিরিন", en: "Zād al-Musāfirin (Provisions for Travellers)" }, group: PROSE },
      { path: "naserkhosro/jame-ol-hekmatayn", id: "jami", title: { bn: "জামিউল হিকমাতাইন", en: "Jāmiʿ al-Ḥikmatayn (The Two Wisdoms Joined)" }, group: PROSE },
    ],
    inner: [
      {
        id: "safarnama",
        title: { bn: "সফরনামা", en: "The Safarnāma" },
        about: { bn: "১০৪৫ থেকে ১০৫২ সালের যাত্রার বিবরণ: খোরাসান থেকে মক্কা, জেরুজালেম আর কায়রো হয়ে ফেরা।", en: "The account of his journey of 1045 to 1052: from Khorasan to Mecca, Jerusalem and Cairo, and home." },
        from: "safarnama",
        to: "safarnama",
      },
    ],
  },
  {
    slug: "rudaki",
    title: { bn: "রুদাকির কবিতা", en: "The Poems of Rudaki" },
    originalTitles: persianTitle("رودکی"),
    author: { bn: "আবু আবদুল্লাহ জাফর রুদাকি (আনুমানিক ৮৫৮–৯৪১)", en: "Abu Abdallah Jaʿfar Rudaki (ca. 858–941)" },
    date: { bn: "নবম থেকে দশম শতক", en: "Ninth to tenth century" },
    period: 930,
    about: {
      bn: "বুখারার সামানি রাজসভার কবি রুদাকি, নতুন ফারসি কবিতার \"আদিকবি\"। বলা হয় তিনি লাখের বেশি বয়েত লিখেছিলেন; টিকে আছে কয়েকশো মাত্র, পরের লেখকদের অভিধান আর সংকলনে উদ্ধৃতি হয়ে। এর মধ্যে আছে কয়েকটা পুরো কাসিদা, যেমন বার্ধক্য নিয়ে বিখ্যাত কবিতাটা, রুবাই, ছড়ানো বয়েত, আর তাঁর হারিয়ে যাওয়া মসনবিগুলোর টুকরো, তার মধ্যে কালিলা ও দিমনার পদ্যরূপের। প্রতিটা সারি একটা বয়েত; একটা দুটো বয়েতের টুকরো পঞ্চাশটা করে এক এক অধ্যায়ে। অনুবাদ নেই।",
      en: "Rudaki, poet of the Samanid court at Bukhara, \"the first poet\" of New Persian. He is said to have written more than a hundred thousand couplets; a few hundred survive, quoted in the dictionaries and anthologies of later writers. Among them are some whole qaṣīdas, such as his famous poem on old age, rubāʿīs, scattered verses, and fragments of his lost mathnavīs, among them his verse Kalīla wa Dimna. Each row is a couplet; fragments of a couplet or two go fifty to a chapter. There is no translation.",
    },
    segmentName: { bn: "বয়েত", en: "Couplet" },
    parts: [
      { path: "roodaki/baghimande", id: "qasida", title: { bn: "কাসিদা আর কিতআ", en: "Qaṣīdas and Qiṭʿas" }, unit: { bn: "কবিতা", en: "Poem" } },
      { path: "roodaki/robaeer", id: "rubai", title: { bn: "রুবাই", en: "Rubāʿīs" } },
      { path: "roodaki/parakande", id: "scattered", title: { bn: "ছড়ানো বয়েত", en: "Scattered Verses" }, unit: { bn: "টুকরো", en: "Fragment" } },
      { path: "roodaki/masnaviha/kalila-sand", id: "kalila", title: { bn: "কালিলা ও দিমনা আর সিন্দবাদনামা থেকে", en: "From Kalīla wa Dimna and the Sindbādnāma" }, group: RUDAKI_MASNAVI, unit: { bn: "টুকরো", en: "Fragment" } },
      { path: "roodaki/masnaviha/motaghareb", id: "mutaqarib", title: { bn: "মুতাকারিব ছন্দের মসনবি থেকে", en: "From a Mathnavī in Mutaqārib" }, group: RUDAKI_MASNAVI, unit: { bn: "টুকরো", en: "Fragment" } },
      { path: "roodaki/masnaviha/khafeef", id: "khafif", title: { bn: "খফিফ ছন্দের মসনবি থেকে", en: "From a Mathnavī in Khafīf" }, group: RUDAKI_MASNAVI, unit: { bn: "টুকরো", en: "Fragment" } },
      { path: "roodaki/masnaviha/hzj", id: "hazaj", title: { bn: "হাজাজ ছন্দের মসনবি থেকে", en: "From a Mathnavī in Hazaj" }, group: RUDAKI_MASNAVI, unit: { bn: "টুকরো", en: "Fragment" } },
      { path: "roodaki/masnaviha/digar", id: "other", title: { bn: "অন্য মসনবি থেকে", en: "From Other Mathnavīs" }, group: RUDAKI_MASNAVI, unit: { bn: "টুকরো", en: "Fragment" } },
    ],
  },
];

interface GanjoorPoem {
  Title: string;
  Verses: Array<{ VOrder: number; Position: string; Text: string }>;
}

/** A number in Persian, Arabic or Western digits, as a number. */
const persianNumber = (text: string) => {
  const digits = text
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .match(/\d+/);
  return digits ? Number(digits[0]) : undefined;
};

/**
 * A poem's rows: a couplet a row, its two hemistichs (Ganjoor's Right and Left) on two lines, as the band of a
 * tarjīʿ-band (CenteredVerse1, 2) is; a paragraph of prose a row; an editor's note set apart.
 */
function poemRows(poem: GanjoorPoem): Array<{ text: string; kind: SegmentKind }> {
  const rows: Array<{ text: string; kind: SegmentKind }> = [];
  const clean = (text: string) => text.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  let open: string | undefined;
  const close = () => {
    if (open !== undefined) rows.push({ text: open, kind: "verse" });
    open = undefined;
  };
  for (const verse of [...poem.Verses].sort((a, b) => a.VOrder - b.VOrder)) {
    const text = clean(verse.Text);
    if (!text) continue;
    if (verse.Position === "Right" || verse.Position === "CenteredVerse1") {
      close();
      open = text;
    } else if (verse.Position === "Left" || verse.Position === "CenteredVerse2") {
      rows.push({ text: open !== undefined ? `${open}<br>${text}` : text, kind: "verse" });
      open = undefined;
    } else {
      close();
      rows.push({ text, kind: verse.Position === "Comment" ? "speaker" : verse.Position === "Paragraph" ? "prose" : "verse" });
    }
  }
  close();
  // Prose alone is plain paragraphs; "prose" sets a passage apart among verses.
  if (rows.every((row) => row.kind !== "verse")) for (const row of rows) if (row.kind === "prose") row.kind = "paragraph";
  return rows;
}

/**
 * Classical Persian poetry, from Ganjoor's export (ganjoor-data): a work for each poet, in its sections as Ganjoor's
 * categories have them, each poem a chapter, each couplet (or paragraph of prose) a row. Short poems, the rubāʿīs and
 * the fragments of a couplet or two, go fifty to a chapter, a poem a row, numbered as Ganjoor numbers them. Left
 * out: two selections of Khayyam's rubāʿīs that repeat Ganjoor's own (Hedayat's and Mirafzali's).
 */
function buildPersian() {
  if (!fs.existsSync(PERSIAN)) return console.log("persian: no sources, left as built");
  const GROUPED = 50;
  for (const spec of PERSIAN_WORKS) {
    if (!want(spec.slug)) continue;
    const chapters: ShastraChapter[] = [];
    const sections: ShastraSection[] = [];
    for (const part of spec.parts) {
      const dir = path.join(PERSIAN, part.path);
      const category = JSON.parse(fs.readFileSync(path.join(dir, "_cat.json"), "utf8")) as { Title: string; Poems: Array<{ FullUrl: string }> };
      const listed = category.Poems.map((poem) => poem.FullUrl.split("/").at(-1)!).filter((slug) => !part.poems || slug in part.poems);
      if (listed.length !== (part.poems ? Object.keys(part.poems).length : listed.length) || !listed.length) throw new Error(`persian: poems missing in ${part.path}`);
      const poems = listed.map((slug, at) => {
        const poem = JSON.parse(fs.readFileSync(path.join(dir, `${slug}.json`), "utf8")) as GanjoorPoem;
        const title = poem.Title.replace(/\s+/g, " ").trim();
        const [head, ...rest] = title.split(" - ");
        return { slug, title, head, subtitle: rest.join(" - "), number: Number(slug.match(/^sh(\d+)$/)?.[1] ?? at + 1), shown: persianNumber(head), rows: poemRows(poem) };
      });
      // A part of prose is in parts, not poems.
      const prose = poems.every((poem) => poem.rows.filter((row) => row.kind !== "verse").length * 2 >= poem.rows.length);
      const unitOf = (head: string) => part.unit ?? PERSIAN_UNITS.find(([pattern]) => pattern.test(head))?.[1] ?? (prose ? { bn: "অংশ", en: "Part" } : { bn: "কবিতা", en: "Poem" });
      // Where no title has a number (فصل اول…), each is numbered by its place among its kind; where some have, those that haven't
      // (a مناجات among the Masnavi's parts) are named alone.
      const unnumbered = poems.every((poem) => poem.shown === undefined);
      const lengths = poems.map((poem) => poem.rows.length).sort((a, b) => a - b);
      // Rubāʿīs and fragments: most a couplet or two, none named, all verse.
      const grouped = !part.poems && lengths[Math.floor(lengths.length / 2)] <= 2 && poems.every((poem) => !poem.subtitle && poem.rows.every((row) => row.kind === "verse"));
      const own: ShastraChapter[] = [];
      if (grouped) {
        for (let at = 0; at < poems.length; at += GROUPED) {
          const some = poems.slice(at, at + GROUPED);
          const unit = unitOf(some[0].head);
          const numbers = some.map((poem) => String(poem.shown ?? poem.number));
          own.push({
            ref: [part.id, String(at / GROUPED + 1)],
            label:
              some.length > 1
                ? { bn: `${unit.bn} ${bnDigits(numbers[0])}–${bnDigits(numbers.at(-1)!)}`, en: `${unit.en}s ${numbers[0]}–${numbers.at(-1)}` }
                : { bn: `${unit.bn} ${bnDigits(numbers[0])}`, en: `${unit.en} ${numbers[0]}` },
            section: part.title,
            cite: { bn: `${unit.bn} `, en: `${unit.en} ` },
            segments: some.map((poem) => ({ fa: poem.rows.map((row) => row.text).join("<br>") })),
            numbers,
            kinds: some.map(() => "verse" as const),
          });
        }
      } else {
        const counts = new Map<string, number>();
        for (const poem of poems) {
          const unit = unitOf(poem.head);
          counts.set(unit.en, (counts.get(unit.en) ?? 0) + 1);
          const shown = poem.shown ?? (unnumbered ? counts.get(unit.en) : undefined);
          const label = part.poems?.[poem.slug] ?? (shown !== undefined ? { bn: `${unit.bn} ${bnDigits(shown)}`, en: `${unit.en} ${shown}` } : unit);
          own.push({
            ref: [part.id, String(poem.number)],
            label,
            section: part.title,
            cite: { bn: `${label.bn}:`, en: `${label.en}:` },
            heading: { text: poem.title, lang: "fa", script: "Aran" },
            segments: poem.rows.map((row) => ({ fa: row.text })),
            kinds: poem.rows.map((row) => row.kind),
          });
        }
      }
      chapters.push(...own);
      // Listed by name where the poems have names of their own (the Masnavi's "بخش ۱ - سرآغاز"), each beside its number.
      const byName = !grouped && (Boolean(part.poems) || poems.some((poem) => poem.subtitle || poem.shown === undefined));
      const refs = sectionsOf(own, () => part.id)[0].chapters.map((ref, at) => {
        const poem = poems[at];
        const original = byName && !part.poems ? poem.subtitle || (poem.shown === undefined ? poem.title : "") : "";
        return original ? { ...ref, original: { text: original, lang: "fa", script: "Aran" } } : ref;
      });
      if (sections.some((each) => each.id === part.id)) throw new Error(`persian: two sections ${part.id} in ${spec.slug}`);
      sections.push({
        id: part.id,
        title: part.title,
        ...(byName ? { list: true } : {}),
        ...(part.group ? { group: part.group } : {}),
        ...(part.subgroup ? { subgroup: part.subgroup } : {}),
        ...(part.poems ? {} : { original: { text: category.Title.replace(/\s+/g, " ").trim(), lang: "fa", script: "Aran" } }),
        chapters: refs,
      });
    }
    const inner: ShastraInner[] | undefined = spec.inner?.map((each) => ({
      id: each.id,
      title: each.title,
      about: each.about,
      from: sections.find((section) => section.id === each.from)!.chapters[0].ref,
      to: sections.find((section) => section.id === each.to)!.chapters.at(-1)!.ref,
    }));
    writeWork(
      {
        slug: spec.slug,
        title: spec.title,
        originalTitles: spec.originalTitles,
        author: spec.author,
        date: spec.date,
        period: spec.period,
        about: spec.about,
        segmentName: spec.segmentName,
        versions: [PERSIAN_VERSION],
        sections,
        ...(inner ? { inner } : {}),
      },
      chapters
    );
  }
}

const PERSIAN_SLUGS = PERSIAN_WORKS.map((work) => work.slug);
if (PERSIAN_SLUGS.some(want)) buildPersian();


/**
 * Every chapter address, by work, for src/proxy.ts: chapters are rendered on first visit, so an address
 * that names no chapter is turned away there with a 404, rather than rendered and kept.
 */
function writeRoutes() {
  const routes: Record<string, string[]> = {};
  for (const slug of fs.readdirSync(OUT).filter((name) => fs.existsSync(path.join(OUT, name, "work.json")))) {
    const work = JSON.parse(fs.readFileSync(path.join(OUT, slug, "work.json"), "utf8")) as ShastraWork;
    if (work.unlisted) continue;
    routes[slug] = work.sections.flatMap((section) => section.chapters.map((chapter) => chapter.ref.join("/")));
  }
  writeJson(path.join(OUT, "routes.json"), routes);
}

writeRoutes();
