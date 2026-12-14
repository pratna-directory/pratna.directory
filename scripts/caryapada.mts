/**
 * The Caryāpada from Bengali Wikisource's transcription of Haraprasad Shastri's edition (Bauddhagan o Doha, second
 * printing, 1951), read for scripts/build-shastra.mts from the pages' HTML (assets/books/Caryapada, Local
 * derivatives/Per song): each song's two layers, the 1916 edition's reading of the manuscript with Munidatta's
 * Sanskrit commentary, and the 1951 printing's revised reading with its Bengali explanation (by Taraprasanna
 * Bhattacharya), and the editors' footnotes. The HTML, not the flattened text, tells a footnote's mark
 * (<sup class="reference">) from the manuscript's leaf numbers ([<b>২</b>]), which the text writes alike.
 */
import fs from "node:fs";

export interface CaryaSong {
  number: number;
  /** The rāga it's sung in, as the revised reading heads it (পটমঞ্জরী). */
  raga: string;
  /** The poet, as the song is headed (লুইপাদানাম্), and by name (লুইপাদ). */
  poetHeading: string;
  poet: string;
  /** The revised reading's couplets, each its lines. */
  revised: string[][];
  /** The 1916 edition's couplets, as many as it has of the revised reading's. */
  original: string[][];
  /** The Bengali explanation, the Sanskrit commentary: paragraphs and verse, as markup. */
  explanation: string;
  commentary: string;
  /** The footnotes, numbered as their marks in the text. */
  notes: string[];
}

interface Block {
  poem: boolean;
  lines: string[];
  /** A poem's poet, set in the margin before its first line (লুইপাদানাম্—). */
  margin?: string;
}

const decode = (text: string) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");

/** The text of a piece of HTML: footnote marks as <sup>, line breaks kept, the leaf numbers and all else gone. */
function plain(html: string): string {
  return decode(
    html
      .replace(/<sup class="reference"[^>]*>[\s\S]*?<span class="cite-bracket">\[<\/span>([\s\S]*?)<span class="cite-bracket">\]<\/span>[\s\S]*?<\/sup>/g, (_, mark: string) => `<sup>${mark.replace(/<[^>]+>/g, "").trim()}</sup>`)
      // The manuscript's leaf numbers ([<b>২</b>], [<b>২৩ক</b>]) and the scan's page anchors.
      .replace(/\s*\[<b>[^<]*<\/b>\]\s*/g, " ")
      .replace(/<br\s*\/?>/g, "\n")
      .replace(/<(?!\/?sup>)[^>]+>/g, "")
      .replace(/​/g, "")
  )
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").replace(/ (<sup>)/g, "$1").trim())
    .join("\n")
    .trim();
}

/** Removes a <div> and all inside it, nested ones included, where it opens at `at`. */
function withoutDiv(html: string, at: number): string {
  const tags = /<div\b[^>]*>|<\/div>/g;
  tags.lastIndex = at;
  let depth = 0;
  for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
    depth += tag[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(0, at) + html.slice(tag.index + tag[0].length);
  }
  return html.slice(0, at);
}

/** A layer's poems and paragraphs, in order. */
function blocksOf(html: string): Block[] {
  let body = html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<link[^>]*>/g, "")
    // Spacing (an indent) and the scan's page anchors.
    .replace(/<span style="display:inline-block; width:[\d.]+em;">\s*<\/span>/g, " ")
    .replace(/<span class="pagenum[^"]*"[^>]*>\s*<span class="pagenum-inner[^>]*>[^<]*<\/span>\s*<\/span>/g, "");
  // Wikisource's header (the book, the poet's picture, the links before and after).
  const header = body.indexOf('<div class="wikisource-header-template"');
  if (header >= 0) body = withoutDiv(body, header);
  const blocks: Block[] = [];
  for (const piece of body.split(/(<div class="poem">[\s\S]*?<\/div>)/)) {
    if (piece.startsWith('<div class="poem">')) {
      // The poet in the margin (<span class="wst-fqm">লুইপাদানাম্—</span>), apart from the lines.
      let margin: string | undefined;
      const inner = piece.replace(/<span class="wst-fqm"[^>]*>([\s\S]*?)<\/span>(?=\s)/, (_, text: string) => {
        margin = plain(text);
        return "";
      });
      blocks.push({ poem: true, lines: plain(inner).split("\n").filter(Boolean), ...(margin ? { margin } : {}) });
      continue;
    }
    for (const match of piece.matchAll(/<p\b[^>]*>([\s\S]*?)(?=<\/p>|<p\b|$)/g)) {
      const text = plain(match[1]);
      if (text) blocks.push({ poem: false, lines: text.split("\n").filter(Boolean) });
    }
  }
  return blocks;
}

/** A couplet ends with a double danda (… কাল॥ ধ্রু॥, … খাঅ॥, … কাল॥॥), footnote marks aside. */
const endsCouplet = (line: string) => /॥\s*$/.test(line.replace(/<sup>[^<]*<\/sup>/g, "").replace(/\}\}/g, "").trim());

/** Lines as couplets: each runs to a line closing one. */
function couplets(lines: string[]): string[][] {
  const out: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    current.push(line);
    if (endsCouplet(line)) {
      out.push(current);
      current = [];
    }
  }
  if (current.length) out.push(current);
  return out;
}

const bnNumber = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

const POET =/^(\S+?)(?:পাদানাম্‌?|পাদানাং|পাদেন)\s*[।—\-–]*$/;

export function readSong(file: string): CaryaSong | null {
  const song = JSON.parse(fs.readFileSync(file, "utf8")) as {
    number: number;
    missing_original_song: boolean;
    layers: Array<{ role: string; html: string }>;
  };
  const layer = (role: string) => song.layers.filter((each) => each.role.startsWith(role));
  const original = layer("original")[0];
  const revised = layer("1951")[0];
  // The footnotes, a list to each layer that marks any: the 1916 edition's numbered ১, ২…, the revised reading's
  // ব্যাখ্যা ১, ব্যাখ্যা ২… (Wikisource numbers them on through both, so each is labelled as its mark is).
  const marked = [original, revised].filter((each) => each && /<sup class="reference"/.test(each.html));
  const notes = layer("editorial").flatMap((each, at) =>
    [...each.html.matchAll(/<li id="cite_note-[^"]+">[\s\S]*?<span class="reference-text">([\s\S]*?)<\/span>\s*<\/li>/g)].map((match, index) => {
      const group = marked[at] === revised ? "ব্যাখ্যা " : "";
      return `${group}${bnNumber(index + 1)}. ${plain(match[1])}`;
    })
  );

  // The revised reading: a heading (its number and rāga), the song's poems, then the explanation's paragraphs.
  const revisedBlocks = revised ? blocksOf(revised.html) : [];
  const firstPoem = revisedBlocks.findIndex((block) => block.poem);
  const heading = revisedBlocks.slice(0, Math.max(firstPoem, 0)).flatMap((block) => block.lines).join(" ");
  const raga = heading
    .replace(/^[০-৯]+\s*/, "")
    .replace(/[[\]।]/g, "")
    .replace(/^(\S+)\s+রাগ$/, "রাগ $1")
    .replace(/^রাগ\s+/, "")
    .trim();
  const revisedLines: string[] = [];
  let poetHeading = "";
  let afterSong = revisedBlocks.length;
  for (let index = Math.max(firstPoem, 0); index < revisedBlocks.length; index++) {
    const block = revisedBlocks[index];
    if (!block.poem) {
      afterSong = index;
      break;
    }
    if (block.margin && !poetHeading) poetHeading = block.margin;
    revisedLines.push(...block.lines);
  }
  if (!poetHeading && revisedLines.length && POET.test(revisedLines[0])) poetHeading = revisedLines.shift()!;
  const revisedCouplets = couplets(revisedLines.map((line) => line.replace(/\}\}/g, "").trim()));
  const explanation = revisedBlocks
    .slice(afterSong)
    .map((block) => block.lines.join("<br>"))
    .join("<br><br>");

  // The 1916 edition: the song's lines, as many couplets as the revised reading has, then the commentary.
  const originalBlocks = original ? blocksOf(original.html) : [];
  const originalLines: string[][] = [];
  const commentary: string[] = [];
  let collecting = !song.missing_original_song && revisedCouplets.length > 0;
  let current: string[] = [];
  for (const block of originalBlocks) {
    if (collecting && block.poem) {
      const rest: string[] = [];
      for (const line of block.lines) {
        if (!collecting) {
          rest.push(line);
          continue;
        }
        if (!originalLines.length && !current.length && (POET.test(line) || line === block.margin)) {
          if (!poetHeading) poetHeading = line;
          continue;
        }
        current.push(line);
        if (endsCouplet(line)) {
          originalLines.push(current);
          current = [];
          if (originalLines.length === revisedCouplets.length) collecting = false;
        }
      }
      if (!poetHeading && block.margin) poetHeading = block.margin;
      if (rest.length) commentary.push(rest.join("<br>"));
      continue;
    }
    // The song's number and rāga, before it, aren't commentary.
    if (collecting && !block.poem && !originalLines.length && !current.length) continue;
    if (collecting && current.length) {
      originalLines.push(current);
      current = [];
    }
    collecting = false;
    commentary.push(block.lines.join("<br>"));
  }
  if (current.length) originalLines.push(current);

  const poetHead = poetHeading.replace(/[।—\-–\s]+$/, "");
  return {
    number: song.number,
    raga,
    poetHeading: poetHead,
    poet: poetHead.replace(/(?:পাদানাম্‌?|পাদানাং|পাদেন)$/, "পাদ"),
    revised: revisedCouplets,
    original: originalLines,
    explanation,
    commentary: commentary.join("<br><br>"),
    notes,
  };
}

/**
 * A song as Nirmal Das's চর্যাগীতি পরিক্রমা gives it (its মূল পাঠ, pp. 113–226), from a Markdown transcription of the
 * book (assets/books/Caryapada/Charyagiti Parikrama): his reading of the song, couplet by couplet, its note marks
 * raised (¹ … ¹, the span a variant covers); and its apparatus, the variants (পাঠান্তর) in their numbers' order, the
 * notes on the readings and the words (পাঠবিচার ও শাব্দিক টীকা), the literal meaning (বাচ্যার্থ) and the inner
 * meaning (গূঢ়ার্থ ব্যাখ্যা). A song the manuscript lost (25, 48) has only Das's note on it.
 */
export interface ParikramaSong {
  number: number;
  /** The manuscript's leaf, as he heads the song (৩।খ). */
  leaf: string;
  /** His heading: the rāga and the poet (॥ রাগ পটমঞ্জরী—লুইপাদানাম্ ॥). */
  heading: string;
  /** The book's pages the song takes. */
  pages: [number, number];
  /** His reading's lines; coupletsOf groups them as the site's reading does. */
  lines: string[];
  variants: string[];
  /** Each part's paragraphs, as markup. */
  notes: string[];
  meaning: string[];
  inner: string[];
  /** What else he writes of the song (on a lost one, what's known of it). */
  other: string[];
}

const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";
const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const fromBengali = (digits: string) => Number([...digits].map((digit) => BENGALI_DIGITS.indexOf(digit)).join(""));
/** A note mark, raised, in Bengali digits as the variants number them: ³ → <sup>৩</sup>. */
const raise = (text: string) =>
  text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) => `<sup>${[...run].map((char) => BENGALI_DIGITS[SUPERSCRIPTS.indexOf(char)]).join("")}</sup>`);
/** A paragraph's text: no page marks; the one passage set in italics (an English quotation) in <i>. */
const paragraph = (text: string) =>
  text
    .replace(/<!-- Page \d+ -->/g, " ")
    .replace(/\*(“[^”]*”\.?)\*/g, "<i>$1</i>")
    .replace(/[ \t]+/g, " ")
    .trim();

/** The variants, one to a line, by their numbers: the transcription runs the printed columns together. */
function sortVariants(lines: string[]): string[] {
  const items: string[] = [];
  const start = /^[০-৯]+\s*(?:[—–-]\s*[০-৯]+|\.)/;
  for (const line of lines)
    for (const piece of line.split(/(?:&nbsp;\s*)+/))
      for (const part of piece.split(/\s(?=[০-৯]+\s*(?:[—–-]\s*[০-৯]+|\.)\s)/)) {
        const text = part.trim().replace(/[,;]$/, "");
        if (!text) continue;
        if (start.test(text) || !items.length) items.push(text);
        else items[items.length - 1] += ` ${text}`;
      }
  const numberOf = (item: string) => fromBengali(item.match(/^[০-৯]+/)?.[0] ?? "") || Infinity;
  return items.map((item, at) => [item, at] as const).sort((a, b) => numberOf(a[0]) - numberOf(b[0]) || a[1] - b[1]).map(([item]) => raise(item));
}

const PARTS: Array<[RegExp, "variants" | "notes" | "meaning" | "inner"]> = [
  [/^পাঠান্তর$/, "variants"],
  [/^(?:পাঠবিচার ও )?(?:শাব্দিক )?টীকা$/, "notes"],
  [/^বাচ্যার্থ$/, "meaning"],
  // ঢ় is typed both as one character and as ঢ with a nukta: matched in one form.
  [new RegExp("^গূঢ়ার্থ[\\s-]*ব্যাখ্যা$".normalize("NFC")), "inner"],
];

/**
 * A song's lines in couplets, as many as the site's reading has: two lines each where they come to that, or else
 * each up to its refrain mark (ধ্রু), as 39's first couplet runs to four short lines. Some couplets lack the mark
 * (2, 27), and a line can end in ॥ inside a couplet (10), so neither rule alone will do.
 */
export function coupletsOf(lines: string[], expected: number): string[][] {
  if (lines.length === expected * 2) return Array.from({ length: expected }, (_, at) => lines.slice(at * 2, at * 2 + 2));
  const couplets: string[][] = [[]];
  for (const line of lines) {
    couplets.at(-1)!.push(line);
    if (/ধ্রু/.test(line)) couplets.push([]);
  }
  return couplets.filter((couplet) => couplet.length);
}

/**
 * Where the transcriptions misread damaged print, as the scans show it (carya-ocr-report.md has the doubtful places;
 * these were checked against the PDFs): each [as transcribed, as printed or restored], made once.
 */
const PARIKRAMA_FIXES: Array<[string, string]> = [
  // p. 203: an ink blot covers the word after অচ্ছ, two letters wide; Bagchi's form of the song's আচ্ছন্তেঁ, the
  // blotted part in brackets as restored (the transcription guessed অচ্ছা).
  ["১২—১২ অচ্ছা (বাগচী)", "১২—১২ অচ্ছ[ন্তে] (বাগচী)"],
  // p. 203: the type of গ and া is broken off, leaving ে..হালী.
  ["গে..হালী", "গোহালী"],
  // p. 185: only the tail of হ printed.
  ["স_জ", "সহজ"],
];
const ATINDRA_FIXES: Array<[string, string]> = [
  // p. 141: the reph on য didn't print (সূজ লাউ, the song's word, is the sun as a gourd).
  ["সূয-রূপ", "সূর্য-রূপ"],
  // p. 120: a misprint for প্রতিলিপিতে, the word every other variant uses.
  ["প্রাতালিপিতে", "প্রতিলিপিতে"],
];
const mend = (text: string, fixes: Array<[string, string]>, name: string) =>
  fixes.reduce((out, [from, to]) => {
    if (out.split(from).length !== 2) console.log(`${name}: "${from}" isn't in the transcription once; not mended`);
    return out.replace(from, to);
  }, text);

/**
 * The book's pages a song's section takes, from the page marks in it: it starts on the page the last section ended
 * on, and ends on its last mark but one that ends it, which is where the next song begins. With the page the next
 * section starts on.
 */
function pagesOf(section: string, mark: RegExp, page: number): [number, number, number] {
  const marks = [...section.matchAll(mark)];
  const within = marks.filter((match) => section.slice(match.index! + match[0].length).replace(/[\s-]/g, "") !== "");
  return [page, within.length ? Number(within.at(-1)![1]) : page, marks.length ? Number(marks.at(-1)![1]) : page];
}

export function readParikrama(file: string): Map<number, ParikramaSong> {
  const text = mend(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"), PARIKRAMA_FIXES, "চর্যাগীতি পরিক্রমা");
  const songs = new Map<number, ParikramaSong>();
  // The page each song starts on: the last page mark before its heading.
  const sections = text.split(/\n(?=## )/).slice(1);
  let page = 0;
  const pageBefore = text.slice(0, text.indexOf("\n## ")).match(/<!-- Page (\d+) -->/g);
  if (pageBefore) page = Number(pageBefore.at(-1)!.match(/\d+/)![0]);
  for (const section of sections) {
    const lines = section.split("\n");
    const number = fromBengali(lines[0].replace(/^## /, "").trim());
    const [first, last, next] = pagesOf(section, /<!-- Page (\d+) -->/g, page);
    page = next;
    const song: ParikramaSong = { number, leaf: "", heading: "", pages: [first, last], lines: [], variants: [], notes: [], meaning: [], inner: [], other: [] };
    let part: "verse" | "variants" | "notes" | "meaning" | "inner" | "other" = "other";
    const variantLines: string[] = [];
    for (const raw of lines.slice(1)) {
      const line = raw.replace(/\s+$/, "");
      const bare = line.replace(/<!-- Page \d+ -->/g, "").trim();
      if (!bare || bare === "---") continue;
      const leaf = bare.match(/^### \[পুথিপৃষ্ঠা\s*[।!]?\s*(.*?)\]$/);
      if (leaf) {
        song.leaf = leaf[1].trim();
        continue;
      }
      if (bare.startsWith("#### ")) {
        song.heading = raise(bare.slice(5).trim());
        part = "verse";
        continue;
      }
      const label = bare.match(/^\*\*([^*]+?)\s*॥\*\*\s*(.*)$/);
      if (label) {
        const found = PARTS.find(([pattern]) => pattern.test(label[1].trim().normalize("NFC")));
        part = found ? found[1] : "other";
        if (label[2]) (part === "variants" ? variantLines : song[part === "verse" ? "other" : part]).push(paragraph(label[2]));
        continue;
      }
      if (part === "verse") song.lines.push(raise(bare));
      else if (part === "variants") variantLines.push(bare);
      else song[part].push(paragraph(bare));
    }
    song.variants = sortVariants(variantLines);
    songs.set(number, song);
  }
  return songs;
}

/**
 * A song as Atindra Majumdar's চর্যাপদ gives it (the songs, pp. 119–184), from a Markdown transcription of the book
 * (assets/books/Caryapada/Atindra Majumdar): his reading, its note marks raised, and his parts, each under its own
 * label: the variants (পাঠান্তর), the modern Bengali rendering (আধুনিক বাংলায় রূপান্তর, and for the lost songs one
 * from the Tibetan translation), the figurative meaning (রূপকার্থ), and the words and notes (শব্দার্থ ও টীকা).
 * His pointers to the book's introduction (রূপকার্থের জন্য পৃষ্ঠা ৫৬ দ্রষ্টব্য), which the site doesn't have, go.
 */
export interface AtindraSong {
  number: number;
  poet: string;
  raga: string;
  pages: [number, number];
  lines: string[];
  parts: Array<{ label: string; kind: "variants" | "rendering" | "figurative" | "words" | "other"; paragraphs: string[] }>;
}

export function readAtindra(file: string): Map<number, AtindraSong> {
  const text = mend(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"), ATINDRA_FIXES, "অতীন্দ্র মজুমদার, চর্যাপদ");
  const songs = new Map<number, AtindraSong>();
  const kindOf = (label: string): AtindraSong["parts"][number]["kind"] =>
    /পাঠান্তর/.test(label) ? "variants" : /রূপান্তর/.test(label) ? "rendering" : /রূপকার্থ/.test(label) ? "figurative" : /শব্দার্থ|টীকা/.test(label) ? "words" : "other";
  let page = 0;
  for (const section of text.split(/\n(?=## )/)) {
    if (!section.startsWith("## ")) {
      page = pagesOf(section, /<!-- Page \d+ \(p\. (\d+)\) -->/g, page)[2];
      continue;
    }
    const lines = section.split("\n");
    const number = fromBengali(lines[0].match(/চর্যা\s*([০-৯]+)/)?.[1] ?? "");
    const [first, last, next] = pagesOf(section, /<!-- Page \d+ \(p\. (\d+)\) -->/g, page);
    page = next;
    const song: AtindraSong = { number, poet: "", raga: "", pages: [first, last], lines: [], parts: [] };
    let inVerse = false;
    const part = (label: string) => {
      song.parts.push({ label, kind: kindOf(label), paragraphs: [] });
      return song.parts.at(-1)!;
    };
    let current: AtindraSong["parts"][number] | null = null;
    for (const raw of lines.slice(1)) {
      const bare = raw.replace(/<!-- Page [^>]*-->/g, "").trim();
      if (!bare || bare === "---") continue;
      const heading = bare.match(/^(###+)\s*॥\s*(.*?)\s*॥$/);
      if (heading) {
        if (heading[1] === "###") song.poet = heading[2];
        else {
          song.raga = heading[2];
          inVerse = true;
        }
        continue;
      }
      const label = bare.match(/^\*\*(?:॥\s*)?(.+?)(?:\s*॥)?\*\*$/);
      if (label) {
        // "এর পর থেকে মূল চর্যা :—": the song's surviving lines follow (25's last four).
        if (/মূল চর্যা/.test(label[1])) {
          inVerse = true;
          current = null;
        } else {
          inVerse = false;
          current = part(label[1].trim());
        }
        continue;
      }
      if (bare.startsWith(">")) {
        const note = bare.replace(/^>\s*\*?\s*/, "");
        if (!/রূপকার্থের জন্য পৃষ্ঠা/.test(note)) (song.parts.find((each) => each.kind === "other") ?? part("")).paragraphs.push(raise(paragraph(note)));
        continue;
      }
      // A note in square brackets among the lines (23's, on the lost leaves) is a note, not a line.
      if (inVerse && !bare.startsWith("[")) {
        song.lines.push(raise(bare.replace(/\s*\*+$/, "")));
        continue;
      }
      (current ?? song.parts.find((each) => each.kind === "other") ?? part("")).paragraphs.push(raise(paragraph(bare)));
    }
    songs.set(number, song);
  }
  return songs;
}

/**
 * Atindra Majumdar's rendering of a song, which he prints as one paragraph, cut into the song's lines at the ends
 * data/caryapada-atindra-lines.json gives: each the words that end a line, looked for after the line before; null
 * for a line he leaves out, "$" for the rest. His mark pointing to the book's introduction goes. Undefined, saying
 * why, where an end isn't found or words are left over.
 */
export function atindraLines(paragraph: string, ends: Array<string | null>, song: number): string[] | undefined {
  const text = paragraph.normalize("NFC");
  const lines: string[] = [];
  let at = 0;
  for (const end of ends) {
    if (end === null) {
      lines.push("");
      continue;
    }
    const found = end === "$" ? text.length : text.indexOf(end.normalize("NFC"), at);
    if (found < 0) {
      console.log(`Atindra Majumdar ${song}: "${end}" isn't after "${text.slice(at, at + 30)}…"; his rendering stays a paragraph`);
      return undefined;
    }
    const stop = end === "$" ? found : found + end.normalize("NFC").length;
    lines.push(text.slice(at, stop).replace(/\s*\*+$/, "").trim());
    at = stop;
  }
  if (text.slice(at).trim()) {
    console.log(`Atindra Majumdar ${song}: "${text.slice(at, at + 30)}…" is left after the last line; his rendering stays a paragraph`);
    return undefined;
  }
  return lines;
}

/** A translation's lines for each song, from Jyotirmoy Nandy's (with his glosses) or Subrata Augustine Gomes's. */
export interface TranslatedSong {
  lines: string[];
  /** Glosses of starred words (*বিয়ে), each with as many stars as its word. */
  glosses: string[];
}

const translationLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    // The scrape caught an e-mail address after one of Gomes's poems.
    .filter((line) => line && !/^\S+@\S+\.\S+$/.test(line));

/**
 * Where Nandy's text and his glosses disagree on the stars, by song: [as on his site, mended]. 4's last word has six
 * for the fifth gloss. 14 glosses five words but stars four: দুখোলে (গঅণ দুখোলেঁ সিঞ্চহু পাণী) has none for
 * সেঁউতিতে, and so the two after it each one too few (বুড়িও escaped, its ড় being one character). 16's first gloss,
 * on the poet's name, has no star: it goes on মহিত্তা. 50's খসম’র has one star for **আকাশের.
 */
const NANDY_FIXES: Record<number, Array<[string, string]>> = {
  // Two letters left in an old Bengali font's encoding (SutonnyMJ): Ð for ণ্ড, œ for ত্ন.
  4: [["চীর******", "চীর*****"], ["গুÐরী", "গুণ্ডরী"]],
  9: [["রতœ", "রত্ন"]],
  14: [["রথে****", "রথে*****"], ["\u{9AC}\u{9C1}\u{9DC}\u{9BF}\u{993}***", "\u{9AC}\u{9C1}\u{9DC}\u{9BF}\u{993}****"], ["দুখোলে", "দুখোলে***"]],
  16: [["মহিত্তা বলছে", "মহিত্তা* বলছে"]],
  50: [["খসম’র*", "খসম’র**"]],
};

export function readNandy(file: string): Map<number, TranslatedSong> {
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as { padas: Array<{ pada_number: number; modern_bengali_translation: string; footnotes: string[] }> };
  const songs = new Map<number, TranslatedSong>();
  for (const pada of data.padas) {
    const text = (NANDY_FIXES[pada.pada_number] ?? []).reduce((out, [from, to]) => {
      if (out.split(from).length !== 2) console.log(`Nandy ${pada.pada_number}: "${from}" isn't in his text once; not mended`);
      return out.replace(from, to);
    }, pada.modern_bengali_translation ?? "");
    const lines = translationLines(text);
    if (!lines.length) continue;
    // A footnote line holds the glosses one after another: *কুঠার; **আকাশের; …
    const glosses = pada.footnotes.flatMap((note) => [...note.matchAll(/(\*+)\s*([^*]+)/g)].map((match) => `${match[1]}${match[2].trim().replace(/[;,]$/, "")}`));
    songs.set(pada.pada_number, { lines, glosses });
  }
  return songs;
}

export function readGomes(file: string): Map<number, TranslatedSong> {
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as { padas: Array<{ pada_number: number; modern_bengali_verse_translation: string }> };
  return new Map(data.padas.map((pada) => [pada.pada_number, { lines: translationLines(pada.modern_bengali_verse_translation), glosses: [] }]));
}

/**
 * A translation's lines by the song's couplets: as many to each as divides evenly (two, or four where a couplet's
 * two lines become four), or as `split` gives them, where a translator joins or leaves out a couplet; null where
 * neither fits, to be told.
 */
export function translationCouplets(lines: string[], couplets: number, split?: number[]): string[][] | null {
  if (split) {
    if (split.reduce((sum, each) => sum + each, 0) !== lines.length || split.length !== couplets) return null;
    let at = 0;
    return split.map((count) => lines.slice(at, (at += count)));
  }
  if (!couplets || lines.length % couplets) return null;
  const each = lines.length / couplets;
  return Array.from({ length: couplets }, (_, index) => lines.slice(index * each, index * each + each));
}

/**
 * Each gloss under the couplet whose starred word it explains, as the site's other translations mark their notes
 * (JPS's Torah): the stars on the word a raised number, counted through the song (১, ২, ৩), and the gloss after the
 * couplet in italics, led by the same number. A gloss goes with the first word not yet glossed with as many stars;
 * failing that (a word given too few stars, as 50's খসম’র* for **আকাশের), the first word not yet glossed at all;
 * failing that, under the last couplet, unnumbered.
 */
export function placeGlosses(couplets: string[][], glosses: string[]): string[][] {
  const out = couplets.map((couplet) => [...couplet]);
  // Every starred word in reading order: its couplet, its line, where its stars are, and how many.
  const words = couplets.flatMap((couplet, at) =>
    couplet.flatMap((line, row) => [...line.matchAll(/(?<=[^*\s])\*+/g)].map((match) => ({ at, row, index: match.index!, stars: match[0].length, gloss: -1, number: 0 })))
  );
  const parsed = glosses.map((gloss) => ({ text: gloss.replace(/^\*+\s*/, ""), stars: gloss.match(/^\*+/)![0].length, word: -1 }));
  parsed.forEach((each, at) => {
    const word = words.findIndex((candidate) => candidate.gloss < 0 && candidate.stars === each.stars);
    if (word >= 0) [words[word].gloss, each.word] = [at, word];
  });
  parsed.forEach((each, at) => {
    if (each.word >= 0) return;
    const word = words.findIndex((candidate) => candidate.gloss < 0);
    if (word >= 0) [words[word].gloss, each.word] = [at, word];
  });
  // Numbered in reading order; the stars of each glossed word replaced, from the line's end so the places hold.
  let count = 0;
  for (const word of words) if (word.gloss >= 0) word.number = ++count;
  const mark = (number: number) => `<sup>${String(number).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)])}</sup>`;
  for (const word of [...words].sort((a, b) => b.index - a.index)) {
    if (!word.number) continue;
    const line = out[word.at][word.row];
    out[word.at][word.row] = line.slice(0, word.index) + mark(word.number) + line.slice(word.index + word.stars);
  }
  for (const word of words.filter((each) => each.number)) out[word.at].push(`<i>${mark(word.number)} ${parsed[word.gloss].text}</i>`);
  const last = out.findLastIndex((couplet) => couplet.length > 0);
  for (const each of parsed) if (each.word < 0 && last >= 0) out[last].push(`<i>${each.text}</i>`);
  return out;
}

/**
 * The songs in Tibetan, as the Tibetan translation of Munidatta's commentary quotes them (Caryāgītikoṣavṛtti, Toh.
 * 2293, Derge Tengyur vol. ཞི, ff. 158b–206b; Kīrticandra and Grags pa rgyal mtshan's translation), from Esukhia's
 * digital Derge Tengyur (assets/books/Caryapada/Tibetan Tengyur (Toh 2293)). Each song is quoted whole before its
 * commentary: 1 after the opening verses, 2 after 1's commentary, each ending in its melody (… གླུའི་གདངས་སོ); from
 * 3 on, after a heading naming its melody and poet (… ཞེས་བྱ་བའི་གླུ་དབྱངས་ … ཞབས་ཀྱིའོ), as the Sanskrit's rāga
 * line heads it; 8, 25 and 36 have headings of other words (Kambalāmbara's, "this is the Weaver's song", and 36's,
 * which isn't followed by the song: the Tibetan doesn't quote it). A song runs to where the commentary begins: where
 * it quotes the song's first words (… ཞེས་བྱ་བ་ལ་སོགས་པ), or a sentence that says the master spoke it (… གསུངས་ཏེ),
 * or the melody follows. Its lines are what the shads part (།), the commentary's quoting words being enough to tell
 * the two apart (a bare ཞེས, or ཞབས་ཀྱི, can be in a verse: 6's མཆོང་ཞེས, 14's བླ་མ་དམ་པའི་ཞབས་ཀྱི་དྲིན).
 */
export function readTengyur(file: string): Map<number, string[]> {
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as { lines: Array<{ clean_text: string }> };
  const text = data.lines.map((line) => line.clean_text).join("");
  const starts = new Map<number, number>();
  const at = (words: string) => text.indexOf(words);
  const after = (words: string) => (at(words) < 0 ? -1 : at(words) + words.length);
  starts.set(1, at("ལུས་ལྗོན་ཤིང་མཆོག"));
  starts.set(2, at("རུས་སྦལ་འཇོ"));
  starts.set(8, after("ལ་བའི་ན་བཟའ་ཅན་གྱི་ཞབས་ཀྱིས་ཀྱང་།"));
  starts.set(25, after("འདི་ནི་ཐག་པའི་ཞབས་ཀྱི་གླུ་དབྱངས་སོ།"));
  // The headings, in order, for the songs that have one of the usual words; a master named in the commentary
  // (… གྲུབ་པའི་སློབ་དཔོན་དཱ་རི་ཀའི་ཞབས་ཀྱིས་སོ) isn't one.
  const headings = [...text.matchAll(/[^།]{0,60}ཞབས་ཀྱི(?:འོ|ས་སོ)།/g)].filter((match) => !/སློབ་དཔོན/.test(match[0]));
  const headed = [3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50];
  if (headings.length !== headed.length) console.log(`Tibetan Caryāpada: ${headings.length} headings for ${headed.length} songs`);
  headings.forEach((match, index) => headed[index] !== undefined && starts.set(headed[index], match.index! + match[0].length));
  const songs = new Map<number, string[]>();
  for (const [number, start] of [...starts].sort((a, b) => a[0] - b[0])) {
    if (start < 0) {
      console.log(`Tibetan Caryāpada: song ${number} not found`);
      continue;
    }
    const pieces = text.slice(start).replace(/^[\s།]+/, "").split(/\s*།\s*(?:།\s*)?/);
    const lines: string[] = [];
    for (const piece of pieces) {
      const line = piece.trim();
      if (/ཞེས་བྱ་བ|ཅེས་བྱ་བ|ཞེས་པ་ནི|གླུའི་གདངས|གླུ་དབྱངས/.test(line) || /(གསུངས་ཏེ|གསུངས་སོ|མཛད་དོ)$/.test(line) || line.length > 70) break;
      lines.push(line);
    }
    songs.set(number, lines);
  }
  return songs;
}
