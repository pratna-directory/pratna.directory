/**
 * The hadith collections' sources, read for build-shastra.mts: fawazahmed0's hadith-api for the Sunni books (each an
 * Arabic, an English and mostly a Bengali edition, hadith by hadith, with the books' ranges of numbers), sunnah.com's
 * bāb headings for them and its pages of six more books, and the Shia Four Books as
 * extract.mjs pulls them out of ThaqalaynData (its tree of volumes, books and chapters, and each hadith's Arabic and
 * human English translations; the machine translations beside them are left out).
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export interface ApiHadith {
  hadithnumber: number;
  arabicnumber?: number;
  text: string;
  grades: Array<{ name: string; grade: string }>;
  reference: { book: number; hadith: number };
}

interface ApiEdition {
  metadata: { name: string; sections: Record<string, string>; section_details: Record<string, { hadithnumber_first: number; hadithnumber_last: number }> };
  hadiths: ApiHadith[];
}

/**
 * A Sunni book's hadiths in order, each with its Arabic, its English, its Bengali (where hadith-api has the book in
 * Bengali; "" where not), the book (kitāb) it stands in and its place there.
 */
export function readApiBook(
  dir: string,
  id: string
): Array<{ number: number; kitab: string; arabic: string; english: string; bengali: string; grades: ApiHadith["grades"]; reference: ApiHadith["reference"] }> {
  const read = (lang: string) => JSON.parse(fs.readFileSync(path.join(dir, `${lang}-${id}.json`), "utf8")) as ApiEdition;
  const arabic = read("ara");
  const english = read("eng");
  const bengali = new Map(fs.existsSync(path.join(dir, `ben-${id}.json`)) ? read("ben").hadiths.map((hadith) => [hadith.hadithnumber, hadith.text]) : []);
  // Each kitāb's range of numbers. A hadith's own reference is sometimes missing (book 0), so the range decides, and a
  // number outside every range stays with the kitāb before it.
  const ranges = Object.entries(arabic.metadata.section_details)
    .filter(([, range]) => range.hadithnumber_last > 0)
    .map(([kitab, range]) => ({ kitab, first: range.hadithnumber_first, last: range.hadithnumber_last }));
  let kitab = ranges[0].kitab;
  return arabic.hadiths.map((hadith, at) => {
    const own = english.hadiths[at];
    if (own.hadithnumber !== hadith.hadithnumber) throw new Error(`${id}: the editions part at ${hadith.hadithnumber}`);
    const within = (range: (typeof ranges)[number]) => hadith.hadithnumber >= range.first && hadith.hadithnumber <= range.last;
    kitab = (ranges.find((range) => range.kitab === String(hadith.reference.book) && within(range)) ?? ranges.find(within))?.kitab ?? kitab;
    return { number: hadith.hadithnumber, kitab, arabic: hadith.text, english: own.text, bengali: bengali.get(hadith.hadithnumber) ?? "", grades: own.grades, reference: hadith.reference };
  });
}

export interface ThaqalaynNode {
  titles: { ar?: string; en?: string };
  part_type: string;
  local: number;
  children: string[];
  verses: string[];
}

export interface ThaqalaynBook {
  nodes: Record<string, ThaqalaynNode>;
  hadith: Record<string, { ar?: string[]; en?: Record<string, string[]>; local: number }>;
}

export const readThaqalayn = (dir: string, book: string) => JSON.parse(fs.readFileSync(path.join(dir, `${book}.json`), "utf8")) as ThaqalaynBook;

/**
 * A book's chapters (the nodes that hold hadiths), in order, with the node above each and its hadiths in order. The
 * hadiths are those whose path runs on from the chapter's: a chapter's own list leaves some out (its entries without a
 * path), so it isn't read.
 */
export function thaqalaynChapters(book: ThaqalaynBook, root: string): Array<{ path: string; node: ThaqalaynNode; parent: string; verses: string[] }> {
  const within = new Map<string, string[]>();
  for (const at of Object.keys(book.hadith)) {
    const chapter = at.slice(0, at.lastIndexOf(":"));
    if (!within.has(chapter)) within.set(chapter, []);
    within.get(chapter)!.push(at);
  }
  for (const list of within.values()) list.sort((a, b) => book.hadith[a].local - book.hadith[b].local);
  const out: Array<{ path: string; node: ThaqalaynNode; parent: string; verses: string[] }> = [];
  const walk = (at: string) => {
    for (const child of book.nodes[at]?.children ?? []) {
      const node = book.nodes[child];
      if (!node) continue;
      if (within.has(child)) out.push({ path: child, node, parent: at, verses: within.get(child)! });
      else walk(child);
    }
  };
  walk(root);
  return out;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export const decodeEntities = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) =>
    code[0] === "#" ? String.fromCodePoint(code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : Number(code.slice(1))) : (ENTITIES[code.toLowerCase()] ?? whole)
  );

/** A title as plain text: its markup and entities gone, its spaces single. */
export const plainTitle = (html: string) => decodeEntities(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();

/** Arabic as the reader shows it: the sources' direction marks gone, line breaks kept, spaces single. */
export const hadithArabic = (text: string) =>
  text
    .replace(/[‎‏]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n+ */g, "<br>")
    .replace(/^(<br>)+|(<br>)+$/g, "")
    .trim();

/**
 * A translation's HTML as the reader shows it: footnote marks ([1]) and links go, their text kept where a link is
 * a Qurʾān reference; the transliterations set apart (iTxt) become italics; the raised honorifics (Allah<sup>azwj</sup>)
 * stay raised.
 */
export function hadithEnglish(html: string): string {
  return decodeEntities(
    html
      .replace(/<sup>\s*\[\d+\]\s*<\/sup>/g, "")
      .replace(/<span class="i[a-zA-Z]*Txt">([\s\S]*?)<\/span>/g, "<i>$1</i>")
      .replace(/<(\/?)(i|b|sup)\b[^>]*>/gi, (_, close: string, tag: string) => `\u0001${close}${tag.toLowerCase()}\u0002`)
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, "")
  )
    .replace(/</g, "‹")
    .replace(/\u0001/g, "<")
    .replace(/\u0002/g, ">")
    .replace(/<sup>\s*<\/sup>/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n+ */g, "<br>")
    .replace(/^(<br>)+|(<br>)+$/g, "")
    .trim();
}

/** Markup whose tags pair up: a closing tag with nothing open goes, and what is left open is closed at the end. */
function balanced(html: string): string {
  const open: string[] = [];
  const out = html.replace(/<(\/?)(i|b|sup)>/g, (whole, close: string, tag: string) => {
    if (!close) return open.push(tag), whole;
    if (open.at(-1) !== tag) return "";
    open.pop();
    return whole;
  });
  return out + open.reverse().map((tag) => `</${tag}>`).join("");
}

/** An Arabic text's words, without vowels and with alif, yāʾ and tāʾ marbūṭa made one, for matching editions. */
export const arabicWords = (arabic: string) =>
  arabic
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0621-\u064A\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

/** How much of one text's words are in another's. */
export const within = (part: string[], whole: Set<string>) => part.filter((word) => whole.has(word)).length / Math.max(1, part.length);

/** An iHadis hadith's Bengali, with its narrator, which iHadis heads it with, where the translation doesn't name him. */
export function ihadisBengali(item: { narrator: string | null; bengali: string }) {
  // Not its "বর্ণনাকারী" (a narrator) where it names none.
  const name = item.narrator === "বর্ণনাকারী" ? "" : (item.narrator?.replace(/^[‘’']/, "").split(/\s+/)[0] ?? "");
  // Its footnote marks too ([১]).
  const bengali = item.bengali.replace(/\[[০-৯]+\]/g, "");
  return name && !bengali.includes(name) ? `${item.narrator} থেকে বর্ণিত। ${bengali}` : bengali;
}

/**
 * Kitābs sunnah.com lacks, from iHadis (`ihadis/<book>-kitabs.json`: each kitāb's sections and hadiths as its API gives
 * them): Mishkāt's 25 and 26. Its sections are a bāb's three parts (প্রথম অনুচ্ছেদ…), as sunnah.com's are, and named in
 * Bengali only; the bābs are numbered in order from 1. Its Arabic in 26 ends with an Urdu note of the grade and
 * source (اسنادہ ضعیف، رواہ احمد …), which is cut. Returns each kitāb as readSunnahBook does, with each hadith's Bengali.
 */
export const ihadisArabic = (text: string) =>
  text.replace(/\s*(?:(?:متفق علیہ|اسنادہ|سندہ|صحیح|حسن\s*،|ضعیف|لم اجدہ)[\s\S]*?)?رواہ[\s\S]*$/, "").trim();

/** An iHadis hadith's numbers in the book: '৫৬০৮-[৪৩] - ৫৬০৯-[৪৪]' is 5608 and 5609. */
export const ihadisNumbers = (label: string) =>
  [...label.replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit))).matchAll(/(\d+)-\[(\d+)\]/g)].map(([, number, inBook]) => ({ number: +number, inBook: +inBook }));

export function readIhadisKitabs(file: string) {
  if (!fs.existsSync(file)) return [];
  const kitabs = JSON.parse(fs.readFileSync(file, "utf8")) as Array<{
    chapter: { id: number; arabicTitle: string };
    sections: Array<{ id: number; title: string }>;
    hadiths: Array<{ sectionId: number; arabic: string; narrator: string | null; translation: string; displayLabel: string }>;
  }>;
  const parts = ["প্রথম", "দ্বিতীয়", "তৃতীয়"].map((part) => part.normalize("NFD"));
  const arabicParts = ["الفصل الأول", "الفصل الثاني", "الفصل الثالث"];
  return kitabs.map(({ chapter, sections, hadiths }) => {
    const items: SunnahItem[] = [];
    const bengali = new Map<SunnahItem, string>();
    const babs = new Map<number, Bab>();
    let names: string[] = [];
    for (const section of sections) {
      // Normalized, as iHadis writes য় now as one letter, now as two.
      const [, name, part] = section.title.normalize("NFD").match(/^(.*) - (\S+) অনুচ্ছেদ$/) ?? [];
      if (!name || !parts.includes(part)) throw new Error(`${file}: section "${section.title}"`);
      if (names.at(-1) !== name) names = [...names, name];
      const at = parts.indexOf(part);
      babs.set(section.id, { number: `${names.length}${"abc"[at]}`, arabic: arabicParts[at], english: `Section ${at + 1}`, bengali: name.normalize("NFC") });
    }
    let section = -1;
    for (const hadith of hadiths) {
      if (hadith.sectionId !== section) {
        section = hadith.sectionId;
        items.push({ bab: babs.get(section)! });
      }
      const numbers = ihadisNumbers(hadith.displayLabel);
      if (!numbers.length) throw new Error(`${file}: label "${hadith.displayLabel}"`);
      const arabic = ihadisArabic(hadith.arabic);
      if (/[ہیۓ۔]/.test(arabic)) throw new Error(`${file}: Urdu left in ${hadith.displayLabel}`);
      const item: SunnahItem = { hadith: { number: numbers.map(({ number }) => number).join(", "), inBook: numbers[0].inBook, english: "", arabic, grade: "" } };
      items.push(item);
      bengali.set(item, ihadisBengali({ narrator: hadith.narrator, bengali: hadith.translation }));
    }
    return { page: String(chapter.id), english: "", arabic: chapter.arabicTitle.replace(/[\u064B-\u0652]/g, ""), items, bengali };
  });
}

/** A hadith from another edition, to fill a row by: its Arabic, and the Bengali or English it has. */
type ArabicSource = { arabic: string; narrator: string | null; bengali: string; english?: string; id?: number };

/**
 * A book of hadith-json (AhmedBaset's, `hadith-json/<book>.json`, from sunnah.com), as a source of Arabic and English
 * for the rows iHadis can't fill: the chains sunnah.com gives a row of their own ("another chain", Tirmidhī 2787.2),
 * and Mālik's sayings iHadis has beside the wrong hadith (Muwaṭṭaʾ 1597).
 */
export function readHadithJson(file: string): ArabicSource[] {
  if (!fs.existsSync(file)) return [];
  const book = JSON.parse(fs.readFileSync(file, "utf8")) as { hadiths: Array<{ idInBook: number; arabic: string; english?: { narrator?: string; text?: string } }> };
  return book.hadiths.map((hadith) => ({
    id: hadith.idInBook,
    // On one line, as hadith-api's are (its lines break inside a name: وعبد،⏎بن حميد).
    arabic: (hadith.arabic ?? "").replace(/\s*\n\s*/g, " "),
    narrator: null,
    bengali: "",
    english: [hadith.english?.narrator, hadith.english?.text].filter(Boolean).join(" ").replace(/\s+/g, " ").trim(),
  }));
}

/**
 * The hadiths of another edition (hadith-json's) that no row has, given rows of their own: the Muwaṭṭaʾ's sayings of
 * Mālik hadith-api leaves out (hadith-json's 1718–1721), Muslim's chains for a hadith told again (1154). Each is found
 * among the rows by its words (four in five of them in one row, or nine in ten in the two after the last found, where
 * a row cuts it in two; of rows as alike, the one nearest the last found), and
 * one found nowhere goes after the row the hadith before it was found in, numbered on from it as hadith-api numbers a
 * row's second part (1597.2, then 1597.3). Bāb headings it gives as hadiths (باب الحد في الخمر) and lines of fewer than
 * four words are left out. Returns the numbers added.
 */
export function addMissing<T extends { number: number; arabic: string; english: string; bengali: string }>(
  hadiths: T[],
  items: ArabicSource[],
  make: (after: T, number: number, item: ArabicSource) => T
) {
  const words = hadiths.map((hadith) => new Set(arabicWords(hadith.arabic)));
  const seen = new Map<string, number[]>();
  words.forEach((set, at) => set.forEach((word) => seen.set(word, [...(seen.get(word) ?? []), at])));
  const after = new Map<number, ArabicSource[]>();
  let last = -1;
  for (const item of items) {
    const own = arabicWords(item.arabic);
    if (own.length < 4) continue;
    const counts = new Map<number, number>();
    for (const word of new Set(own)) for (const at of seen.get(word) ?? []) counts.set(at, (counts.get(at) ?? 0) + 1);
    const scored = [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([at]) => ({ at, score: within(own, words[at]) }));
    const best = Math.max(0, ...scored.map(({ score }) => score));
    if (best >= 0.8) {
      last = scored.filter(({ score }) => score >= best - 0.05).sort((a, b) => Math.abs(a.at - last - 1) - Math.abs(b.at - last - 1))[0].at;
      continue;
    }
    if (last < 0 || /^\s*باب\s/.test(item.arabic.replace(/[\u064B-\u0652]/g, ""))) continue;
    // Not where the two rows after hold it between them, the hadith cut in two (Muslim 5543 and its "(…/...)" 5544).
    const next = [words[last + 1], words[last + 2]].filter(Boolean);
    if (next.length === 2 && within(own, next[0]) >= 0.5 && within(own, new Set([...next[0], ...next[1]])) >= 0.9) {
      last++;
      continue;
    }
    after.set(last, [...(after.get(last) ?? []), item]);
  }
  const taken = new Set(hadiths.map((hadith) => hadith.number));
  const added: number[] = [];
  const result: T[] = [];
  hadiths.forEach((hadith, at) => {
    result.push(hadith);
    let number = hadith.number;
    for (const item of after.get(at) ?? []) {
      // On from the row before: 1597.2 after 1597, 1561.3 after 1561.2.
      do number = Math.round((Number.isInteger(number) ? number + 0.2 : number + 0.1) * 10) / 10;
      while (taken.has(number));
      taken.add(number);
      result.push(make(hadith, number, item));
      added.push(number);
    }
  });
  hadiths.splice(0, hadiths.length, ...result);
  return added;
}

/**
 * Arabic from iHadis for the hadiths hadith-api has none for: some rows have only a translation, and some nothing at
 * all, where the hadith is lost (Tirmidhī 391, 455). The two are aligned by the Arabic both have; each run of rows
 * without it takes the iHadis hadiths between its two neighbours' (both found there): a row with Bengali the one whose
 * Bengali is most like its own, the rest in order. A row that had nothing takes iHadis's Bengali too. Returns the
 * numbers filled.
 */
export function fillIhadisArabic(
  source: string | ArabicSource[],
  hadiths: Array<{ number: number; arabic: string; english: string; bengali: string }>,
  skip = new Set<number>()
) {
  if (typeof source === "string" && !fs.existsSync(source)) return [];
  const items = (typeof source === "string" ? (JSON.parse(fs.readFileSync(source, "utf8")) as ArabicSource[]) : source)
    .filter((item) => item.arabic?.trim())
    .map((item) => ({ item, words: new Set(arabicWords(item.arabic)), bengali: bengaliWords(item.bengali ?? "") }));
  const seen = new Map<string, number[]>();
  items.forEach(({ words }, at) => words.forEach((word) => seen.set(word, [...(seen.get(word) ?? []), at])));
  // The best, and of those as good (a hadith told twice), the one nearest the last found.
  let near = 0;
  const found = (arabic: string) => {
    const words = new Set(arabicWords(arabic));
    const counts = new Map<number, number>();
    for (const word of words) {
      const list = seen.get(word);
      if (list && list.length < 40) for (const at of list) counts.set(at, (counts.get(at) ?? 0) + 1);
    }
    // Those sharing the most rare words, and those just after the last found, for a hadith of common words only.
    const candidates = new Set([
      ...[...counts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30)
        .map(([at]) => at),
      ...Array.from({ length: 30 }, (_, k) => near - 5 + k).filter((at) => at >= 0 && at < items.length),
    ]);
    const scored = [...candidates].map((at) => ({ at, score: within([...words], items[at].words) + within([...items[at].words], words) }));
    const best = Math.max(...scored.map(({ score }) => score));
    if (!(best > 1.2)) return -1;
    near = scored.filter(({ score }) => score >= best - 0.05).sort((a, b) => Math.abs(a.at - near) - Math.abs(b.at - near))[0].at;
    return near;
  };
  const at = hadiths.map((hadith) => (hadith.arabic.trim() ? found(hadith.arabic) : -1));
  const used = new Set(at.filter((each) => each >= 0));
  const filled: number[] = [];
  const fill = (hadith: (typeof hadiths)[number], item: number) => {
    used.add(item);
    // Without the numbers iHadis puts before its parts (৬৮১-قال مالك).
    hadith.arabic = items[item].item.arabic.replace(/[০-৯]+-?/g, " ").replace(/[ \t]+/g, " ").trim();
    if (!hadith.english.trim() && !hadith.bengali.trim()) hadith.bengali = ihadisBengali(items[item].item);
    if (!hadith.english.trim() && items[item].item.english) hadith.english = items[item].item.english;
    filled.push(hadith.number);
  };
  for (let start = 0; start < hadiths.length; ) {
    if (hadiths[start].arabic.trim()) {
      start++;
      continue;
    }
    let end = start;
    while (end < hadiths.length && !hadiths[end].arabic.trim()) end++;
    const before = start - 1;
    const after = end;
    const run = hadiths.slice(start, end).filter((hadith) => !skip.has(hadith.number));
    start = end;
    if (before < 0 || after >= hadiths.length || at[before] < 0 || at[after] <= at[before] || at[after] - at[before] > run.length + 4) continue;
    // What lies between the neighbours' own, though a hadith told twice may have matched it elsewhere too.
    let free = Array.from({ length: at[after] - at[before] - 1 }, (_, k) => at[before] + 1 + k);
    // Rows with Bengali: the one whose Bengali is most like it.
    const rest = run.filter((hadith) => {
      if (!hadith.bengali.trim()) return true;
      const own = bengaliWords(hadith.bengali);
      const [best, next] = free.map((k) => ({ k, score: within([...own], items[k].bengali) })).sort((a, b) => b.score - a.score);
      // Most alike, or clearly more alike than the next, as two translations may be (Muwaṭṭaʾ 994: 0.49, the next 0.13).
      if (!best || !(best.score >= 0.5 || (best.score >= 0.3 && best.score >= 2 * (next?.score ?? 0)))) return true;
      fill(hadith, best.k);
      free = free.filter((k) => k !== best.k);
      return false;
    });
    // The rest in order: all of them where as many are left as rows, or where they have nothing at all; else those with
    // a translation, where as many are left as they, the bare ones being numbers with no hadith (Tirmidhī 1561.2).
    const told = rest.filter((hadith) => hadith.english.trim() || hadith.bengali.trim());
    if (rest.length === free.length || (!told.length && free.length)) rest.slice(0, free.length).forEach((hadith, k) => fill(hadith, free[k]));
    else if (told.length === free.length) told.forEach((hadith, k) => fill(hadith, free[k]));
  }
  return filled;
}

const bengaliWords = (text: string) => new Set(text.replace(/[^\u0980-\u09FF\s]/g, " ").split(/\s+/).filter((word) => word.length > 2));

/**
 * Bengali from iHadis (`ihadis/<book>.json`, every hadith of the book as its API gives it) for the hadiths hadith-api
 * leaves without, each found by its Arabic's words among iHadis's hadiths sharing its rarer words: one holding nearly
 * all of its words (and a third of the other's in it), or, where iHadis cuts a long hadith in parts (Tirmidhī 824),
 * the parts it holds, in order. Not where the hadith found is a neighbour's too, one with its Bengali (Tirmidhī 815.2,
 * which iHadis has with 815: it's there already), and only once: where hadith-api cuts one in two (1185, 1185.2) it
 * goes on the first. Returns how many it filled.
 */
export function fillIhadisGaps(file: string, hadiths: Array<{ number: number; arabic: string; bengali: string }>) {
  if (!fs.existsSync(file)) return 0;
  const items = (JSON.parse(fs.readFileSync(file, "utf8")) as Array<{ arabic: string; narrator: string | null; bengali: string }>)
    .filter((item) => item.arabic?.trim() && item.bengali?.trim())
    .map((item) => ({ item, words: new Set(arabicWords(item.arabic)) }));
  // Words in fewer than 30 of iHadis's hadiths, to find the candidates by.
  const seen = new Map<string, number[]>();
  items.forEach(({ words }, at) => words.forEach((word) => seen.set(word, [...(seen.get(word) ?? []), at])));
  const alike = (words: Set<string>, at: number) => {
    const own = items[at].words;
    // How much of iHadis's hadith is in this one, and of this one in it.
    const part = within([...own], words);
    const whole = within([...words], own);
    return { part, whole, holds: whole >= 0.85 && part >= 0.3, inside: part >= 0.9 && whole >= 0.2 };
  };
  const used = new Set<number>();
  let filled = 0;
  hadiths.forEach((hadith, index) => {
    if (hadith.bengali.trim() || !hadith.arabic.trim()) return;
    const words = new Set(arabicWords(hadith.arabic));
    if (words.size < 8) return;
    const counts = new Map<number, number>();
    for (const word of words) {
      const list = seen.get(word);
      if (list && list.length < 30) for (const at of list) counts.set(at, (counts.get(at) ?? 0) + 1);
    }
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([at]) => ({ at, ...alike(words, at) }));
    const found = top.filter((each) => each.holds || each.inside).sort((a, b) => b.part + b.whole - (a.part + a.whole))[0];
    if (!found || used.has(found.at)) return;
    const neighbours = [...hadiths.slice(Math.max(0, index - 2), index), ...hadiths.slice(index + 1, index + 3)];
    if (neighbours.some((other) => other.bengali.trim() && other.arabic.trim() && alike(new Set(arabicWords(other.arabic)), found.at).holds)) return;
    // The parts of a hadith iHadis cuts up, from the one found: those after it that are in this one too.
    const parts = [found.at];
    if (!found.holds) while (items[parts.at(-1)! + 1] && !used.has(parts.at(-1)! + 1) && alike(words, parts.at(-1)! + 1).inside) parts.push(parts.at(-1)! + 1);
    parts.forEach((at) => used.add(at));
    // Without iHadis's own sub-number (১১৮৫/১.).
    hadith.bengali = parts.map((at) => ihadisBengali(items[at].item).replace(/^[০-৯]+\/[০-৯]+\.\s*/, "")).join(" ");
    filled++;
  });
  return filled;
}

/**
 * A Bengali translation from hadith-api as the reader shows it: the stray danda it opens with, its footnote marks
 * ([1]), the publishers' numbers for it and the Muwaṭṭaʾ's own numbering (রেওয়ায়ত ১.) gone. Where the grade ends the text after a footnote mark
 * (Abū Dāwūd's: … যেতেন।[1] সহীহ।), it goes on a line under the text.
 */
export function hadithBengali(text: string, gradeAtEnd = false): string {
  const clean = (part: string) =>
    part
      .replace(/\[\d+\]/g, "")
      // Notes on the Islamic Foundation's edition: which the translation follows from here (Bukhārī 1395, 2047), a
      // number it gives twice (Muslim 5127).
      .replace(/\s*\[?\s*[০-৯0-9]+\s*নং\s*হাদীস[^\]]*?সংস্করণ\s*অবলম্বনে\s*করা\s*\S+\s*\]?/g, "")
      .replace(/\s*\[বিঃদ্রঃ[^\]]*ফাউন্ডেশন[^\]]*\]/g, "")
      // The publishers' own numbers for the hadith, which some add at the end ((আধুনিক প্রকাশনী- ১, ইসলামিক ফাউন্ডেশন)).
      .replace(/\s*\([^()]*(?:আধুনিক\s*প্রকাশনী|ইসলামিক\s*ফাউন্ডেশন|ইসলাম[িী]ক\s*সেন্টার)[^()]*\)/g, "")
      // And without the brackets, or with one of them, or half of it: any run of the names with their numbers
      // (১৬১৮(ক), [১৫২৩], শেষাংশ, নাই) and what's between (Bukhārī 1738, 5245, 5609; Muslim 155, 1508).
      .replace(
        /\s*,?\s*[[(]?(?:\s*(?:আধুনিক\s*প্রকাশনী|ইসলাম[িী]ক?\s*ফাউন্ডেশন(?:\s*বাংলাদেশ)?|ইসলাম[িী]ক\s*সেন্টার)\s*[ঃ:.\-–]?(?:\s*[,.]?\s*(?:[০-৯0-9]+(?:\s*\/?\s*\([ক-হ০-৯]\))?|\[[০-৯0-9]+\]|নাই|নেই|অনুচ্ছেদ|শেষাংশ))*\s*[,.;]?)+\s*[\])]?/g,
        ""
      )
      .replace(/</g, "‹")
      .replace(/\s+/g, " ")
      .trim();
  let body = text.replace(/[\u200b\u00ad]/g, "").replace(/^\s*।\s*/, "").replace(/^রেওয়ায়ত\s*[০-৯0-9]+\.\s*/, "");
  let grade = "";
  const graded = gradeAtEnd && body.match(/^([\s\S]*)\[\d+\]\s*([^[\]]{1,200})$/);
  if (graded) [body, grade] = [graded[1], graded[2]];
  body = clean(body);
  grade = clean(grade);
  // On a line of its own, not in italics: Bengali has no italic, and a slanted one is faked.
  return grade ? `${body}<br>${grade}` : body;
}

export interface Bab {
  number: string;
  english: string;
  arabic: string;
  /** Its name in Bengali, for the kitābs from iHadis, which names them in Bengali only. */
  bengali?: string;
}

/** A hadith's number in sunnah.com's reference to it: 'Sahih Muslim 8a' is 8a, 'Sahih Muslim Introduction 8' Introduction 8. */
const sunnahNumber = (ref: string) => ref.replace(/^.*?\s+(?=(?:Introduction\s+)?\d)/, "").trim();

/**
 * sunnah.com's bāb (chapter) headings for a book hadith-api has, as tools collected them from its pages (each page's
 * headings and hadith references in the order they stand), each under the hadith it stands before. A hadith is found
 * by sunnah.com's place for it (book 3, hadith 12) or, where the two number alike, by its number; a heading before a
 * hadith found neither way waits for the next. Where sunnah.com numbers differently (Muslim, as ʿAbd al-Bāqī did),
 * its number for each hadith found comes too.
 */
export function sunnahBabs(
  file: string,
  hadiths: Array<{ number: number; reference: ApiHadith["reference"]; arabic?: string; english?: string; bengali?: string }>,
  pagesDir?: string
): { babs: Map<number, Bab[]>; refs: Map<number, string>; kitabs: Map<number, string> } {
  const babs = new Map<number, Bab[]>();
  const refs = new Map<number, string>();
  const kitabs = new Map<number, string>();
  if (!fs.existsSync(file)) return { babs, refs, kitabs };
  const pages = JSON.parse(fs.readFileSync(file, "utf8")) as Array<{ page: string; events: Array<{ bab?: string; en?: string; ar?: string; ref?: string; inbook?: string }> }>;
  // Where hadith-api splits what sunnah.com shows as one hadith (Bukhari 652–654), the heading goes before the first.
  const byPlace = new Map<string, number>();
  for (const hadith of hadiths) {
    const key = `${hadith.reference.book}:${hadith.reference.hadith}`;
    if (!byPlace.has(key)) byPlace.set(key, hadith.number);
  }
  const numbers = new Set(hadiths.map((hadith) => hadith.number));
  const order = new Map(hadiths.map((hadith, index) => [hadith.number, index]));
  const hasText = (hadith: (typeof hadiths)[number]) => Boolean(hadith.arabic?.trim() || hadith.english?.trim() || hadith.bengali?.trim());
  const place = (inbook = "") => {
    const match = inbook.match(/^(?:Book (\d+)|Introduction), (?:Hadith|Narration) (\d+)/);
    return match ? byPlace.get(`${match[1] ?? 0}:${match[2]}`) : undefined;
  };
  // 402b is hadith-api's 402.2.
  const asNumber = (own: string) => {
    const match = own.match(/^(\d+)\s*([a-z])?$/);
    return match ? Number(match[1]) + (match[2] && match[2] !== "a" ? (match[2].charCodeAt(0) - 96) / 10 : 0) : undefined;
  };
  const events = pages.flatMap((page) => page.events);
  const found = events.filter((event) => event.ref && place(event.inbook) !== undefined);
  const alike = found.filter((event) => asNumber(sunnahNumber(event.ref!)) === place(event.inbook)).length > found.length * 0.8;
  // Where the two number differently, hadith-api's places are too often missing or doubled to find sunnah.com's
  // hadiths by; its pages, where saved, find them by their English.
  if (!alike && pagesDir && fs.existsSync(path.join(pagesDir, "pages.json"))) return sunnahByText(pagesDir, hadiths);
  for (const page of pages) {
    let waiting: Bab[] = [];
    for (const event of page.events) {
      if (event.bab !== undefined) {
        waiting.push({ number: event.bab, english: event.en ?? "", arabic: (event.ar ?? "").replace(/^[-–\s]+/, "") });
        continue;
      }
      const own = sunnahNumber(event.ref ?? "");
      let at = place(event.inbook);
      // Several shown as one (3711, 3712) are found by the first.
      const first = asNumber(own.split(/\s*[,-]\s*/)[0]);
      if (at === undefined && alike) at = numbers.has(first ?? NaN) ? first : undefined;
      if (at === undefined) continue;
      // sunnah.com shows as one what hadith-api has as several, the in-book place on the last (Bukhārī 652, 653, 654:
      // 652 and 653 have none): the heading goes before the first, by sunnah.com's list where the numbers agree, else
      // before the hadiths with text and no place of their own that come just before.
      if (alike) at = Math.min(at, ...own.split(/\s*[,-]\s*/).map(asNumber).filter((number): number is number => number !== undefined && numbers.has(number) && number <= at! && number > at! - 10));
      else
        for (let index = order.get(at)! - 1; index >= 0 && hadiths[index].reference.book === 0 && hasText(hadiths[index]); index--) at = hadiths[index].number;
      if (!alike) refs.set(at, own);
      // Its kitāb is the page it is on (Bukhārī 521, which hadith-api leaves without one).
      else kitabs.set(at, page.page === "introduction" ? "0" : page.page);
      if (waiting.length) babs.set(at, [...(babs.get(at) ?? []), ...waiting]);
      waiting = [];
    }
  }
  return { babs, refs, kitabs };
}

/** A hadith's number is sunnah.com's through the book, or "" where it gives none; inBook, its place in its kitāb. */
export type SunnahItem = { bab: Bab } | { hadith: { number: string; inBook: number; english: string; arabic: string; grade: string } };

/**
 * A book as sunnah.com shows it, from its pages as tools saved them (a kitāb to a page, in the order its index lists
 * them): each kitāb's names, and its bāb headings and hadiths in order, each hadith with its English, its Arabic and
 * its grade where sunnah.com gives one, numbered as sunnah.com cites it.
 */
export function readSunnahBook(dir: string): Array<{ page: string; english: string; arabic: string; items: SunnahItem[] }> {
  const pages = JSON.parse(fs.readFileSync(path.join(dir, "pages.json"), "utf8")) as string[];
  const inner = (html: string, pattern: RegExp) => html.match(pattern)?.[1] ?? "";
  return pages.map((page) => {
    const html = zlib.gunzipSync(fs.readFileSync(path.join(dir, `${page}.html.gz`))).toString("utf8");
    const items: SunnahItem[] = [];
    const starts = [...html.matchAll(/<div class=chapter>|<div class="actualHadithContainer/g)].map((match) => match.index!);
    starts.forEach((start, at) => {
      const part = html.slice(start, starts[at + 1] ?? html.length);
      if (part.startsWith("<div class=chapter>")) {
        items.push({
          bab: {
            number: plainTitle(inner(part, /<div class=[ae]chapno>([\s\S]*?)<\/div>/)).replace(/[()]/g, ""),
            english: plainTitle(inner(part, /<div class=englishchapter>([\s\S]*?)<\/div>/)).replace(/^Chapter:\s*/, ""),
            arabic: plainTitle(inner(part, /<div class="arabicchapter arabic">([\s\S]*?)<\/div>/)).replace(/^[-–\s]+/, ""),
          },
        });
        return;
      }
      // Its number through the book, where sunnah.com gives one ('Bulugh al-Maram 2'); some have only their place.
      const ref = plainTitle(inner(part, /<td><b>Reference<\/b><\/td><td>&nbsp;:&nbsp;<a [^>]*>([^<]*)<\/a>/));
      if (!ref && !part.includes("<!-- Begin hadith -->")) return;
      const narrated = inner(part, /<div class=hadith_narrated>([\s\S]*?)<\/div>/);
      const details = inner(part, /<div class=text_details>([\s\S]*?)<\/div>\s*<div class=clear>/);
      const english = balanced(hadithEnglish([narrated, details].filter((text) => text.trim()).join("<br>")));
      // The Arabic without its editor's notes (Bulūgh's, set under it) and their marks.
      const arabic = hadithArabic(
        plainTitle(
          inner(part, /<div class="arabic_hadith_full arabic">([\s\S]*?)<\/div>\s*<\/div>\s*<!-- End hadith -->/)
            .replace(/<span class="arabic arabic_annotation">[\s\S]*?<\/span>/g, "")
            .replace(/<sup>[\s\S]*?<\/sup>/g, "")
        )
      );
      const grade = [...part.matchAll(/<td class=english_grade[^>]*>([\s\S]*?)<\/td>/g)]
        .map((match) => plainTitle(match[1]))
        .filter((text) => text && !/^Grade\s*:?$/i.test(text))
        .join(" ");
      const inBook = Number(part.match(/<td>(?:In-book|Sunnah\.com) reference<\/td><td>&nbsp;:&nbsp;(?:[^<,]*, )?(?:Hadith|Narration) (\d+)/)?.[1] ?? 0);
      // Where there is none, its number through the book may be given only as its book reference (al-Adab al-Mufrad's)
      // or its Arabic reference (ad-Dārimī's).
      const through = part.match(/<td>Arabic(?:\/English book)? reference<\/td><td>&nbsp;:(?:&nbsp;)?\s*[^<]*?Hadith (\d+)/)?.[1] ?? "";
      items.push({ hadith: { number: ref ? sunnahNumber(ref) : through, inBook, english, arabic, grade } });
    });
    return { page, english: plainTitle(inner(html, /<div class="book_page_english_name">([\s\S]*?)<\/div>/)), arabic: plainTitle(inner(html, /<div class="book_page_arabic_name arabic">([\s\S]*?)<\/div>/)), items };
  });
}

/**
 * sunnah.com's bāb headings for a book hadith-api has but numbers differently (Muslim, as ʿAbd al-Bāqī did), from its
 * pages as saved whole (`readSunnahBook`), each under the hadith it stands before: sunnah.com's hadiths found in
 * hadith-api by their English, which is the same translation, in order (the nearest unused hadith with the same
 * opening, from where the last was found). Each hadith found gets sunnah.com's number and its kitāb, the page it is
 * on. A heading before a hadith not found waits for the next.
 */
function sunnahByText(dir: string, hadiths: Array<{ number: number; english?: string; arabic?: string; bengali?: string }>) {
  const babs = new Map<number, Bab[]>();
  const refs = new Map<number, string>();
  const kitabs = new Map<number, string>();
  const key = (html: string) => html.replace(/<[^>]*>/g, " ").toLowerCase().replace(/[^a-z]/g, "").slice(0, 80);
  const byKey = new Map<string, number[]>();
  hadiths.forEach((hadith, index) => {
    if (!hadith.english?.trim() || !(hadith.arabic?.trim() || hadith.bengali?.trim())) return;
    const own = key(hadith.english);
    if (own.length >= 12) byKey.set(own, [...(byKey.get(own) ?? []), index]);
  });
  const used = new Set<number>();
  let from = 0;
  for (const page of readSunnahBook(dir)) {
    const kitab = page.page === "introduction" ? "0" : page.page;
    let waiting: Bab[] = [];
    // sunnah.com's hadiths not found since the last that was, each with the headings before it.
    let missed: Array<{ own: string; babs: Bab[] }> = [];
    for (const item of page.items) {
      if ("bab" in item) {
        waiting.push(item.bab);
        continue;
      }
      const index = (byKey.get(key(item.hadith.english)) ?? []).find((at) => !used.has(at) && at >= from - 10 && at <= from + 80);
      if (index === undefined) {
        missed.push({ own: item.hadith.number, babs: waiting });
        waiting = [];
        continue;
      }
      // hadith-api's rows not found between the two, as many as sunnah.com's, are those hadiths (Muslim 853, which
      // has only its Bengali, is sunnah.com's 387): they take their numbers and headings.
      const between: number[] = [];
      // Rows with no text at all are not shown.
      const shown = (at: number) => Boolean(hadiths[at].english?.trim() || hadiths[at].arabic?.trim() || hadiths[at].bengali?.trim());
      for (let at = index - 1; at >= from && !used.has(at) && between.length < missed.length; at--) if (shown(at)) between.unshift(at);
      const pairs = [...between.map((at, n) => ({ at, ...missed[missed.length - between.length + n] })), { at: index, own: item.hadith.number, babs: waiting }];
      for (const { at, own, babs: before } of pairs) {
        used.add(at);
        const number = hadiths[at].number;
        kitabs.set(number, kitab);
        refs.set(number, own);
        if (before.length) babs.set(number, [...(babs.get(number) ?? []), ...before]);
      }
      // Headings before hadiths left unpaired wait for the next.
      const unpaired = missed.slice(0, missed.length - between.length).flatMap((each) => each.babs);
      if (unpaired.length) {
        const first = hadiths[pairs[0].at].number;
        babs.set(first, [...unpaired, ...(babs.get(first) ?? [])]);
      }
      from = index + 1;
      waiting = [];
      missed = [];
    }
  }
  return { babs, refs, kitabs };
}
