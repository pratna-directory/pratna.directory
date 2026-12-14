/**
 * The Tipiṭaka as SuttaCentral gives it (bilara-data, the Mahāsaṅgīti text, CC0; assets/books/Tipitaka/SuttaCentral):
 * the root text a file to a sutta (or a rule, or a run of short suttas: sn12.72-81), each line a segment keyed
 * by the sutta's id and its place (sn12.15:2.1), with the variant readings and the editions' page references
 * keyed alike. Read here into the library's books, each file a chapter, under the levels above it (the nikāya's
 * vagga, the saṃyutta, the vagga inside it), its segments into rows by paragraph. See buildTipitaka.
 */
import fs from "node:fs";
import path from "node:path";

/** A book of the library and the SuttaCentral files that make it, in order. */
export interface ScBook {
  id: string;
  /** SuttaCentral's folder under root/, and which of its files (by id) the book takes, in order. */
  dir: string;
  take?: (uid: string) => boolean;
  /** Ids in the book's order where numbers alone don't give it (the Vinaya's classes of rules). */
  order?: string[];
  /** How a chapter's address is made from its id: sn12.15 → ["12", "15"]. */
  ref: (uid: string) => string[];
  /** How it's cited (SN, Bu Pj, Kd), in roman letters, before its numbers. */
  abbr: (uid: string) => string;
  /** Headings that only name the collection or the book (Saṁyutta Nikāya 12.15, Theravāda Vinaya). */
  collection: RegExp;
  /** Levels above the chapter that its headings don't give, outermost first. */
  outer?: (uid: string, chapter: { title: string; levels: string[] }) => string[];
  /** Its PTS edition's abbreviation and whether it's one volume (then cited by page alone). */
  pts?: [abbr: string, oneVolume?: boolean];
  /** A heading after the chapter's own is its first section's (a khandhaka's 1. Sannipātānujānana), not its name. */
  sections?: boolean;
}

const numbersOf = (uid: string) => uid.replace(/^[a-z-]+?(?=\d)/, "");
const split = (uid: string) => numbersOf(uid).split(".");

// The Saṃyutta's five vaggas, by the saṃyuttas each holds; the Aṅguttara's eleven nipātas.
const SN_VAGGAS: Array<[number, string]> = [[11, "Sagāthāvagga"], [21, "Nidānavagga"], [34, "Khandhavagga"], [44, "Saḷāyatanavagga"], [56, "Mahāvagga"]];
const AN_NIPATAS = ["Ekakanipāta", "Dukanipāta", "Tikanipāta", "Catukkanipāta", "Pañcakanipāta", "Chakkanipāta", "Sattakanipāta", "Aṭṭhakanipāta", "Navakanipāta", "Dasakanipāta", "Ekādasakanipāta"];
const DN_VAGGAS: Array<[number, string]> = [[13, "Sīlakkhandhavagga"], [23, "Mahāvagga"], [34, "Pāthikavagga"]];
const MN_PANNASAS: Array<[number, string]> = [[50, "Mūlapaṇṇāsa"], [100, "Majjhimapaṇṇāsa"], [152, "Uparipaṇṇāsa"]];
const MN_VAGGAS = ["Mūlapariyāyavagga", "Sīhanādavagga", "Opammavagga", "Mahāyamakavagga", "Cūḷayamakavagga", "Gahapativagga", "Bhikkhuvagga", "Paribbājakavagga", "Rājavagga", "Brāhmaṇavagga", "Devadahavagga", "Anupadavagga", "Suññatavagga", "Vibhaṅgavagga", "Saḷāyatanavagga"];
const byRange = (ranges: Array<[number, string]>, n: number) => ranges.find(([last]) => n <= last)?.[1];

/** The Saṃyutta's saṃyuttas by number, named as each closes (Nidānasaṁyuttaṁ samattaṁ.), found by readScBook. */
export const SAMYUTTAS = new Map<number, string>();

const vinaya = (classes: string[]) => classes.flatMap((each) => [each]);
const rule = (uid: string) => uid.replace(/^pli-tv-(bu|bi)-vb-/, "$1-");
export const SC_BOOKS: ScBook[] = [
  {
    id: "parajika", dir: "vinaya/pli-tv-bu-vb", take: (uid) => /-(pj|ss|ay|np)\d/.test(uid), order: vinaya(["pj", "ss", "ay", "np"]),
    ref: (uid) => { const [, c, n] = rule(uid).match(/^bu-([a-z]+)(.*)$/)!; return [c, n]; }, abbr: (uid) => `Bu ${rule(uid).match(/^bu-([a-z]+)/)![1].replace(/^./, (c) => c.toUpperCase())}`,
    collection: /^(?:Theravāda Vinaya(?:piṭaka)?|Mahāvibhaṅga)$/, pts: ["Vin"],
  },
  {
    id: "pacittiya", dir: "vinaya", take: (uid) => /^pli-tv-bu-vb-(pc|pd|sk|as)\d/.test(uid) || /^pli-tv-bi-vb-/.test(uid), order: vinaya(["bu-pc", "bu-pd", "bu-sk", "bu-as", "bi-pj", "bi-ss", "bi-np", "bi-pc", "bi-pd", "bi-sk", "bi-as"]),
    ref: (uid) => { const [, who, c, n] = rule(uid).match(/^(bu|bi)-([a-z]+)(.*)$/)!; return [who === "bu" ? c : `bi-${c}`, n]; },
    abbr: (uid) => { const [, who, c] = rule(uid).match(/^(bu|bi)-([a-z]+)/)!; return `${who === "bu" ? "Bu" : "Bi"} ${c.replace(/^./, (x) => x.toUpperCase())}`; },
    collection: /^Theravāda Vinaya(?:piṭaka)?$/, pts: ["Vin"],
  },
  { id: "mahavagga", dir: "vinaya/pli-tv-kd", take: (uid) => Number(numbersOf(uid)) <= 10, ref: (uid) => [numbersOf(uid)], abbr: () => "Kd", collection: /^(?:Theravāda Vinaya(?:piṭaka)?|Mahāvagga)$/, pts: ["Vin"], sections: true },
  { id: "cullavagga", dir: "vinaya/pli-tv-kd", take: (uid) => Number(numbersOf(uid)) > 10, ref: (uid) => [numbersOf(uid)], abbr: () => "Kd", collection: /^(?:Theravāda Vinaya(?:piṭaka)?|Cūḷavagga)$/, pts: ["Vin"], sections: true },
  { id: "parivara", dir: "vinaya/pli-tv-pvr", ref: (uid) => split(uid), abbr: () => "Pvr", collection: /^Parivāra$/, pts: ["Vin"] },
  { id: "patimokkha", dir: "vinaya", take: (uid) => /-pm$/.test(uid), order: ["bu", "bi"], ref: (uid) => [uid.includes("-bu-") ? "bu" : "bi"], abbr: (uid) => (uid.includes("-bu-") ? "Bu Pm" : "Bi Pm"), collection: /^Dvemātikāpāḷi$/ },
  {
    id: "dn", dir: "sutta/dn", ref: (uid) => [numbersOf(uid)], abbr: () => "DN", collection: /^Dīgha Nikāya/, outer: (uid) => [byRange(DN_VAGGAS, Number(numbersOf(uid)))!], pts: ["D"],
  },
  {
    id: "mn", dir: "sutta/mn", ref: (uid) => [numbersOf(uid)], abbr: () => "MN", collection: /^Majjhima Nikāya/,
    outer: (uid) => { const n = Number(numbersOf(uid)); return [byRange(MN_PANNASAS, n)!, MN_VAGGAS[Math.min(14, Math.floor((n - 1) / 10))]]; }, pts: ["M"],
  },
  {
    id: "sn", dir: "sutta/sn", ref: (uid) => split(uid), abbr: () => "SN", collection: /^Saṁyutta Nikāya/,
    outer: (uid) => { const n = Number(split(uid)[0]); return [byRange(SN_VAGGAS, n)!, SAMYUTTAS.get(n) ?? `Saṃyutta ${n}`]; }, pts: ["S"],
  },
  { id: "an", dir: "sutta/an", ref: (uid) => split(uid), abbr: () => "AN", collection: /^Aṅguttara Nikāya/, outer: (uid) => [AN_NIPATAS[Number(split(uid)[0]) - 1]], pts: ["A"] },
  { id: "khp", dir: "sutta/kn/kp", ref: (uid) => [numbersOf(uid)], abbr: () => "Kp", collection: /^Khuddakapāṭha/, pts: ["Khp", true] },
  { id: "dhp", dir: "sutta/kn/dhp", ref: (uid) => [numbersOf(uid)], abbr: () => "Dhp", collection: /^(?:Khuddakanikāya|Dhammapada)$/, pts: ["Dhp", true] },
  { id: "ud", dir: "sutta/kn/ud", ref: (uid) => split(uid), abbr: () => "Ud", collection: /^Udāna \d/, pts: ["Ud", true] },
  { id: "iti", dir: "sutta/kn/iti", ref: (uid) => [numbersOf(uid)], abbr: () => "Iti", collection: /^Itivuttaka/, pts: ["It", true] },
  { id: "snp", dir: "sutta/kn/snp", ref: (uid) => split(uid), abbr: () => "Snp", collection: /^Sutta Nipāta/, pts: ["Sn", true] },
  { id: "vv", dir: "sutta/kn/vv", ref: (uid) => [numbersOf(uid)], abbr: () => "Vv", collection: /^Vimānavatthu$/, pts: ["Vv", true] },
  { id: "pv", dir: "sutta/kn/pv", ref: (uid) => [numbersOf(uid)], abbr: () => "Pv", collection: /^Petavatthu$/, pts: ["Pv", true] },
  { id: "thag", dir: "sutta/kn/thag", ref: (uid) => split(uid), abbr: () => "Thag", collection: /^Theragāthā/, pts: ["Th", true] },
  { id: "thig", dir: "sutta/kn/thig", ref: (uid) => split(uid), abbr: () => "Thig", collection: /^Therīgāthā/, pts: ["Thī", true] },
  { id: "ap", dir: "sutta/kn", take: (uid) => /^th[ai]-ap\d/.test(uid), order: ["tha", "thi"], ref: (uid) => [uid.slice(0, 3), numbersOf(uid)], abbr: (uid) => (uid.startsWith("tha") ? "Tha Ap" : "Thi Ap"), collection: /^$/, pts: ["Ap"] },
  { id: "bv", dir: "sutta/kn/bv", ref: (uid) => [numbersOf(uid)], abbr: () => "Bv", collection: /^Buddhavaṁsa$/, pts: ["Bv", true] },
  { id: "cp", dir: "sutta/kn/cp", ref: (uid) => [numbersOf(uid)], abbr: () => "Cp", collection: /^Cariyāpiṭaka$/, pts: ["Cp", true] },
  { id: "ja", dir: "sutta/kn/ja", ref: (uid) => [numbersOf(uid)], abbr: () => "Ja", collection: /^Jātaka$/, pts: ["Ja"] },
  { id: "mnd", dir: "sutta/kn/mnd", ref: (uid) => [numbersOf(uid)], abbr: () => "Mnd", collection: /^Mahāniddesa$/, pts: ["Nidd I", true] },
  { id: "cnd", dir: "sutta/kn/cnd", ref: (uid) => [numbersOf(uid)], abbr: () => "Cnd", collection: /^Cūḷaniddesa$/, pts: ["Nidd II", true] },
  { id: "ps", dir: "sutta/kn/ps", ref: (uid) => split(uid), abbr: () => "Ps", collection: /^Paṭisambhidāmagga$/, pts: ["Paṭis"] },
  { id: "ne", dir: "sutta/kn/ne", ref: (uid) => [numbersOf(uid)], abbr: () => "Ne", collection: /^Netti$/, pts: ["Nett", true] },
  { id: "pe", dir: "sutta/kn/pe", ref: (uid) => [numbersOf(uid)], abbr: () => "Pe", collection: /^Peṭakopadesa$/, pts: ["Peṭ", true] },
  { id: "mil", dir: "sutta/kn/mil", ref: (uid) => split(uid), abbr: () => "Mil", collection: /^Milindapañha$/, pts: ["Mil", true] },
  { id: "dhs", dir: "abhidhamma/ds", ref: (uid) => split(uid), abbr: () => "Ds", collection: /^Dhammasaṅgaṇī$/, pts: ["Dhs", true] },
  { id: "vibh", dir: "abhidhamma/vb", ref: (uid) => [numbersOf(uid)], abbr: () => "Vb", collection: /^Vibhaṅga$/, pts: ["Vibh", true] },
  { id: "dhatu", dir: "abhidhamma/dt", ref: (uid) => split(uid), abbr: () => "Dt", collection: /^Dhātukathā$/, pts: ["Dhātuk", true] },
  { id: "pug", dir: "abhidhamma/pp", ref: (uid) => split(uid), abbr: () => "Pp", collection: /^Puggalapaññatti$/, pts: ["Pp", true] },
  { id: "kv", dir: "abhidhamma/kv", ref: (uid) => split(uid), abbr: () => "Kv", collection: /^Kathāvatthu$/, pts: ["Kv", true] },
  { id: "yam", dir: "abhidhamma/ya", ref: (uid) => split(uid), abbr: () => "Ya", collection: /^$/, pts: ["Yam"] },
  { id: "patth", dir: "abhidhamma/patthana", ref: (uid) => split(uid), abbr: () => "Patthana", collection: /^Paṭṭhānapakaraṇa$/, pts: ["Paṭṭh"] },
];

/** A row of a chapter: its number (null for a heading), what it is, its text and the readings and references at it. */
export interface ScRow {
  number: string | null;
  kind: "verse" | "paragraph" | "closing";
  text: string;
  variants: string;
  pts: string;
  /** The Mahāsaṅgīti's (and the VRI edition's) numbered division that begins in the row (its references' msdiv88): 88. */
  ms: string;
}

export interface ScChapter {
  uid: string;
  ref: string[];
  title: string;
  levels: string[];
  /** What a row's number is cited after: "SN 12.15:", "SN 12.", "Dhp ". */
  cite: string;
  rows: ScRow[];
}

/** SuttaCentral writes ṁ, the library ṃ (as the BJT and romanToDeva do). */
const normalize = (text: string) => text.replace(/ṁ/g, "ṃ").replace(/Ṁ/g, "Ṃ").replace(/\s+/g, " ").trim();
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/** The sort key of an id: its numbers, the Vinaya's classes in their order. */
function sortKey(book: ScBook, uid: string): Array<number | string> {
  const order = book.order?.findIndex((each) => uid.includes(`-${each}`) || uid.startsWith(each) || rule(uid).startsWith(each)) ?? 0;
  return [order, ...numbersOf(uid).split(/[.-]/).map(Number)];
}
const compare = (a: Array<number | string>, b: Array<number | string>) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? -1;
    const y = b[i] ?? -1;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
};

/** Each of a folder's JSON files by its id, from any depth. */
function filesOf(dir: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) for (const [uid, file] of filesOf(full)) out.set(uid, file);
    else if (entry.name.endsWith(".json")) out.set(entry.name.split("_")[0], full);
  }
  return out;
}

/**
 * A book's chapters. Each file's headings (the segments numbered 0.n) are its collection's name (dropped), then the
 * levels above it, then its title; one that's a sentence (Namo tassa…, Ime kho… uddesaṃ āgacchanti.) is text. Its
 * other segments go into rows by paragraph: of a number a.b.c the paragraph a.b, of a.b the paragraph a, of a lone
 * number (a Dhammapada verse's lines) the sutta; a paragraph numbered 0 (1.0, 1.0.1) is a heading. A row of several
 * short lines, most ending in a comma or semicolon, is verse, its lines kept. A file holding several suttas (an1.1-10)
 * numbers each row after its sutta (1:1); its other suttas' headings are headings in its rows.
 */
export function readScBook(root: string, book: ScBook): ScChapter[] {
  const roots = filesOf(path.join(root, "root", book.dir));
  const variants = filesOf(path.join(root, "variant", book.dir));
  const references = filesOf(path.join(root, "reference", book.dir));
  const uids = [...roots.keys()].filter((uid) => !book.take || book.take(uid)).sort((a, b) => compare(sortKey(book, a), sortKey(book, b)));
  const read = (files: Map<string, string>, uid: string): Record<string, string> => (files.has(uid) ? JSON.parse(fs.readFileSync(files.get(uid)!, "utf8")) : {});
  const chapters: ScChapter[] = [];
  for (const uid of uids) {
    const text = read(roots, uid);
    const variant = read(variants, uid);
    const reference = read(references, uid);
    const keys = Object.keys(text);
    const subIds = [...new Set(keys.map((key) => key.split(":")[0]))];
    const range = subIds.length > 1;
    // The file's own headings: those of its first sutta.
    const headings = keys.filter((key) => key.startsWith(`${subIds[0]}:0.`));
    const isSentence = (line: string) => /[.!?]$/.test(line) && line.split(" ").length > 4;
    const named = headings.map((key) => normalize(text[key])).filter((line) => !book.collection.test(line.replace(/ṃ/g, "ṁ")) && !book.collection.test(line));
    // Without its number, or numbers (2–8. Tela-madhu…).
    const own = named.filter((line) => !isSentence(line)).map((line) => line.replace(/^[\d.]+(?:[–-][\d.]+)?\s*/, "").trim()).filter(Boolean);
    // In a file of several, each with headings of its own (a Dhammapada vagga, each verse's story), the first's own
    // heading is a heading over its rows like the rest, and the file is named by the one above it (Yamakavagga).
    const ownHeadings = range && subIds.slice(1).some((sub) => keys.some((key) => key === `${sub}:0` || key.startsWith(`${sub}:0.`)));
    const firstOwn = (ownHeadings || book.sections) && own.length > 1 ? own.at(-1)! : null;
    const names = firstOwn ? own.slice(0, -1) : own;
    // A sutta without a name (~, the Aṅguttara's peyyālas) is named by its vagga.
    const untitled = names.at(-1) === "~";
    const title = (untitled ? names.at(-2) : names.at(-1)) ?? `${book.abbr(uid)} ${numbersOf(uid)}`;
    const levels = names.slice(0, -1);
    // A placeholder for rules given elsewhere (the nuns' pārājikas 1–4, the monks'): no text, no chapter.
    if (!keys.some((key) => !key.startsWith(`${subIds[0]}:0.`) && normalize(text[key]))) continue;
    // The Saṃyutta's names, as each closes.
    if (book.id === "sn")
      for (const value of Object.values(text)) {
        // Nidānasaṃyuttaṃ samattaṃ., or in the Mahāvagga by its place (Maggasaṃyuttaṃ paṭhamaṃ.); not an instruction
        // (…saṃyuttaṃ vitthāretabbaṃ).
        const closing = normalize(value).match(/^([A-ZĀĪŪÑṬḌṆḶ]\S*saṃyuttaṃ)\s+(?!vitthār)\S+\.$/);
        if (closing) SAMYUTTAS.set(Number(split(uid)[0]), closing[1].replace(/ṃ$/, ""));
      }
    // The rows: segments grouped by sutta and paragraph, in order; the file's headings taken, a sentence among
    // them kept as text.
    const rows: ScRow[] = firstOwn ? [{ number: null, kind: "closing", text: firstOwn, variants: "", pts: "", ms: "" }] : [];
    let current: { id: string; key: string; heading: boolean; lines: string[]; variants: string[]; pts: string; ms: string } | null = null;
    const flush = () => {
      if (!current || !current.lines.length) return;
      // A heading that is only a number (an1.1-10's 1, 2…) says what the rows' numbers say.
      if (current.heading && current.lines.every((line) => /^[\d.\s]+$/.test(line))) return void (current = null);
      const lines = current.lines;
      const verse = !current.heading && lines.length > 1 && lines.every((line) => line.length < 65) && lines.filter((line) => /[,;—:]$/.test(line)).length >= lines.length / 2;
      rows.push({
        number: current.heading ? null : current.key,
        kind: current.heading ? "closing" : verse ? "verse" : "paragraph",
        text: lines.join(current.heading || verse ? "<br>" : " "),
        variants: current.variants.join("; "),
        pts: current.pts,
        ms: current.ms,
      });
      current = null;
    };
    for (const key of keys) {
      const [sub, place] = key.split(":");
      const line = normalize(text[key]);
      if (!line) continue;
      const parts = place.split(".");
      const isHeading = parts[0] === "0" || (parts.length >= 2 && parts[parts.length - (parts.length >= 3 ? 2 : 1)] === "0");
      // The file's own headings, but a sentence among them.
      if (sub === subIds[0] && parts[0] === "0" && !isSentence(line)) continue;
      const suffix = range ? sub.slice(sub.search(/\d+$/)) : "";
      // A lone number is a line of a verse in a file of several (dhp1:1), the row the sutta's; alone in its file, a row.
      const paragraph = parts[0] === "0" ? "0" : parts.length >= 3 ? parts.slice(0, -1).join(".") : parts.length === 2 ? parts[0] : range ? "" : parts[0];
      const number = [suffix, paragraph].filter(Boolean).join(":");
      const id = `${isHeading ? "h" : "p"}|${sub}|${paragraph}`;
      if (!current || current.id !== id) {
        flush();
        current = { id, key: number, heading: isHeading, lines: [], variants: [], pts: "", ms: "" };
      }
      current!.lines.push(line);
      const reading = normalize(variant[key] ?? "");
      if (reading) current!.variants.push(reading);
      if (!current!.ms) current!.ms = (reference[key] ?? "").match(/msdiv(\d+)/)?.[1] ?? "";
      if (!current!.pts) {
        const found = (reference[key] ?? "").match(/pts-vp-pli(\d+)(?:\.(\d+))?/);
        if (found && book.pts) {
          const [abbr, one] = book.pts;
          current!.pts = found[2] === undefined || one ? `${abbr} ${found[2] ?? found[1]}` : `${abbr} ${ROMAN[Number(found[1])] ?? found[1]} ${found[2]}`;
        }
      }
    }
    flush();
    // The prefix a row's number is cited after.
    const numbers = numbersOf(uid);
    const cite = range ? `${book.abbr(uid)} ${numbers.includes(".") ? numbers.slice(0, numbers.lastIndexOf(".") + 1) : ""}`.replace(/ $/, " ") : `${book.abbr(uid)} ${numbers}:`;
    chapters.push({ uid, ref: book.ref(uid), title, levels, cite, rows });
  }
  // The levels its headings don't give, outermost first: once all are read, as the Saṃyutta's names come at their ends.
  for (const chapter of chapters) chapter.levels = [...(book.outer?.(chapter.uid, { title: chapter.title, levels: chapter.levels }) ?? []), ...chapter.levels].filter(Boolean);
  return chapters;
}
