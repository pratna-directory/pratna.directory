/**
 * Cuneiform from transliteration for the build, by the algorithm the Unicode section's Cuneify page runs
 * (src/lib/cuneiform/cuneify.ts, after Andrew Senior's Cuneify and Steve Tinney's for Oracc), with its data,
 * public/unicode/cuneiform/signs.json (scripts/build-cuneify-data.mts). Where a reading can be more than one sign,
 * the sign it most often is in Oracc's Akkadian is taken.
 *
 * Two kinds of input: eBL's parsed manuscript lines (`eblLine`), whose signs come already read, each with whether it's
 * broken away, and ETCSL's composite transliterations (`etcslLine`), read from their markup. Signs restored in a
 * break are wrapped in <s>, which the reader shows faded; signs that can't be read, and gaps, become a faded "…", so
 * a line shows what's on the clay.
 */
import fs from "node:fs";
import path from "node:path";
import { lookup, signByName, type CuneifyData } from "../src/lib/cuneiform/cuneify.ts";

/** A line in cuneiform, with how many of its signs are on the clay (not lost in a break), to pick between witnesses. */
export interface CuneiformLine {
  text: string;
  present: number;
}

/** eBL's tokens, as much of them as is read here. */
interface EblPart {
  type: string;
  value?: string;
  name?: string;
  subIndex?: number | null;
  /** The sign a reading with an unknown index is (bukₓ(BAK): BAK). */
  sign?: { value?: string } | null;
  enclosureType?: string[];
  erasure?: string;
  nameParts?: Array<{ enclosureType?: string[] }>;
  parts?: EblPart[];
  tokens?: EblPart[];
  compound_parts?: string[];
  divider?: string;
}

const DATA = path.resolve(import.meta.dirname, "..", "public", "unicode", "cuneiform", "signs.json");

export function loadCuneify() {
  const data = JSON.parse(fs.readFileSync(DATA, "utf8")) as CuneifyData;
  const missed = new Map<string, number>();

  /** A reading (ša2, giš, 15, 3(diš), KA×BAD) as its likeliest sign; null where none. */
  const sign = (reading: string): string | null => {
    const found = lookup(data, reading).options[0];
    if (found) return found;
    missed.set(reading, (missed.get(reading) ?? 0) + 1);
    return null;
  };

  /** eBL's sign name and index as Cuneify reads them: ša and 2 as ša2, an unknown index (ₓ) as x. */
  const readingOf = (part: EblPart) => `${part.name!.toLowerCase()}${part.subIndex === null || part.subIndex === undefined ? "x" : part.subIndex === 1 ? "" : part.subIndex}`;

  /** Whether a sign is lost in a break: every piece of it is (n]ag is partly on the clay, so it counts as there). */
  const lost = (part: EblPart) => {
    const pieces = part.nameParts?.length ? part.nameParts : [part];
    return pieces.every((piece) => piece.enclosureType?.includes("BROKEN_AWAY"));
  };

  /** A manuscript's line from eBL's tokens. */
  const eblLine = (content: EblPart[]): CuneiformLine => {
    const words: Array<Array<{ text: string; lost: boolean }>> = [];
    let present = 0;
    const visit = (part: EblPart, word: Array<{ text: string; lost: boolean }>) => {
      // Signs the scribe left out (<…>) aren't on the clay, and erased ones are gone.
      if (part.enclosureType?.includes("ACCIDENTAL_OMISSION") || part.erasure === "ERASED") return;
      switch (part.type) {
        case "Reading":
        case "Logogram":
        case "Number":
        case "Grapheme": {
          // A reading with an unknown index is the sign eBL names for it (bukₓ(BAK), šeₓ(|A.IGI|)).
          const named = part.subIndex === null && part.sign?.value ? (signByName(data, part.sign.value) ?? sign(part.sign.value)) : null;
          const text = named ?? (part.name ? sign(part.type === "Number" ? part.name : readingOf(part)) : null);
          const isLost = lost(part);
          if (text) {
            word.push({ text, lost: isLost });
            if (!isLost) present += [...text].length;
          } else word.push({ text: "…", lost: true });
          return;
        }
        case "CompoundGrapheme": {
          // A compound by its name: Unicode's sign for it (KA×BAD), or its parts in order (|A.IGI|).
          const text = signByName(data, part.value ?? "") ?? sign((part.compound_parts?.[0] ?? part.value ?? "").toLowerCase());
          word.push(text ? { text, lost: lost(part) } : { text: "…", lost: true });
          return;
        }
        case "UnclearSign":
        case "UnidentifiedSign":
        case "UnknownNumberOfSigns":
          word.push({ text: "…", lost: true });
          return;
        case "Divider":
          // The Glossenkeil, two slanting wedges, which ATF writes as a colon.
          if (part.value?.startsWith(":")) word.push({ text: "\u{12472}", lost: lost(part) });
          return;
        case "Variant":
          if (part.tokens?.[0]) visit(part.tokens[0], word);
          return;
        default:
          for (const inner of part.parts ?? []) visit(inner, word);
      }
    };
    for (const token of content) {
      const word: Array<{ text: string; lost: boolean }> = [];
      visit(token, word);
      if (word.length) words.push(word);
    }
    return { text: render(words), present };
  };

  /**
   * A line of ETCSL's composite, from its markup: ASCII spellings (c for š, j for ŋ, h for ḫ), indices and
   * determinatives as <sub> and <sup>, [ ] for what's restored in a break, / \ around half-broken signs, X for a
   * sign that can't be read, … for a gap.
   */
  const etcslLine = (markup: string): CuneiformLine => {
    let text = markup
      // ETCSL's notes, in italics, are English.
      .replace(/<em\b[^>]*>[\s\S]*?<\/em>/gi, " ")
      .replace(/<sup>\?<\/sup>|<sup>!<\/sup>/g, "")
      .replace(/<sub>([^<]*)<\/sub>/g, "$1")
      // A reading with its signs named after it (buranunx(KIB.NUN), gilgamešx(BIL4.MEŠ3:GA), saman2(EŠ2.BU…)) is
      // those signs; ":" sets signs whose order is uncertain, taken as written.
      .replace(/[^\s()[\]<>-]+\(([A-ZŠĜḪCJ0-9.:×x&+%]+)\)/g, (_, signs: string) => signs.replace(/:/g, "."))
      // A determinative is a sign of its word, before or after it (<sup>d</sup>inana, kic<sup>ki</sup>-ce3).
      .replace(/<sup>([^<]*)<\/sup>/g, "-$1-")
      .replace(/<[^>]+>/g, " ")
      .replace(/&sup(\d);/g, "$1")
      .replace(/&[a-z0-9]+;/gi, " ")
      .replace(/[/\\?!*#]/g, "")
      .replace(/\.\.\.+/g, " … ")
      .replace(/\{|\}/g, " ")
      .replace(/-{2,}/g, "-")
      .replace(/(^|\s)-+|-+(?=\s|$)/g, "$1");
    text = text.replace(/c/g, "š").replace(/C/g, "Š").replace(/j/g, "ŋ").replace(/J/g, "Ŋ");
    const words: Array<Array<{ text: string; lost: boolean }>> = [];
    let present = 0;
    let broken = false;
    for (const raw of text.split(/\s+/).filter(Boolean)) {
      const word: Array<{ text: string; lost: boolean }> = [];
      // Signs within a word are joined by hyphens, or by full stops in a compound written by its signs' names (BIR.HUR).
      for (const piece of raw.split(/(?=[[\]().-])|(?<=[[\]().-])/)) {
        if (piece === "[") broken = true;
        else if (piece === "]") broken = false;
        else if (["-", ".", "(", ")", "", "="].includes(piece)) continue;
        else if (piece === "…" || /^x+$/i.test(piece)) word.push({ text: "…", lost: true });
        else {
          const out = sign(piece);
          if (out) {
            word.push({ text: out, lost: broken });
            if (!broken) present += [...out].length;
          } else word.push({ text: "…", lost: true });
        }
      }
      if (word.length) words.push(word);
    }
    return { text: render(words), present };
  };

  return { sign, eblLine, etcslLine, missed };
}

/**
 * Words of signs as markup: each word's signs together, words apart, runs of lost signs in <s> and a run of
 * unreadable ones as a single faded "…".
 */
function render(words: Array<Array<{ text: string; lost: boolean }>>): string {
  const out: string[] = [];
  for (const word of words) {
    let markup = "";
    let open = false;
    for (const [index, sign] of word.entries()) {
      if (sign.text === "…" && word[index - 1]?.text === "…") continue;
      if (sign.lost && !open) {
        markup += "<s>";
        open = true;
      } else if (!sign.lost && open) {
        markup += "</s>";
        open = false;
      }
      markup += sign.text;
    }
    if (open) markup += "</s>";
    out.push(markup);
  }
  // A gap running across words is one "…".
  return out
    .join(" ")
    .replace(/<s>…<\/s>(?: <s>…<\/s>)+/g, "<s>…</s>")
    .replace(/<\/s> <s>/g, " ")
    .trim();
}
