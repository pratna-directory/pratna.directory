/**
 * English translations of the Chinese works beside the ones each already has, read from their sources and lined
 * up with the rows (see docs/shastra-notes.md):
 * - the Analects: Leonard A. Lyall's (1909) and William Jennings's (1895, in Epiphanius Wilson's Chinese
 *   Literature), complete; Lionel Giles's (1907), a selection arranged by subject, each passage placed by its
 *   likeness to Legge's English of a chapter;
 * - the Mengzi: Legge's popular edition of 1875, matched word by word to his later text already there;
 * - the Zhuangzi: Herbert A. Giles's (1889), complete, each chapter's argument left out;
 * - the Liezi: Lionel Giles's selections (1912) and Alfred Forke's Yang Chu (1912), the seventh chapter; Giles's notes
 *   left out, told from the text by their smaller type in the Internet Archive's scans (they have no marks in it).
 * The translators' footnotes (Lyall's, Jennings's, both Gileses' and Forke's) come with their marks: see NOTES.
 */
import fs from "node:fs";
import path from "node:path";
import { cleanMarkup } from "../src/lib/shastra/markup.ts";
import { patience } from "./tipitaka-pts.mts";

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
export const romanValue = (roman: string) =>
  [...roman.toUpperCase()].reduce((sum, char, index, all) => sum + (ROMAN[char] < (ROMAN[all[index + 1]] ?? 0) ? -ROMAN[char] : ROMAN[char]), 0);

const ENTITY: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };
const decode = (text: string) =>
  text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(\w+);/g, (entity, name: string) => ENTITY[name] ?? entity);

/**
 * An HTML paragraph's text, with its italics kept and page numbers gone; its footnote marks gone too, or, given the
 * book's notes, each a mark standing for its note (noteMark).
 */
function htmlText(html: string, notes?: Map<string, { label: string; text: string }>): string {
  const cleaned = html
    .replace(/<span class="pagenum">[\s\S]*?<\/span>/g, "")
    .replace(/<a[^>]*class="fnanchor[^"]*"[^>]*>[\s\S]*?<\/a>/g, (anchor) => {
      const note = notes?.get(anchor.match(/href="#([^"]+)"/)?.[1] ?? "");
      return note ? noteMark(note.label, note.text) : "";
    })
    .replace(/<a id="FNanchor[^"]*"><\/a>/g, "");
  return decode(cleanMarkup(cleaned)).replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim();
}

/** Without each <div class="…"> of the classes given, nested divs and all. */
function withoutDivs(html: string, classes: RegExp): string {
  let out = "";
  let at = 0;
  const open = new RegExp(`<div class="(?:${classes.source})"[^>]*>`, "g");
  for (let match = open.exec(html); match; match = open.exec(html)) {
    if (match.index < at) continue;
    out += html.slice(at, match.index);
    let depth = 1;
    const tags = /<(\/?)div\b[^>]*>/g;
    tags.lastIndex = match.index + match[0].length;
    for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
      depth += tag[1] ? -1 : 1;
      if (!depth) {
        at = tag.index + tag[0].length;
        break;
      }
    }
    open.lastIndex = at;
  }
  return out + html.slice(at);
}

const read = (dir: string, ...parts: string[]) => fs.readFileSync(path.join(dir, ...parts), "utf8");

/**
 * The translators' footnotes, which the reader shows under the passages they belong to, as the Caryāpada's are
 * (writeWork turns them into a notes version, noteRows). A note's mark in the text is one character of the Private
 * Use Area (plane 15) standing for its number and text here, so the lining up, which reads letters, passes over it.
 */
export const NOTES = new Map<string, { label: string; text: string }>();
let notesMade = 0;
export const NOTE_MARK = /[\u{F0000}-\u{FFFFD}]/gu;
export function noteMark(label: string, text: string): string {
  const mark = String.fromCodePoint(0xf0000 + notesMade++);
  NOTES.set(mark, { label, text });
  return mark;
}

/** A Project Gutenberg book's footnotes, by their anchors' ids (Footnote_1_1): each one's label and text. */
function gutenbergNotes(html: string): Map<string, { label: string; text: string }> {
  const notes = new Map<string, { label: string; text: string }>();
  for (const [, id, label, inner] of html.matchAll(/<a id="(Footnote_[^"]+)"><\/a>\s*<a[^>]*>(?:<span class="label">)?\[([^\]]+)\](?:<\/span>)?<\/a>([\s\S]*?)<\/div>/g))
    notes.set(id, { label, text: htmlText(inner) });
  return notes;
}

/** Lyall's Analects: each book's chapters, numbered as he numbers them (1. The Master said, …). */
export function lyallAnalects(dir: string): Map<number, Array<{ n: number; text: string }>> {
  const html = read(dir, "Analects", "Originals", "Project Gutenberg", "Lyall", "Lyall.html");
  const notes = gutenbergNotes(html);
  const body = html.slice(html.indexOf('id="THE_SAYINGS_OF_CONFUCIUS"'));
  const books = new Map<number, Array<{ n: number; text: string }>>();
  // A heading can carry a footnote mark (BOOK XX[184]).
  const parts = body.split(/<h2>(?:<a id="[^"]*"><\/a>)?BOOK ([IVXL]+)\b[^<]*(?:<a[^>]*>[^<]*<\/a>)*[^<]*<\/h2>/);
  for (let i = 1; i < parts.length; i += 2) {
    const book = romanValue(parts[i]);
    const chunk = parts[i + 1].split(/<div class="footnotes">/)[0];
    const chapters = books.get(book) ?? [];
    for (const [, inner] of chunk.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) {
      const text = htmlText(inner, notes);
      if (!text) continue;
      const numbered = text.match(/^(\d+)[.,]\s+([\s\S]*)$/);
      if (numbered) chapters.push({ n: Number(numbered[1]), text: numbered[2] });
      else if (chapters.length) chapters[chapters.length - 1].text += `<br>${text}`;
    }
    books.set(book, chapters);
  }
  return books;
}

/**
 * Jennings's Analects (in Wilson's anthology): each book's paragraphs, after its subject (On Learning—Miscellaneous
 * Sayings), which comes before the first paragraph set apart by a margin. He marks only some chapters so, and a
 * chapter can run to several paragraphs: they are lined up with the chapters by `alignRows`. A paragraph that only
 * introduces the next (A saying of the Scholar Yu:—) runs into it.
 */
export function jenningsAnalects(dir: string): Map<number, Array<{ n: number; text: string }>> {
  const html = read(dir, "Anthology", "Originals", "Project Gutenberg", "Chinese Literature - Wilson", "Chinese Literature - Wilson.html");
  const start = html.search(/<h4[^>]*>THE ANALECTS<\/h4>\s*<h4[^>]*>BOOK I<\/h4>/);
  // The Mencius follows, its heading misspelt (MENICUS).
  const end = html.slice(start).search(/<h1[^>]*>THE SAYINGS OF MEN/);
  const body = html.slice(start, end > 0 ? start + end : undefined);
  const books = new Map<number, Array<{ n: number; text: string }>>();
  const notes = new Map<string, string>();
  const parts = body.split(/<h[34][^>]*>BOOK ([IVXL]+)<\/h[34]>/);
  for (let i = 1; i < parts.length; i += 2) {
    const book = romanValue(parts[i]);
    const chapters: Array<{ n: number; text: string }> = [];
    for (const [, tag, inner] of parts[i + 1].matchAll(/<p([^>]*)>([\s\S]*?)<\/p>/g)) {
      const text = htmlText(inner);
      if (!text) continue;
      // His footnotes, paragraphs of their own after the text they annotate ([Footnote 1: …]).
      const footnote = text.match(/^\[Footnote (\d+): ([\s\S]*)\]$/);
      if (footnote) {
        notes.set(footnote[1], footnote[2].trim());
        continue;
      }
      if (!chapters.length && !/margin-top/.test(tag)) continue;
      const last = chapters[chapters.length - 1];
      if (last && /:—$/.test(last.text)) last.text += ` ${text}`;
      else chapters.push({ n: chapters.length + 1, text });
    }
    books.set(book, chapters);
  }
  // Their marks ([1]), each a mark standing for its note.
  for (const chapters of books.values())
    for (const chapter of chapters) chapter.text = chapter.text.replace(/\[(\d+)\]/g, (mark, n: string) => (notes.has(n) ? noteMark(n, notes.get(n)!) : mark));
  return books;
}

/** Lionel Giles's Analects: his passages in his order, under his subjects. */
export function gilesAnalects(dir: string): string[] {
  const html = read(dir, "Analects", "Originals", "Project Gutenberg", "Lionel Giles selections", "Lionel Giles selections.html");
  const start = html.search(/<h3>\s*<a id="GOVERNMENT_AND_PUBLIC_AFFAIRS"/);
  const end = html.search(/\*\*\* ?END OF TH/);
  const notes = gutenbergNotes(html);
  const body = withoutDivs(html.slice(start, end > start ? end : undefined), /footnotes?/);
  const passages: string[] = [];
  for (const [, inner] of body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) {
    const text = htmlText(inner, notes);
    if (text && !/^(?:FOOTNOTES|\[\d+\])/.test(text)) passages.push(text);
  }
  return passages;
}

/** Herbert Giles's Zhuangzi: each chapter's paragraphs and verses, with his notes' marks, without his arguments. */
export function gilesZhuangzi(dir: string): Map<number, string[]> {
  const html = read(dir, "Zhuangzi", "Originals", "Project Gutenberg", "Herbert Giles", "Herbert Giles.html");
  const notes = gutenbergNotes(html);
  const end = html.search(/<h2>\s*<i>INDEX<\/i><\/h2>/);
  const chapters = new Map<number, string[]>();
  const parts = html.slice(0, end > 0 ? end : undefined).split(/<h2>CHAPTER ([IVXL]+)\.<\/h2>/);
  for (let i = 1; i < parts.length; i += 2) {
    const chunk = withoutDivs(parts[i + 1], /blockquot|footnote|footnotes/);
    const paragraphs: string[] = [];
    for (const match of chunk.matchAll(/<p(?: class="([^"]*)")?[^>]*>([\s\S]*?)<\/p>|<div class="poetry-container">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/g)) {
      if (match[1] === "ph3") continue;
      const text = match[3] !== undefined ? [...match[3].matchAll(/<div class="verse">([\s\S]*?)<\/div>/g)].map((verse) => htmlText(verse[1], notes)).join("<br>") : htmlText(match[2], notes);
      if (text) paragraphs.push(text);
    }
    chapters.set(romanValue(parts[i]), paragraphs);
  }
  return chapters;
}

/** Shingles of five words, for telling a text's lines from its notes. */
const shingles = (text: string) => {
  const words = text.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i + 5 <= words.length; i++) out.push(words.slice(i, i + 5).join(" "));
  return out;
};

/** The words an Internet Archive scan prints in its body type, and those in smaller type (notes), as shingles. */
function typeSizes(file: string): { body: Set<string>; small: Set<string> } {
  const html = fs.readFileSync(file, "utf8");
  const lines: Array<{ size: number; text: string }> = [];
  // Each line's words, up to where the next line or paragraph begins.
  for (const piece of html.split(/<span class=['"]ocr_line['"]/).slice(1)) {
    const size = piece.match(/x_size ([\d.]+)/);
    if (size) lines.push({ size: Number(size[1]), text: decode(piece.slice(piece.indexOf(">") + 1).split(/<\/p>/)[0].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ") });
  }
  // The body's size is the commonest; notes are clearly smaller.
  const counts = new Map<number, number>();
  for (const line of lines) counts.set(Math.round(line.size), (counts.get(Math.round(line.size)) ?? 0) + line.text.length);
  const body = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  const join = (keep: (size: number) => boolean) => new Set(shingles(lines.filter((line) => keep(line.size)).map((line) => line.text).join(" ")));
  return { body: join((size) => size >= body * 0.85), small: join((size) => size < body * 0.85) };
}

/**
 * A Sacred Texts transcription's lines as paragraphs, its footnotes (inline there) left out by the scan's type
 * sizes, its page marks gone and the lines its italics broke joined again. Passages end at * * *.
 */
function sacredTexts(file: string, sizes: { body: Set<string>; small: Set<string> }): string[][] {
  const read = fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/)
    // Page marks, on lines of their own or inside one ({p. 73}).
    .map((line) => line.replace(/\s*\{p\. \d+\}\s*/g, " ").trim())
    .filter((line) => line && !/^p\. \d+$/.test(line));
  // Forke's footnotes, after a line "Footnotes": each a number on a line of its own, then its lines. In the text, each
  // note's mark is its number on a line of its own after the line it belongs to: a mark there (noteMark). Other
  // numbers alone on a line are page numbers.
  const notes = new Map<string, string>();
  const footnotes = read.indexOf("Footnotes");
  if (footnotes >= 0) {
    let current = "";
    for (const line of read.slice(footnotes + 1)) {
      if (/^notes$/i.test(line)) current = "";
      else if (/^\d{1,2}$/.test(line)) notes.set((current = line), "");
      else if (current) notes.set(current, `${notes.get(current)} ${line}`.trim());
    }
  }
  const lines: string[] = [];
  let expected = 1;
  for (const line of footnotes >= 0 ? read.slice(0, footnotes) : read) {
    if (!/^\d{1,2}$/.test(line)) lines.push(line);
    else if (line === String(expected) && notes.get(line) && lines.length) {
      lines[lines.length - 1] += noteMark(line, notes.get(line)!);
      expected++;
    }
  }
  // Whether a line ends a sentence is read past a note's mark.
  const unmarked = (line: string) => line.replace(NOTE_MARK, "");
  // A drop capital and the small capitals after it come as fragments (Y, EN, -P, ING, -C, HUNG): one name again,
  // Yen-Ping-Chung; a capital alone after one starts the next word (Y, ANG, C, HU: Yang Chu), as A or I alone
  // does before a word (A, COMMON saying: A common).
  const dropCaps = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    if (!/^[A-Z]$/.test(lines[i]) || !/^-?[A-Z][A-Z'’-]*$/.test(lines[i + 1] ?? "")) continue;
    let name = "";
    let j = i;
    for (; j < lines.length && /^-?[A-Z][A-Z'’-]*$/.test(lines[j]) && lines[j].length <= 14; j++) name += /^[A-Z]$/.test(lines[j]) && name && !name.endsWith("-") ? ` ${lines[j]}` : lines[j];
    if (j - i === 2 && /^[AI]$/.test(lines[i]) && /^\p{Ll}/u.test(lines[j] ?? "")) name = `${lines[i]} ${lines[i + 1]}`;
    const titled = name.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
    lines.splice(i, j - i, titled);
    dropCaps.add(titled);
  }
  // The heading: BOOK II and its title (The Yellow Emperor), or CHAPTER I THE VANITY OF FAME given twice.
  while (lines.length && (/^(?:BOOK|CHAPTER) [IVXL]+\b/.test(lines[0]) || /^[A-Z][A-Z ,'’-]{3,}$/.test(lines[0]))) {
    const book = /^BOOK [IVXL]+$/.test(lines.shift()!);
    if (book && lines.length && /^[A-Z][a-z][^.!?:]*$/.test(lines[0]) && lines[0].length < 40) lines.shift();
  }
  // Each line a note or not: by its shingles, or, for a line too short to tell, as the one it continues.
  const note = lines.map((line) => {
    const own = shingles(line);
    if (own.length < 2) return null;
    const small = own.filter((each) => sizes.small.has(each)).length;
    const body = own.filter((each) => sizes.body.has(each)).length;
    return small > body;
  });
  // A short line citing a page (See The Sayings of Confucius, p. 115.) is a note, too short for its type to tell.
  lines.forEach((line, i) => {
    if (line.length < 160 && /\bp\. \d+/.test(line)) note[i] = true;
  });
  // The line under a drop capital, partly in small capitals, is text though the scan reads its type as small.
  lines.forEach((line, i) => {
    if (dropCaps.has(line)) note[i] = note[i + 1] = false;
  });
  // A line too short to tell continues the one before it, or runs into the next, or (ending a sentence, as
  // Effort said to Destiny: does) is text.
  for (let i = 0; i < note.length; i++) {
    if (note[i] !== null) continue;
    if (i > 0 && !/[.?!'’"”:]$/.test(unmarked(lines[i - 1]))) note[i] = note[i - 1];
    else if (!/[.?!'’"”:]$/.test(unmarked(lines[i]))) note[i] = note.slice(i + 1).find((each) => each !== null) ?? false;
    else note[i] = false;
  }
  const passages: string[][] = [[]];
  let previous = "";
  for (const [index, line] of lines.entries()) {
    if (/^\*\s*\*\s*\*$/.test(line)) {
      passages.push([]);
      previous = "";
      continue;
    }
    if (note[index]) continue;
    const paragraphs = passages[passages.length - 1];
    // A fragment its italics broke off (cuisine, , and retired…) or a drop capital (Y, ANG) runs on.
    const runsOn = paragraphs.length > 0 && (!/[.?!'’"”:—]$/.test(unmarked(previous)) || /^[,.;:)!?]/.test(line));
    if (runsOn) {
      const glue = (/^[A-Z]$/.test(unmarked(previous)) && /^[A-Z]/.test(line)) || /^[,.;:)!?]/.test(line) ? "" : " ";
      paragraphs[paragraphs.length - 1] += glue + line;
    } else paragraphs.push(line);
    previous = line;
  }
  return passages.filter((passage) => passage.length);
}

/** Lionel Giles's Liezi: for each chapter he translates from (his book VII is the received chapter 8), his passages. */
export function gilesLiezi(dir: string): Map<number, string[]> {
  const base = path.join(dir, "Liezi");
  const sizes = typeSizes(path.join(base, "Originals", "Internet Archive", "Lionel Giles 1912 - Smithsonian", "taoistteachings00liez_hocr.html"));
  const files = ["book-i-cosmogony", "book-ii-the-yellow-emperor", "book-iii-dreams", "book-iv-confucius", "book-v-the-questions-of-pang", "book-vi-effort-and-destiny", "book-vii-causality"];
  const chapters = new Map<number, string[]>();
  files.forEach((name, index) => {
    const passages = sacredTexts(path.join(base, "Derived", "Sacred Texts", "Lionel Giles selections", `${name}.txt`), sizes);
    chapters.set(index === 6 ? 8 : index + 1, passages.map((passage) => passage.join("<br>").replace(/:,/g, ":")).filter(Boolean));
  });
  return chapters;
}

/** Forke's Yang Chu: his nineteen chapters of the Liezi's seventh, each as paragraphs. */
export function forkeYangZhu(dir: string): string[] {
  const base = path.join(dir, "Liezi");
  const sizes = typeSizes(path.join(base, "Originals", "Internet Archive", "Forke 1912 - Yang Chu", "yangchusgardenof00yang_hocr.html"));
  const folder = path.join(base, "Derived", "Sacred Texts", "Forke - Yang Chu");
  const files = fs
    .readdirSync(folder)
    .filter((name) => /^chapter-[ivx]+-/.test(name))
    .sort((a, b) => romanValue(a.split("-")[1]) - romanValue(b.split("-")[1]));
  return files.map((name) => {
    const paragraphs = sacredTexts(path.join(folder, name), sizes).flat();
    return paragraphs.join("<br>").replace(/:,/g, ":");
  });
}

/** A paragraph of Legge's 1875 Mengzi: its canonical chapter, Legge's number for it within the chapter, its text. */
export interface MengziParagraph {
  chapter: number;
  n: number;
  text: string;
}

/**
 * Legge's Mengzi of 1875 (the Online Library of Liberty's text): for each part (1A … 7B), its paragraphs, each with
 * its chapter (marked I., II. … on a line of their own) and Legge's paragraph number (1., 2. …; a chapter of one
 * paragraph has none, and counts as 1).
 */
export function ollMengzi(dir: string): MengziParagraph[][] {
  const json = JSON.parse(read(dir, "Mengzi", "Derived", "EPUB extraction", "OLL", "Legge Mengzi 1875.json")) as { spine: Array<{ text: string }> };
  const text = json.spine.map((item) => item.text).join("\n");
  // The text runs from Book I to the printer's colophon; Legge's notes follow it.
  const from = text.search(/\nBOOK I\.\n\*+\nKING HWUY/);
  const body = text.slice(from, from + text.slice(from).search(/john childs and son, printers/i));
  const lines = body
    .replace(/Edition: current; Page:\s*\[\s*\d+\s*\]/g, " ")
    .split("\n")
    .map((line) => line.trim());
  const parts: MengziParagraph[][] = [];
  let chapter = 0;
  let n = 0;
  let paragraph = "";
  const flush = () => {
    if (paragraph.trim() && parts.length) parts[parts.length - 1].push({ chapter, n: Math.max(n, 1), text: paragraph.replace(/\s+/g, " ").replace(/\s+([,.;:!?”’])/g, "$1").trim() });
    paragraph = "";
  };
  for (const line of lines) {
    if (!line || /^\*+$|^BOOK [IVX]+\.$/.test(line)) continue;
    // A part's heading (KING HWUY OF LËANG. PART I.), on one line or two (T‘ĂNG WĂN KUNG. / PART I.).
    if (/^PART I{1,2}\.$|\bPART I{1,2}\.$/.test(line) && line === line.toUpperCase()) {
      flush();
      parts.push([]);
      chapter = 0;
      continue;
    }
    if (line === line.toUpperCase() && /\p{Lu}{3}/u.test(line) && !/\p{Ll}/u.test(line) && line.length < 40 && !/^[IVXL]+\.$/.test(line)) continue;
    if (line === "Chapter") continue;
    if (/^[IVXL]+\.$/.test(line)) {
      flush();
      chapter = romanValue(line.slice(0, -1));
      n = 0;
      continue;
    }
    if (/^\d+\.$/.test(line)) {
      flush();
      n = Number(line.slice(0, -1));
      paragraph = `${line} `;
      continue;
    }
    paragraph += ` ${line}`;
  }
  flush();
  return parts;
}

/** Words for matching one English against another. */
const englishWords = (text: string) => text.replace(/<[^>]+>/g, " ").toLowerCase().match(/[a-z]+/g) ?? [];

/**
 * A second English text of the same translator's, put row by row beside the first: each of its paragraphs goes to
 * the row its words were most found in (matched word by word, patience diff). With the texts, for each row the
 * paragraphs placed in it (`placed`) and how many words of each paragraph were found in it (`found`).
 */
export function alongside(rows: string[], paragraphs: string[]): { texts: Array<string | null>; placed: number[][]; found: Array<Map<number, number>> } {
  const rowWords: string[] = [];
  const rowOf: number[] = [];
  rows.forEach((row, index) => {
    for (const word of englishWords(row)) {
      rowWords.push(word);
      rowOf.push(index);
    }
  });
  const paraWords: string[] = [];
  const paraOf: number[] = [];
  paragraphs.forEach((paragraph, index) => {
    for (const word of englishWords(paragraph)) {
      paraWords.push(word);
      paraOf.push(index);
    }
  });
  const votes = paragraphs.map(() => new Map<number, number>());
  for (const [i, j] of patience(rowWords, paraWords)) votes[paraOf[j]].set(rowOf[i], (votes[paraOf[j]].get(rowOf[i]) ?? 0) + 1);
  const out: Array<string | null> = rows.map(() => null);
  const placed: number[][] = rows.map(() => []);
  const found = rows.map(() => new Map<number, number>());
  votes.forEach((byRow, paragraph) => {
    for (const [row, count] of byRow) found[row].set(paragraph, count);
  });
  let last = 0;
  paragraphs.forEach((paragraph, index) => {
    const best = [...votes[index]].sort((a, b) => b[1] - a[1])[0];
    // Unmatched, it goes with the paragraph before it.
    const row = best ? Math.max(best[0], last) : last;
    out[row] = out[row] ? `${out[row]}<br>${paragraph}` : paragraph;
    placed[row].push(index);
    last = row;
  });
  return { texts: out, placed, found };
}

/**
 * A translation's passages lined up with a work's rows, in order: each step pairs up to four rows with up to six
 * passages, scored on how far the lengths stray from the chapter's ratio, with a cost for each join or split; with
 * `selection`, rows can go without a passage cheaply (the translator left them out). `cue` says whether a row and
 * a passage both open the same way (子曰 and The Master said). A passage that spans rows stands in the first.
 */
export function alignRows(
  rows: string[],
  passages: string[],
  options: { cue?: (row: string, passage: string) => boolean | number; selection?: boolean; ratio?: number; maxRows?: number; maxPassages?: number; joinCost?: number } = {}
): Array<string | null> {
  const length = (text: string) => text.replace(/<[^>]+>/g, "").length;
  const rowLength = rows.map(length);
  const passageLength = passages.map(length);
  // A selection's own lengths don't give the ratio (the rows it leaves out count too): it's given.
  const ratio = options.ratio ?? passageLength.reduce((a, b) => a + b, 0) / Math.max(1, rowLength.reduce((a, b) => a + b, 0));
  const moves: Array<[number, number]> = [];
  for (let di = 0; di <= (options.maxRows ?? 4); di++) for (let dj = 0; dj <= (options.maxPassages ?? 6); dj++) if (di + dj > 0 && (di === 0 || dj === 0 ? di + dj === 1 : true)) moves.push([di, dj]);
  const n = rows.length;
  const m = passages.length;
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  const back = Array.from({ length: n + 1 }, () => new Array<[number, number] | null>(m + 1).fill(null));
  cost[0][0] = 0;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      if (!Number.isFinite(cost[i][j])) continue;
      for (const [di, dj] of moves) {
        if (i + di > n || j + dj > m) continue;
        let step: number;
        if (dj === 0) step = options.selection ? 0.3 : 2.5;
        else if (di === 0) step = 2.5;
        else {
          let zh = 0;
          for (let k = i; k < i + di; k++) zh += rowLength[k];
          let en = 0;
          for (let k = j; k < j + dj; k++) en += passageLength[k];
          step = Math.abs(Math.log((en + 20) / (ratio * zh + 20))) + (options.joinCost ?? 0.6) * (di - 1) + 0.25 * (dj - 1);
          const cue = options.cue?.(rows[i], passages[j]);
          if (cue === false) step += 0.5;
          else if (typeof cue === "number") step -= cue;
        }
        if (cost[i][j] + step < cost[i + di][j + dj]) {
          cost[i + di][j + dj] = cost[i][j] + step;
          back[i + di][j + dj] = [di, dj];
        }
      }
    }
  const out: Array<string | null> = rows.map(() => null);
  for (let i = n, j = m; i > 0 || j > 0; ) {
    const [di, dj] = back[i][j]!;
    if (di && dj) out[i - di] = passages.slice(j - dj, j).join("<br>");
    i -= di;
    j -= dj;
  }
  return out;
}

// Words too common to tell passages apart.
const STOP = new Set(
  "the and that this with from have has had was were are not but for his her him its they them their there then than what which who whom when where why how all any can could would should will shall may might must one man men said says say saying master also into upon unto such some been being more most very much many your you thou thee thy our out off over under who whose let did does doing done make made".split(" ")
);

/**
 * A selection arranged by subject placed among a work's rows: each passage goes to the row whose English (the
 * translations already there, together) it is most like, word for word, the rarer words counting more (tf-idf
 * cosine), if like enough; otherwise it isn't placed. Romanisations differ (Tsze-kung, Tzŭ Kung), so names are
 * folded: no marks, no hyphens or apostrophes, tsze as tzu.
 */
export function placeByLikeness(rows: string[], passages: string[], least = 0.2): { placed: Array<string | null>; unplaced: string[] } {
  const fold = (text: string) =>
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[-‘’'`]/g, "")
      .toLowerCase()
      .replace(/tsze/g, "tzu");
  const bag = (text: string) => {
    const counts = new Map<string, number>();
    for (const word of englishWords(fold(text))) if (word.length > 2 && !STOP.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
    return counts;
  };
  const rowBags = rows.map(bag);
  const df = new Map<string, number>();
  for (const counts of rowBags) for (const word of counts.keys()) df.set(word, (df.get(word) ?? 0) + 1);
  const idf = (word: string) => Math.log((rows.length + 1) / ((df.get(word) ?? 0) + 1));
  const vector = (counts: Map<string, number>) => {
    const out = new Map<string, number>();
    let norm = 0;
    for (const [word, count] of counts) {
      const weight = (1 + Math.log(count)) * idf(word);
      out.set(word, weight);
      norm += weight * weight;
    }
    return { out, norm: Math.sqrt(norm) || 1 };
  };
  const rowVectors = rowBags.map(vector);
  const index = new Map<string, number[]>();
  rowBags.forEach((counts, row) => {
    for (const word of counts.keys()) (index.get(word) ?? index.set(word, []).get(word)!).push(row);
  });
  const placed: Array<string | null> = rows.map(() => null);
  const unplaced: string[] = [];
  for (const passage of passages) {
    const { out, norm } = vector(bag(passage));
    const scores = new Map<number, number>();
    for (const [word, weight] of out) for (const row of index.get(word) ?? []) scores.set(row, (scores.get(row) ?? 0) + weight * rowVectors[row].out.get(word)!);
    let best = -1;
    let score = 0;
    for (const [row, dot] of scores) {
      const cosine = dot / (norm * rowVectors[row].norm);
      if (cosine > score) {
        score = cosine;
        best = row;
      }
    }
    if (best < 0 || score < least) unplaced.push(passage);
    else placed[best] = placed[best] ? `${placed[best]}<br>${passage}` : passage;
  }
  return { placed, unplaced };
}

/**
 * A translation lined up with rows that already have English, in order, by likeness: each passage goes to a row at
 * or after the one the passage before went to, so that the passages are, in all, as like their rows' English as
 * can be (tf-idf cosine, as `placeByLikeness`). Passages sharing a row are joined.
 */
export function alignByLikeness(rows: string[], passages: string[]): Array<string | null> {
  const fold = (text: string) =>
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[-‘’'`]/g, "")
      .toLowerCase()
      .replace(/tsze?/g, "tzu");
  const bag = (text: string) => {
    const counts = new Map<string, number>();
    for (const word of englishWords(fold(text))) if (word.length > 2 && !STOP.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
    return counts;
  };
  const rowBags = rows.map(bag);
  const df = new Map<string, number>();
  for (const counts of rowBags) for (const word of counts.keys()) df.set(word, (df.get(word) ?? 0) + 1);
  const vector = (counts: Map<string, number>) => {
    const out = new Map<string, number>();
    let norm = 0;
    for (const [word, count] of counts) {
      const weight = (1 + Math.log(count)) * Math.log((rows.length + 1) / ((df.get(word) ?? 0) + 1));
      out.set(word, weight);
      norm += weight * weight;
    }
    return { out, norm: Math.sqrt(norm) || 1 };
  };
  const rowVectors = rowBags.map(vector);
  const like = passages.map((passage) => {
    const { out, norm } = vector(bag(passage));
    return rowVectors.map((row) => {
      let dot = 0;
      for (const [word, weight] of out) dot += weight * (row.out.get(word) ?? 0);
      return dot / (norm * row.norm);
    });
  });
  const n = rows.length;
  const best = passages.map(() => new Float64Array(n));
  const from = passages.map(() => new Int32Array(n));
  for (let p = 0; p < passages.length; p++) {
    let top = -Infinity;
    let at = 0;
    for (let r = 0; r < n; r++) {
      if (p > 0 && best[p - 1][r] > top) {
        top = best[p - 1][r];
        at = r;
      }
      best[p][r] = like[p][r] + (p > 0 ? top : 0);
      from[p][r] = at;
    }
  }
  const out: Array<string | null> = rows.map(() => null);
  let row = best.length ? best[best.length - 1].indexOf(Math.max(...best[best.length - 1])) : 0;
  for (let p = passages.length - 1; p >= 0; p--) {
    out[row] = out[row] ? `${passages[p]}<br>${out[row]}` : passages[p];
    row = from[p][row];
  }
  return out;
}

/**
 * People and places of the Liezi, in Chinese and as Lionel Giles and Forke romanise them (folded: no marks,
 * apostrophes or hyphens, words apart), to tell which paragraph a translated passage begins at.
 */
const LIEZI_NAMES: Array<[string, string[]]> = [
  ["列子", ["lieh tzu"]], ["黃帝", ["yellow emperor"]], ["老商", ["lao shang"]], ["伯高子", ["po kao tzu"]], ["尹生", ["yin sheng"]],
  ["范氏", ["mr fan"]], ["子華", ["tzu hua"]], ["商丘開", ["shang chiu kai"]], ["宰我", ["tsai wo"]], ["孔子", ["confucius"]], ["仲尼", ["confucius"]],
  ["顏回", ["yen hui"]], ["子貢", ["tzu kung", "tse kung"]], ["惠盎", ["hui yang"]], ["宋康王", ["kang"]], ["穆王", ["king mu"]],
  ["老成子", ["lao cheng tzu"]], ["尹文", ["yin wen"]], ["華子", ["hua tzu"]], ["龍叔", ["lung shu"]], ["文摯", ["wen chih"]],
  ["愚公", ["foolish old man", "yu kung"]], ["夸父", ["kua fu"]], ["扁鵲", ["pien chiao"]], ["詹何", ["chan ho"]], ["伯牙", ["po ya"]],
  ["鍾子期", ["chung tzu chi"]], ["偃師", ["yen shih"]], ["紀昌", ["chi chang"]], ["飛衛", ["fei wei"]], ["甘蠅", ["kan ying"]],
  ["造父", ["tsao fu"]], ["泰豆", ["tai tou"]], ["來丹", ["lai tan"]], ["北宮子", ["pei kung"]], ["西門子", ["hsi men"]], ["東郭", ["tung kuo"]],
  ["管仲", ["kuan chung"]], ["管夷吾", ["kuan yi wu", "kuan chung"]], ["鮑叔", ["pao shu"]], ["鄧析", ["teng hsi"]], ["子產", ["tzu chan", "tse chan"]],
  ["季梁", ["chi liang"]], ["楊朱", ["yang chu"]], ["楊布", ["yang pu"]], ["東門吳", ["tung men wu"]], ["孫叔敖", ["sun shu ao"]],
  ["牛缺", ["niu chueh"]], ["趙襄子", ["chao hsiang"]], ["白公", ["po kung"]], ["壺子", ["hu tzu"]], ["壺丘子林", ["hu chiu"]],
  ["伯昏", ["po hun"]], ["關尹", ["kuan yin"]], ["孟孫陽", ["meng sun yang"]], ["禽子", ["chin tzu", "chin tse"]], ["端木叔", ["tuan mu"]],
  ["原憲", ["yuan hsien", "yuan hsie"]], ["伯夷", ["po yi"]], ["晏平仲", ["yen ping"]], ["林類", ["lin lei"]], ["榮啟期", ["jung chi chi"]],
  ["杞國", ["chi state"]], ["舜", ["shun"]], ["堯", ["yao"]], ["湯", ["tang"]], ["夏革", ["hsia ko", "chi"]], ["秦青", ["chin ching"]], ["薛譚", ["hsueh tan"]],
  ["伯樂", ["po lo"]], ["秦穆公", ["duke mu"]], ["虞氏", ["mr yu"]], ["邯鄲", ["han tan"]], ["田氏", ["mr tien", "tien"]], ["郄雍", ["chi yung"]],
  ["施氏", ["mr shih"]], ["晉文公", ["duke wen"]], ["子陽", ["tzu yang"]], ["爰旌目", ["yuan ching mu"]], ["海上", ["sea gulls", "sailor"]], ["色盛", ["excel in beauty"]],
  ["梁鴦", ["liang yang"]], ["宣王", ["king hsuan"]], ["尹氏", ["mr yin"]], ["陽里華子", ["yang li hua tzu"]], ["商太宰", ["high official from shang", "shang"]], ["太形", ["tai hsing"]], ["王屋", ["wang wu"]],
  ["力謂命", ["effort said to destiny"]], ["東方有人", ["yuan ching mu"]], ["周穆王", ["king mu"]], ["覺有八徵", ["a dream"]], ["齊田氏", ["mr tien"]],
  ["西巡狩", ["tour of inspection"]], ["亡鈇", ["lost his axe"]],
  ["人自生至終", ["between his birth"]], ["龍叔謂", ["lung shu said"]], ["圃澤", ["pu tse"]], ["公扈", ["kung hu"]], ["齊嬰", ["chi ying"]], ["太山", ["mount tai"]], ["湯又問", ["tang continued"]], ["黑卵", ["hei luan"]], ["晏子", ["yen tzu"]], ["粥熊", ["yu hsiung"]], ["國氏", ["mr kuo"]],
  ["韓娥", ["han o"]], ["魯", ["lu"]], ["衛", ["wei"]], ["鄭", ["cheng"]], ["齊", ["chi"]], ["晉", ["chin"]], ["宋", ["sung"]], ["楚", ["chu"]],
];

/**
 * How strongly a Liezi paragraph and a translated passage open with the same people (or, where a story names
 * nobody, the same words): a bonus for `alignRows`, more for a name at the paragraph's very start, so of two
 * paragraphs naming the same people the one that names them within its first words wins.
 */
export function lieziNames(row: string, passage: string): number {
  const english = ` ${passage
    .slice(0, 300)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[‘’'`]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")} `;
  const chinese = row.slice(0, 40);
  let bonus = 0;
  for (const [han, names] of LIEZI_NAMES) {
    const at = chinese.indexOf(han);
    if (at < 0 || !names.some((name) => english.includes(` ${name} `))) continue;
    bonus += (han.length > 1 ? 2.5 : 0.5) * (at < 8 ? 1 : 0.5);
  }
  return Math.min(bonus, 8);
}
