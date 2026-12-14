/**
 * The Pali Text Society's edition of the Tipiṭaka as a second version beside the Buddha Jayanti text: the
 * Dhammakaya Foundation's input of the PTS volumes, from GRETIL (the files ending pu.htm, without the printed
 * line breaks), lined up with the BJT rows word by word.
 *
 * The two editions part paragraphs differently, abbreviate repetitions differently, and some PTS volumes are newer
 * printings than the one the BJT's page marks cite, so the text isn't matched by page. Each book is aligned whole
 * by patience diffing: words found once in both stand as anchors (in order), and the stretches between them are
 * aligned the same way, until nothing more is found once in both. Each BJT row then takes the PTS text from where
 * its first matched word stands, moved back to the start of a line or sentence there, up to where the next row's
 * begins; what the PTS has between them goes with the row before. A long stretch the BJT doesn't have (a PTS
 * volume's front matter, a passage the BJT leaves out) isn't added to a row, and a row with no word matched has no
 * PTS text. For the Jātaka, whose PTS volumes are Fausbøll's edition of the commentary with the verses inside it,
 * each row takes only the lines its own words were found in.
 */
import fs from "node:fs";
import path from "node:path";
import { foldRoman } from "../src/lib/shastra/fold.ts";

/**
 * The PTS files of each BJT book, in order, and whether it takes only the lines matched (`span`). Three books are
 * left out: the PTS Cūḷaniddesa (Stede's) is mostly a register of references to the Mahāniddesa, and the Yamaka
 * and the Paṭṭhāna (Mrs Rhys Davids's, the Tikapaṭṭhāna in part) give much of the text as instructions in English
 * ("continue as in the first twelve questions"), which isn't Pali to show beside it.
 */
export const PTS_BOOKS: Record<string, { files: string[]; span?: boolean }> = {
  parajika: { files: ["1_vin/vin3s1pu.htm"] },
  pacittiya: { files: ["1_vin/vin4s2pu.htm"] },
  mahavagga: { files: ["1_vin/vin1mapu.htm"] },
  cullavagga: { files: ["1_vin/vin2cupu.htm"] },
  parivara: { files: ["1_vin/vin5papu.htm"] },
  dn: { files: [1, 2, 3].map((n) => `2_sut/1_digh/dighn${n}pu.htm`) },
  mn: { files: [1, 2, 3].map((n) => `2_sut/2_majjh/majjn${n}pu.htm`) },
  sn: { files: [1, 2, 3, 4, 5].map((n) => `2_sut/3_samyu/samyu${n}pu.htm`) },
  an: { files: [1, 2, 3, 4, 5].map((n) => `2_sut/4_angu/angut${n}pu.htm`) },
  khp: { files: ["2_sut/5_khudd/khudp_pu.htm"] },
  dhp: { files: ["2_sut/5_khudd/dhampdpu.htm"] },
  ud: { files: ["2_sut/5_khudd/udana_pu.htm"] },
  iti: { files: ["2_sut/5_khudd/itivutpu.htm"] },
  snp: { files: ["2_sut/5_khudd/sutnippu.htm"] },
  vv: { files: ["2_sut/5_khudd/vimvatpu.htm"] },
  pv: { files: ["2_sut/5_khudd/petvatpu.htm"] },
  thag: { files: ["2_sut/5_khudd/theragpu.htm"] },
  thig: { files: ["2_sut/5_khudd/therigpu.htm"] },
  ap: { files: ["2_sut/5_khudd/apadanpu.htm"] },
  bv: { files: ["2_sut/5_khudd/budvmspu.htm"] },
  cp: { files: ["2_sut/5_khudd/carpitpu.htm"] },
  ja: { files: [1, 2, 3, 4, 5, 6].map((n) => `2_sut/5_khudd/jatak${n}pu.htm`), span: true },
  mnd: { files: ["2_sut/5_khudd/nidde1pu.htm"] },
  ps: { files: ["2_sut/5_khudd/patis1pu.htm", "2_sut/5_khudd/patis2pu.htm"] },
  dhs: { files: ["3_abh/dhamsgpu.htm"] },
  vibh: { files: ["3_abh/vibhanpu.htm"] },
  dhatu: { files: ["3_abh/dhatukpu.htm"] },
  pug: { files: ["3_abh/pugpan_pu.htm"] },
  kv: { files: ["3_abh/kathavpu.htm"] },
};

interface Line {
  /** Where the line starts in `text`. */
  at: number;
  text: string;
  /** A line of verse, kept as a line; prose lines run on. */
  verse: boolean;
}
interface Token {
  key: string;
  from: number;
  to: number;
  line: number;
}
export interface PtsText {
  text: string;
  lines: Line[];
  tokens: Token[];
}

const ENTITIES: Record<string, string> = { "&#8216;": "‘", "&#8217;": "’", "&#8220;": "“", "&#8221;": "”", "&amp;": "&", "&nbsp;": " ", "&lt;": "<", "&gt;": ">" };

/** A PTS file's lines of text: no page marks, running heads, verse references or numbers. */
/**
 * Whether what's in a pair of brackets is an editor's reference, not Pali: it has a number, and every word of it is a
 * number (arabic or roman, 127|17, 1.37.4), an abbreviation with its full stop (Dhp., chap.55, Saṃghād.,), or one
 * of the words references are made of (see, cf, comp, supra, above, as in…).
 */
function isReference(inside: string): boolean {
  if (!/\d/.test(inside)) return false;
  // The editors' notes in English ("Instead of jānāmi read sarāmi", "&c. as above, page 271, line 21"), even one
  // quoting another edition's verse line.
  if (/\b(?:[Ii]nstead|[Rr]ead|above|page|line|[Vv]ol|[Cc]fr?|etc|identical|printed|substituting|insert|[Oo]mit|omitted|added here|repeated)\b|&c/.test(inside)) return true;
  if (/<br>/.test(inside)) return false;
  const words = inside.split(/[\s,;:=|–-]+/).filter(Boolean);
  const REFERENCE_WORDS = /^(?:see|cf|cfr|comp|supra|infra|above|below|as|in|and|also|or|ch|chap|v|vv|p|pp|no|nos)$/i;
  // Numbers, abbreviations, reference words, and the names of books and scholars (Grimblot, Saṃyutta).
  return words.every((word) => /^[\divxlcIVXLC.]+$/.test(word) || /^(?:\p{L}[\p{L}\p{M}]*\.)+(?:[\d.]*|\p{L})$/u.test(word) || REFERENCE_WORDS.test(word) || /^\p{Lu}[\p{L}\p{M}]*\d*$/u.test(word));
}

function ptsLines(file: string): Array<{ text: string; verse: boolean }> {
  const html = fs.readFileSync(file, "utf8").replace(/\r/g, "");
  // The text begins at its first page; the title page and GRETIL's notice come before.
  const start = html.search(/\[page\s*\d+\]/i);
  const body = html.slice(html.lastIndexOf("\n", start) + 1).replace(/<\/body>[\s\S]*$/i, "");
  const out: Array<{ text: string; verse: boolean }> = [];
  let afterPage = false;
  for (const raw of body.split(/<br\s*\/?>\s*\n?|\n/i)) {
    if (/^\s*(?:<b>)?\s*#?\[page\s*\d+\]#?\s*(?:<\/b>)?\s*$/i.test(raw)) {
      afterPage = true;
      continue;
    }
    if (!raw.trim()) continue;
    // A page's running head (its title and number), in italics or between percent signs.
    if (afterPage) {
      afterPage = false;
      if (/^\s*(?:<i>.*<\/i>|%.*%)\s*$/i.test(raw)) continue;
    }
    const plain = raw.replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, "");
    const indent = plain.match(/^ */)![0].length;
    // A verse line ends with a pāda mark (/) or carries a verse's reference (// Dhp_1 //, || Th_1 ||, or one
    // opening it: Ja_I,1.3(=3).1:).
    const marked = /\/\s*$|(?:\/\/|\|\|)\s*\p{Lu}\p{L}*_|^\s*\p{Lu}\p{L}*_\S*:/u.test(plain);
    let text = plain
      // The typists' note where a page's last words were moved up ([... content straddling page break …]).
      .replace(/\\?\[[.\s]*content straddling[^\]]*\]\\?/gi, " ")
      .replace(/&#?\w+;/g, (entity) => ENTITIES[entity] ?? " ")
      // References: a verse's between bars or slashes (|| Sn_I,1.7 ||, // Dhp_1 //), a paragraph's number between
      // bars (||3||), and those standing alone (SN_1.1,1.1., Dhātuk_I.1, Paṭis_I,I.1.1:, Ja_III,5.10(=300).3:).
      .replace(/(?:\/\/|\|\|)\s*\p{Lu}\p{L}*_[^|/]*(?:\/\/|\|\|)/gu, " ")
      .replace(/\|\|\s*\d+\s*\|\|/g, " ")
      .replace(/(?<!\p{L})\p{Lu}\p{L}*_[\p{L}\p{N}*,.()=:]*[\p{L}\p{N})*]:?/gu, " ")
      // The pāda marks, and double bars left as sentence ends (the Saṃyutta's … ārāme || || Atha kho …).
      .replace(/\s\/(?=\s|$)|^\/\s/g, " ")
      .replace(/\s*(?:\|\|\s*)+/g, ". ")
      .replace(/([.?!,;:’”])\s*\.(?=\s|$)/g, "$1")
      .replace(/^\s*\.\s*/, "")
      // Numbers in brackets, and the editors' references to other texts and passages ((Dhp. p.146.), (Dhp. v.9.),
      // (see chap.55), (= I.36,2), (Tik. I.1), (IV 127|17), (2-17)).
      .replace(/\(\d+\)|\([^()]*\bp\.\s*\d+[^()]*\)/g, " ")
      .replace(/\(([^()]*)\)/g, (whole, inside: string) => (isReference(inside) ? " " : whole))
      .replace(/';/g, "’")
      .replace(/'/g, "’")
      .replace(/[{}]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    // A stanza's or paragraph's number goes (7., 1-2): the row's own number stands in for it.
    text = text.replace(/^\(?\d+(?:\s*[.,\-–]\s*\d+)*\s*[.)]\s*/, "").replace(/^\d+(?:\s*[\-–]\s*\d+)?\s+(?=\p{L})/u, "").trim();
    if (!text || /^[\d\s.,()\-–]+$/.test(text)) continue;
    out.push({ text, verse: marked || (indent >= 8 && text.length < 90) });
  }
  return out;
}

const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** Words as compared: folded (no marks, no case, v as b), and a separate "ti" joined to the word before, as BJT writes it. */
function tokensOf(text: string, line: number, offset: number, into: Token[]) {
  for (const match of text.matchAll(WORD)) {
    const key = foldRoman(match[0]).trim();
    if (!key) continue;
    const from = offset + match.index!;
    const to = from + match[0].length;
    const last = into.at(-1);
    // The PTS marks sandhi with a hyphen (mayam-ettha, etad-avoca), where the BJT writes one word.
    if (last && last.line === line && text.slice(last.to - offset, match.index) === "-") {
      last.key += key;
      last.to = to;
    } else if (key === "ti" && last) {
      last.key += "ti";
      last.to = to;
    } else into.push({ key, from, to, line });
  }
}

/** A book's PTS text, from its files in order. */
export function readPts(dir: string, files: string[]): PtsText {
  const lines: Line[] = [];
  const tokens: Token[] = [];
  let text = "";
  for (const file of files) {
    for (const line of ptsLines(path.join(dir, file))) {
      const at = text.length;
      lines.push({ at, text: line.text, verse: line.verse });
      tokensOf(line.text, lines.length - 1, at, tokens);
      text += `${line.text}\n`;
    }
  }
  return { text, lines, tokens };
}

/**
 * Another edition's rows (the BJT's paragraphs) as a text to line up the way a PTS book is: each row's lines (a
 * verse's, parted by <br>) a line of its own.
 */
export function textOfRows(rows: string[]): PtsText {
  const lines: Line[] = [];
  const tokens: Token[] = [];
  let text = "";
  for (const row of rows) {
    const verse = row.includes("<br>");
    for (const piece of row.split("<br>")) {
      const at = text.length;
      lines.push({ at, text: piece, verse });
      tokensOf(piece, lines.length - 1, at, tokens);
      text += `${piece}\n`;
    }
  }
  return { text, lines, tokens };
}

/** The longest run of pairs, already in order by their first, whose seconds rise. */
function longestRising(pairs: Array<[number, number]>): Array<[number, number]> {
  const tails: number[] = [];
  const before = new Int32Array(pairs.length);
  for (let i = 0; i < pairs.length; i++) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pairs[tails[mid]][1] < pairs[i][1]) lo = mid + 1;
      else hi = mid;
    }
    before[i] = lo > 0 ? tails[lo - 1] : -1;
    tails[lo] = i;
  }
  const run: Array<[number, number]> = [];
  for (let i = tails.length ? tails[tails.length - 1] : -1; i >= 0; i = before[i]) run.push(pairs[i]);
  return run.reverse();
}

/** The longest common subsequence of two short stretches, as pairs; none for stretches too long to compare whole. */
function commonRun(a: string[], b: string[], aLo: number, aHi: number, bLo: number, bHi: number): Array<[number, number]> {
  const n = aHi - aLo;
  const m = bHi - bLo;
  if (n * m > 4_000_000) return [];
  // Lengths from the end, so the pairs come out in order walking forward.
  const length = new Uint16Array((n + 1) * (m + 1));
  const at = (i: number, j: number) => i * (m + 1) + j;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      length[at(i, j)] = a[aLo + i] === b[bLo + j] ? length[at(i + 1, j + 1)] + 1 : Math.max(length[at(i + 1, j)], length[at(i, j + 1)]);
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[aLo + i] === b[bLo + j]) pairs.push([aLo + i++, bLo + j++]);
    else if (length[at(i + 1, j)] >= length[at(i, j + 1)]) i++;
    else j++;
  }
  return pairs;
}

/**
 * Patience diff of two word lists: the pairs of indices matched, in order. Equal words at each end of a stretch
 * match; then words found once in both, the longest run of them in order; then the same inside each stretch between.
 */
export function patience(a: string[], b: string[]): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  const stack: Array<[number, number, number, number]> = [[0, a.length, 0, b.length]];
  while (stack.length) {
    let [aLo, aHi, bLo, bHi] = stack.pop()!;
    while (aLo < aHi && bLo < bHi && a[aLo] === b[bLo]) pairs.push([aLo++, bLo++]);
    while (aLo < aHi && bLo < bHi && a[aHi - 1] === b[bHi - 1]) pairs.push([--aHi, --bHi]);
    if (aLo >= aHi || bLo >= bHi) continue;
    // Words found once in both; failing those, pairs of words, then runs of three and four (in a list of
    // repetitions, Pare adinnādāyī… Pare abrahmacārī…, the single words recur but the pairs don't).
    let size = 0;
    const found: Array<[number, number]> = [];
    for (size = 1; size <= 4 && !found.length; size++) {
      const gram = (words: string[], at: number) => (size === 1 ? words[at] : words.slice(at, at + size).join(" "));
      const inA = new Map<string, number>();
      for (let i = aLo; i + size <= aHi; i++) {
        const key = gram(a, i);
        inA.set(key, inA.has(key) ? -1 : i);
      }
      const inB = new Map<string, number>();
      for (let j = bLo; j + size <= bHi; j++) {
        const key = gram(b, j);
        const at = inA.get(key);
        if (at === undefined || at < 0) continue;
        inB.set(key, inB.has(key) ? -1 : j);
      }
      for (const [key, j] of inB) if (j >= 0) found.push([inA.get(key)!, j]);
    }
    size--;
    if (!found.length) {
      // Nothing found once in both, as in a stretch of repetitions: aligned word for word, if it's short enough.
      pairs.push(...commonRun(a, b, aLo, aHi, bLo, bHi));
      continue;
    }
    found.sort((x, y) => x[0] - y[0]);
    let ai = aLo;
    let bi = bLo;
    for (const [i, j] of longestRising(found)) {
      // Runs that overlap the one before are passed over.
      if (i < ai || j < bi) continue;
      if (i > ai && j > bi) stack.push([ai, i, bi, j]);
      for (let k = 0; k < size; k++) pairs.push([i + k, j + k]);
      ai = i + size;
      bi = j + size;
    }
    if (aHi > ai && bHi > bi) stack.push([ai, aHi, bi, bHi]);
  }
  return pairs.sort((x, y) => x[0] - y[0]);
}

/** A stretch of the PTS text as a row's text: verse lines kept as lines (all of them, in a row of verse), prose run on. */
function rowText(pts: PtsText, from: number, to: number, verse: boolean): string {
  let out = "";
  let previous: Line | null = null;
  // The first line ending after `from`, found by halving.
  let lo = 0;
  let hi = pts.lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pts.lines[mid].at + pts.lines[mid].text.length <= from) lo = mid + 1;
    else hi = mid;
  }
  for (let index = lo; index < pts.lines.length; index++) {
    const line = pts.lines[index];
    const end = line.at + line.text.length;
    if (end <= from) continue;
    if (line.at >= to) break;
    const piece = line.text.slice(Math.max(0, from - line.at), Math.min(line.text.length, to - line.at)).trim();
    if (!piece) continue;
    out += out ? ((previous?.verse && line.verse) || verse ? "<br>" : " ") + piece : piece;
    previous = line;
  }
  // An editor's note that runs over two lines, which ptsLines saw only in halves.
  return out.replace(/\(([^()]*)\)/g, (whole, inside: string) => (isReference(inside) ? "" : whole)).replace(/ {2,}/g, " ").replace(/ +([.,;])/g, "$1").trim();
}

/** The tokens that begin a line. */
function lineStarts(pts: PtsText): Set<number> {
  const starts = new Set<number>();
  let line = -1;
  pts.tokens.forEach((token, index) => {
    if (token.line !== line) starts.add(index);
    line = token.line;
  });
  return starts;
}

export interface Alignment {
  texts: Array<string | null>;
  /** Of the BJT's words, how many were found in the PTS. */
  matched: number;
  words: number;
}

/** The PTS text for each of a book's BJT rows, in order (null where none was found). */
export function alignBook(rows: string[], pts: PtsText, span = false): Alignment {
  const bjt: Token[] = [];
  const rowOf: number[] = [];
  rows.forEach((row, index) => {
    const before = bjt.length;
    tokensOf(row.replace(/<[^>]+>/g, " "), index, 0, bjt);
    for (let i = before; i < bjt.length; i++) rowOf.push(index);
  });
  const pairs = patience(
    bjt.map((token) => token.key),
    pts.tokens.map((token) => token.key)
  );
  const first = new Array<number>(rows.length).fill(-1);
  const last = new Array<number>(rows.length).fill(-1);
  const found: number[][] = rows.map(() => []);
  for (const [i, j] of pairs) found[rowOf[i]].push(j);
  const size = new Array<number>(rows.length).fill(0);
  for (const row of rowOf) size[row]++;
  found.forEach((js, row) => {
    if (!js.length) return;
    first[row] = js[0];
    last[row] = js[js.length - 1];
    if (!span) return;
    // In the Jātaka the commentary repeats a verse's words before it quotes the verse (Akilāsuno ti. …): the
    // row is where most of its words were found close together, within twice its length.
    const width = size[row] * 2 + 10;
    let best = 0;
    for (let a = 0, b = 0; b < js.length; b++) {
      while (js[b] - js[a] > width) a++;
      if (b - a + 1 > best) {
        best = b - a + 1;
        first[row] = js[a];
        last[row] = js[b];
      }
    }
    // A word or two alone (Paṭhamo bhāgo, a title) is found anywhere in the commentary: not enough.
    if (best < Math.max(2, Math.ceil(size[row] * 0.3))) first[row] = last[row] = -1;
  });
  const starts = lineStarts(pts);
  const sentenceStart = (j: number) => j > 0 && /[.?!:;]/.test(pts.text.slice(pts.tokens[j - 1].to, pts.tokens[j].from));
  const lineEnd = (j: number) => {
    const line = pts.lines[pts.tokens[j].line];
    return line.at + line.text.length;
  };
  // Where each row with words found begins: back from its first match to a line's start, or else a sentence's,
  // but no further back than just after the row before.
  const begin = new Array<number>(rows.length).fill(-1);
  let previousLast = -1;
  for (let row = 0; row < rows.length; row++) {
    if (first[row] < 0) continue;
    const lo = Math.max(previousLast + 1, first[row] - (previousLast < 0 || span ? 40 : 100000));
    let at = first[row];
    let found = -1;
    for (let j = first[row]; j >= lo && found < 0; j--) if (starts.has(j)) found = j;
    for (let j = first[row]; j >= lo && found < 0; j--) if (sentenceStart(j)) found = j;
    if (found >= 0) at = found;
    begin[row] = at;
    previousLast = last[row];
  }
  const texts: Array<string | null> = rows.map(() => null);
  const withWords = rows.map((_, row) => row).filter((row) => first[row] >= 0);
  // A row starting a line starts where the line does, with any quotation mark before its first word.
  const startOf = (j: number) => (starts.has(j) ? pts.lines[pts.tokens[j].line].at : pts.tokens[j].from);
  // The end of a word, with the punctuation after it (… takkikā, … apaṇṇakan ti.).
  const wordEnd = (j: number) => {
    const after = pts.text.slice(pts.tokens[j].to).match(/^[^\p{L}\p{N}\n]*/u)![0];
    return pts.tokens[j].to + after.replace(/\s+\S*$/, "").length;
  };
  withWords.forEach((row, index) => {
    const next = withWords[index + 1];
    let to: number;
    if (span) {
      // The Jātaka: only from the first word found to the last, the commentary around the verses left out, but a
      // verse's line to its end (… gaṇhe yad apaṇṇakan ti.).
      to = pts.lines[pts.tokens[last[row]].line].verse ? lineEnd(last[row]) : wordEnd(last[row]);
    } else {
      // To the next row's beginning, unless what the PTS has between is long and not the BJT's: then to the end
      // of the line of the last word found.
      const own = last[row] - begin[row] + 1;
      const gap = next === undefined ? Infinity : begin[next] - last[row] - 1;
      to = next !== undefined && gap <= Math.max(150, own * 2) ? startOf(begin[next]) : lineEnd(last[row]);
    }
    const verseLine = (j: number) => pts.lines[pts.tokens[j].line];
    const from = !span ? startOf(begin[row]) : verseLine(first[row]).verse ? verseLine(first[row]).at : startOf(first[row]);
    texts[row] = rowText(pts, from, to, rows[row].includes("<br>")) || null;
  });
  return { texts, matched: pairs.length, words: bjt.length };
}
