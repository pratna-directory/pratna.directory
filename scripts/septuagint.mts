/**
 * The Septuagint's sources (assets/books/Septuagint): Rahlfs's edition of 1935 as the CATSS electronic text gives it
 * (Eliran Wong's LXX-Rahlfs-1935, its words run into verses), with the second text of the books he prints twice, and
 * Swete's Cambridge edition (1909–30) in Open Greek and Latin's TEI. See buildSeptuagint in build-shastra.mts.
 */
import fs from "node:fs";
import path from "node:path";

export interface Bilingual {
  bn: string;
  en: string;
}

/**
 * A book as the work has it, in Rahlfs's order: its key in Rahlfs's text (and in his second text, where he prints
 * two), its id in the work's addresses, how it's cited, its names, its Greek title, its part of the work, and its
 * file in Swete's edition (with the chapters of that book it has, where Swete's book is larger: his 2 Esdras is
 * Ezra and Nehemiah together).
 */
export interface SeptuagintBook {
  key: string;
  second?: string;
  id: string;
  cite: string;
  bn: string;
  en: string;
  greek: string;
  group: Bilingual;
  swete?: string;
  sweteChapters?: [from: number, to: number];
}

const LAW = { bn: "বিধান", en: "Law" };
const HISTORIES = { bn: "ইতিহাস", en: "Histories" };
const POETRY = { bn: "কাব্য ও প্রজ্ঞা", en: "Poetry and Wisdom" };
const PROPHETS = { bn: "নবীদের বই", en: "Prophets" };

const book = (key: string, id: string, cite: string, bn: string, en: string, greek: string, group: Bilingual, swete?: string, more: Partial<SeptuagintBook> = {}): SeptuagintBook => ({
  key,
  id,
  cite,
  bn,
  en,
  greek,
  group,
  ...(swete ? { swete } : {}),
  ...more,
});

/** Rahlfs's order: the Law, the histories, the poetry and wisdom, the prophets. */
export const SEPTUAGINT_BOOKS: SeptuagintBook[] = [
  book("Gen", "gen", "Gen", "আদিপুস্তক", "Genesis", "Γένεσις", LAW, "tlg001"),
  book("Exod", "exod", "Exod", "যাত্রাপুস্তক", "Exodus", "Ἔξοδος", LAW, "tlg002"),
  book("Lev", "lev", "Lev", "লেবীয় পুস্তক", "Leviticus", "Λευιτικόν", LAW, "tlg003"),
  book("Num", "num", "Num", "গণনা পুস্তক", "Numbers", "Ἀριθμοί", LAW, "tlg004"),
  book("Deut", "deut", "Deut", "দ্বিতীয় বিবরণ", "Deuteronomy", "Δευτερονόμιον", LAW, "tlg005"),
  book("JoshB", "josh", "Josh", "যিহোশূয়", "Joshua", "Ἰησοῦς", HISTORIES, "tlg006", { second: "JoshA" }),
  book("JudgB", "judg", "Judg", "বিচারকর্তৃগণ", "Judges", "Κριταί", HISTORIES, "tlg008", { second: "JudgA" }),
  book("Ruth", "ruth", "Ruth", "রূত", "Ruth", "Ῥούθ", HISTORIES, "tlg010"),
  book("1Sam", "1sam", "1 Sam", "১ শমূয়েল", "1 Samuel", "Βασιλειῶν Αʹ", HISTORIES, "tlg011"),
  book("2Sam", "2sam", "2 Sam", "২ শমূয়েল", "2 Samuel", "Βασιλειῶν Βʹ", HISTORIES, "tlg012"),
  book("1Kgs", "1kgs", "1 Kgs", "১ রাজাবলি", "1 Kings", "Βασιλειῶν Γʹ", HISTORIES, "tlg013"),
  book("2Kgs", "2kgs", "2 Kgs", "২ রাজাবলি", "2 Kings", "Βασιλειῶν Δʹ", HISTORIES, "tlg014"),
  book("1Chr", "1chr", "1 Chr", "১ বংশাবলি", "1 Chronicles", "Παραλειπομένων Αʹ", HISTORIES, "tlg015"),
  book("2Chr", "2chr", "2 Chr", "২ বংশাবলি", "2 Chronicles", "Παραλειπομένων Βʹ", HISTORIES, "tlg016"),
  book("1Esdr", "1esd", "1 Esd", "১ এস্‌দ্রাস", "1 Esdras", "Ἔσδρας Αʹ", HISTORIES, "tlg017"),
  book("Ezra", "ezra", "Ezra", "ইষ্রা", "Ezra", "Ἔσδρας Βʹ", HISTORIES, "tlg018", { sweteChapters: [1, 10] }),
  book("Neh", "neh", "Neh", "নহিমিয়", "Nehemiah", "Ἔσδρας Βʹ", HISTORIES, "tlg018", { sweteChapters: [11, 23] }),
  book("Esth", "esth", "Esth", "ইষ্টের", "Esther", "Ἐσθήρ", HISTORIES, "tlg019"),
  book("Jdt", "jdt", "Jdt", "যুদিথ", "Judith", "Ἰουδίθ", HISTORIES, "tlg020"),
  book("TobBA", "tob", "Tob", "টোবিত", "Tobit", "Τωβίτ", HISTORIES, "tlg021", { second: "TobS" }),
  book("1Mac", "1macc", "1 Macc", "১ মাকাবীয়", "1 Maccabees", "Μακκαβαίων Αʹ", HISTORIES, "tlg023"),
  book("2Mac", "2macc", "2 Macc", "২ মাকাবীয়", "2 Maccabees", "Μακκαβαίων Βʹ", HISTORIES, "tlg024"),
  book("3Mac", "3macc", "3 Macc", "৩ মাকাবীয়", "3 Maccabees", "Μακκαβαίων Γʹ", HISTORIES, "tlg025"),
  book("4Mac", "4macc", "4 Macc", "৪ মাকাবীয়", "4 Maccabees", "Μακκαβαίων Δʹ", HISTORIES, "tlg026"),
  book("Ps", "ps", "Ps", "গীতসংহিতা", "Psalms", "Ψαλμοί", POETRY, "tlg027"),
  book("Od", "odes", "Odes", "স্তোত্রমালা", "Odes", "Ὠδαί", POETRY, "tlg028"),
  book("Prov", "prov", "Prov", "হিতোপদেশ", "Proverbs", "Παροιμίαι", POETRY, "tlg029"),
  book("Qoh", "eccl", "Eccl", "উপদেশক", "Ecclesiastes", "Ἐκκλησιαστής", POETRY, "tlg030"),
  book("Cant", "song", "Song", "পরমগীত", "Song of Songs", "Ἆισμα", POETRY, "tlg031"),
  book("Job", "job", "Job", "ইয়োব", "Job", "Ἰώβ", POETRY, "tlg032"),
  book("Wis", "wis", "Wis", "শলোমনের প্রজ্ঞা", "Wisdom of Solomon", "Σοφία Σαλωμῶνος", POETRY, "tlg033"),
  book("Sir", "sir", "Sir", "সিরাখ", "Sirach", "Σοφία Σιραχ", POETRY, "tlg034"),
  book("PsSol", "pssol", "Pss Sol", "শলোমনের গীত", "Psalms of Solomon", "Ψαλμοὶ Σαλωμῶντος", POETRY, "tlg035"),
  book("Hos", "hos", "Hos", "হোশেয়", "Hosea", "Ὡσηέ", PROPHETS, "tlg036"),
  book("Amos", "amos", "Amos", "আমোষ", "Amos", "Ἀμώς", PROPHETS, "tlg037"),
  book("Mic", "mic", "Mic", "মীখা", "Micah", "Μιχαίας", PROPHETS, "tlg038"),
  book("Joel", "joel", "Joel", "যোয়েল", "Joel", "Ἰωήλ", PROPHETS, "tlg039"),
  book("Obad", "obad", "Obad", "ওবদিয়", "Obadiah", "Ἀβδιού", PROPHETS, "tlg040"),
  book("Jonah", "jonah", "Jonah", "যোনা", "Jonah", "Ἰωνᾶς", PROPHETS, "tlg041"),
  book("Nah", "nah", "Nah", "নহূম", "Nahum", "Ναούμ", PROPHETS, "tlg042"),
  book("Hab", "hab", "Hab", "হবক্কূক", "Habakkuk", "Ἀμβακούμ", PROPHETS, "tlg043"),
  book("Zeph", "zeph", "Zeph", "সফনিয়", "Zephaniah", "Σοφονίας", PROPHETS, "tlg044"),
  book("Hag", "hag", "Hag", "হগয়", "Haggai", "Ἀγγαῖος", PROPHETS, "tlg045"),
  book("Zech", "zech", "Zech", "সখরিয়", "Zechariah", "Ζαχαρίας", PROPHETS, "tlg046"),
  book("Mal", "mal", "Mal", "মালাখি", "Malachi", "Μαλαχίας", PROPHETS, "tlg047"),
  book("Isa", "isa", "Isa", "যিশাইয়", "Isaiah", "Ἠσαΐας", PROPHETS, "tlg048"),
  book("Jer", "jer", "Jer", "যিরমিয়", "Jeremiah", "Ἱερεμίας", PROPHETS, "tlg049"),
  book("Bar", "bar", "Bar", "বারুক", "Baruch", "Βαρούχ", PROPHETS, "tlg050"),
  book("Lam", "lam", "Lam", "বিলাপ", "Lamentations", "Θρῆνοι", PROPHETS, "tlg051"),
  book("EpJer", "epjer", "Ep Jer", "যিরমিয়ের পত্র", "Letter of Jeremiah", "Ἐπιστολὴ Ἰερεμίου", PROPHETS, "tlg052"),
  book("Ezek", "ezek", "Ezek", "যিহিষ্কেল", "Ezekiel", "Ἰεζεκιήλ", PROPHETS, "tlg053"),
  book("SusOG", "sus", "Sus", "সুসান্না", "Susanna", "Σουσάννα", PROPHETS, "tlg054", { second: "SusTh" }),
  book("DanOG", "dan", "Dan", "দানিয়েল", "Daniel", "Δανιήλ", PROPHETS, "tlg056", { second: "DanTh" }),
  book("BelOG", "bel", "Bel", "বেল ও ড্রাগন", "Bel and the Dragon", "Βὴλ καὶ Δράκων", PROPHETS, "tlg058", { second: "BelTh" }),
];

/** A book's text: its chapters, each its verses by number, in order. */
export type BookText = Map<string, Map<string, string>>;

/**
 * Rahlfs's text, by the keys of SEPTUAGINT_BOOKS: the main text's books and the second text's. The CATSS text has
 * neither punctuation nor capitals. Esther's additions and other subdivided verses run their parts into the verse,
 * each part after its letter in brackets ([a]); the letters are raised.
 */
export function readRahlfs(dir: string): Map<string, BookText> {
  const books = new Map<string, BookText>();
  for (const file of ["rahlfs_1935_main_text.json", "rahlfs_1935_alternate_text.json"]) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as Record<string, { chapters: Record<string, Record<string, string>> }>;
    for (const [key, { chapters }] of Object.entries(data)) {
      books.set(
        key,
        new Map(
          Object.entries(chapters).map(([chapter, verses]) => [
            chapter,
            new Map(Object.entries(verses).map(([verse, text]) => [verse, text.normalize("NFC").replace(/\s*\[([a-z]{1,2})\]\s*/g, (_, letter: string, at: number) => `${at ? " " : ""}<sup>${letter}</sup>`).replace(/\s+/g, " ").trim()])),
          ])
        )
      );
    }
  }
  return books;
}

/** Latin capitals the TEI uses for their Greek look-alikes inside Greek words in capitals (ΜΑΚAPΙΟΣ). */
const LOOKALIKES: Record<string, string> = { A: "Α", B: "Β", E: "Ε", Z: "Ζ", H: "Η", I: "Ι", K: "Κ", M: "Μ", N: "Ν", O: "Ο", P: "Ρ", T: "Τ", Y: "Υ", X: "Χ" };

/**
 * One verse of Swete's text from its TEI: the margin's notes and the page's footnotes (the critical apparatus, with
 * the witnesses' letters) left out, the line ends' hyphens closed up, and Latin look-alike capitals inside Greek
 * words made Greek.
 */
export function sweteVerse(xml: string): string {
  return xml
    .replace(/<note\b[\s\S]*?<\/note>/g, " ")
    .replace(/<head\b[\s\S]*?<\/head>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .normalize("NFC")
    .replace(/(\p{Script=Greek})[-‐]\s+(\p{Script=Greek})/gu, "$1$2")
    .replace(/\S+/g, (word) => (/\p{Script=Greek}/u.test(word) && /[ABEZHIKMNOPTYX]/.test(word) && !/[a-z]/.test(word) ? word.replace(/[ABEZHIKMNOPTYX]/g, (letter) => LOOKALIKES[letter]) : word))
    .replace(/\s+([,.·;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Swete's edition: each TEI file's book by its TLG id, its chapters and verses as the divisions number them. */
export function readSwete(dir: string): Map<string, BookText> {
  const books = new Map<string, BookText>();
  for (const id of fs.readdirSync(dir).filter((name) => /^tlg\d+$/.test(name))) {
    const file = fs.readdirSync(path.join(dir, id)).find((name) => name.endsWith(".xml") && !name.startsWith("__"));
    if (!file) continue;
    const xml = fs.readFileSync(path.join(dir, id, file), "utf8");
    const chapters: BookText = new Map();
    for (const part of xml.split(/<div type="textpart" subtype="chapter" n="/).slice(1)) {
      const chapter = part.slice(0, part.indexOf('"'));
      const verses = new Map<string, string>();
      for (const match of part.matchAll(/<div type="textpart" subtype="verse" n="([^"]+)">([\s\S]*?)<\/div>/g)) {
        const text = sweteVerse(match[2]);
        if (text) verses.set(match[1], verses.has(match[1]) ? `${verses.get(match[1])} ${text}` : text);
      }
      if (verses.size) chapters.set(chapter, verses);
    }
    if (chapters.size) books.set(id, chapters);
  }
  return books;
}

/**
 * The Hebrew chapters (the Tanakh's numbering) a chapter of the Septuagint renders, for linking the two: the same
 * chapter of the same book, but for the Psalms, which the Greek counts one behind for most of the book (its 9 is the
 * Hebrew's 9 and 10, its 113 the Hebrew's 114 and 115, its 114 and 115 both the Hebrew's 116, its 146 and 147 both
 * the Hebrew's 147; its 151 has no Hebrew); Jeremiah, whose oracles against the nations stand in the middle of the
 * Greek (25:14–31:44) and its chapters after them seven to ten behind; and 1 Kings (3 Kingdoms), whose 20 and 21 are
 * the Hebrew's 21 and 20. Empty for books the Tanakh doesn't have.
 */
const JEREMIAH: Record<number, number[]> = {
  25: [25, 49], 26: [46], 27: [50], 28: [51], 29: [47, 49], 30: [49], 31: [48], 32: [25], 33: [26], 34: [27], 35: [28], 36: [29], 37: [30], 38: [31],
  39: [32], 40: [33], 41: [34], 42: [35], 43: [36], 44: [37], 45: [38], 46: [39], 47: [40], 48: [41], 49: [42], 50: [43], 51: [44, 45],
};
export const TANAKH_BOOKS = new Set(["gen", "exod", "lev", "num", "deut", "josh", "judg", "ruth", "1sam", "2sam", "1kgs", "2kgs", "1chr", "2chr", "ezra", "neh", "esth", "ps", "prov", "eccl", "song", "job", "hos", "amos", "mic", "joel", "obad", "jonah", "nah", "hab", "zeph", "hag", "zech", "mal", "isa", "jer", "lam", "ezek", "dan"]);
export function hebrewChapters(id: string, chapter: number): number[] {
  if (!TANAKH_BOOKS.has(id)) return [];
  if (id === "ps") {
    if (chapter <= 8 || (chapter >= 148 && chapter <= 150)) return [chapter];
    if (chapter === 9) return [9, 10];
    if (chapter <= 112) return [chapter + 1];
    if (chapter === 113) return [114, 115];
    if (chapter === 114 || chapter === 115) return [116];
    if (chapter <= 145) return [chapter + 1];
    if (chapter === 146 || chapter === 147) return [147];
    return [];
  }
  if (id === "jer") return JEREMIAH[chapter] ?? [chapter];
  if (id === "1kgs" && (chapter === 20 || chapter === 21)) return [41 - chapter];
  return [chapter];
}

/**
 * Brenton's English (1844, eBible's USFM, assets/books/Septuagint/Brenton) by the work's books: each file's code
 * by book id. His Ezra is the whole of 2 Esdras (its first ten chapters are Ezra here; Nehemiah is a file of its
 * own), his Greek Esther and Daniel are files of their own, and his Prayer of Manasses is the twelfth of the Odes,
 * which he hasn't otherwise; he hasn't the Psalms of Solomon.
 */
const BRENTON: Record<string, string> = {
  gen: "GEN", exod: "EXO", lev: "LEV", num: "NUM", deut: "DEU", josh: "JOS", judg: "JDG", ruth: "RUT", "1sam": "1SA", "2sam": "2SA", "1kgs": "1KI", "2kgs": "2KI",
  "1chr": "1CH", "2chr": "2CH", "1esd": "1ES", ezra: "EZR", neh: "NEH", esth: "ESG", jdt: "JDT", tob: "TOB", "1macc": "1MA", "2macc": "2MA", "3macc": "3MA",
  "4macc": "4MA", ps: "PSA", odes: "MAN", prov: "PRO", eccl: "ECC", song: "SNG", job: "JOB", wis: "WIS", sir: "SIR", hos: "HOS", amos: "AMO", mic: "MIC", joel: "JOL",
  obad: "OBA", jonah: "JON", nah: "NAM", hab: "HAB", zeph: "ZEP", hag: "HAG", zech: "ZEC", mal: "MAL", isa: "ISA", jer: "JER", bar: "BAR", lam: "LAM", epjer: "LJE",
  ezek: "EZK", sus: "SUS", dan: "DAG", bel: "BEL",
};
export function readBrenton(dir: string, read: (file: string) => Map<string, Array<{ verse: string; text: string }>>): Map<string, Map<string, Array<{ verse: string; text: string }>>> {
  const files = fs.readdirSync(dir);
  const books = new Map<string, Map<string, Array<{ verse: string; text: string }>>>();
  for (const [id, code] of Object.entries(BRENTON)) {
    const file = files.find((name) => name.includes(`-${code}eng`));
    if (!file) continue;
    const book = read(path.join(dir, file));
    if (id === "ezra") for (const chapter of [...book.keys()]) if (Number(chapter) > 10) book.delete(chapter);
    if (id === "odes") books.set(id, new Map([["12", book.get("1") ?? []]]));
    else books.set(id, book);
  }
  return books;
}

/**
 * A chapter's verses laid on the rows of a text numbered as they are: each to the row of its number, a lettered
 * verse (1 Kings 2:35a, an addition to Esther) joined to its number's row where it hasn't a row of its own. What
 * has no row is counted, not placed.
 */
export function placeByNumber(rows: string[], verses: Array<{ verse: string; text: string }>): { placed: Map<string, string>; unplaced: number } {
  const have = new Set(rows);
  const placed = new Map<string, string>();
  let unplaced = 0;
  for (const { verse, text } of verses) {
    const row = have.has(verse) ? verse : have.has(verse.replace(/[a-z]+$/, "")) ? verse.replace(/[a-z]+$/, "") : null;
    if (!row || !text) {
      if (!row && text) unplaced++;
      continue;
    }
    placed.set(row, placed.has(row) ? `${placed.get(row)}<br>${text}` : text);
  }
  return { placed, unplaced };
}

/** Greek reduced to its letters, unaccented and in small letters, for comparing two texts' words. */
export function plainGreekWords(text: string): string[] {
  return text
    .replace(/<sup>[^<]*<\/sup>/g, " ")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ς/g, "σ")
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

/** How many of one verse's words another has, as a share of the first's: Rahlfs's words found in Swete's verse. */
export function wordRecall(of: string, inText: string): number {
  const words = plainGreekWords(of);
  if (!words.length) return 1;
  const pool = new Map<string, number>();
  for (const word of plainGreekWords(inText)) pool.set(word, (pool.get(word) ?? 0) + 1);
  let found = 0;
  for (const word of words) {
    const left = pool.get(word) ?? 0;
    if (left) {
      found++;
      pool.set(word, left - 1);
    }
  }
  return found / words.length;
}
