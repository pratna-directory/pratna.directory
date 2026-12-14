/**
 * The Avesta's sources, read for scripts/build-shastra.mts.
 *
 * Geldner's edition (Avesta, the Sacred Books of the Parsis, 1886–96) as TITUS gives it (assets/books/Avesta/TITUS):
 * every book, chapter, paragraph (Geldner's verse, the unit the Avesta is cited by, Y 28.1) and line, in the
 * Hoffmann-style transcription with Geldner's punctuation (: and ::). TITUS marks each run of text with its language
 * in the span's id: ii + ja (Young Avestan) or aa (Old Avestan, the Gāθās), with suffixes for formulas and
 * repetitions; iipz Pazand, iip and cept Pahlavi, iit Sanskrit, x line numbers and correction marks, vod
 * cross-references. Only the Avestan is read. A raised ring is the ring of ā̊ and å, a raised v the ᵛ of xᵛ and ŋᵛ.
 *
 * CAB's linguistic corpus (Cantera, assets/books/Avesta/CAB): a newer critical text, without repetitions, each stanza
 * marked with the Geldner verse it is (corresp="#GY28.1"); read as a second edition beside Geldner's where it has
 * the verse. Its other spellings and slips are corrected word by word in CAB_CORRECTIONS.
 *
 * The English: the Sacred Books of the East's (Mills, Darmesteter) and others' as avesta.org gives them (readEnglish),
 * placed beside Geldner's verses by number, allowing for where a translator numbers otherwise (placeEnglish).
 */
import fs from "node:fs";
import path from "node:path";

export interface GeldnerVerse {
  book: string;
  chapter: string;
  paragraph: string;
  /** The verse's lines, in transcription, with Geldner's punctuation. */
  lines: string[];
}

export interface GeldnerChapter {
  book: string;
  chapter: string;
  /** TITUS's title for the chapter, where it has one (Hōrmezd Yašt). */
  subtitle?: string;
  verses: GeldnerVerse[];
}

const decode = (text: string) => text.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/** Words corrected, in either source: each slip as it stands, and what the other edition and the language have. */
const corrected = (text: string, corrections: Record<string, string>) =>
  text
    .split(" ")
    .map((word) => corrections[word.normalize("NFC")] ?? word)
    .join(" ");

/** TITUS's slips that would put a wrong letter into the script, checked against CAB's reading of the same words. */
export const TITUS_CORRECTIONS: Record<string, string> = {
  // ṣ without its caron (Y 67.4; CAB and TITUS elsewhere: aṣ̌aiia).
  "aṣaiia.": "aṣ̌aiia.",
  // w for β (N 91–92; CAB: aiβiiā̊ŋhaiiā̊ṇti).
  "aiwiiā̊ŋhaiiā̊ṇti.": "aiβiiā̊ŋhaiiā̊ṇti.",
  "aiwiiā̊ŋh[a]iiā̊ṇti.": "aiβiiā̊ŋh[a]iiā̊ṇti.",
};

/**
 * A TITUS span's text: its links' words, raised marks as the letters' own, entities decoded. A raised ring with no
 * letter before it (after a word's dot, H 2.12, FrW 11.1) belongs to none and is dropped.
 */
function spanText(html: string): string {
  const text = decode(
    html
      .replace(/<SUP>̊<\/SUP>/gi, "̊")
      .replace(/<SUP>v<\/SUP>/gi, "ᵛ")
      .replace(/<[^>]+>/g, "")
  )
    .normalize("NFC")
    .replace(/(^|[\s.])̊/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return corrected(text, TITUS_CORRECTIONS);
}

/** Geldner's Avesta from TITUS: each book's chapters, in order, with their verses and lines. */
export function readTitus(dir: string): Map<string, GeldnerChapter[]> {
  const books = new Map<string, GeldnerChapter[]>();
  const files = fs
    .readdirSync(dir)
    .filter((file) => /^avest\d+\.htm$/.test(file))
    .sort();
  let book = "";
  let chapter: GeldnerChapter | null = null;
  let verse: GeldnerVerse | null = null;
  let line: string[] | null = null;
  // Markers and Avestan text, in the order they come.
  const token = /<span id=h\d>[\s\S]*?(Book|Chapter|Paragraph|Verse):\s*([^<&\s]*)|<span id=subtitle>([^<]*)<\/span>|<span id=(ii(?:ja|aa)[a-z]*)\d*>([\s\S]*?)<\/span>/gi;
  for (const file of files) {
    const html = fs.readFileSync(path.join(dir, file), "utf8");
    for (const match of html.matchAll(token)) {
      const [, kind, value, subtitle, , avestan] = match;
      if (kind === "Book") {
        book = value;
        if (!books.has(book)) books.set(book, []);
        chapter = null;
        verse = null;
      } else if (kind === "Chapter") {
        chapter = { book, chapter: value, verses: [] };
        books.get(book)!.push(chapter);
        verse = null;
      } else if (kind === "Paragraph") {
        if (!chapter) {
          // A book without chapters (the Hādōxt Nask's fragments, the Nērangestān): one chapter, "".
          chapter = { book, chapter: "", verses: [] };
          books.get(book)!.push(chapter);
        }
        verse = { book, chapter: chapter.chapter, paragraph: value, lines: [] };
        chapter.verses.push(verse);
        line = null;
      } else if (kind === "Verse") {
        line = [];
        verse?.lines.push("");
      } else if (subtitle !== undefined) {
        if (chapter && !chapter.subtitle) chapter.subtitle = decode(subtitle).trim();
      } else if (avestan !== undefined && verse) {
        const text = spanText(avestan);
        if (!text) continue;
        if (!line || !verse.lines.length) {
          verse.lines.push("");
          line = [];
        }
        verse.lines[verse.lines.length - 1] = `${verse.lines[verse.lines.length - 1]} ${text}`.trim();
      }
    }
  }
  for (const chapters of books.values()) for (const each of chapters) for (const verse of each.verses) verse.lines = verse.lines.filter(Boolean);
  return books;
}

const ENTITIES: Record<string, string> = {
  acirc: "â", ocirc: "ô", icirc: "î", atilde: "ã", yacute: "ý", ecirc: "ê", quot: '"', ucirc: "û", aring: "å",
  ntilde: "ñ", nbsp: " ", amp: "&", mdash: "—", eacute: "é", lt: "<", gt: ">", copy: "©", Acirc: "Â", sect: "§",
  agrave: "à", ugrave: "ù", egrave: "è", ouml: "ö", Eacute: "É", uuml: "ü", scaron: "š", iuml: "ï", delta: "δ",
  circ: "ˆ", Atilde: "Ã", aacute: "á", iacute: "í", oacute: "ó", uacute: "ú", auml: "ä", rsquo: "’", lsquo: "‘",
  ldquo: "“", rdquo: "”", ndash: "–",
};
const decodeHtml = (text: string) =>
  text.replace(/&(#\d+|[a-zA-Z]+);/g, (whole, name: string) => (name.startsWith("#") ? String.fromCodePoint(Number(name.slice(1))) : (ENTITIES[name] ?? whole)));

/**
 * An English translation's verses, by chapter and number, from avesta.org's HTML: the chapters where `chapter`
 * matches (its first group the chapter's number), each verse a block beginning with its number ("12. …") and running
 * to the next. The translator's notes (cells of class NOTE) and note marks (<SUP>) are left out, and a number that
 * doesn't follow the one before it in order is read as a note's, not a verse's. Italics are kept.
 */
export function readEnglish(
  html: string,
  chapter: RegExp | null,
  options: {
    /** The page sets the Avestan beside the English, a row's first cell (the Gāhs, the Nyāyišns): left out. */
    besideAvestan?: boolean;
    /** Verses begin at headings ("1. Ohrmazd.", the Sīrōza's days), which are kept as their first words. */
    headingVerses?: boolean;
  } = {}
): Map<string, Map<string, string>> {
  let clean = html
    .replace(/\r\n?/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<TD\b[^>]*CLASS="?NOTE"?[^>]*>[\s\S]*?(?=<\/TD>|<TD\b|<\/TR>)/gi, "")
    .replace(/<SUP>[\s\S]*?<\/SUP>/gi, "");
  if (options.besideAvestan) clean = clean.replace(/(<TR\b[^>]*>\s*)<TD\b[^>]*>[\s\S]*?(?=<TD\b|<\/TR>)/gi, "$1");
  if (options.headingVerses) clean = clean.replace(/<H([4-6])\b[^>]*>([\s\S]*?)<\/H\1>/gi, "<P>$2<P>");
  const starts = chapter ? [...clean.matchAll(new RegExp(chapter.source, chapter.flags.includes("g") ? chapter.flags : chapter.flags + "g"))].map((m) => ({ at: m.index!, id: m[1] })) : [{ at: 0, id: "" }];
  const chapters = new Map<string, Map<string, string>>();
  starts.forEach(({ at, id }, index) => {
    const slice = clean.slice(at, starts[index + 1]?.at ?? clean.length);
    const text = decodeHtml(
      slice
        // Headings are titles ("5. ABAN YASHT"), not verses.
        .replace(/<H(\d)\b[^>]*>[\s\S]*?<\/H\1>/gi, "\n")
        .replace(/<(P|BR|TD|TR|DT|DD|LI|DIV|TABLE|CENTER)\b[^>]*>/gi, "\n")
        .replace(/<\/(P|TD|DT|DD|H\d|DIV|LI)>/gi, "\n")
        .replace(/<(\/?)(I|EM)\b[^>]*>/gi, (_, close: string) => `<${close}i>`)
        .replace(/<(?!\/?i>)[^>]+>/gi, "")
    );
    const verses = chapters.get(id) ?? new Map<string, string>();
    // Where verses begin: a number starting a block ("12." with its text after it, or alone on its line), taken if
    // it's past the last; or, inside a block, where the translator runs verses together ("… Hadhanaepata. 2. And …",
    // "(2) which was"), taken only if it's the very next number.
    const marker = /(^|\n)[ \t]*(\d+)\.(?=\s)|(?<=[\s.;:!?,)\]])\((\d+)\)(?=\s)|(?<=[.;:!?)\]"'’”]\s+)(\d+)\.(?=\s+[A-Z(['"‘“])/g;
    let current: string | null = null;
    let from = 0;
    let last = -1;
    const close = (to: number) => {
      if (current !== null) verses.set(current, `${verses.get(current) ?? ""} ${text.slice(from, to)}`);
    };
    for (const match of text.matchAll(marker)) {
      const atStart = match[2] !== undefined;
      const n = Number(match[2] ?? match[3] ?? match[4]);
      if (atStart ? n <= last : n !== last + 1) continue;
      close(match.index!);
      current = String(n);
      last = n;
      from = match.index! + match[0].length;
    }
    close(text.length);
    for (const [n, verse] of verses) verses.set(n, verse.replace(/\s+/g, " ").replace(/<i>\s*<\/i>/g, "").trim());
    chapters.set(id, verses);
  });
  return chapters;
}

/**
 * A word's consonants, much as English renders Avestan: ϑ and th as t, δ and dh as d, š ṣ̌ š́ and sh as s, x and kh
 * as k, γ and gh as g, β and w as v, ŋ and ng as n, ii and y as y, uu and v as v; vowels and marks dropped. So
 * Zarathushtra and zaraϑuštrahe are both zrtstr, Fravashi and fravašinąm frvs.
 */
export function skeleton(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFD")
    .replace(/ᵛ/g, "v")
    .replace(/th|ϑ|θ/g, "t")
    .replace(/dh|δ/g, "d")
    .replace(/sh|zh/g, (pair) => pair[0])
    .replace(/kh|x/g, "k")
    .replace(/gh|γ/g, "g")
    .replace(/[βw]/g, "v")
    .replace(/ng|ŋ/g, "n")
    .replace(/\p{M}/gu, "")
    .replace(/ii/g, "y")
    .replace(/uu/g, "v")
    .replace(/[^a-z]/g, "")
    .replace(/[aeiouə]/g, "")
    .replace(/(.)\1+/g, "$1");
}

const ENGLISH_STOP = new Set(
  "and the that this with which who whom what when where while unto thou thee thy thine your yours ours their them they these those there then than from into upon have hath hast shall will would should could being been were also even every each other such some all any more most very only yea nay o".split(" ")
);

/** The names and terms in an English verse, as skeletons: its capitalised words, not those that open sentences. */
const englishNames = (text: string) =>
  [...text.replace(/<[^>]+>/g, " ").matchAll(/\b[A-Z][a-z'’-]{3,}\b/g)]
    .map(([word]) => word.replace(/['’-]/g, ""))
    .filter((word) => !ENGLISH_STOP.has(word.toLowerCase()))
    .map(skeleton)
    .filter((each) => each.length >= 3);

/** How much of an English verse's names the Avestan verse has: 0 to 1, or null where the English names none. */
export function likeness(english: string, avestan: string[]): number | null {
  const names = englishNames(english);
  if (!names.length) return null;
  const words = avestan
    .join(" ")
    .split(/[\s.:]+/)
    .map(skeleton)
    .filter((each) => each.length >= 3);
  const found = names.filter((name) => words.some((word) => word.startsWith(name) || (word.length >= 4 && name.startsWith(word))));
  return found.length / names.length;
}

/**
 * The dialogue's turns, which have few names to go by: Zarathuštra's question (dātarə gaēϑanąm astuuaitinąm, "O
 * Maker of the material world") and Ahura Mazdā's answer (āat̰ mraot̰ ahurō mazdā̊, "Ahura Mazda answered"). A turn
 * beside the same turn counts for, beside the other against.
 */
function dialogue(english: string, avestan: string[]): number {
  const text = avestan.join(" ").normalize("NFC");
  const asks = /^dātarə\. gaēϑanąm|pərəsat̰\. zaraϑuštrō/.test(text);
  const answers = /^āat̰\. mraot̰\. ahurō\. mazdā̊/.test(text);
  if (!asks && !answers) return 0;
  const englishAsks = /Maker of the material world|asked Ahura Mazda/i.test(english);
  const englishAnswers = /Ahura Mazda answered|answered Ahura Mazda/i.test(english);
  if (!englishAsks && !englishAnswers) return 0;
  return (asks && englishAsks) || (answers && englishAnswers) ? 0.5 : -0.5;
}

/**
 * The English beside Geldner's verses, by number, allowing for a translator who numbers otherwise from some point
 * on: Darmesteter splits Yašt 4's third verse in two, so from Geldner's 4 his number is one more. Each of Geldner's
 * verses takes the English verse its number plus an offset (−2 to 2), the offsets chosen together over the chapter
 * (Viterbi): an English verse scores by the names it shares with the Avestan, the offset 0 a little more, and a
 * change of offset costs much, so that it changes only where several verses running agree, not on one name's chance
 * likeness (Druj and drājō). An English verse left over where the offset grows is joined to the verse before it,
 * with its number. Returns the texts by Geldner's paragraph, and how many verses moved off their own number.
 */
export function placeEnglish(verses: GeldnerVerse[], english: Map<string, string>): { texts: Map<string, string>; moved: number } {
  const OFFSETS = [-2, -1, 0, 1, 2];
  // Dear enough that only a long run of verses agreeing (Yašt 4's eight, Vīdēvdād 7's twelve) moves the English, not
  // two or three verses whose names happen to match a neighbour's; a verse the English lacks (Vd 9.55, printed with
  // 56 as one) says nothing either way.
  const CHANGE = 1.5;
  const numbers = verses.map((verse) => (/^\d+$/.test(verse.paragraph) ? Number(verse.paragraph) : null));
  const score = (j: number, k: number) => {
    const n = numbers[j];
    if (n === null) return 0;
    const text = english.get(String(n + k));
    if (!text) return 0;
    return (likeness(text, verses[j].lines) ?? 0.15) + dialogue(text, verses[j].lines) + (k === 0 ? 0.1 : 0);
  };
  const m = verses.length;
  const texts = new Map<string, string>();
  if (!m || !english.size) return { texts, moved: 0 };
  // A chapter begins at its own numbers: starting off them costs as much as any change.
  let best = OFFSETS.map((k) => score(0, k) - (k === 0 ? 0 : CHANGE));
  const back: number[][] = [];
  for (let j = 1; j < m; j++) {
    const row: number[] = [];
    best = OFFSETS.map((k, a) => {
      let top = -Infinity;
      let from = 0;
      OFFSETS.forEach((_, b) => {
        const value = best[b] - (a === b ? 0 : CHANGE);
        if (value > top) [top, from] = [value, b];
      });
      row[a] = from;
      return top + score(j, k);
    });
    back.push(row);
  }
  const offset = new Array<number>(m);
  let at = best.indexOf(Math.max(...best));
  for (let j = m - 1; j >= 0; j--) {
    offset[j] = OFFSETS[at];
    if (j > 0) at = back[j - 1][at];
  }
  const used = new Set<number>();
  let moved = 0;
  verses.forEach((verse, j) => {
    const n = numbers[j];
    if (n === null) return;
    const text = english.get(String(n + offset[j]));
    if (!text) return;
    texts.set(verse.paragraph, text);
    used.add(n + offset[j]);
    if (offset[j]) moved++;
  });
  // The English verses no Geldner verse took, in their order: before the verse that took the next number (Yašt 4's
  // 4, where the offset grows, with the verse after it), or else after the one that took the number before.
  const placedAt = new Map<number, string>();
  verses.forEach((verse, j) => numbers[j] !== null && used.has(numbers[j]! + offset[j]) && placedAt.set(numbers[j]! + offset[j], verse.paragraph));
  const last = Math.max(...numbers.filter((each): each is number => each !== null));
  for (const [number, text] of [...english].sort((a, b) => Number(b[0]) - Number(a[0]))) {
    const n = Number(number);
    // Only within the run of Geldner's numbers: numbers past the chapter's last verse are the translator's notes.
    if (!text || used.has(n) || n > last + 2) continue;
    const after = [...placedAt.keys()].filter((each) => each > n).sort((a, b) => a - b)[0];
    const before = [...placedAt.keys()].filter((each) => each < n).sort((a, b) => b - a)[0];
    if (after !== undefined && after - n <= 2) {
      const paragraph = placedAt.get(after)!;
      texts.set(paragraph, `${number}. ${text} ${after}. ${texts.get(paragraph)!.replace(new RegExp(`^${after}\\. `), "")}`);
      placedAt.delete(after);
      placedAt.set(n, paragraph);
    } else if (before !== undefined) {
      const paragraph = placedAt.get(before)!;
      texts.set(paragraph, `${texts.get(paragraph)} ${number}. ${text}`);
    }
  }
  return { texts, moved };
}

/** CAB's slips, corrected where the build would otherwise put a wrong letter into the script. */
export const CAB_CORRECTIONS: Record<string, string> = {
  // w for ə, a typing slip (VS2.14a, VS6.35a, VS9.34b, VS9.35b).
  "aδβanwm.": "aδβanəm.",
  "para.hiṇcaiiwn.": "para.hiṇcaiiən.",
  "narwm.": "narəm.",
  // A dot above left without its letter (N91.4a): yezi, "if", as elsewhere.
  "̇ezi.": "yezi.",
};

/** CAB's stanzas by the Geldner verse they are ("Y 28.1"), each its text in transcription, lines joined. */
export function readCab(file: string): Map<string, string> {
  const xml = fs.readFileSync(file, "utf8");
  const verses = new Map<string, string[]>();
  for (const div of xml.matchAll(/<div\b([^>]*)>([\s\S]*?)(?=<div\b|<\/text>)/g)) {
    const refs = [...(div[1].match(/corresp="([^"]*)"/)?.[1] ?? "").matchAll(/#G([A-Za-z]+)(\d+)\.(\d+)/g)].map(([, book, chapter, verse]) => `${book} ${chapter}.${verse}`);
    if (refs.length !== 1) continue;
    const lines = [...div[2].matchAll(/<ab\b([^>]*)>([\s\S]*?)<\/ab>/g)]
      .filter(([, attrs]) => !/xml:lang="(pal|pes|paz)"/.test(attrs) && !/xml:id="Head/.test(attrs))
      .map(([, , body]) =>
        decode(
          body
            .replace(/<note[\s\S]*?<\/note>/g, " ")
            .replace(/<(foreign|w)\b[^>]*xml:lang="(?!av")[^"]*"[^>]*>[\s\S]*?<\/\1>/g, " ")
            .replace(/<[^>]+>/g, "")
        )
          // Cross-references in braces ({= Y. ,ab}) are the editors'.
          .replace(/\{[^}]*\}/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          // A line's own letter (the Hādōxt Nask's "a    uštā."), where every Avestan word ends in its dot.
          .replace(/^[a-z] (?=\S)/, "")
      )
      .map((text) => corrected(text.normalize("NFC"), CAB_CORRECTIONS))
      .filter((text) => text && !/^Paragraph:/.test(text))
      // A stanza recited again in full (Y 28.3d after a–c) is the ritual's repetition, not more text.
      .filter((text, index, all) => !index || text.replace(/\s+/g, " ") !== all.slice(0, index).join(" ").replace(/\s+/g, " "));
    if (!lines.length) continue;
    const ref = refs[0];
    verses.set(ref, [...(verses.get(ref) ?? []), ...lines]);
  }
  return new Map([...verses].map(([ref, lines]) => [ref, lines.join("<br>")]));
}
