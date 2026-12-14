/**
 * Nāgārjuna's works from GRETIL's TEI (assets/books/Nagarjuna), read for scripts/build-shastra.mts: each edition's
 * verses in order, with their labels (MMK_1.1, NagVv_1, RATNA_01.01, // 1 //), the prose that follows a verse (the
 * Vigrahavyāvartanī's own commentary in Yonezawa's edition), and the chapters' titles where the edition gives them
 * (Vaidya's "1 pratyayaparīkṣā nāma prathamaṃ prakaraṇam"). Editions of one work are lined up by their Sanskrit
 * (alignEditions), since each numbers in its own way: Vaidya counts the Madhyamakakārikā's two verses of homage as
 * 1.1–2, Mahoney numbers the Vigrahavyāvartanī's verses apart from Yonezawa's.
 */
import fs from "node:fs";

export interface GretilVerse {
  /** The edition's label, without its siglum: "1.1", "1", or "" for a verse it doesn't number. */
  label: string;
  /** The chapter, from the label (1.1) or the edition's division, or "". */
  chapter: string;
  /** The verse's lines in IAST, without their dandas. */
  lines: string[];
  /** Prose after the verse, before the next (a commentary). */
  prose: string[];
}

export interface GretilText {
  verses: GretilVerse[];
  /** Chapters' titles, by chapter, where the edition heads them ("pratyayaparīkṣā"). */
  titles: Map<string, string>;
}

const decode = (text: string) => text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const plain = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** A verse's last line: its words, and its label (// MMK_1.1 //, || NagVvy_01, // 1 //), apart. */
function labelled(line: string): { text: string; label: string } {
  const match = line.match(/^(.*?)\s*(?:\/\/|\|\||\/|\|)?\s*(?:[A-Za-zŚśṢṣ]+_)?(\d+(?:\.\d+)?)\s*(?:\/\/|\|\|)?\s*$/);
  if (!match || !/[/|]|_/.test(line.slice(match[1].length))) return { text: line, label: "" };
  return { text: match[1], label: match[2].split(".").map((part) => String(Number(part))).join(".") };
}

const withoutDandas = (line: string) => line.replace(/\s*(?:\/\/|\/|\|\||\|)\s*$/, "").trim();

/**
 * An edition's verses, from its TEI body: each <lg> a verse, or, where the edition sets a verse's first line as a
 * paragraph and its second as a line (Tucci's Ratnāvalī), the two together. Page references (<note>) are dropped.
 */
export function readGretil(file: string): GretilText {
  const xml = fs.readFileSync(file, "utf8");
  const body = xml.slice(xml.indexOf("<body"));
  // A paragraph ends at its </p>, or where the next element begins: Kumar's Yuktiṣaṣṭikā leaves one open (27).
  const tokens = [...body.matchAll(/<note\b[\s\S]*?<\/note>|<lg\b[^>]*>([\s\S]*?)<\/lg>|<p\b[^>]*>([\s\S]*?)(?:<\/p>|(?=<lg\b|<l\b|<p\b|<div\b|<\/div>|<\/body>))|<l\b[^>]*>([\s\S]*?)<\/l>|<div\b[^>]*\bn="(\d+)"[^>]*>/g)];
  const verses: GretilVerse[] = [];
  const titles = new Map<string, string>();
  let division = "";
  const add = (lines: string[]) => {
    // A verse a commentary quotes, by its number or source in brackets (Yonezawa's "… || [20]", "[11] ity",
    // "[= MMK 24.18]"), is the commentary's, not a verse of the work.
    if (/\[(?:\d+|=[^\]]*)\]\s*(?:ity?)?\s*[|/]*\s*$/.test(lines.at(-1)!) && verses.length) {
      verses.at(-1)!.prose.push(lines.join(" "));
      return;
    }
    const last = labelled(lines.at(-1)!);
    const chapter = last.label.includes(".") ? last.label.split(".")[0] : division;
    const label = last.label.includes(".") ? last.label.split(".")[1] : last.label;
    const all = [...lines.slice(0, -1), last.text].map(withoutDandas).filter(Boolean);
    verses.push({ label, chapter, lines: all, prose: [] });
  };
  tokens.forEach((token, index) => {
    const [whole, lg, p, l, div] = token;
    if (whole.startsWith("<note")) return;
    if (div !== undefined) {
      division = String(Number(div));
      return;
    }
    if (lg !== undefined) {
      add([...lg.matchAll(/<l\b[^>]*>([\s\S]*?)<\/l>/g)].map((line) => plain(line[1])));
      return;
    }
    if (l !== undefined) {
      // A line on its own closes the verse its paragraph began (Tucci).
      const previous = tokens[index - 1];
      const first = previous?.[2] !== undefined ? plain(previous[2]) : null;
      add(first ? [first, plain(l)] : [plain(l)]);
      return;
    }
    if (p !== undefined) {
      const text = plain(p);
      // A paragraph that a lone line follows is that verse's first line, read with it.
      if (tokens[index + 1]?.[3] !== undefined) return;
      // A chapter's heading, its number and name, which stands after the chapter before (1 pratyayaparīkṣā nāma
      // prathamaṃ prakaraṇam, 2 Gatāgataparīkṣā dvitīyaṃ prakaraṇam).
      const heading = text.match(/^(\d+)\s+(\S+?)\s+(?:nāma\s+)?\S+\s+prakaraṇam/);
      if (heading) {
        titles.set(String(Number(heading[1])), heading[2].toLowerCase());
        return;
      }
      if (verses.length && text && !/^[|/\s.]*$/.test(text)) verses.at(-1)!.prose.push(text);
    }
  });
  return { verses, titles };
}

/** A verse's letters only, to compare editions: no spaces, dandas, brackets or marks of omission. */
const letters = (verse: GretilVerse) =>
  verse.lines
    .join("")
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^a-zāīūṛṝḷṃḥṅñṭḍṇśṣ]/g, "");

const trigrams = (text: string) => {
  const set = new Set<string>();
  for (let i = 0; i + 3 <= text.length; i++) set.add(text.slice(i, i + 3));
  return set;
};

/** How alike two verses' Sanskrit is: the share of letter-triples they have in common (Dice), 0 to 1. */
export function sanskritLikeness(a: GretilVerse, b: GretilVerse): number {
  const x = trigrams(letters(a));
  const y = trigrams(letters(b));
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const each of x) if (y.has(each)) shared++;
  return (2 * shared) / (x.size + y.size);
}

/**
 * Another edition's verses beside the base edition's, in order (Needleman–Wunsch): a pair counts by its likeness, and
 * only if it's at least `least` (two editions of one verse differ in sandhi and readings; two different verses share
 * little). Returns, for each base verse, the other's that is it, and the other's verses no base verse matched.
 */
export function alignEditions(base: GretilVerse[], other: GretilVerse[], least = 0.35): { match: Array<number | null>; unmatched: number[] } {
  const n = base.length;
  const m = other.length;
  const score = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const move = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  for (let i = 1; i <= n; i++) move[i][0] = 1;
  for (let j = 1; j <= m; j++) move[0][j] = 2;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) {
      const like = sanskritLikeness(base[i - 1], other[j - 1]);
      const pair = like >= least ? score[i - 1][j - 1] + like : -Infinity;
      const skipBase = score[i - 1][j];
      const skipOther = score[i][j - 1];
      if (pair >= skipBase && pair >= skipOther) [score[i][j], move[i][j]] = [pair, 0];
      else if (skipBase >= skipOther) [score[i][j], move[i][j]] = [skipBase, 1];
      else [score[i][j], move[i][j]] = [skipOther, 2];
    }
  const match: Array<number | null> = new Array(n).fill(null);
  const used = new Set<number>();
  for (let i = n, j = m; i > 0 || j > 0; ) {
    if (i > 0 && j > 0 && move[i][j] === 0) {
      match[i - 1] = j - 1;
      used.add(j - 1);
      i--;
      j--;
    } else if (i > 0 && (j === 0 || move[i][j] === 1)) i--;
    else j--;
  }
  return { match, unmatched: Array.from({ length: m }, (_, j) => j).filter((j) => !used.has(j)) };
}

/** A row of a work: its chapter and number, and each edition's verse, or null where the edition lacks it. */
export interface EditionRow {
  chapter: string;
  number: string | null;
  verses: Array<GretilVerse | null>;
}

/**
 * A work's editions as rows, the first edition's numbering kept: each further edition is lined up with the rows so
 * far (so a verse two later editions have and the first lacks, Mahoney's 40 and Vaidya's 41 of the
 * Vigrahavyāvartanī, becomes one row); a verse no row matches is a row of its own where it stands, numbered by its
 * edition if that number is free in its chapter (Yonezawa has no 40), otherwise without a number (Vaidya's two
 * verses of homage before the Madhyamakakārikā's 1.1).
 */
export function mergeEditions(editions: GretilVerse[][]): EditionRow[] {
  let rows: EditionRow[] = editions[0].map((verse) => ({ chapter: verse.chapter, number: verse.label || null, verses: [verse, ...editions.slice(1).map(() => null)] }));
  editions.slice(1).forEach((edition, at) => {
    const k = at + 1;
    const { match, unmatched } = alignEditions(
      rows.map((row) => row.verses.find(Boolean)!),
      edition
    );
    match.forEach((j, i) => {
      if (j !== null) rows[i].verses[k] = edition[j];
    });
    // Where each unmatched verse goes: before the row its next matched neighbour went to.
    const rowOf = new Map<number, number>();
    match.forEach((j, i) => j !== null && rowOf.set(j, i));
    const before = new Map<number, number[]>();
    for (const j of unmatched) {
      let next = rows.length;
      for (let t = j + 1; t < edition.length; t++)
        if (rowOf.has(t)) {
          next = rowOf.get(t)!;
          break;
        }
      before.set(next, [...(before.get(next) ?? []), j]);
    }
    const out: EditionRow[] = [];
    for (let i = 0; i <= rows.length; i++) {
      for (const j of before.get(i) ?? []) {
        const verse = edition[j];
        const chapter = verse.chapter || rows[Math.min(i, rows.length - 1)]?.chapter || "";
        const taken = rows.some((row) => row.chapter === chapter && row.number === verse.label);
        const verses: Array<GretilVerse | null> = editions.map(() => null);
        verses[k] = verse;
        out.push({ chapter, number: verse.label && !taken ? verse.label : null, verses });
      }
      if (i < rows.length) out.push(rows[i]);
    }
    rows = out;
  });
  return rows;
}
