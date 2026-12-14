/**
 * Two Bible file formats the library reads translations from: USFM (eBible's Brenton, Douay-Rheims and the
 * Clementine Vulgate) and SWORD's compressed modules (CrossWire's Murdock, STEPBible's Samaritan Pentateuch in
 * English).
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

/** A verse of a USFM book: its text, as the reader shows it (<i>, <br>), and its footnotes, apart. */
export interface UsfmVerse {
  verse: string;
  text: string;
  notes: string[];
}

/** A USFM book's chapters, each its verses in order. */
export type UsfmBook = Map<string, UsfmVerse[]>;

/**
 * A USFM book read into chapters and verses. Kept: the words, italics for \it and \add (words a translation
 * supplies), capitals for \nd and \sc (the LORD), a line break where a verse goes on in a new line of verse (\q) or
 * paragraph. Dropped: headings, cross references, Strong's numbers and other word attributes, alternative numbers.
 * A psalm's title (\d) begins its first verse. A verse range (\v 7-8) is the first number's, the rest left out.
 * Footnotes (\f … \f*) are kept apart, their text without the reference they repeat (\fr).
 */
export function readUsfm(file: string): UsfmBook {
  const source = fs.readFileSync(file, "utf8").replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const book: UsfmBook = new Map();
  let chapter = "";
  let current: UsfmVerse | null = null;
  let title = "";
  let inTitle = false;
  // Footnotes and cross references first, out of the running text.
  const notes: string[] = [];
  const body = source
    .replace(/\\x\s[\s\S]*?\\x\*/g, "")
    .replace(/\\f\s[\s\S]*?\\f\*/g, (note) => {
      notes.push(
        note
          .replace(/^\\f\s+\S+\s*/, "")
          .replace(/\\f\*$/, "")
          .replace(/\\fr\s+[^\\]*/g, "")
          .replace(/\\f[a-z]+\*?\s*/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      );
      return `\u0000${notes.length - 1}\u0000`;
    });
  const inline = (text: string) =>
    text
      .replace(/\\w\s+([^|\\]*)(?:\|[^\\]*)?\\w\*/g, "$1")
      .replace(/\\\+?(?:it|add|em|tl)\s+([\s\S]*?)\\\+?(?:it|add|em|tl)\*/g, "<i>$1</i>")
      .replace(/\\\+?(?:nd|sc)\s+([\s\S]*?)\\\+?(?:nd|sc)\*/g, (_, words: string) => words.toUpperCase())
      .replace(/\\(?:ca|va|vp)\s[\s\S]*?\\(?:ca|va|vp)\*/g, "")
      .replace(/\\\+?[a-z0-9]+\*/g, "")
      .replace(/\\\+?[a-z0-9]+\s?/g, "");
  const add = (text: string) => {
    if (inTitle) title += text;
    else if (current) current.text += text;
  };
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const marker = line.match(/^\\([a-z0-9]+)\*?\s*(.*)$/);
    const tag = marker?.[1] ?? "";
    const rest = marker ? marker[2] : line;
    if (tag === "c") {
      chapter = rest.split(/\s/)[0];
      book.set(chapter, []);
      current = null;
      continue;
    }
    if (/^(id|ide|h|toc\d|mt\d?|mte\d?|imt\d?|is\d?|ip|ipi|im|io\d?|iot|ie|rem|sts|s\d?|ms\d?|mr|sr|r|sp|cl|cp|periph)$/.test(tag)) continue;
    if (tag === "d") {
      inTitle = true;
      title = "";
      if (rest) add(inline(rest));
      continue;
    }
    if (tag === "v") {
      const found = rest.match(/^(\d+[a-z]?)(?:[-–,]\d+[a-z]?)?\s*([\s\S]*)$/);
      if (!found || !chapter) continue;
      current = { verse: found[1], text: "", notes: [] };
      book.get(chapter)!.push(current);
      if (inTitle && title.trim()) current.text = `<i>${title.trim()}</i><br>`;
      inTitle = false;
      title = "";
      add(inline(found[2]));
      continue;
    }
    // A new line of verse or paragraph inside a verse: a line break, if the verse has begun.
    if (/^(q\d?|qc|qr|qm\d?|p|m|pi\d?|mi|nb|li\d?|pc|pm|pmo|pmc|pmr|b)$/.test(tag)) {
      if (current?.text.trim() && rest) current.text += "<br>";
      if (rest) add(inline(rest));
      continue;
    }
    add(` ${inline(rest)}`);
  }
  // The notes back by number: their places marked, their text kept with the verse.
  for (const verses of book.values())
    for (const verse of verses) {
      verse.text = verse.text
        .replace(/\u0000(\d+)\u0000/g, (_, at: string) => {
          verse.notes.push(inline(notes[Number(at)]));
          return `\u0001${verse.notes.length}\u0001`;
        })
        .replace(/\s+/g, " ")
        .replace(/\s*<br>\s*/g, "<br>")
        .replace(/(<br>)+$/, "")
        .trim();
    }
  return book;
}

/**
 * A verse's text with its notes as the reader shows them: each note's place a raised number, the notes after the
 * verse in italics, numbered (as JPS's are), or left out.
 */
export function withNotes(verse: UsfmVerse, keep = true): string {
  const text = verse.text.replace(/\s*\u0001(\d+)\u0001/g, (_, n: string) => (keep ? `<sup>${n}</sup>` : ""));
  return keep && verse.notes.length ? `${text}<br>${verse.notes.map((note, at) => `<i><sup>${at + 1}</sup> ${note}</i>`).join("<br>")}` : text;
}

/**
 * The entries of a SWORD compressed text module (zText) for one testament, in order: the module's and the
 * testament's headings, then each book's heading, each chapter's heading and its verses. A verse index entry
 * (.bzv, ten bytes) gives a block, the place in it and the length; a block index entry (.bzs, twelve bytes) the
 * block's place in the compressed file (.bzz) and its length.
 */
export function readZText(dir: string, testament: "ot" | "nt"): string[] {
  const read = (ext: string) => fs.readFileSync(path.join(dir, `${testament}.${ext}`));
  const [blocksIndex, versesIndex, compressed] = [read("bzs"), read("bzv"), read("bzz")];
  const blocks = new Map<number, Buffer>();
  const entries: string[] = [];
  for (let at = 0; at + 10 <= versesIndex.length; at += 10) {
    const block = versesIndex.readUInt32LE(at);
    const offset = versesIndex.readUInt32LE(at + 4);
    const size = versesIndex.readUInt16LE(at + 8);
    if (!size) {
      entries.push("");
      continue;
    }
    let data = blocks.get(block);
    if (!data) {
      const start = blocksIndex.readUInt32LE(block * 12);
      const length = blocksIndex.readUInt32LE(block * 12 + 4);
      data = zlib.inflateSync(compressed.subarray(start, start + length));
      blocks.set(block, data);
    }
    entries.push(data.subarray(offset, offset + size).toString("utf8"));
  }
  return entries;
}

/**
 * A SWORD testament's entries as books of chapters of verses, given the module's versification: how many verses
 * each chapter of each book has, in its order. After the module's and the testament's headings come each book's
 * heading, and each chapter's heading and then its verses; a verse the module hasn't is empty.
 */
export function swordBooks(entries: string[], books: number[][], where: string, partial = false): string[][][] {
  const out: string[][][] = [];
  let at = 2;
  for (const chapters of books) {
    at++; // the book's heading
    out.push(
      chapters.map((count) => {
        at++; // the chapter's heading
        const verses = entries.slice(at, at + count);
        at += count;
        return verses;
      })
    );
  }
  if (!partial && at !== entries.length) console.log(`${where}: ${entries.length - at} entries more than the versification has`);
  return out;
}
