/**
 * The Bengali Tipiṭaka (পবিত্র ত্রিপিটক, the 25 printed volumes converted to Unicode) lined up with the Mahāsaṅgīti's
 * rows, a book at a time.
 *
 * The converted text (assets/books/Tipitaka/Bengali/raw) is the volumes' paragraphs in order, with their headings.
 * Most volumes number their paragraphs as the Burmese edition does (৮২. for SN 2.1, which the Mahāsaṅgīti's
 * references call msdiv82), and number each sutta within its vagga in its heading (২. দ্বিতীয় কাশ্যপ সূত্র). Those
 * numbers are the anchors: a row that begins division 82 begins where the Bengali paragraph 82 does; a chapter that
 * is its vagga's second begins after a heading numbered ২. Of all the pairs that could be anchors (each near the
 * same place in both, by length), the most that can stand in order are kept (a weighted longest increasing run).
 * Between two anchors, the paragraphs are shared out among the rows by length (alignByLength).
 *
 * An earlier alignment came with the text (assets/books/Tipitaka/Bengali/aligned), a list of Bengali rows to each
 * chapter. In some books (the verse books, mostly) it is good; in most it drifts. Each book takes whichever puts
 * the most rows beside a Bengali that shares their names and kept words (likenessOf).
 */
import fs from "node:fs";
import path from "node:path";

const DIGITS = "০১২৩৪৫৬৭৮৯";
const latin = (text: string) => text.replace(/[০-৯]/g, (digit) => String(DIGITS.indexOf(digit)));
const plain = (html: string) =>
  html
    .replace(/<i class="footnote">[\s\S]*?<\/i>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The raw files' names where they differ from the library's book ids. */
const RAW_NAMES: Record<string, string> = { mil: "milinda", ne: "netti", pe: "petakopadesa" };

export interface BengaliRow {
  kind: string;
  text: string;
  /** The row's division number in the Mahāsaṅgīti (msdiv), where one begins in it. */
  ms: string;
}

export interface BengaliChapter {
  ref: string[];
  levels: string[];
  rows: BengaliRow[];
}

// The words headings are made of: sutta, vagga, saṃyutta, nipāta, volume, chapter, section, story and the like.
const HEADING_WORDS = /সূত্র|সুত্ত|বর্গ|বগ্গ|সংযুক্ত|সংযুত্ত|নিপাত|খণ্ড|পরিচ্ছেদ|বিভঙ্গ|ভাণবার|কাণ্ড|অধ্যায়|জাতক|বস্তু|বত্থু|কথা|পেয়্যাল|পেয্যাল|খন্ধক|স্কন্ধক|নির্দেশ|নিদ্দেস|অপদান|বংশ|চর্যা|চরিয়া|পিটক|নিকায়|পঞ্চাশক|পণ্ণাসক|পণ্ণাস|উদান|প্রকরণ|মাতৃকা|মাতিকা|পট্ঠান|প্রশ্ন|বার|শিক্ষাপদ|ধর্ম|পাঠ|গাথা|সমুট্ঠান|যমক|কাম|অঙ্গ/;

/**
 * A heading: short, not ending as a sentence or a line of verse does, and numbered (১. নল বর্গ), in brackets
 * ((প্রথম খণ্ড)) or made of a heading's words (সগাথা বর্গ, সূত্রপিটকে). An end title (নল বর্গ সমাপ্ত।) ends with its
 * stop and stays text, as does a line of verse that ends without one.
 */
function isHeading(text: string): boolean {
  const bare = plain(text);
  if (!bare) return true;
  if (bare.length > 60 || /সমাপ্ত/.test(bare)) return false;
  const rest = bare.replace(/^[০-৯]+(?:\s*[-–]\s*[০-৯]+)?\s*[.।]\s*/, "");
  if (/[।?!;:,—–\-”’"'॥.]\s*$/.test(rest)) return false;
  return rest !== bare || /^\(.*\)$/.test(rest) || (rest.split(" ").length <= 4 && HEADING_WORDS.test(rest));
}

/** A line broken off from its paragraph in the printed page's layout (around a footnote): a word or two. */
const isFragment = (text: string) => {
  const bare = plain(text);
  return !!bare && bare.split(" ").length <= 2 && !/^[০-৯]/.test(bare) && !isHeading(text);
};

/** The number a paragraph opens with (৮২. or ৫-৭.), in roman digits, or null. */
const numberOf = (text: string) => latin(plain(text)).match(/^(\d+)(?:\s*[-–]\s*\d+)?\s*[.।]/)?.[1] ?? null;

/** Its opening number taken off, the rows are numbered already. */
const unnumbered = (html: string) => html.replace(/^\s*[০-৯]+(?:\s*[-–]\s*[০-৯]+)?\s*[.।]\s*/, "");

/**
 * The paragraphs shared out among the rows, in order, by length: each step pairs one to four rows with one to eight
 * paragraphs, scored on how far their lengths stray from the ratio, with a cost for each join; a row can go without
 * (the Pali spells out what the translation shortens), and a paragraph without a row of its own goes with the row
 * before it. Only cells near the diagonal are scored, so long stretches stay cheap.
 */
function alignByLength(rows: number[], paragraphs: number[], ratio: number): number[][] {
  const n = rows.length;
  const m = paragraphs.length;
  const out: number[][] = rows.map(() => []);
  if (!n || !m) {
    for (let j = 0; j < m; j++) out[0]?.push(j);
    return out;
  }
  const rowAt = [0];
  for (const length of rows) rowAt.push(rowAt[rowAt.length - 1] + length);
  const paraAt = [0];
  for (const length of paragraphs) paraAt.push(paraAt[paraAt.length - 1] + length);
  // The band: at row i, the paragraphs about as far into the stretch, by length, give or take its width.
  let width = Math.max(40, Math.ceil(m * 0.15));
  if ((n + 1) * (2 * width + 1) > 24_000_000) width = Math.max(40, Math.floor(24_000_000 / (n + 1) / 2));
  const span = 2 * width + 1;
  const centre = (i: number) => {
    const share = rowAt[i] / Math.max(1, rowAt[n]);
    let lo = 0;
    let hi = m;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (paraAt[mid] / Math.max(1, paraAt[m]) < share) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const low = Array.from({ length: n + 1 }, (_, i) => centre(i) - width);
  // The last row must reach the last paragraph.
  low[n] = Math.min(low[n], m - width);
  for (let i = n - 1; i >= 0; i--) low[i] = Math.min(low[i], low[i + 1]);
  const cost = new Float32Array((n + 1) * span).fill(Infinity);
  const back = new Uint8Array((n + 1) * span);
  const cell = (i: number, j: number) => (j - low[i] >= 0 && j - low[i] < span ? i * span + (j - low[i]) : -1);
  cost[cell(0, 0)] = 0;
  const join = (from: number[], a: number, b: number) => from[b] - from[a];
  for (let i = 0; i <= n; i++) {
    const first = Math.max(0, low[i]);
    const last = Math.min(m, low[i] + span - 1);
    for (let j = first; j <= last; j++) {
      const here = cost[cell(i, j)];
      if (!Number.isFinite(here)) continue;
      const tryMove = (di: number, dj: number, step: number) => {
        const to = cell(i + di, j + dj);
        if (to < 0 || here + step >= cost[to]) return;
        cost[to] = here + step;
        back[to] = di * 16 + dj;
      };
      if (j < m) tryMove(0, 1, 2.5);
      if (i < n) tryMove(1, 0, 2);
      for (let di = 1; di <= 4 && i + di <= n; di++)
        for (let dj = 1; dj <= 8 && j + dj <= m; dj++) {
          const pali = join(rowAt, i, i + di);
          const bengali = join(paraAt, j, j + dj);
          tryMove(di, dj, Math.abs(Math.log((bengali + 20) / (ratio * pali + 20))) + 0.6 * (di - 1) + 0.25 * (dj - 1));
        }
    }
  }
  let i = n;
  let j = m;
  if (cell(n, m) < 0 || !Number.isFinite(cost[cell(n, m)])) {
    // Out of the band (it shouldn't be): by share of length instead.
    let row = 0;
    for (let p = 0; p < m; p++) {
      while (row + 1 < n && rowAt[row + 1] / rowAt[n] <= paraAt[p] / paraAt[m]) row++;
      out[row].push(p);
    }
    return out;
  }
  while (i > 0 || j > 0) {
    const move = back[cell(i, j)];
    const di = move >> 4;
    const dj = move & 15;
    for (let k = j - dj; k < j; k++) out[Math.max(0, i - (di || 1))].push(k);
    i -= di;
    j -= dj;
  }
  for (const each of out) each.sort((a, b) => a - b);
  return out;
}

export interface BengaliAlignment {
  /** Each chapter's Bengali, row by row (null where a row has none). */
  texts: Array<Array<string | null>>;
  /** Which alignment the book took: on the numbers (counted again in each sutta or not, within the frame of
   * headings and names or not), or as given. */
  chosen: "numbers" | "numbers by sutta" | "framed numbers" | "framed numbers by sutta" | "given" | "rules";
  report: string;
}

/**
 * A book's Bengali lined up with its chapters' rows: anchored on the paragraph and sutta numbers, or as it came, as
 * scores better. Null where the book has no Bengali.
 */
export function alignBengaliBook(dir: string, bookId: string, chapters: BengaliChapter[], inBengali: (pali: string) => string): BengaliAlignment | null {
  const rawFile = path.join(dir, "raw", `${RAW_NAMES[bookId] ?? bookId}.json`);
  if (!fs.existsSync(rawFile)) return null;
  const raw = JSON.parse(fs.readFileSync(rawFile, "utf8")) as { chapters: Array<{ title_bn: string; paragraphs: string[] }> };
  // Lines of the volumes' tables of contents (৪. সংস্পর্শ সূত্র .......), and lines with hardly a Bengali letter: an
  // English or roman Pali note, or text the conversion lost (most of the Dhammasaṅgaṇī's, which is left out).
  const isContents = (text: string) => /\.{6,}/.test(text);
  const isBroken = (text: string) => {
    const bare = plain(text);
    return bare.length > 5 && (bare.match(/[অ-হড়-য়]/g)?.length ?? 0) < 0.2 * bare.length;
  };
  const everything = raw.chapters.flatMap((chapter) => chapter.paragraphs);
  if (everything.filter(isBroken).length > 0.3 * everything.length) return null;
  // The text without its headings; each numbered heading kept as where the text after it begins.
  const paragraphs: string[] = [];
  const headings: Array<[number: string, at: number]> = [];
  const numbered: Array<[number: string, at: number]> = [];
  // Verses numbered where they end (the Therīgāthā's …নির্বাণের আরাধনা করো।—৬).
  const ending: Array<[number: string, at: number]> = [];
  // A sutta's or a Jātaka's own title (১৬. মহাপরিনির্বাণ সূত্র, ১০০. অশাতরূপ-জাতক): by its number, the surest
  // anchor of all for a book whose chapters are numbered straight through (DN 16, Ja 100).
  const titles: Array<[number: string, at: number]> = [];
  const isTitle = (text: string) => /সূত্র|সুত্ত|জাতক/.test(plain(text));
  // Back matter (the Dhammapada's glossary, the Majjhima's appendix) is left out: it isn't the translation, and at a
  // sixth of the Dhammapada it skewed where the verses after 272 were looked for.
  const BACK_MATTER = /^(?:শব্দার্থকোষ|পরিশিষ্ট)$/;
  for (const chapter of raw.chapters.filter((each) => !BACK_MATTER.test(nfc(each.title_bn).trim()))) {
    // The converted file's chapters, where numbered (১৬. মহাপরিনির্বাণ সূত্র), are headings too, if less sure ones:
    // its breaks sometimes fall a little before the title (its "১০০. অশাতরূপ জাতক" opens with story 99's end).
    const number = numberOf(chapter.title_bn);
    if (number) headings.push([number, paragraphs.length]);
  for (const paragraph of chapter.paragraphs) {
    if (isContents(paragraph) || isBroken(paragraph)) continue;
    if (isFragment(paragraph) && paragraphs.length) {
      paragraphs[paragraphs.length - 1] += ` ${paragraph}`;
      continue;
    }
    if (isHeading(paragraph)) {
      const number = numberOf(paragraph);
      if (number) headings.push([number, paragraphs.length]);
      if (number && isTitle(paragraph)) titles.push([number, paragraphs.length]);
      continue;
    }
    const number = numberOf(paragraph);
    if (number) numbered.push([number, paragraphs.length]);
    const last = latin(plain(paragraph)).match(/[—–]\s*(\d+)$/)?.[1];
    if (last) ending.push([last, paragraphs.length]);
    paragraphs.push(paragraph);
  }
  }
  const allRows = chapters.flatMap((chapter) => chapter.rows);
  // The Pali's headings within a chapter take no Bengali (the Bengali's are left out); its end titles (Paṭhamo
  // vaggo.) do, the Bengali's own (নল বর্গ সমাপ্ত।).
  const kept = allRows.flatMap((row, at) => (row.kind !== "closing" || /[.।]\s*$/.test(plain(row.text)) ? [at] : []));
  const rows = kept.map((at) => allRows[at]);
  const firstKept: number[] = [];
  {
    let k = 0;
    allRows.forEach((_, at) => {
      while (k < kept.length && kept[k] < at) k++;
      firstKept.push(k);
    });
  }
  const rowLengths = rows.map((row) => Math.max(1, plain(row.text).length));
  const paraLengths = paragraphs.map((paragraph) => Math.max(1, plain(paragraph).length));
  const rowShare: number[] = [];
  {
    let total = 0;
    const sum = rowLengths.reduce((a, b) => a + b, 0);
    for (const length of rowLengths) {
      rowShare.push(total / sum);
      total += length;
    }
  }
  const paraShare: number[] = [];
  {
    let total = 0;
    const sum = paraLengths.reduce((a, b) => a + b, 0);
    for (const length of paraLengths) {
      paraShare.push(total / sum);
      total += length;
    }
    paraShare.push(1);
  }
  // Rows that name what only one paragraph near them names: the rarer letter-trigrams of the Pali in Bengali
  // letters, each counting for how rare it is, found in one paragraph clearly more than in any other close by.
  const pali = allRows.map((row) => inBengali(plain(row.text)));
  const lexical: Array<[row: number, para: number]> = [];
  {
    const paraGrams = paragraphs.map(trigramsOf);
    const df = new Map<string, number>();
    for (const grams of paraGrams) for (const gram of grams) df.set(gram, (df.get(gram) ?? 0) + 1);
    const rare = Math.max(5, paragraphs.length * 0.01);
    const index = new Map<string, number[]>();
    paraGrams.forEach((grams, para) => {
      for (const gram of grams) if (df.get(gram)! <= rare) (index.get(gram) ?? index.set(gram, []).get(gram)!).push(para);
    });
    rows.forEach((_, at) => {
      const score = new Map<number, number>();
      for (const gram of trigramsOf(pali[kept[at]]))
        for (const para of index.get(gram) ?? []) if (Math.abs(rowShare[at] - paraShare[para]) <= 0.12) score.set(para, (score.get(para) ?? 0) + Math.log(paragraphs.length / df.get(gram)!));
      let first = -1;
      for (const [para, value] of score) if (first < 0 || value > score.get(first)!) first = para;
      if (first < 0 || score.get(first)! < 15) return;
      let second = 0;
      for (const [para, value] of score) if (Math.abs(para - first) > 2 && value > second) second = value;
      if (score.get(first)! >= 1.6 * second) lexical.push([at, first]);
    });
  }
  // A paragraph that opens with a word of the Pali in quotes, as the Vinaya's and Abhidhamma's word by word
  // commentary does (‘যো পনাতি’ অর্থে …, ‘বণ্ণংভণতি বা …’), begins the row that opens with that word (Yo panāti …,
  // Vaṇṇaṃ bhaṇati nāma): matched by their consonants, among the rows near it.
  const quoted: Array<[row: number, para: number]> = [];
  // (ৱ, ব; শ, ষ, স; ণ, ন as one: the Pali in Bengali letters writes ৱণ্ণং where the translation quotes বণ্ণং.)
  const squash = (text: string) => skeleton(text.replace(/ৱ/g, "ব").replace(/[শষ]/g, "স").replace(/ণ/g, "ন")).replace(/\s+/g, "");
  const grams = (text: string) => {
    const out = new Set<string>();
    for (let i = 0; i + 3 <= text.length; i++) out.add(text.slice(i, i + 3));
    return out;
  };
  // A paragraph's opening Pali word in quotes, as its letters' trigrams, without the gloss the quotation often adds
  // (‘বণ্ণংভণতি বা গুণ বর্ণনা করে’); null for one without.
  const termOf = (para: number) => {
    const term = plain(paragraphs[para]).match(/^[‘“]([^’”]{2,60})[’”]/)?.[1]?.split(/\s+বা\s+/)[0];
    const own = term ? squash(term) : "";
    return own.length >= 4 ? grams(own) : null;
  };
  const rowGrams = new Map<number, Set<string>>();
  const holds = (row: number, wanted: Set<string>) => {
    if (!rowGrams.has(row)) rowGrams.set(row, grams(squash(pali[kept[row]])));
    const all = rowGrams.get(row)!;
    return [...wanted].filter((gram) => all.has(gram)).length >= 0.7 * wanted.size;
  };
  {
    const openings = rows.map((_, at) => squash(pali[kept[at]].slice(0, 120)));
    paragraphs.forEach((_, para) => {
      const wanted = termOf(para);
      if (!wanted) return;
      // Every row near it that opens with the word (Yo panāti opens every rule's): the frame of chapters keeps a row to
      // its own rule's paragraphs, and the run of anchors keeps those in order. "Near" is wide, as the Bengali and the
      // Pali can stand a tenth of the book apart (Bu Ss 3: 41% of the way through one, 49% of the other).
      rows.forEach((_, at) => {
        if (Math.abs(rowShare[at] - paraShare[para]) > 0.15) return;
        const start = grams(openings[at].slice(0, wanted.size + 4));
        if ([...wanted].filter((gram) => start.has(gram)).length >= 0.7 * wanted.size) quoted.push([at, para]);
      });
    });
  }
  // Candidate anchors: (row, paragraph it begins at, weight), near the same place in both.
  type Pair = [row: number, para: number, weight: number];
  const near = (row: number, para: number, within = 0.12) => Math.abs(rowShare[row] - paraShare[para]) <= within;
  const adder = (pairs: Map<string, Pair>, allowed: (row: number, para: number) => boolean = () => true) => (row: number, para: number, weight: number, within?: number) => {
    if (para >= paragraphs.length || !near(row, para, within) || !allowed(row, para)) return;
    const key = `${row}/${para}`;
    const found = pairs.get(key);
    if (found) found[2] += weight;
    else pairs.set(key, [row, para, weight]);
  };
  const byNumber = (list: Array<[string, number]>) => {
    const map = new Map<string, number[]>();
    for (const [number, at] of list) map.set(number, [...(map.get(number) ?? []), at]);
    return map;
  };
  const numberedAt = byNumber(numbered);
  const headingAt = byNumber(headings);
  const endingAt = byNumber(ending);
  /**
   * The heaviest run of anchors increasing in both (rows strictly, paragraphs strictly): a Fenwick tree of the best
   * run ending at or before each paragraph, rows taken in order, a row's pairs all scored before any is added.
   */
  const heaviest = (pairs: Iterable<Pair>): Array<[number, number]> => {
    const candidates = [...pairs].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const size = paragraphs.length + 1;
    const tree = new Float64Array(size + 1);
    const treeAt = new Int32Array(size + 1).fill(-1);
    const best = new Float64Array(candidates.length);
    const previous = new Int32Array(candidates.length).fill(-1);
    const query = (para: number) => {
      let value = 0;
      let from = -1;
      for (let k = para; k > 0; k -= k & -k)
        if (tree[k] > value) {
          value = tree[k];
          from = treeAt[k];
        }
      return [value, from] as const;
    };
    const update = (para: number, value: number, from: number) => {
      for (let k = para; k <= size; k += k & -k)
        if (value > tree[k]) {
          tree[k] = value;
          treeAt[k] = from;
        }
    };
    for (let start = 0; start < candidates.length; ) {
      let end = start;
      while (end < candidates.length && candidates[end][0] === candidates[start][0]) end++;
      for (let k = start; k < end; k++) {
        const [value, from] = query(candidates[k][1]); // the paragraphs before this one
        best[k] = value + candidates[k][2];
        previous[k] = from;
      }
      for (let k = start; k < end; k++) update(candidates[k][1] + 1, best[k], k);
      start = end;
    }
    let top = -1;
    for (let k = 0; k < candidates.length; k++) if (top < 0 || best[k] > best[top]) top = k;
    const run: Array<[number, number]> = [];
    for (let k = top; k >= 0; k = previous[k]) run.push([candidates[k][0], candidates[k][1]]);
    return run.reverse();
  };
  // First the frame: where the chapters begin, by the headings (a chapter's place in its vagga, counted from one,
  // or its own number, DN 16), and the rows that name what one paragraph names.
  const frame = new Map<string, Pair>();
  // The headings each chapter's first row could begin at.
  const startsAt = new Map<number, number[]>();
  {
    const anchor = adder(frame);
    const add = (row: number, para: number, weight: number, within?: number) => {
      anchor(row, para, weight, within);
      if (frame.has(`${row}/${para}`)) startsAt.set(row, [...(startsAt.get(row) ?? []), para]);
    };
    let at = 0;
    let group = "";
    let index = 0;
    for (const chapter of chapters) {
      const key = chapter.levels.join("|");
      index = key === group ? index + 1 : 1;
      group = key;
      if (firstKept[at] < rows.length) {
        for (const para of headingAt.get(String(index)) ?? []) add(firstKept[at], para, 2);
        const own = chapter.ref[chapter.ref.length - 1].match(/^\d+/)?.[0];
        // A chapter's own number is rarer than its place in a vagga, so it's looked for further off (the Jātaka's
        // stories don't keep to its verses' lengths).
        if (own && own !== String(index)) for (const para of headingAt.get(own) ?? []) add(firstKept[at], para, 2, 0.3);
      }
      at += chapter.rows.length;
    }
    for (const [row, para] of lexical) anchor(row, para, 1);
    const titleAt = byNumber(titles);
    at = 0;
    for (const chapter of chapters) {
      if (firstKept[at] < rows.length) for (const para of titleAt.get(chapter.ref.join(".")) ?? []) add(firstKept[at], para, 4, 0.3);
      at += chapter.rows.length;
    }
  }
  // Each row's paragraphs lie between the frame's anchors before and after it.
  const coarse = heaviest(frame.values());
  const lowest = new Int32Array(rows.length);
  const highest = new Int32Array(rows.length).fill(paragraphs.length);
  {
    let k = 0;
    for (let row = 0; row < rows.length; row++) {
      while (k < coarse.length && coarse[k][0] <= row) k++;
      if (k > 0) lowest[row] = coarse[k - 1][1];
      if (k < coarse.length) highest[row] = coarse[k][1];
    }
  }
  // Then the paragraph numbers, within the frame or not (where names repeat, as in the Paṭṭhāna, it misleads), with
  // the volume's numbers counted again in each sutta or not.
  const lineUp = (relative: boolean, framed: boolean) => {
  const pairs = new Map<string, Pair>([...frame].map(([key, pair]) => [key, [...pair] as Pair]));
  const add = adder(pairs, (row, para) => !framed || (para >= lowest[row] && para <= highest[row]));
  for (const [row, para] of quoted) add(row, para, 2, 0.15);
  rows.forEach((row, at) => {
    if (!row.ms) return;
    for (const para of numberedAt.get(row.ms) ?? []) add(at, para, 3);
    // The row after a verse begins after the paragraph its number ends.
    if (at + 1 < rows.length) for (const para of endingAt.get(row.ms) ?? []) add(at + 1, para + 1, 3);
  });
  // Some volumes (the Majjhima's) count the divisions again in each sutta: 105 is the first of MN 10, so ১.
  if (relative) {
    let at = 0;
    for (const chapter of chapters) {
      const first = Number(chapter.rows.find((row) => row.ms)?.ms ?? NaN);
      for (const row of chapter.rows) {
        if (firstKept[at] < rows.length && row.ms && Number(row.ms) > first)
          for (const para of numberedAt.get(String(Number(row.ms) - first + 1)) ?? []) add(firstKept[at], para, 3);
        at++;
      }
    }
  }
  const anchors = heaviest(pairs.values());
  // A chapter's first row anchored by a number further on (a Jātaka's verse, in the middle of its story) begins at
  // its heading instead, if that comes after the anchor before: the story's opening stays with it.
  anchors.forEach((anchor, k) => {
    const before = k > 0 ? anchors[k - 1][1] : -1;
    const starts = startsAt.get(anchor[0]) ?? [];
    if (starts.includes(anchor[1])) return;
    const heading = starts.filter((para) => para > before && para < anchor[1]).sort((a, b) => b - a)[0];
    if (heading !== undefined) anchor[1] = heading;
  });
  // Before the first anchor at the first row, only the volume's front matter.
  if (!anchors.length || anchors[0][0] !== 0) anchors.unshift([0, 0]);
  anchors.push([rows.length, paragraphs.length]);
  // Between anchors, by length, at the book's own ratio.
  const ratio = paraLengths.reduce((a, b) => a + b, 0) / rowLengths.reduce((a, b) => a + b, 0);
  const placed: number[][] = rows.map(() => []);
  for (let k = 0; k + 1 < anchors.length; k++) {
    const [rowFrom, paraFrom] = anchors[k];
    const [rowTo, paraTo] = anchors[k + 1];
    if (rowTo <= rowFrom) continue;
    const shares = alignByLength(rowLengths.slice(rowFrom, rowTo), paraLengths.slice(paraFrom, paraTo), ratio);
    shares.forEach((share, at) => placed[rowFrom + at].push(...share.map((p) => p + paraFrom)));
  }
  // A row whose first paragraph explains a word its Pali lacks but the row before has (‘সংঘাদিসেসাতি’ অর্থে …, when
  // the row before ends …Saṅghādisesoti …) gives that paragraph back: the length of the row before, shortened with
  // …pe…, had left it too little.
  for (let row = 1; row < rows.length; row++)
    while (placed[row].length > 1) {
      const wanted = termOf(placed[row][0]);
      if (!wanted || holds(row, wanted) || !holds(row - 1, wanted)) break;
      placed[row - 1].push(placed[row].shift()!);
    }
  const ours: Array<string | null> = allRows.map(() => null);
  placed.forEach((list, k) => {
    if (list.length) ours[kept[k]] = list.map((p, i) => (i === 0 ? unnumbered(paragraphs[p]) : paragraphs[p])).join("<br>");
  });
  return { texts: ours, anchors: anchors.length - 2, lexical: lexical.length };
  };
  // The alignment that came with it, where it fits the chapters as they are.
  const givenFile = path.join(dir, "aligned", `${bookId}.json`);
  let given: Array<string | null> | null = null;
  if (fs.existsSync(givenFile)) {
    const file = JSON.parse(fs.readFileSync(givenFile, "utf8")) as { chapters: Array<{ ref: string[]; bn: string[] }> };
    const byRef = new Map(file.chapters.map((chapter) => [chapter.ref.join("/"), chapter.bn]));
    const list: Array<string | null> = [];
    for (const chapter of chapters) {
      const bn = byRef.get([bookId, ...chapter.ref].join("/"));
      // A chapter whose rows have changed since gets none.
      if (!bn || bn.length !== chapter.rows.length) list.push(...chapter.rows.map(() => null));
      else list.push(...bn.map((text) => (text && !isHeading(text) ? unnumbered(text) : null)));
    }
    given = list;
  }
  // Whichever has the most rows like their Pali, beyond what chance gives (the likeness three rows off).
  const options: Array<{ name: BengaliAlignment["chosen"]; texts: Array<string | null>; anchors?: number; lexical?: number }> = [
    { name: "numbers", ...lineUp(false, false) },
    { name: "numbers by sutta", ...lineUp(true, false) },
    { name: "framed numbers", ...lineUp(false, true) },
    { name: "framed numbers by sutta", ...lineUp(true, true) },
    ...(given ? [{ name: "given" as const, texts: given }] : []),
  ];
  const scored = options.map((option) => {
    const [aligned, shifted, rowsScored] = likenessOf(pali, option.texts);
    return { ...option, aligned, shifted, evidence: (aligned - shifted) * rowsScored };
  });
  const top = scored.reduce((a, b) => (b.evidence > a.evidence ? b : a));
  const texts = top.texts;
  const out: Array<Array<string | null>> = [];
  let at = 0;
  for (const chapter of chapters) {
    out.push(texts.slice(at, at + chapter.rows.length));
    at += chapter.rows.length;
  }
  const filled = texts.filter(Boolean).length;
  const shown = (option: (typeof scored)[number]) => `${option.name} ${option.aligned.toFixed(3)}/${option.shifted.toFixed(3)}${option.anchors !== undefined ? ` (${option.anchors} anchors of ${option.lexical} by name and the numbers)` : ""}`;
  return {
    texts: out,
    chosen: top.name,
    report: `took ${top.name}, ${filled} of ${allRows.length} rows; likeness, lined up/three rows off: ${scored.map(shown).join(", ")}`,
  };
}

/** Bengali letters reduced to their consonants (and opening vowels), the marks and the conjuncts' halant gone. */
const skeleton = (text: string) =>
  plain(text)
    .replace(/[়-্ৗঁ-ঃ]/g, "")
    .replace(/[^অ-হড়-য়\s]/g, " ");

const trigramsOf = (text: string) => {
  const out = new Set<string>();
  for (const word of skeleton(text).split(/\s+/)) for (let i = 0; i + 3 <= word.length; i++) out.add(word.slice(i, i + 3));
  return out;
};

/**
 * How alike the rows' Pali (in Bengali letters) and their Bengali are, as the share of the Pali's letter-trigrams
 * (names and the words the translation keeps: ভিক্ষু, কচ্চান) found in the Bengali, the commonest left out; beside it,
 * the same with each row's Bengali taken from three rows on. Lined up, the first is well above the second.
 */
export function likenessOf(paliInBengali: string[], bengali: Array<string | null>): [aligned: number, shifted: number, rows: number] {
  const sets = paliInBengali.map(trigramsOf);
  const df = new Map<string, number>();
  for (const set of sets) for (const gram of set) df.set(gram, (df.get(gram) ?? 0) + 1);
  const common = Math.max(5, sets.length * 0.05);
  const score = (at: number, other: string | null) => {
    const own = [...sets[at]].filter((gram) => (df.get(gram) ?? 0) <= common);
    if (own.length < 3 || !other) return null;
    const theirs = trigramsOf(other);
    return own.filter((gram) => theirs.has(gram)).length / own.length;
  };
  const filled = bengali.map((text, at) => (text ? at : -1)).filter((at) => at >= 0);
  const aligned = filled.map((at) => score(at, bengali[at]));
  const shifted = filled.map((at, k) => score(at, bengali[filled[(k + 3) % filled.length]]));
  const mean = (values: Array<number | null>) => {
    const kept = values.filter((value): value is number => value !== null);
    return kept.length ? kept.reduce((a, b) => a + b, 0) / kept.length : 0;
  };
  return [mean(aligned), mean(shifted), aligned.filter((value) => value !== null).length];
}

/** Bengali as one form, whichever way য় (and the like) is typed. */
const nfc = (text: string) => text.normalize("NFC");
const has = (text: string, pattern: string) => new RegExp(nfc(pattern)).test(nfc(text));
/** The class of a Pali rule, and of its Bengali statement: pārājika, saṅghādisesa, nissaggiya, pācittiya, pāṭidesanīya. */
const PALI_CLASSES: Array<[string, RegExp]> = [["pj", /pārājik/], ["ss", /saṅghādises/], ["np", /nissaggiy/], ["pd", /pāṭidesanīy|paṭidesetabb/], ["pc", /pācittiy/]];
const BENGALI_CLASSES: Array<[string, string]> = [["pj", "পারাজিক"], ["ss", "সংঘাদিশেষ|সঙ্ঘাদিশেষ|সাংঘাদিশেষ"], ["np", "নিস্সগ্গি|নিঃসর্গিক"], ["pd", "প্রতিদেশনী|পাটিদেসনী"], ["pc", "পাচিত্তি|প্রায়শ্চিত্তিক"]];
const classOf = (text: string, bengali: boolean) =>
  (bengali ? BENGALI_CLASSES.find(([, words]) => has(text, words)) : PALI_CLASSES.find(([, pattern]) => pattern.test(text)))?.[0] ?? "";
const paliWords = (text: string) => new Set(plain(text).toLowerCase().replace(/[^a-zāīūṅñṭḍṇḷṃ ]/g, " ").split(/\s+/).filter(Boolean));

/**
 * The Pātimokkhas in Bengali. The volumes have no Pātimokkha of their own, but the Vibhaṅga's translation gives
 * every rule. The monks' rules there come quoted in Pali, in Bengali letters, then translated (… পাচিত্তিয”ন্তি।
 * বঙ্গানুবাদ : …): each rule of the Pātimokkha takes the translation whose quoted Pali is likest its own, by
 * letter-trigrams, in order. The nuns' volume translates only the rules that are theirs alone, a chapter to each (or
 * to a run, Pācittiya 91–93), in the Pali Vibhaṅga's order and with its runs: a rule goes to its Pali chapter (the
 * one holding its words), so to the Bengali chapter in the same place among those of its class, and takes the last
 * rule quoted there (“যেই ভিক্ষুণী … পাচিত্তিয় অপরাধ হবে।”), its final form. The rules nuns share with monks, the
 * opening and the summaries have none.
 */
export function bengaliPatimokkha(
  dir: string,
  chapters: BengaliChapter[],
  vibhanga: { parajika: BengaliChapter[]; pacittiya: BengaliChapter[] },
  inBengali: (pali: string) => string
): BengaliAlignment | null {
  const read = (book: string) =>
    fs.existsSync(path.join(dir, "raw", `${book}.json`)) ? (JSON.parse(fs.readFileSync(path.join(dir, "raw", `${book}.json`), "utf8")) as { chapters: Array<{ title_bn: string; paragraphs: string[] }> }).chapters : null;
  const parajika = read("parajika");
  const pacittiya = read("pacittiya");
  if (!parajika || !pacittiya) return null;
  // Where the nuns' volume begins: its first chapter, the first pārājika, opening with the homage.
  const nunsFrom = pacittiya.findIndex((chapter) => has(chapter.title_bn, "প্রথম পারাজিকা") && chapter.paragraphs.some((paragraph) => has(paragraph, "নমস্কার")));
  const out: Array<Array<string | null>> = chapters.map((chapter) => chapter.rows.map(() => null));
  let filled = 0;

  // The monks': each translation with the Pali quoted before it, in the same paragraph or the one before.
  const quoted: Array<{ grams: Set<string>; bn: string }> = [];
  for (const paragraphs of [parajika.flatMap((chapter) => chapter.paragraphs), pacittiya.slice(0, nunsFrom < 0 ? undefined : nunsFrom).flatMap((chapter) => chapter.paragraphs)])
    paragraphs.forEach((paragraph, at) => {
      const text = nfc(plain(paragraph));
      const found = text.match(new RegExp(nfc("(?:বঙ্গানুবাদ|অনুবাদ)\\s*[:ঃ]\\s*")));
      if (!found) return;
      const before = text.slice(0, found.index).trim();
      quoted.push({ grams: trigramsOf(before.length > 15 ? before : plain(paragraphs[at - 1] ?? "")), bn: text.slice(found.index! + found[0].length).trim() });
    });
  const monks = chapters.findIndex((chapter) => chapter.ref.join() === "bu");
  if (monks >= 0) {
    // Candidates likely enough, then the heaviest run in order in both.
    const candidates: Array<[row: number, translation: number, score: number]> = [];
    chapters[monks].rows.forEach((row, at) => {
      // A heading (Saṅghādisesa 4, Attakāmapāricariya) can share a rule's words, but takes no rule.
      if (row.kind === "closing" || /uddesaṃ āgacchanti|uddiṭṭhā kho/i.test(row.text)) return;
      const grams = trigramsOf(inBengali(plain(row.text)));
      if (grams.size < 12) return;
      quoted.forEach((each, which) => {
        let shared = 0;
        for (const gram of grams) if (each.grams.has(gram)) shared++;
        if (shared / grams.size >= 0.5) candidates.push([at, which, shared / grams.size]);
      });
    });
    const best = candidates.map((candidate) => candidate[2]);
    const previous = candidates.map(() => -1);
    candidates.forEach((candidate, i) => {
      for (let h = 0; h < i; h++)
        if (candidates[h][0] < candidate[0] && candidates[h][1] < candidate[1] && best[h] + candidate[2] > best[i]) {
          best[i] = best[h] + candidate[2];
          previous[i] = h;
        }
    });
    let top = best.indexOf(Math.max(...best, -1));
    for (; top >= 0; top = previous[top]) {
      out[monks][candidates[top][0]] = quoted[candidates[top][1]].bn;
      filled++;
    }
  }

  // The nuns': the Pali chapters of their own rules, by class in order, beside the Bengali chapters likewise.
  const nuns = chapters.findIndex((chapter) => chapter.ref.join() === "bi");
  if (nuns >= 0 && nunsFrom >= 0) {
    const classes = ["pj", "ss", "np", "pc", "pd"];
    const paliChapters = vibhanga.pacittiya.filter((chapter) => /^bi-(pj|ss|np|pc|pd)$/.test(chapter.ref[0]) && !(chapter.ref[0] === "bi-pj" && chapter.ref[1] === "1-4"));
    const bengaliChapters = pacittiya.slice(nunsFrom);
    // The Bengali chapters' classes: as many pārājikas as the Pali has, then saṅghādisesas, nissaggiyas and
    // pācittiyas likewise, the pāṭidesanīyas last (their titles say so).
    const paliByClass = new Map(classes.map((each) => [each, paliChapters.filter((chapter) => chapter.ref[0] === `bi-${each}`)]));
    const bengaliOf = new Map<BengaliChapter, (typeof bengaliChapters)[number]>();
    let at = 0;
    for (const each of classes) for (const chapter of paliByClass.get(each) ?? []) if (at < bengaliChapters.length) bengaliOf.set(chapter, bengaliChapters[at++]);
    const statements = (chapter: (typeof bengaliChapters)[number], kind: string) =>
      chapter.paragraphs
        .map((paragraph) => nfc(plain(paragraph)).replace(/^[০-৯]+(?:\s*[-–]\s*[০-৯]+)?\s*[.।]\s*/, "").match(/^“([^“”]{20,2000})”/)?.[1])
        .filter((text): text is string => !!text && has(text, "ভিক্ষুণী") && classOf(text, true) === kind);
    const byChapter = new Map<BengaliChapter, number[]>();
    chapters[nuns].rows.forEach((row, at) => {
      // Nor does a section's opening or close (Ime kho … pācittiyā dhammā uddesaṃ āgacchanti; Uddiṭṭhā kho …), which
      // the Vibhaṅga's chapters open with too.
      if (row.kind === "closing" || /uddesaṃ āgacchanti|uddiṭṭhā kho/i.test(row.text)) return;
      const words = paliWords(row.text);
      const kind = classOf(plain(row.text), false);
      if (words.size < 6 || !kind) return;
      let best = 0;
      let home: BengaliChapter | null = null;
      for (const chapter of paliByClass.get(kind) ?? [])
        for (let i = 0; i < chapter.rows.length; i++) {
          const seen = new Set<string>();
          for (let j = i; j < Math.min(i + 3, chapter.rows.length); j++) {
            for (const word of paliWords(chapter.rows[j].text)) seen.add(word);
            let shared = 0;
            for (const word of words) if (seen.has(word)) shared++;
            if (shared / words.size > best) {
              best = shared / words.size;
              home = chapter;
            }
          }
        }
      if (home && best >= 0.85) byChapter.set(home, [...(byChapter.get(home) ?? []), at]);
    });
    for (const [chapter, rows] of byChapter) {
      const bengali = bengaliOf.get(chapter);
      if (!bengali) continue;
      const found = statements(bengali, chapter.ref[0].slice(3));
      // One rule, its last statement; a run (Pācittiya 91–93), its statements in order where there are as many.
      const given = rows.length === 1 ? found.slice(-1) : found.length === rows.length ? found : [];
      given.forEach((text, i) => {
        out[nuns][rows[i]] = text;
        filled++;
      });
    }
  }
  const total = chapters.reduce((sum, chapter) => sum + chapter.rows.length, 0);
  return { texts: out, chosen: "rules", report: `the rules from the Vibhaṅga's translation, ${filled} of ${total} rows` };
}

/**
 * Where nothing in the text marks where a verse begins (two verses of a length in one run of lines, ja 218; more
 * sentences than verses, ja 365; a simile's two halves, ja 185), the line each verse's Bengali begins with, read by hand
 * against the Pali, every verse of the jātaka in order (null for one without Bengali). A verse runs from its line to the
 * next one's, or to the end of its lines of verse.
 */
const JATAKA_FIXES: Record<number, Array<string | null>> = {
  185: ["মীন-গুক্তি-শম্বুকাদি", "অনাবিল সুপ্রসন্ন"],
  218: ["শাঠ্যের প্রয়োগ শঠে", "ধূর্ত্তের উপরে ধূর্ত্ত"],
  365: ["যাদু আমায়", "মিছা কথা", "ধানের গোলায়", "যে কষ্টেতে", "ভদ্রবংশে"],
};

export interface JatakaBengali {
  /** Each chapter's Bengali, row by row: its verses, and its end title's name (null where a row has none). */
  texts: Array<Array<string | null>>;
  /** Each chapter's story, in the parts told before each row (and, last, after its last row): null where none. */
  stories: Array<Array<string | null>>;
  report: string;
}

/**
 * The Jātaka's Bengali, Ishānchandra Ghosh's translation of the Jātakatthavaṇṇanā: the whole stories, of which the
 * Pali Jātaka holds only the verses. Each story, between the rules that end them (-----), is the chapter its title
 * numbers (১০১. পরশত-জাতক); one without a title takes the number of the converted file's chapter most of it is in.
 * Its verses are its short lines in runs, after the first * * *, which ends the story of the present (a verse told
 * there is a quotation, from the Dhammapada or the like). The long stories number their stanzas, which go to the
 * Pali's verses by number; the rest are set against them by alignRuns, on the clues the translation gives and their
 * lengths. The vagga's summary verses after Tassuddānaṃ have none. The prose between them is the story, told before
 * each verse it leads to. What lies between two volumes (an appendix, title pages, the publisher's) is left out.
 */
export function bengaliJataka(dir: string, chapters: BengaliChapter[], inBengali: (pali: string) => string): JatakaBengali | null {
  const rawFile = path.join(dir, "raw", "ja.json");
  if (!fs.existsSync(rawFile)) return null;
  const raw = JSON.parse(fs.readFileSync(rawFile, "utf8")) as { chapters: Array<{ title_bn: string; paragraphs: string[] }> };
  const paragraphs: string[] = [];
  const rawChapter: number[] = [];
  // Where each of the converted file's chapters begins, and its name (২. বণ্নুপথ জাতক), by its number.
  const rawStart = new Map<number, number>();
  const rawName = new Map<number, string>();
  for (const chapter of raw.chapters) {
    const number = Number(latin(chapter.title_bn).match(/^\s*(\d+)/)?.[1] ?? NaN);
    if (!Number.isNaN(number) && !rawStart.has(number)) {
      rawStart.set(number, paragraphs.length);
      rawName.set(number, nfc(chapter.title_bn).replace(/^[০-৯]+\s*[.,।]\s*/, "").replace(/\s+জাতক$/, "-জাতক"));
    }
    for (const paragraph of chapter.paragraphs) {
      paragraphs.push(nfc(paragraph));
      rawChapter.push(number);
    }
  }
  const bare = paragraphs.map((paragraph) => plain(paragraph.replace(/<sup[^>]*>[\s\S]*?<\/sup>/g, "")));
  // ১০১. পরশত-জাতক; the Mahā-ummagga's questions, told apart, ১১০. সর্ব্বসংহারক-প্রশ্ন.
  const TITLE = /^([০-৯]+)\s*[.,।]\s*\S.{0,40}(?:জাতক|প্রশ্ন)(?:\s*\([^)]*\))?$/;
  const isRule = (text: string) => /^[-–—_]{8,}$/.test(text.replace(/\s/g, ""));
  const isStars = (text: string) => /^[*\s]+$/.test(text) && text.includes("*");
  // Between the volumes, from one's end ([খুদ্দকনিকায়ে জাতক (দ্বিতীয় খণ্ড) সমাপ্ত]) to the next story's title: an
  // appendix, the title pages, a dedication, the publisher's pages, which belong to no story.
  const between = new Set<number>();
  for (let at = 0; at < bare.length; at++)
    // (Not a long story's own sections, নগরখণ্ড সমাপ্ত।) The first volume ends # সমাপ্ত #, with an appendix after.
    if (/জাতক\s*\([^)]*খণ্ড\)\s*সমাপ্ত/.test(bare[at]) || /^#.*সমাপ্ত\s*#$/.test(bare[at]))
      for (let k = at; k < bare.length && !TITLE.test(bare[k]); k++) between.add(k);

  // The stories, between the rules, each with the number its title or its file chapter gives it.
  const segments: Array<{ start: number; end: number; number: number; title: number }> = [];
  let start = 0;
  // A rule ends a story; a second title begins one, where the rule before it is missing.
  for (let at = 0; at <= paragraphs.length; at++) {
    const rule = at < paragraphs.length && isRule(bare[at]);
    const titled = at < paragraphs.length && TITLE.test(bare[at]) && bare.slice(start, at).some((text) => TITLE.test(text));
    if (at < paragraphs.length && !rule && !titled) continue;
    if (at > start) {
      const title = [...Array(Math.min(6, at - start)).keys()].map((k) => start + k).find((k) => TITLE.test(bare[k])) ?? -1;
      segments.push({ start, end: at, number: title >= 0 ? Number(latin(bare[title].match(TITLE)![1])) : NaN, title });
    }
    start = rule ? at + 1 : at;
  }
  // A story without a title, between two with: the numbers between theirs, in order, where there are as many of them
  // as stories; otherwise the converted file's chapter most of it is in, if it falls between.
  const titled = segments.flatMap((segment, at) => (Number.isNaN(segment.number) ? [] : [at]));
  for (let k = -1; k < titled.length; k++) {
    const from = k < 0 ? -1 : titled[k];
    const to = k + 1 < titled.length ? titled[k + 1] : segments.length;
    const low = from < 0 ? 0 : segments[from].number;
    const high = to < segments.length ? segments[to].number : chapters.length + 1;
    const between = segments.slice(from + 1, to);
    if (!between.length) continue;
    if (between.length === high - low - 1) {
      between.forEach((segment, i) => (segment.number = low + 1 + i));
      continue;
    }
    for (const segment of between) {
      const counts = new Map<number, number>();
      for (let at = segment.start; at < segment.end; at++) if (!Number.isNaN(rawChapter[at])) counts.set(rawChapter[at], (counts.get(rawChapter[at]) ?? 0) + 1);
      const likely = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (likely !== undefined && likely > low && likely < high) segment.number = likely;
    }
  }
  // A story found neither by its title nor between titled ones runs on, without a rule, from the one before: it
  // begins where the converted file's chapter does, or at the opening bracket of its story of the present just after.
  const assigned = new Set(segments.map((segment) => segment.number));
  for (let number = 1; number <= chapters.length; number++) {
    const near = rawStart.get(number);
    if (assigned.has(number) || near === undefined) continue;
    const at = [...Array(12).keys()].map((k) => near - 3 + k).find((k) => k >= 0 && k < bare.length && bare[k].startsWith("[")) ?? near;
    const inside = segments.findIndex((segment) => segment.start < at && at < segment.end);
    if (inside < 0) continue;
    const [before] = segments.splice(inside, 1);
    segments.splice(inside, 0, { ...before, end: at }, { start: at, end: before.end, number, title: -1 });
    assigned.add(number);
  }
  // In order, each number once: a story that repeats or goes back on the numbering (a second telling, the Mahā-
  // ummagga's questions) belongs to the one before it.
  const stories = new Map<number, Array<{ start: number; end: number; title: number }>>();
  let last = 0;
  for (const segment of segments) {
    if (segment.number > last && segment.number <= chapters.length) {
      stories.set(segment.number, [segment]);
      last = segment.number;
    } else if (last) stories.get(last)!.push(segment);
  }

  // A story's lines as one text, each line on its own, the * * * between its parts as one line.
  const prose = (ats: number[]) =>
    ats
      .filter((at, k) => !isStars(bare[at]) || k === 0 || !isStars(bare[ats[k - 1]]))
      .map((at) => (isStars(bare[at]) ? "* * *" : paragraphs[at]))
      .join("<br>") || null;
  // A paragraph the conversion repeats close by (ja 363's end, with 364's and 365's openings, comes twice) is read
  // once; a verse a later jātaka repeats (এই গাথাটি সুত্যাগজাতকেও আছে), or a verse line, stays.
  const repeated = new Set<number>();
  {
    const last = new Map<string, number>();
    bare.forEach((text, at) => {
      // (Prose: a hymn's two tellings share their lines, ja 159's.)
      if (text.length <= 150) return;
      const before = last.get(text);
      if (before !== undefined && at - before <= 30) repeated.add(at);
      else last.set(text, at);
    });
  }
  const texts = chapters.map((chapter) => chapter.rows.map((): string | null => null));
  const told = chapters.map((chapter) => [...chapter.rows, null].map((): string | null => null));
  let versesGiven = 0;
  // Verses given already: the conversion sometimes repeats a passage, verse and all, after the next story's title.
  const seen = new Set<string>();
  let versesAll = 0;
  let exact = 0;
  /**
   * A story's long paragraphs cut where a verse could begin or end: after a sentence's stop or a colon, and around a
   * quotation (“…” or ‘…’), which stays whole, as a verse in the dialogue is one. A piece that reads as verse (a semicolon, or
   * two of verse's words: মোর, তব, নাহি, হেথা…) stands as a line of its own, however long, if it's a quotation; the
   * prose around it joins up again, so it stays as long as prose is. A cut paragraph loses its footnotes; the closing
   * identification (সমবধান) isn't cut.
   */
  // (Not আপনার, which is also "one's own" in the verses: শুভ যাহা আপনার কিংবা অপরের.)
  const HONORIFIC = /(?:^|[\s‘“])(?:আপনি|আপনাদের|আপনাকে|আপনারা)(?=[\s,;।!?”’]|$)/;
  const POETIC = /(?:^|\s)(?:মোর|মোরে|মম|তব|তোমা|তোমারে|নাহি|এবে|হেন|হেথা|সেথা|যবে|কভু|সদা|তাঁরে|হায়|ওহে|হে|তরে|যথা|তথা|সম|মাঝে|পানে|সনে)(?=[\s,;।!?”’]|$)/g;
  // Narration: a sentence ending as the story's do (…করিল।), or speech in its formal "you" (আপনি, আপনাকে), which the
  // verses, saying তুমি and তব, don't use.
  const narrating = (text: string) => /(?:িল|িলেন|িয়াছিল|িয়াছিলেন|হইল|গেল)[।,]?\s*[”’]?$/.test(text) || HONORIFIC.test(text);
  // A quotation needs a verse's word besides a semicolon: speech in prose has semicolons too.
  const versy = (text: string, quotation = false) => {
    const words = text.match(POETIC)?.length ?? 0;
    return !narrating(text) && (words >= 2 || (/;/.test(text) && (!quotation || words >= 1)));
  };
  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // A quotation's marks: “…”, and ‘…’, whose ’ is also the apostrophe of হ’য়ে, so closes only before a space or a stop.
  const closes = (line: string, i: number) => line[i] === "”" || (line[i] === "’" && !/[ঀ-৿]/.test(line[i + 1] ?? ""));
  /** Where a stretch of text ends inside a quotation still open. */
  const opensQuote = (line: string) => {
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      if (!quoted && (line[i] === "“" || line[i] === "‘")) quoted = true;
      else if (quoted && closes(line, i)) quoted = false;
    }
    return quoted;
  };
  const piecesOf = (line: string): string[] => {
    const pieces: string[] = [];
    let current = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if ((ch === "“" || ch === "‘") && !quoted && current.trim()) {
        pieces.push(current);
        current = "";
      }
      current += ch;
      if ((ch === "“" || ch === "‘") && !quoted) quoted = true;
      else if (quoted && closes(line, i)) {
        quoted = false;
        pieces.push(current);
        current = "";
      } else if (!quoted && /[।?!:ঃ]/.test(ch) && /\s/.test(line[i + 1] ?? " ")) {
        pieces.push(current);
        current = "";
      }
    }
    if (current.trim()) pieces.push(current);
    return pieces.map((piece) => piece.trim()).filter(Boolean);
  };
  const cut = (lt: string[], lh: string[]): [string[], string[], Set<number>] => {
    const text: string[] = [];
    const html: string[] = [];
    const verses = new Set<number>();
    // A quotation the conversion broke over paragraphs is read as one stretch, from its paragraph to where it closes.
    let held = "";
    // After a colon (… বলিল :), what follows is verse until a sentence ends as the story's do (…করিল।), and over a
    // paragraph's end where the paragraph stops in the middle of it (…বিলম্বকারণ মম,).
    let after = false;
    const take = (stretch: string) => {
      let prose = "";
      const flush = () => {
        if (prose.trim()) {
          text.push(prose.trim());
          html.push(escape(prose.trim()));
        }
        prose = "";
      };
      const verse = (piece: string) => {
        flush();
        verses.add(text.length);
        text.push(piece);
        html.push(escape(piece));
      };
      for (const piece of piecesOf(stretch)) {
        const quotation = piece.startsWith("“") || piece.startsWith("‘");
        if (after && !narrating(piece) && !piece.startsWith("[")) verse(piece);
        else if (versy(piece, quotation) && (quotation || piece.length <= 95)) verse(piece);
        else {
          after = false;
          prose += ` ${piece}`;
          // A colon ends what brings a verse in: a line of its own, so the verse after it is brought in.
          if (/[:ঃ]\s*$/.test(piece)) {
            flush();
            after = true;
          }
        }
      }
      flush();
      if (/[।?!:ঃ][”’]?\s*$/.test(stretch.trim())) after = after && /[:ঃ]\s*$/.test(stretch.trim());
    };
    lt.forEach((line, k) => {
      if (!held && (line.length <= 95 || line.startsWith("[") || /^সমবধান/.test(line))) {
        after = false;
        text.push(line);
        html.push(lh[k]);
        return;
      }
      held = held ? `${held} ${line}` : line;
      if (!opensQuote(held) || k === lt.length - 1) {
        take(held);
        held = "";
      }
    });
    return [text, html, verses];
  };
  chapters.forEach((chapter, index) => {
    const summary = chapter.rows.findIndex((row) => /uddān/i.test(plain(row.text)));
    const verseRows = chapter.rows.flatMap((row, at) => (row.kind === "verse" && (summary < 0 || at < summary) ? [at] : []));
    versesAll += verseRows.length;
    const parts = stories.get(index + 1);
    if (!parts) return;
    // The story's lines, less its title, any heading before it and the rules.
    const lines: number[] = [];
    let name = "";
    for (const part of parts)
      for (let at = part.start; at < part.end; at++) {
        if (part.title >= 0 && at <= part.title) {
          if (at === part.title && !name) name = bare[at].replace(/^[০-৯]+\s*[.,।]\s*/, "");
          continue;
        }
        if (bare[at] && !between.has(at) && !repeated.has(at)) lines.push(at);
      }
    name ||= rawName.get(index + 1) ?? "";
    const title = chapter.rows.findIndex((row) => /jātak/i.test(plain(row.text)) && row.kind !== "verse");
    if (title >= 0 && name) texts[index][title] = name;

    if (!verseRows.length) {
      told[index][0] = prose(lines);
      return;
    }
    // The story's lines, as text and as markup. Where the verses found in them are fewer than the Pali's, its long
    // paragraphs are cut at their sentences, colons and quotations (cut), for verses the conversion ran into the
    // prose (… নিষাদপুত্র বলিল : “গিরিগুহাশায়ী মোর জনক-জননী বৃদ্ধ; …”), and looked through again.
    let lt = lines.map((at) => bare[at]);
    let lh = lines.map((at) => paragraphs[at]);
    // Quotations cut out as verse (cut), lines whatever their length.
    let quoted = new Set<number>();
    // The story's lines from one to another as one text, the * * * between its parts as one line.
    const proseOf = (from: number, to: number) => {
      const ks = [...Array(Math.max(0, to - from)).keys()].map((i) => from + i);
      return ks.filter((k, i) => !isStars(lt[k]) || i === 0 || !isStars(lt[ks[i - 1]])).map((k) => (isStars(lt[k]) ? "* * *" : lh[k])).join("<br>") || null;
    };
    const find = (): Array<[verse: number, own: number[]]> => {
      // The verses: runs of short lines that read as verse, after the present's story ends.
      // Not the line that brings a verse in (…এই গাথা পাঠ করিলেন :), nor the closing identification (সমবধান—…).
      // Nor a line sending the reader to another jātaka (… উন্মার্গ-জাতকে (৫৪৬) বর্ণিত হইবে।).
      // Nor a note on the verses ((এই তিনটি অভিসম্বুদ্ধ গাথা)), which is a clue to them.
      // Nor a long line ending as the story's sentences do (…নিরয়গমন করিল।), which is prose.
      const isLine = (text: string) =>
        !HONORIFIC.test(text) &&
        !(text.length > 40 && /(?:িল|িলেন|িয়াছিল|িয়াছিলেন|িত|িতেন|হইল|গেল)।\s*$/.test(text)) &&
        !/^\(.*গাথা.*\)$/.test(text) &&
        !/জাতক\S*\s*\([০-৯]+\)|জাতকে.*(বর্ণিত|বলা)\s*(হইবে|হইয়াছে)|দ্রষ্টব্য/.test(text) &&
        text.length <= 95 && !text.startsWith("[") && !isStars(text) && !TITLE.test(text) && !/[:ঃ]\s*$/.test(text) && !/^সমবধান/.test(text);
      const runs: number[][] = [];
      let run: number[] = [];
      lt.forEach((text, k) => {
        const line = quoted.has(k) || isLine(text);
        if (line) run.push(k);
        if (!line || k === lt.length - 1) {
          if (run.length) runs.push(run);
          run = [];
        }
      });
      const introOf = (r: number[]) => (r[0] > 0 ? lt[r[0] - 1] : "");
      // Verse: a run of lines brought in as one (…বলিল :), or of two or more lines with a few words each.
      const brought = (r: number[]) => /[:ঃ—]\s*$/.test(introOf(r));
      const verse = runs.filter((r) => brought(r) || (r.length >= 2 && r.reduce((sum, k) => sum + lt[k].split(" ").length, 0) / r.length >= 2.5));
      const stars = lt.findIndex(isStars);
      let chosen = verse.filter((r) => stars < 0 || r[0] > stars);
      if (!chosen.length) chosen = verse;
      // Stanzas: lines up to one ending a sentence, within a run; or, where those are too few, the lines.
      // A refrain: an opening three or more lines share (মিত্রের হিতৈষী যেই, …), which begins a stanza each time.
      const refrainOf = (ks: number[]) => {
        const opening = (k: number) => lt[k].split(/[\s,;]+/).slice(0, 2).join(" ");
        const counts = new Map<string, number>();
        for (const k of ks) counts.set(opening(k), (counts.get(opening(k)) ?? 0) + 1);
        return (k: number) => (counts.get(opening(k)) ?? 0) >= 3 && opening(k).length >= 6;
      };
      // The Pali's: a last line three or more verses share (… yo mittānaṃ na dūbhati).
      const paliRefrain = (rows: number[]) => {
        const last = (at: number) => plain(chapter.rows[at].text.split(/<br\s*\/?>/).pop() ?? "").toLowerCase().replace(/[^a-zāīūṅñṭḍṇḷṃ ]/g, "").trim();
        const counts = new Map<string, number>();
        for (const at of rows) counts.set(last(at), (counts.get(last(at)) ?? 0) + 1);
        return rows.map((at) => (counts.get(last(at)) ?? 0) >= 3);
      };
      const stanzasOf = (runs: number[][], count: number) => {
        const items: Array<{ lines: number[]; run: number }> = [];
        const refrain = refrainOf(runs.flat());
        runs.forEach((r, which) => {
          let current: number[] = [];
          r.forEach((k, place) => {
            if (current.length && refrain(k)) {
              items.push({ lines: current, run: which });
              current = [];
            }
            current.push(k);
            if (/[।?!]\s*['’”]?\s*$/.test(lt[k]) || place === r.length - 1) {
              items.push({ lines: current, run: which });
              current = [];
            }
          });
        });
        return items.length < count ? runs.flatMap((r, which) => r.map((k) => ({ lines: [k], run: which }))) : items;
      };
      /**
       * The runs of verse set against the Pali's verses, in order: a run may give one verse, or several where it holds
       * several stanzas, or none (a quotation, or lines of talk that only look like verse); a verse may go without.
       * Scored on the clues the translation gives (the line bringing a run in says how many verses it is, এই গাথা দুইটি,
       * গাথাদ্বয়, or which, দ্বিতীয় গাথা, and a run it brings in as a গাথা is a verse), on each stanza's length against
       * its Pali's (the Bengali runs about 1.46 times as long, half of them between 1.24 and 1.85) and on the names they
       * share (the Pali in Bengali letters).
       */
      // (Over the verses from `lo` to `hi` only, for a gap between two numbered stanzas.)
      const alignRuns = (runs: number[][], lo = 0, hi = verseRows.length): Array<[verse: number, own: number[]]> => {
        const rows = verseRows.slice(lo, hi);
        const V = rows.length;
        const R = runs.length;
        const RATIO = 1.46;
        const paliLength = rows.map((at) => Math.max(20, plain(chapter.rows[at].text).length));
        // Compared with the sibilants and the nasals as one (Pali in Bengali letters writes স where Bengali has শ or
        // ষ: mūsikā, মূসিকা, is the translation's মুষিকে).
        const loose = (text: string) => trigramsOf(text.replace(/[শষ]/g, "স").replace(/ণ/g, "ন"));
        const paliGrams = rows.map((at) => loose(inBengali(plain(chapter.rows[at].text))));
        const length = (own: number[]) => own.reduce((sum, k) => sum + lt[k].length, 0);
        // Whole words (তিন, not the তিন of তিনি, "he"), or a compound's end (গাথাদ্বয়).
        const COUNTS: Array<[string[], number]> = [
          [["দুই", "দুইটি", "দুইটী", "দৃইটী", "দুটি", "দুটী", "দ্বয়"], 2],
          [["তিন", "তিনটি", "তিনটী", "ত্রয়"], 3],
          [["চার", "চারি", "চারিটি", "চারিটী", "চারটি", "চারটী", "চতুষ্টয়"], 4],
          [["পাঁচ", "পাঁচটি", "পাঁচটী", "পঞ্চ"], 5],
          [["ছয়", "ছয়টি", "ছয়টী"], 6],
        ];
        const countIn = (words: string[]) =>
          COUNTS.find(([forms]) => words.some((word) => forms.includes(word) || (word.startsWith("গাথা") && forms.some((form) => form.length > 2 && word.endsWith(form)))))?.[1];
        const ORDINALS = ["প্রথম", "দ্বিতীয়", "তৃতীয়", "চতুর্থ", "পঞ্চম", "ষষ্ঠ", "সপ্তম", "অষ্টম", "নবম", "দশম"];
        const clues = runs.map((r) => {
          // What brings a run in, and a note after it, where there is one: (এই তিনটি অভিসম্বুদ্ধ গাথা).
          const after = r[r.length - 1] + 1 < lt.length ? nfc(lt[r[r.length - 1] + 1]) : "";
          const intro = nfc(introOf(r)) + (/^\(.*গাথা.*\)$/.test(after) ? ` ${after}` : "");
          const near = intro.match(/(\S+\s*){0,3}গাথা\S*(\s*\S+){0,2}/)?.[0] ?? "";
          const counted = countIn(near.split(/[\s,;:—।]+/).map((word) => word.replace(/[‘’'"()]/g, "")));
          const ordinal = ORDINALS.findIndex((word) => new RegExp(`${word}\\s*গাথা`).test(intro));
          // One verse, where it says এই গাথা or গাথাটী and no number; how many, where it says গাথাগুলি, it doesn't say.
          const count = counted ?? (/গাথাটি|গাথাটী|এই গাথা(?!গুলি|সমূহ)\s|গাথা\s*(পাঠ|বলি|আবৃত্তি)/.test(intro) ? 1 : undefined);
          return { verse: /গাথা|গীত|শ্লোক|কবিতা/.test(intro), brought: /[:ঃ—]\s*$/.test(introOf(r)) || /^\(.*গাথা.*\)$/.test(after), pali: paliLike(r), shaped: r.length >= 2 && r.map((k) => lt[k].length).sort((a, b) => a - b)[Math.floor(r.length / 2)] <= 45, count, sure: counted !== undefined, ordinal };
        });
        // A run in Pali, in Bengali letters (সব্ব পাপস্স অকরণম্…): a quotation, from the Dhammapada or the like.
        function paliLike(r: number[]) {
          const words = r.flatMap((k) => lt[k].split(/\s+/)).filter(Boolean);
          return words.filter((word) => /স্স|ং[,;।]?$|ম্[,;।]?$|ন্তি[,;।]?$/.test(word)).length >= 0.3 * words.length;
        }
        // Split a run into stanzas for verses v.., each about its Pali's share, by its sentences (or its lines).
        const split = (r: number, v: number, k: number): { parts: number[][]; cost: number } | null => {
          const units = stanzasOf([runs[r]], k).map((item) => item.lines);
          if (units.length < k) return null;
          const total = units.reduce((sum, unit) => sum + length(unit), 0);
          const pali = paliLength.slice(v, v + k);
          const paliTotal = pali.reduce((a, b) => a + b, 0);
          const n = units.length;
          const cost = Array.from({ length: k + 1 }, () => new Float64Array(n + 1).fill(Infinity));
          const back = Array.from({ length: k + 1 }, () => new Int32Array(n + 1).fill(-1));
          cost[0][0] = 0;
          const prefix = [0];
          for (const unit of units) prefix.push(prefix[prefix.length - 1] + length(unit));
          for (let g = 1; g <= k; g++) {
            const target = (total * pali[g - 1]) / paliTotal;
            for (let i = g; i <= n - (k - g); i++)
              for (let j = g - 1; j < i; j++) {
                if (cost[g - 1][j] === Infinity) continue;
                const value = cost[g - 1][j] + ((prefix[i] - prefix[j] - target) / target) ** 2;
                if (value < cost[g][i]) {
                  cost[g][i] = value;
                  back[g][i] = j;
                }
              }
          }
          const parts: number[][] = [];
          for (let g = k, i = n; g > 0; g--) {
            const j = back[g][i];
            parts.unshift(units.slice(j, i).flat());
            i = j;
          }
          // Each stanza's length against its Pali's, and the names they share.
          let score = 0;
          parts.forEach((part, g) => {
            const expected = RATIO * paliLength[v + g];
            // A stanza the translation cuts short (বৃষ, বৃক্ষ, ধেনু, বৎস ... ইত্যাদি) has no length to go by.
            const shortened = part.some((k) => /\.\.\.|…|ইত্যাদি/.test(lt[k]));
            if (!shortened) score += Math.min(4, ((length(part) - expected) / expected) ** 2);
            const grams = loose(part.map((k) => lt[k]).join(" "));
            const own = [...paliGrams[v + g]];
            if (own.length >= 6) score -= (3 * own.filter((gram) => grams.has(gram)).length) / own.length;
          });
          return { parts, cost: score };
        };
        // The best alignment: f[r][v], the runs before r set against the verses before v.
        const f = Array.from({ length: R + 1 }, () => new Float64Array(V + 1).fill(Infinity));
        const step: Array<Array<{ r: number; v: number; parts?: number[][] } | null>> = Array.from({ length: R + 1 }, () => Array(V + 1).fill(null));
        f[0][0] = 0;
        const SKIP_VERSE = 2;
        for (let r = 0; r <= R; r++)
          for (let v = 0; v <= V; v++) {
            const here = f[r][v];
            if (here === Infinity) continue;
            // On a tie, the later step wins: a run goes to the earlier of two verses it fits as well.
            const to = (r2: number, v2: number, cost: number, parts?: number[][]) => {
              if (here + cost <= f[r2][v2]) {
                f[r2][v2] = here + cost;
                step[r2][v2] = { r, v, parts };
              }
            };
            if (v < V) to(r, v + 1, SKIP_VERSE);
            if (r === R) continue;
            const clue = clues[r];
            to(r + 1, v, clue.verse ? 3 : 0.3);
            for (let k = 1; k <= Math.min(V - v, runs[r].length, 12); k++) {
              const found = split(r, v, k);
              if (!found) continue;
              let cost = found.cost;
              // A run is one verse unless its intro says more: cutting it costs, by how sure the count is.
              if (clue.count !== undefined && clue.count !== k) cost += (clue.sure ? 3 : 1.5) * Math.abs(clue.count - k);
              else if (clue.count === undefined) cost += 0.8 * (k - 1);
              if (clue.ordinal >= 0 && clue.ordinal !== lo + v) cost += 5;
              // For each verse it gives: short lines nothing brings in (…বলিল :) are often prose broken up, or a
              // sentence or two of it.
              if (!clue.verse) cost += 0.5 * k;
              if (clue.pali) cost += 2.5 * k;
              // (Lines short as a verse's, two or more, are likelier verse, whatever comes before them.)
              if (!clue.brought) cost += (clue.shaped ? 0.4 : 1.5) * k;
              to(r + 1, v + k, cost, found.parts);
            }
          }
        const out: Array<[number, number[]]> = [];
        for (let r = R, v = V; r > 0 || v > 0; ) {
          const back = step[r][v]!;
          back.parts?.forEach((part, g) => out.unshift([lo + back.v + g, part]));
          r = back.r;
          v = back.v;
        }
        return out.sort((a, b) => a[0] - b[0]);
      };
      // Stanzas shared among so many verses in order, each taking about as many lines, a share never spanning two runs.
      const shareOut = (items: Array<{ lines: number[]; run: number }>, count: number): number[][] => {
        const V = Math.min(count, items.length);
        if (!V) return [];
        const n = items.length;
        const prefix = [0];
        for (const item of items) prefix.push(prefix[prefix.length - 1] + item.lines.length);
        const target = prefix[n] / V;
        const width = Math.ceil((3 * n) / V) + 2;
        const cost = Array.from({ length: V + 1 }, () => new Float64Array(n + 1).fill(Infinity));
        const back = Array.from({ length: V + 1 }, () => new Int32Array(n + 1).fill(-1));
        cost[0][0] = 0;
        for (let v = 1; v <= V; v++)
          for (let i = v; i <= n - (V - v); i++)
            for (let j = Math.max(v - 1, i - width); j < i; j++) {
              if (cost[v - 1][j] === Infinity) continue;
              const value = cost[v - 1][j] + (prefix[i] - prefix[j] - target) ** 2 + (items[j].run !== items[i - 1].run ? 1000 : 0);
              if (value < cost[v][i]) {
                cost[v][i] = value;
                back[v][i] = j;
              }
            }
        const groups: number[][] = [];
        for (let v = V, i = n; v > 0; v--) {
          const j = back[v][i];
          groups.unshift(items.slice(j, i).flatMap((item) => item.lines));
          i = j;
        }
        return groups;
      };
      // Each verse's lines (indices into the story's), in order.
      let given: Array<[verse: number, own: number[]]> = [];
      // The long stories number their stanzas (৪৪০. সপ্তমাস এই বনে…), as the Pali's verses are counted: a stanza is
      // its numbered line and the verse lines after it, up to the prose (a line bringing in the next speaker's, …বলিলেন :)
      // or the next.
      const numbered: Array<[number: number, k: number]> = [];
      lt.forEach((text, k) => {
        const number = Number(latin(text).match(/^(\d+)\s*[.।]\s+\S/)?.[1] ?? NaN);
        const expected = (numbered[numbered.length - 1]?.[0] ?? 0) + 1;
        // A few numbers can be lost in the conversion (538 has 9, then 23): the next may run on a little, on a verse's line.
        if (number >= expected && number <= expected + 25 && number <= verseRows.length && text.length <= 120) numbered.push([number, k]);
      });
      const isProse = (text: string) => text.length > 110 || text.startsWith("[") || isStars(text) || /^সমবধান/.test(text) || (/[:ঃ]\s*$/.test(text) && /বলি|কহি|গাথা|উত্তর|জিজ্ঞাস/.test(text));
      if (numbered.length >= 3 && numbered.length >= 0.5 * verseRows.length) {
        numbered.forEach(([number, k], n) => {
          const own = [k];
          const stop = numbered[n + 1]?.[1] ?? lt.length;
          for (let next = k + 1; next < stop && !isProse(lt[next]); next++) own.push(next);
          given.push([number - 1, own]);
        });
        // The verses between two numbered stanzas whose numbers were lost: those of the runs of verse between them.
        const filled: Array<[verse: number, own: number[]]> = [];
        const bounds: Array<[verse: number, first: number, last: number]> = [[-1, -1, -1], ...given.map(([verse, own]): [number, number, number] => [verse, own[0], own[own.length - 1]]), [verseRows.length, lt.length, lt.length]];
        for (let b = 0; b + 1 < bounds.length; b++) {
          const [low, , end] = bounds[b];
          const [high, start] = bounds[b + 1];
          if (high - low < 2) continue;
          // (Line by line rather than by alignRuns: these stanzas have no lines bringing them in to go by.) Where the
          // Pali's verses here have a refrain and as many of the stanzas open with one, those go together in order,
          // and the rest are shared out between them.
          const runs = verse.map((r) => r.filter((k) => k > end && k < start)).filter((r) => r.length);
          const items = stanzasOf(runs, high - low - 1);
          const opensRefrain = refrainOf(runs.flat());
          const bengaliRefrains = items.flatMap((item, i) => (opensRefrain(item.lines[0]) ? [i] : []));
          const paliRefrains = paliRefrain(verseRows.slice(low + 1, high)).flatMap((on, v) => (on ? [low + 1 + v] : []));
          if (bengaliRefrains.length >= 3 && bengaliRefrains.length === paliRefrains.length) {
            const pairs: Array<[item: number, verse: number]> = [[-1, low], ...bengaliRefrains.map((item, i): [number, number] => [item, paliRefrains[i]]), [items.length, high]];
            for (let p = 0; p + 1 < pairs.length; p++) {
              const [item, verseAt] = pairs[p];
              if (p > 0) filled.push([verseAt, items[item].lines]);
              const [nextItem, nextVerse] = pairs[p + 1];
              const between = items.slice(item + 1, nextItem);
              if (nextVerse - verseAt > 1 && between.length)
                shareOut(between, nextVerse - verseAt - 1).forEach((own, v) => filled.push([verseAt + 1 + v, own]));
            }
          } else shareOut(items, high - low - 1).forEach((own, v) => filled.push([low + 1 + v, own]));
        }
        given = [...given, ...filled].sort((a, b) => a[0] - b[0]);
      } else if (chosen.length) {
        given = alignRuns(chosen);
      }
      return given;
    };
    let given = find();
    if (given.length < verseRows.length) {
      const [first, second] = [lt, lh];
      [lt, lh, quoted] = cut(lt, lh);
      const again = find();
      if (again.length > given.length) given = again;
      else [lt, lh, quoted] = [first, second, new Set()];
    }
    // The verses read by hand, where they are (JATAKA_FIXES).
    const fix = JATAKA_FIXES[index + 1];
    if (fix) {
      let from = 0;
      const begins = fix.map((opening) => {
        if (!opening) return -1;
        const k = lt.findIndex((line, i) => i >= from && nfc(line).startsWith(nfc(opening)));
        if (k >= 0) from = k + 1;
        return k;
      });
      const verseLine = (line: string) => line.length <= 95 && !line.startsWith("[") && !/^সমবধান/.test(line) && !/(?:িল|িলেন)।\s*$/.test(line);
      given = begins.flatMap((k, v): Array<[number, number[]]> => {
        if (k < 0) return [];
        const next = begins.slice(v + 1).find((at) => at >= 0) ?? lt.length;
        const own = [k];
        for (let i = k + 1; i < next && verseLine(lt[i]); i++) own.push(i);
        return [[v, own]];
      });
    }
    if (given.length === verseRows.length) exact++;
    if (!given.length) {
      // No verses to set beside the Pali's: the whole story before its first.
      told[index][verseRows[0]] = proseOf(0, lt.length);
      return;
    }
    // The verses beside the Pali's (a numbered stanza without its number), and the story told before each, and
    // after the last.
    given = given.filter(([, own]) => {
      const text = own.map((k) => lt[k]).join(" ");
      if (seen.has(text)) return false;
      seen.add(text);
      return true;
    });
    if (!given.length) {
      told[index][verseRows[0]] = proseOf(0, lt.length);
      return;
    }
    let from = 0;
    let next = 0;
    for (const [verse, own] of given) {
      // Before the first verse since the last one given, so a verse without Bengali doesn't come before its story.
      told[index][verseRows[next]] = proseOf(from, own[0]);
      next = verse + 1;
      texts[index][verseRows[verse]] = own.map((k, place) => (place === 0 ? unnumbered(lh[k]) : lh[k])).join("<br>");
      versesGiven++;
      from = own[own.length - 1] + 1;
    }
    told[index][verseRows[given[given.length - 1][0]] + 1] = proseOf(from, lt.length);
  });
  return {
    texts,
    stories: told,
    report: `${stories.size} of ${chapters.length} stories found, ${versesGiven} of ${versesAll} verses given Bengali (as many stanzas as verses in ${exact})`,
  };
}


/**
 * A row's Bengali without the Pali it quotes before translating it: the verse, in Bengali letters, and the label after
 * it (১. মনোপুব্বঙ্গমা ধম্মা …॥ অনুবাদ : মন ধর্মসমূহের পূর্বগামী …), as the Dhammapada's, the Suttanipāta's, the
 * Niddesas' and the Vinaya's translations give it. The quoted lines are those just before the label that aren't
 * Bengali: Pali in Bengali letters has no য়, ড়, ঢ়, ৎ or ক্ষ, nor Bengali's commonest words (এবং, করে, হয়…).
 */
export function withoutQuotedPali(html: string): string {
  const LABEL = /(?:বঙ্গানুবাদ|অনুবাদ)\s*[:ঃ]\s*/;
  if (!LABEL.test(html)) return html;
  // (য়, ড় and ঢ় as their letter and nukta, the form NFC keeps them in: a class of them would match a bare য.)
  const BENGALI = /\u09AF\u09BC|\u09A1\u09BC|\u09A2\u09BC|\u09CE|\u0995\u09CD\u09B7|(?:^|[\s“‘])(?:এবং|এই|করে|করেন|করলেন|হয়|হয়ে|তার|তাঁর|তিনি|আমি|সে|যে|ও|না|কি|কী|হতে|থেকে|জন্য)(?=[\s,;।!?”’]|$)/;
  const paliLike = (line: string) => !BENGALI.test(nfc(plain(line)));
  const lines = html.split(/<br\s*\/?>/);
  const out: string[] = [];
  for (const line of lines) {
    const match = line.match(LABEL);
    if (!match || match.index === undefined) {
      out.push(line);
      continue;
    }
    // The label, and the Pali before it on its own line and in the lines just above.
    const before = line.slice(0, match.index);
    const after = line.slice(match.index + match[0].length);
    if (before.trim() && !paliLike(before)) {
      out.push(line);
      continue;
    }
    while (out.length && paliLike(out[out.length - 1])) out.pop();
    if (after.trim()) out.push(after);
  }
  return out.join("<br>");
}

/** A chapter's Pali (in Bengali letters) as its words, for withoutPaliLines. */
export function paliWordsOf(paliInBengali: string[]): Set<string> {
  const words = new Set<string>();
  for (const text of paliInBengali) for (const word of looseWords(text)) words.add(word);
  return words;
}

// Words as consonant skeletons, the sibilants, the nasals ণ/ন and ৱ/ব as one: the converted volumes spell the Pali
// loosely (সেযো্যো for সেয্যো).
const looseWords = (text: string) =>
  skeleton(nfc(text).replace(/[শষ]/g, "স").replace(/ণ/g, "ন").replace(/ৱ/g, "ব"))
    .split(/\s+/)
    .filter((word) => word.length > 1);

/**
 * A row's Bengali without lines of Pali the volumes print beside their translation and the conversion left in it: a
 * verse quoted before its translation (the Khuddakapāṭha's, the Niddesas'), a rule (the Vinaya's), or the next verse's
 * first lines run on after the translation (the Dhammapada's ৬২. পুত্তা মত্থি…, the Suttanipāta's). The Pali is in its
 * own column. A line goes when it has none of Bengali's own letters (শ, ষ, ৃ, ৈ, ৌ, য়, ৎ, ক্ষ: Pali has none) nor its
 * commonest words, has a Pali ending (-ং, -ো, স্স, ঞ্ঞ), and most of its words are words of the chapter's Pali: three
 * in four, or two in five where it opens with a verse number as the volumes number them (the conversion garbles the
 * Pali's conjuncts, মখি for মত্থি). Bengali verse naming names is kept by the Bengali words and letters in it.
 */
export function withoutPaliLines(html: string, paliWords: Set<string>): string {
  const BENGALI = /[শষৃৈৌঋঐঔৎ]|য়|ড়|ঢ়|য়|ড়|ঢ়|ক্ষ|(?:^|[\s“‘])(?:এবং|আর|তবে|এই|আছে|উক্ত|করে|করেন|করলেন|হয়|হয়ে|তার|তাঁর|তিনি|আমি|সে|যে|ও|না|কি|কী|হতে|থেকে|জন্য|করিয়া|হইয়া|করিলেন|হইল|তাহার|এইরূপ|নাই|তাহা|যাহার|বলি|নামে|নামক|প্রকার|সমাপ্ত)(?=[\s,;।!?”’]|$)/;
  const PALI_ENDING = /ং(?=[\s,;:।॥!?”’|]|$)|স্স|ঞ্ঞ|ো(?=[\s,;:।॥!?”’|]|$)/;
  const isPali = (line: string) => {
    const text = nfc(plain(line));
    // (The words' য় as written here and as NFC keeps it, as two code points: tested in both forms.)
    const composed = text.replace(/য়/g, "য়").replace(/ড়/g, "ড়").replace(/ঢ়/g, "ঢ়");
    if (BENGALI.test(text) || BENGALI.test(composed) || !PALI_ENDING.test(text)) return false;
    const words = looseWords(text);
    if (words.length < 3) return false;
    const share = words.filter((word) => paliWords.has(word)).length / words.length;
    return share >= (/^[০-৯]+\s*[.।]/.test(text) ? 0.4 : 0.75);
  };
  // At a row's start or end, where the volumes put the Pali, a line needs three of its words in five to be Pali's, and
  // ৃ and the words Pali shares (যে, না, কি) don't count as Bengali: the conversion garbles letters into Bengali-looking
  // ones (বিদ্ধৃতি for vijjhati).
  const EDGE_BENGALI = /[শষৈৌঋঐঔৎ]|য়|ড়|ঢ়|য়|ড়|ঢ়|ক্ষ|(?:^|[\s“‘])(?:এবং|আর|তবে|এই|ও|আছে|উক্ত|করে|করেন|হয়|তার|তিনি|আমি|তুমি|থেকে|জন্য|করিয়া|হইয়া|হইল|তাহার|নাই|তাহা|কিরূপ|হলো|হতে|বলিয়া|এগুলো)(?=[\s,;।!?”’]|$)/;
  const isEdgePali = (line: string) => {
    const text = nfc(plain(line));
    const composed = text.replace(/য়/g, "য়").replace(/ড়/g, "ড়").replace(/ঢ়/g, "ঢ়");
    // (A line opening with এবং is Pali's evaṃ as often as Bengali's "and": it's left out of the test there.)
    const tested = (each: string) => EDGE_BENGALI.test(each.replace(/^[“‘"]?এবং\s/, ""));
    if (tested(text) || tested(composed) || !PALI_ENDING.test(text)) return false;
    const words = looseWords(text);
    return words.length >= 3 && words.filter((word) => paliWords.has(word)).length / words.length >= 0.6;
  };
  // A half-verse, anywhere: a short line ending as the Pali's do (॥ or |; the translation ends with ।), with a Pali
  // ending, a third of its words the chapter's Pali's, and no Bengali word. য় and ৃ don't count as Bengali here: the
  // conversion makes them of broken conjuncts (অঞণ্ায় for aññāya).
  const VERSE_BENGALI = /[শষৈৌঋঐঔৎড়ঢ়]|ড়|ঢ়|ক্ষ|(?:^|[\s“‘(])(?:আর|তবে|এই|ও|আছে|উক্ত|করে|করেন|হ(?:য়|য়)|তার|তিনি|আমি|তুমি|থেকে|জন্য|হইল|তাহার|নাই|তাহা|হলো|হতে|বলতে|সমাপ্ত|দ্বারা|সহিত|যদি|ইতি)(?=[\s,;।!?”’॥|]|$)/;
  const isHalfVerse = (line: string) => {
    const text = nfc(plain(line)).trim();
    if (text.length > 80 || !/[^॥\s]\s*[॥|]$/.test(text) || /^॥/.test(text) || VERSE_BENGALI.test(text) || !PALI_ENDING.test(text)) return false;
    const words = looseWords(text);
    return words.length >= 2 && words.filter((word) => paliWords.has(word)).length / words.length >= 0.34;
  };
  const pali = (line: string) => isPali(line) || isHalfVerse(line);
  const lines = html.split(/<br\s*\/?>/);
  let start = 0;
  let end = lines.length;
  while (start < end && (isEdgePali(lines[start]) || pali(lines[start]))) start++;
  while (end > start && (isEdgePali(lines[end - 1]) || pali(lines[end - 1]))) end--;
  const kept = lines.slice(start, end).filter((line) => !pali(line));
  return kept.length === lines.length ? html : kept.join("<br>");
}
