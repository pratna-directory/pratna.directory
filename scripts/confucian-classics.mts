/**
 * The Four Books and Five Classics beside the Analects and the Mengzi: James Legge's English of each, as Sacred
 * Texts gives it (its pages' text, in assets/books/Chinese Works/<work>/Derived/Sacred Texts), read into the
 * passages the builders line up with the Chinese; and the Spring and Autumn Annals' English, from the University of
 * Virginia's edition of Legge, entry by entry with its Chinese. See docs/shastra-notes.md.
 */
import fs from "node:fs";
import path from "node:path";

const read = <T,>(dir: string, ...parts: string[]): T => JSON.parse(fs.readFileSync(path.join(dir, ...parts), "utf8")) as T;
type Units = { units: Array<{ title: string; text: string }> };

/**
 * A Sacred Texts page's text as its paragraphs. The page's footnotes (after "Footnotes"), Legge's bracketed notes
 * ([1. …], which break into a paragraph at a page's foot) and their marks ([1], or a number on a line of its own)
 * are left out; a page number (p. 32) on a line of its own goes, and the paragraph it broke is joined again; and a
 * letter set in small capitals, which the page gives on a line of its own (Kh, then ien), is joined to its word.
 * With `stanzas`, a number on a line of its own begins a stanza, as in the Book of Poetry, and its lines are kept.
 */
export function sacredParagraphs(text: string, options: { stanzas?: boolean } = {}): string[] {
  const lines = text.split(/\nFootnotes\n/)[0].replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let glue: "" | "word" | "mark" | "page" = "";
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].replace(/\[\d+\]/g, "").replace(/\*/g, "").replace(/\s+/g, " ").trim();
    if (!line) continue;
    // A paragraph a page broke, marked as going on: it goes on from the line before.
    if (line.startsWith("[paragraph continues]")) {
      line = line.slice("[paragraph continues]".length).trim();
      if (out.length && !options.stanzas) {
        out[out.length - 1] += ` ${line}`;
        glue = "";
        continue;
      }
    }
    // A bracketed note, to the line that closes it.
    if (!options.stanzas && /^\[/.test(line)) {
      while (i < lines.length && !/\]\s*$/.test(lines[i])) i++;
      if (glue !== "word") glue = glue || "page";
      continue;
    }
    if (/^p\. \d+$/.test(line)) {
      if (glue !== "word" && !options.stanzas) glue = "page";
      continue;
    }
    if (/^\d+$/.test(line)) {
      if (options.stanzas) {
        out.push("");
        glue = "";
      } else if (out.length) glue = "mark";
      continue;
    }
    const previous = out.at(-1);
    if (/^([A-Za-zȜȝ][a-zâêîôûăžŭȝ]?|[A-ZȜ]{2}|[IVXL]{1,8})$/.test(line)) {
      // A small capital: it begins the word on the next line, and goes on from this one unless that ended (or it's a
      // number in roman figures, as I. 1. in the Yî King's appendixes, which begins a paragraph).
      if (previous && !/[.!?:;"”’']$/.test(previous) && !/^\./.test(lines[i + 1] ?? "")) out[out.length - 1] = previous + (/[(\-‘“]$/.test(previous) ? "" : " ") + line;
      else out.push(line);
      glue = "word";
      continue;
    }
    if (previous !== undefined && glue === "word") out[out.length - 1] = previous + line;
    else if (previous && glue === "mark") out[out.length - 1] = previous + (/^[,.;:!?)'’”]/.test(line) ? "" : " ") + line;
    else if (previous && glue === "page" && (/^[a-z(‘'“"]/.test(line) || !/[.!?:;"”’')\]—]$/.test(previous))) out[out.length - 1] = `${previous} ${line}`;
    else out.push(line);
    glue = "";
  }
  if (!options.stanzas) return out.filter(Boolean);
  // Stanzas: each is its lines, joined with breaks.
  const stanzas: string[] = [];
  let current: string[] | null = null;
  for (const line of out) {
    if (line === "") {
      current = [];
      stanzas.push("");
    } else if (current) {
      current.push(line);
      stanzas[stanzas.length - 1] = current.join("<br>");
    }
  }
  return stanzas.filter(Boolean);
}

/** A heading in capitals, as BOOK XXXIX. TÂ HSIO or SECTION I. PART I., which isn't the text. */
const heading = (line: string) => /^Book [IVXL]+ - /.test(line) || !/[a-zâêîôûăžŭ]/.test(line.replace(/\b(or|of|the|and|in)\b/g, "")) || /^(Section|SECTION|Part|PART|Ch\.|Chapter|CHAPTER|Book|BOOK) [\dIVXL]+\.?$/.test(line);

/**
 * The Great Learning or the Doctrine of the Mean in Legge's Chinese Classics (1893), in Zhu Xi's arrangement:
 * its paragraphs, without the title lines and Zhu Xi's chapter headings.
 */
export function leggeFourBook(dir: string): string[] {
  const text = read<Units>(dir, "Derived", "Sacred Texts", "Legge 1893", "text.json").units[0].text;
  const lines = sacredParagraphs(text);
  const start = lines.findIndex((line) => /translated by James Legge/.test(line)) + 1;
  const end = lines.indexOf("THE END");
  return lines.slice(start, end < 0 ? undefined : end).filter((line) => !heading(line));
}

/** Legge's Lî Kî (1885): each of the 49 chapters' paragraphs, his books of two chapters split at their sections. */
export function leggeLiji(dir: string): Map<number, string[]> {
  const books = [
    ...read<Units>(dir, "Derived", "Sacred Texts", "Legge 1885 Part I", "text.json").units.slice(1),
    ...read<Units>(dir, "Derived", "Sacred Texts", "Legge 1885 Part II", "text.json").units.slice(1),
  ];
  if (books.length !== 46) throw new Error(`Liji: ${books.length} of Legge's books, not 46`);
  // His Books I, II and XVIII each hold two chapters, the first in his Section I, the second in Section II.
  const twofold = new Map([
    [0, 1],
    [1, 3],
    [17, 20],
  ]);
  const out = new Map<number, string[]>();
  books.forEach((book, index) => {
    const chapter = index + 1 + (index > 0 ? 1 : 0) + (index > 1 ? 1 : 0) + (index > 17 ? 1 : 0);
    const lines = sacredParagraphs(book.text);
    const first = twofold.get(index);
    if (first === undefined) {
      out.set(chapter, lines.filter((line) => !heading(line)));
      return;
    }
    const second = lines.findIndex((line) => /^SECTION II\b/i.test(line));
    if (second < 0) throw new Error(`Liji: no Section II in ${book.title}`);
    out.set(first, lines.slice(0, second).filter((line) => !heading(line)));
    out.set(first + 1, lines.slice(second).filter((line) => !heading(line)));
  });
  return out;
}

/**
 * Legge's Shû King (1879): each of the 58 chapters' paragraphs, without his introduction to each book; his books
 * of three chapters (the Thâi Kiâ, the Pan-kăng, the Charge to Yüeh, the Great Declaration) split at their sections.
 */
const SHU_OPENINGS: Record<number, string> = {
  7: "There was a great battle at Kan",
  10: "The king said, 'Come, ye multitudes",
  24: "On the day of the supplementary sacrifice",
  25: "The Chief of the West having subdued",
  36: "The king speaks to the following effect",
  54: "The king spoke to the following effect:--'Po-khiung",
  57: "The duke said, 'Ah! ye men",
  58: "The duke said, 'Ah! my officers",
};

export function leggeShu(dir: string): Map<number, string[]> {
  const books = read<Units>(dir, "Derived", "Sacred Texts", "Legge 1879 SBE 3 anthology", "text.json").units.slice(8);
  if (books.length !== 50) throw new Error(`Shujing: ${books.length} of Legge's books, not 50`);
  const threefold = new Set([14, 18, 21, 27]);
  const out = new Map<number, string[]>();
  let chapter = 1;
  for (const book of books) {
    const lines = sacredParagraphs(book.text);
    if (threefold.has(chapter)) {
      const starts = lines.flatMap((line, index) => (/^(Section|SECTION|Part|PART) [123I]+\.?$/.test(line) ? [index] : []));
      if (starts.length !== 3) throw new Error(`Shujing: ${starts.length} sections in ${book.title}`);
      starts.forEach((start, k) => out.set(chapter + k, lines.slice(start + 1, starts[k + 1]).filter((line) => !heading(line))));
      chapter += 3;
      continue;
    }
    // The text begins at its first numbered paragraph, or, in a short book he doesn't number, with the words
    // below; before it is Legge's introduction to the book.
    const opening = SHU_OPENINGS[chapter];
    const start = lines.findIndex((line) => (opening ? line.startsWith(opening) : /^(Ch\. )?1\. /.test(line)));
    if (start < 0) throw new Error(`Shujing: no paragraph 1 in ${book.title}`);
    out.set(chapter++, lines.slice(start).filter((line) => !heading(line)));
  }
  return out;
}

/** Legge's Book of Poetry (1876, in verse): each of the 305 poems' stanzas, without its title and argument. */
export function leggePoems(dir: string): string[][] {
  const units = read<Units>(dir, "Derived", "Sacred Texts", "Legge 1876 full Poetry", "poems only.json").units;
  if (units.length !== 305) throw new Error(`Shijing: ${units.length} of Legge's poems, not 305`);
  return units.map((unit) => {
    const stanzas = sacredParagraphs(unit.text, { stanzas: true });
    if (stanzas.length) return stanzas;
    // A poem of one stanza has no number: its lines follow the argument, which ends the first line with a full stop.
    const lines = unit.text.split("\n").map((line) => line.trim());
    const argument = lines.findIndex((line, index) => index > 2 && /\.$/.test(line) && /;/.test(lines[index - 1] + line));
    return [lines.slice(argument + 1).filter((line) => line && !/^p\. \d+$/.test(line)).join("<br>")];
  });
}

export interface LeggeHexagram {
  /** King Wen's judgment on the whole figure. */
  judgment: string;
  /** The duke of Zhou's on each line, and on the use of nine or six (the 7th, for the first two). */
  lines: string[];
  /** The Treatise on the Thwan (Appendix I) on the hexagram. */
  tuan: string;
  /** The Treatise on the Symbolism (Appendix II): on the figure, then on each line. */
  image: string;
  lineImages: string[];
}

/**
 * Legge's Yî King (1882): each hexagram's text and what the first two appendixes say of it, and the other
 * appendixes' paragraphs: the Wen Yan on the first two hexagrams (IV), the Great Appendix (III, in two sections),
 * the Remarks on the Trigrams (V), the Sequence (VI) and the Miscellaneous Remarks (VII).
 */
export function leggeYi(dir: string): { hexagrams: LeggeHexagram[]; wenyan: [string[], string[]]; xici: [string[], string[]]; shuogua: string[]; xugua: string[]; zagua: string[] } {
  const units = read<Units>(dir, "Derived", "Sacred Texts", "Legge 1882", "text.json").units;
  const page = (title: RegExp) => {
    const found = units.findIndex((unit) => title.test(unit.title));
    if (found < 0) throw new Error(`Yijing: no page ${title}`);
    return found;
  };
  const first = page(/^12 /);
  // A line's number, which the scan sometimes reads as S for 5.
  const numbered = /^(\d+|S) ?\. /;
  // A line's statement, where the scan lost its number: it names the line (In the third SIX, divided, …).
  const lineStatement = (line: string) => numbered.test(line) || /^(I\. )?(In )?the (first|second|third|fourth|fifth|sixth|topmost)\b[^.]{0,30}\b(NINE|SIX)\b/i.test(line);
  const hexagrams: LeggeHexagram[] = units.slice(first, first + 64).map((unit) => {
    const lines = sacredParagraphs(unit.text).filter((line) => !/^TEXT SECTION/.test(line));
    const lineStart = lines.findIndex(lineStatement);
    // The judgment, after the hexagram's heading (I. THE KHIEN HEXAGRAM) and Legge's "Explanation of …" lines.
    const judgment = lines
      .slice(0, lineStart)
      .map((line) => line.replace(/^[IVXLC]+[.:] THE [^a-z]*?\s+(?=[A-Z][a-zâêîôûăž])/, "").replace(/^Explanation of the entire figure by king Wăn\.?\s*/, ""))
      .filter((line) => line && !(/^[IVXLC]+[.:] (The|THE) /.test(line) && line.length < 60) && !/^Explanation of the/.test(line) && !heading(line));
    const each: string[] = [];
    for (const line of lines.slice(lineStart)) {
      if (lineStatement(line)) each.push(line.replace(/^S ?\. /, "5. ").replace(/^I\. /, "1. ").replace(/^(\d+) \./, "$1."));
      else if (each.length && !heading(line)) each[each.length - 1] += `<br>${line}`;
    }
    return { judgment: judgment.join("<br>"), lines: each, tuan: "", image: "", lineImages: [] };
  });
  // The appendixes take the hexagrams in order, each marked by its number in roman figures (I. 1. Vast is …).
  const byHexagram = (pages: number[]) => {
    const out: string[][] = [];
    for (const index of pages)
      for (const line of sacredParagraphs(units[index].text)) {
        const start = line.match(/^([IVXL]+)(?:\. ?|(?=[(A-Z']))(.*)$/);
        if (start && romanNumber(start[1]) === out.length + 1) out.push(start[2] ? [start[2]] : []);
        else if (out.length && !heading(line)) out[out.length - 1].push(line);
      }
    if (out.length !== 64) throw new Error(`Yijing: ${out.length} hexagrams in an appendix, not 64`);
    return out;
  };
  const tuan = byHexagram([page(/^76 /), page(/^77 /)]);
  const images = byHexagram([page(/^78 /), page(/^79 /)]);
  hexagrams.forEach((hexagram, index) => {
    hexagram.tuan = tuan[index].join("<br>");
    // On the figure, the first paragraph; then one on each line, numbered.
    const [image, ...rest] = images[index];
    hexagram.image = image ?? "";
    for (const line of rest) {
      if (numbered.test(line) || !hexagram.lineImages.length) hexagram.lineImages.push(line.replace(/^S ?\. /, "5. "));
      else hexagram.lineImages[hexagram.lineImages.length - 1] += `<br>${line}`;
    }
  });
  // An appendix's paragraphs, from its first numbered one (I. 1., 1-3. or 1, 2.); before it, its title and Legge's
  // introduction. The chapter numbers (Chapter I.) go; the paragraphs' stay.
  const paragraphs = (index: number) => {
    const lines = sacredParagraphs(units[index].text)
      .map((line) => line.replace(/^[^a-z]*?(?=Chapter [IVXL]+\. )/, "").replace(/^(Chapter )?[IVXL]+\. (?=\d)/, ""))
      .filter((line) => line !== "Chapter" && !/^(APPENDIX|Appendix|SECTION|Section) /.test(line));
    const start = lines.findIndex((line) => /^\d+(\. |-\d+\.|, \d+\.)/.test(line));
    if (start < 0) throw new Error(`Yijing: no first paragraph in ${units[index].title}`);
    return lines.slice(start).filter((line) => !heading(line));
  };
  return {
    hexagrams,
    wenyan: [paragraphs(page(/^82 /)), paragraphs(page(/^83 /))],
    xici: [paragraphs(page(/^80 /)), paragraphs(page(/^81 /))],
    shuogua: paragraphs(page(/^84 /)),
    xugua: paragraphs(page(/^85 /)),
    zagua: paragraphs(page(/^86 /)),
  };
}

const romanNumber = (roman: string) => {
  const values: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  return [...roman].reduce((sum, char, index, all) => sum + (values[char] < (values[all[index + 1]] ?? 0) ? -values[char] : values[char]), 0);
};

/**
 * The Annals' entries in the University of Virginia's edition of Legge (2004, with Andrew Miller's transliteration
 * of 2007): by duke, by year, each entry its Chinese and Legge's English, his entry number left off.
 */
export function uvaAnnals(dir: string): Array<Array<Array<{ zh: string; en: string }>>> {
  type Block = { language: string; source_n?: string; text: string };
  const dukes = read<{ dukes: Array<{ years: Array<{ blocks: Block[] }> }> }>(dir, "Derived", "UVA Annals bilingual", "text.json").dukes;
  return dukes.map((duke) =>
    duke.years.map((year) => {
      const entries = new Map<string, { zh: string; en: string }>();
      for (const block of year.blocks) {
        const n = block.source_n ?? String(entries.size + 1);
        const entry = entries.get(n) ?? entries.set(n, { zh: "", en: "" }).get(n)!;
        if (block.language === "chinese") entry.zh += block.text.replace(/\s+/g, "");
        else entry.en += (entry.en ? " " : "") + block.text.replace(/^\d+\.\s*/, "").trim();
      }
      return [...entries.values()];
    })
  );
}
