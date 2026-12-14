/**
 * IAST to Devanagari, for sources that give Sanskrit in Roman letters (GRETIL's Harivaṃśa and Atharvaveda): the
 * reader stores Sanskrit in Devanagari, so these are converted once, when the texts are built.
 *
 * Words are joined as Devanagari editions join them: a word ending in a consonant runs into the next word, and an
 * avagraha takes no space before it. With `vedic`, the acute (udātta) and grave (independent svarita) of an
 * accented text become the Ṛgveda's marks (see `vedicMarks`), the same marks indic.ts reads back into accents.
 */

const ACUTE = "\u0301";
const GRAVE = "\u0300";
const RING_BELOW = "\u0325";
const DOT_BELOW = "\u0323";
const COMBINING = /[\u0300-\u036f]/;
/** A vowel letter so far, decomposed: only these carry accents (the acute of ś is part of that letter). */
const VOWEL_BASE = /^(?:[aeiou]|r\u0323|l\u0325)/;

const VOWELS: Record<string, [letter: string, sign: string]> = {
  a: ["अ", ""], "ā": ["आ", "ा"], i: ["इ", "ि"], "ī": ["ई", "ी"], u: ["उ", "ु"], "ū": ["ऊ", "ू"],
  "ṛ": ["ऋ", "ृ"], "ṝ": ["ॠ", "ॄ"], "l\u0325": ["ऌ", "ॢ"], "l\u0325\u0304": ["ॡ", "ॣ"], e: ["ए", "े"], ai: ["ऐ", "ै"],
  o: ["ओ", "ो"], au: ["औ", "ौ"],
};
const LONG = new Set(["ā", "ī", "ū", "ṝ", "l\u0325\u0304", "e", "ai", "o", "au"]);
const CONSONANTS: Record<string, string> = {
  k: "क", kh: "ख", g: "ग", gh: "घ", "ṅ": "ङ", c: "च", ch: "छ", j: "ज", jh: "झ", "ñ": "ञ",
  "ṭ": "ट", "ṭh": "ठ", "ḍ": "ड", "ḍh": "ढ", "ṇ": "ण", t: "त", th: "थ", d: "द", dh: "ध", n: "न",
  p: "प", ph: "फ", b: "ब", bh: "भ", m: "म", y: "य", r: "र", l: "ल", v: "व", "ś": "श", "ṣ": "ष", s: "स", h: "ह",
  "ḷ": "ळ", "ḷh": "ळ्ह",
};
const ASPIRABLE = new Set(["k", "g", "c", "j", "ṭ", "ḍ", "t", "d", "p", "b", "ḷ"]);
const FINALS: Record<string, string> = { "ṃ": "ं", "ṁ": "ं", "ḥ": "ः", "m\u0310": "ँ" };

type Accent = "" | "udatta" | "svarita";
type Unit =
  | { kind: "vowel"; value: string; accent: Accent }
  | { kind: "consonant"; value: string }
  | { kind: "final"; value: string }
  | { kind: "space" }
  | { kind: "danda"; value: string }
  | { kind: "avagraha" }
  | { kind: "other"; value: string };

/** Each letter with its diacritics, the accent kept apart. */
function letters(text: string) {
  const out: Array<{ base: string; accent: Accent }> = [];
  for (const char of text.normalize("NFD")) {
    const last = out.at(-1);
    if (COMBINING.test(char) && last) {
      if (char === ACUTE && VOWEL_BASE.test(last.base)) last.accent = "udatta";
      else if (char === GRAVE && VOWEL_BASE.test(last.base)) last.accent = "svarita";
      // GRETIL's vocalic r has a ring below (r̥), as ISO 15919 writes it; IAST's has a dot (ṛ).
      else last.base += char === RING_BELOW && last.base === "r" ? DOT_BELOW : char;
    } else out.push({ base: char, accent: "" });
  }
  // Vocalic l keeps its ring, which sets it apart from ḷ, the Vedic ḷa.
  return out.map((letter) => ({ base: letter.base.startsWith("l" + RING_BELOW) ? letter.base : letter.base.normalize("NFC"), accent: letter.accent }));
}

function units(text: string): Unit[] {
  const list = letters(text);
  const out: Unit[] = [];
  for (let index = 0; index < list.length; index++) {
    const { base, accent } = list[index];
    const next = list[index + 1];
    const previous = out.at(-1);
    if (base === "a" && next && (next.base === "i" || next.base === "u")) {
      out.push({ kind: "vowel", value: base + next.base, accent: accent || next.accent });
      index++;
    } else if (base === "ḷ" && previous?.kind === "consonant") {
      out.push({ kind: "vowel", value: "l" + RING_BELOW, accent }); // vocalic l in IAST's spelling, as in kḷpta
    } else if (VOWELS[base]) {
      out.push({ kind: "vowel", value: base, accent });
    } else if (CONSONANTS[base]) {
      if (ASPIRABLE.has(base) && next?.base === "h") {
        out.push({ kind: "consonant", value: base + "h" });
        index++;
      } else out.push({ kind: "consonant", value: base });
    } else if (FINALS[base]) out.push({ kind: "final", value: FINALS[base] });
    else if (/\s/.test(base)) {
      if (previous?.kind !== "space") out.push({ kind: "space" });
    } else if (base === "|" || base === "/") {
      if (next?.base === base) {
        out.push({ kind: "danda", value: "॥" });
        index++;
      } else out.push({ kind: "danda", value: "।" });
    // The ASCII apostrophe, as GRETIL writes the avagraha; the curly one is a quotation mark, as in Pali texts.
    } else if (base === "'") out.push({ kind: "avagraha" });
    else if (/[0-9]/.test(base)) out.push({ kind: "other", value: String.fromCodePoint(0x0966 + Number(base)) });
    else out.push({ kind: "other", value: base });
  }
  return out;
}

/**
 * The Ṛgveda's marks for each vowel's accent, within one stretch between dandas: the udātta is left unmarked;
 * every unaccented vowel before the stretch's first accent, and the one right before each later accent, takes the
 * stroke below (॒); the vowel after an udātta takes the stroke above (॑) as its dependent svarita, and the ones after
 * that stay unmarked. An independent svarita takes the stroke above, and when an udātta follows it straight away,
 * the kampa sign: १ after a short vowel, then both strokes; after a long one ३, with a stroke below before it too.
 * (Strokes above before below, as the Ṛgveda source orders them.)
 */
function vedicMarks(accents: Array<{ accent: Accent; long: boolean }>): string[] {
  const firstAccent = accents.findIndex((vowel) => vowel.accent);
  // A stretch with no accent at all is one the source leaves unaccented (as manuscripts of some saṃhitās do), not
  // one whose every syllable is anudātta: it's left unmarked, and indic.ts reads it back unaccented.
  if (firstAccent === -1) return accents.map(() => "");
  return accents.map((vowel, index) => {
    const next = accents[index + 1]?.accent;
    const previous = accents[index - 1]?.accent;
    if (vowel.accent === "udatta") return "";
    if (vowel.accent === "svarita") return next === "udatta" ? (vowel.long ? "॒३॒॑" : "१॒॑") : "॑";
    if (index < firstAccent || next) return "॒";
    return previous === "udatta" ? "॑" : "";
  });
}

/**
 * IAST to Devanagari; with `vedic`, the accents become the Ṛgveda's marks. Without `joinWords`, for a source that
 * divides its words (as the Ṛgveda's khila in GRETIL does), a word ending in a consonant stays apart from a next
 * word that starts with one, keeping its virama, since joining them would make forms no saṃhitā has (त्यम्मेशम्).
 */
export function iastToDeva(text: string, vedic = false, joinWords = true): string {
  const list = units(text);
  const pieces: string[] = [];
  // Where each vowel's marks go (after the vowel and any anusvara, visarga or candrabindu), by stretch.
  const stretches: Array<Array<{ piece: number; accent: Accent; long: boolean }>> = [[]];
  let open = false; // a consonant waiting for its vowel
  for (let index = 0; index < list.length; index++) {
    const unit = list[index];
    if (unit.kind === "consonant") {
      if (open) pieces[pieces.length - 1] += "्";
      pieces.push(CONSONANTS[unit.value]);
      open = true;
      continue;
    }
    if (unit.kind === "space" && open) {
      // A word ending in a consonant runs into the next word, as Devanagari editions write it; with words kept
      // apart, only into one that starts with a vowel, which needs no sandhi (रूपाण्याददे).
      const next = list[index + 1];
      if (next && ((joinWords && next.kind === "consonant") || next.kind === "vowel")) continue;
    }
    if (unit.kind === "vowel") {
      const [letter, sign] = VOWELS[unit.value];
      // After r, vocalic r is written as its letter (र्ऋ), as Vedic editions write it, rather than as a sign.
      if (open && pieces.at(-1) === "र" && (unit.value === "ṛ" || unit.value === "ṝ")) pieces[pieces.length - 1] += "्" + letter;
      else if (open) pieces[pieces.length - 1] += sign;
      else pieces.push(letter);
      open = false;
      stretches.at(-1)!.push({ piece: pieces.length - 1, accent: unit.accent, long: LONG.has(unit.value) });
      continue;
    }
    if (open) pieces[pieces.length - 1] += "्";
    open = false;
    if (unit.kind === "final") pieces[pieces.length - 1] = (pieces.at(-1) ?? "") + unit.value;
    else if (unit.kind === "space") pieces.push(" ");
    else if (unit.kind === "avagraha") {
      if (pieces.at(-1) === " ") pieces.pop();
      pieces.push("ऽ");
    } else if (unit.kind === "danda") {
      pieces.push(unit.value);
      stretches.push([]);
    } else pieces.push(unit.value);
  }
  if (open) pieces[pieces.length - 1] += "्";
  if (vedic) {
    for (const stretch of stretches) {
      const marks = vedicMarks(stretch);
      stretch.forEach((vowel, index) => (pieces[vowel.piece] += marks[index]));
    }
  }
  return pieces.join("");
}

/**
 * A romanised text with the reader's markup (<br>, <i>, <sup>), as stored for Pali, into Devanagari: only the text
 * between tags is converted, and capitals, which Pali editions use for names and sentences, are lowered first.
 */
export function romanToDeva(text: string): string {
  return text
    .split(/(<[^>]+>)/)
    .map((part, index) => (index % 2 ? part : iastToDeva(part.toLowerCase())))
    .join("");
}
