/**
 * Cuneiform from transliteration and transliteration from cuneiform, for the Unicode section's Cuneify page and
 * for scripts/build-shastra.mts (through scripts/cuneify.mts). The data, public/unicode/cuneiform/signs.json, is
 * made by scripts/build-cuneify-data.mts from Andrew Senior's Cuneify (after Steve Tinney's ORACC cuneify, with the
 * ORACC Global Sign List and Oracc's counts of Akkadian readings) and Unicode's sign names.
 *
 * Transliteration to cuneiform is close to one to one: a reading with its index (u, u₂, u₃) names a sign. Cuneiform
 * to transliteration isn't: a sign has many readings (𒀭 is an, dingir, il₃, the determinative {d}…), so each sign
 * is given its readings, likeliest first by how often Oracc's Akkadian texts (or, for Sumerian, ETCSL's) read it so,
 * with a few rules of position (a determinative before or after its word), and its name, which is never wrong.
 */

import { modelKey, readSegments, type Candidate, type ContextModel, type Segment } from "./context.ts";

export interface CuneifyData {
  /** Each reading, as keyOf spells it, and its signs, likeliest first. */
  readings: Record<string, string[]>;
  /** Readings the sign list knows, for signs Unicode doesn't encode. */
  unencoded: string[];
  /** The number signs, by unit (disz, u, gesz2…) and count. */
  numbers: Record<string, Record<string, string>>;
  /** Each sign's readings with how often texts read it so: Oracc's Akkadian, ETCSL's Sumerian. */
  akk: Record<string, Array<[string, number]>>;
  sux: Record<string, Array<[string, number]>>;
  /** Each sign's name, from Unicode's (CUNEIFORM SIGN KA TIMES BAD → KA×BAD). */
  names: Record<string, string>;
}

export type Lang = "akk" | "sux";

const SUBSCRIPTS = "₀₁₂₃₄₅₆₇₈₉";
export const toSubscript = (text: string) => text.replace(/(\d+|x)$/, (index) => (index === "x" ? "ₓ" : index.replace(/\d/g, (d) => SUBSCRIPTS[Number(d)])));
const fromSubscript = (text: string) => text.replace(/[₀-₉]/g, (d) => String(SUBSCRIPTS.indexOf(d))).replace(/ₓ/g, "x");

const ACCENTS: Record<string, [string, string]> = {
  "á": ["a", "2"], "à": ["a", "3"], "â": ["a", "4"],
  "é": ["e", "2"], "è": ["e", "3"], "ê": ["e", "4"],
  "í": ["i", "2"], "ì": ["i", "3"], "î": ["i", "4"],
  "ú": ["u", "2"], "ù": ["u", "3"], "û": ["u", "4"],
};

/**
 * A reading as the sign list spells it, and a second spelling to try: lower case, the index in digits (ša₂ → ša2,
 * á → a2), ASCII's sz, s, t, as š ṣ ṭ, ĝ (j, ğ, and ng) as ŋ, ḫ as h, the glottal stop as '. Where ng isn't ĝ
 * (engur), the second spelling keeps it.
 */
export function keysOf(reading: string): string[] {
  let text = fromSubscript(reading.normalize("NFC")).toLowerCase();
  for (const [accent, [vowel, index]] of Object.entries(ACCENTS)) if (text.includes(accent)) text = text.replace(accent, vowel) + index;
  text = text
    .replace(/sz/g, "š")
    .replace(/s,/g, "ṣ")
    .replace(/t,/g, "ṭ")
    .replace(/[ĝğj]/g, "ŋ")
    .replace(/ḫ/g, "h")
    .replace(/[ʾ’ʼ]/g, "'");
  const keys = [text.replace(/ng/g, "ŋ"), text, text.replace(/ṭ/g, "t")];
  return [...new Set(keys)];
}

/**
 * Readings that Cuneify's copy of the sign list spells otherwise or lacks: eBL's, each checked against eBL's sign
 * list, and ETCSL's, each checked against Oracc's current sign list (OSL) and ePSD2.
 */
export const ALIASES: Record<string, string> = {
  // GEME₂ read with its case endings in Tiāmat's name (ti-amta, ti-amti); the list has amat.
  amta: "𒊩𒆳", amti: "𒊩𒆳", amtu: "𒊩𒆳",
  qet: "𒆤", // KID
  qat6: "𒆐", // KAD₂
  qid4: "𒃰", // GAD
  gel2: "𒆸", // LAGAB
  per2: "𒎕", // PIR₂
  ummud: "𒀀𒂔𒇲", // |A.EDIN.LAL|
  "seŋ6": "𒊷", // ŠA₆
  buru5: "𒉅", // BURU₅
  gazi: "𒍺", // |GA₂×ZIZ₂|
  // ETCSL's umme-ga-la₂ is ePSD2's emegala, "nurse", written eme₂-ga-la₂; OSL gives |UM.ME| eme₂ and ummeda.
  umme: "𒌝𒈨", // |UM.ME|
  // ePSD2's iškila, "shell", written na₄ iškila; OSL gives it |ŠA₃×A| (marked uncertain there, iškila?).
  "iškila": "𒊯", // |ŠA₃×A|
  saman2: "𒂠𒁍𒉣𒂠𒌅", // |EŠ₂.BU.NUN.EŠ₂.TU|, OSL
  // ETCSL's EN×KAR₂: KAR₂ is GAN₂@t, so OSL's |EN×GAN₂@t| (enkar), Unicode's EN TIMES GAN2 TENU.
  "enxkar2": "𒂙",
  "en×kar2": "𒂙",
};

/** Signs in Oracc's sign list (OSL) that Unicode doesn't encode, by name as transliterations write them. */
const UNENCODED_NAMES = new Set(["IGI×A"]);

const CUNEIFORM = /^[\u{12000}-\u{1254F}]+$/u;

// --- Numbers, after Cuneify's digits_to_cuneiform and map_number ---------------------------------------------

function mapNumber(data: CuneifyData, chunk: string): string | null {
  const match = chunk.match(/^([0-9/]+)\(([^)]+)\)(@v)?$/);
  if (!match) return null;
  const count = match[1] + (match[3] ?? "");
  const unit = match[2].toLowerCase().replace(/š/g, "sz").replace(/ṣ/g, "s,").replace(/ṭ/g, "t,").replace(/ĝ/g, "j").replace(/₂/g, "2").replace(/₃/g, "3");
  return data.numbers[unit]?.[count] ?? null;
}

function digitsToCuneiform(data: CuneifyData, number: string): string[] | null {
  const fraction = mapNumber(data, `${number}(disz)`);
  if (fraction) return [fraction];
  if (number.includes(".") && /^[.0-9]+$/.test(number)) return number.split(".").filter(Boolean).flatMap((field) => digitsToCuneiform(data, field) ?? []);
  const n = parseInt(number, 10);
  if (Number.isNaN(n) || n <= 0 || n >= 36000 * 6) return null;
  const places: Array<[number, string]> = [
    [Math.floor(n / 36000) % 6, "szar'u"],
    [Math.floor(n / 3600) % 10, "szar2"],
    [Math.floor(n / 600) % 6, "gesz'u"],
    [Math.floor(n / 60) % 10, "gesz2"],
    [Math.floor(n / 10) % 6, "u"],
    [n % 10, "disz"],
  ];
  return places.filter(([count]) => count).map(([count, unit]) => mapNumber(data, `${count}(${unit})`) ?? "");
}

// --- One reading ----------------------------------------------------------------------------------------------

export type SignStatus = "ok" | "unknown" | "unencoded";

export interface SignLookup {
  /** The signs it can be, likeliest first; empty where none. */
  options: string[];
  status: SignStatus;
}

/** A sign name as Unicode's names are matched: upper case, × for times, & for over, š as SH, ḫ as H. */
const nameKey = (name: string) =>
  fromSubscript(name.normalize("NFC"))
    .toUpperCase()
    .replace(/[|]/g, "")
    .replace(/X(?=[A-Z])/g, "×")
    .replace(/Š/g, "SH")
    .replace(/Ḫ/g, "H")
    .replace(/Ĝ/g, "G")
    .replace(/Ṣ/g, "S")
    .replace(/Ṭ/g, "T");

const byName = new WeakMap<CuneifyData, Map<string, string>>();
function nameIndex(data: CuneifyData): Map<string, string> {
  let index = byName.get(data);
  if (!index) {
    index = new Map();
    for (const [sign, name] of Object.entries(data.names)) index.set(nameKey(name), sign);
    byName.set(data, index);
  }
  return index;
}

/** A sign by its name (KA×BAD, |A.IGI|, DUMU×MUNUS): Unicode's own sign, or its parts in order. */
export function signByName(data: CuneifyData, name: string): string | null {
  const index = nameIndex(data);
  const whole = index.get(nameKey(name));
  if (whole) return whole;
  const parts = name.replace(/^\||\|$/g, "").split(/[.+]/);
  if (parts.length > 1) {
    const signs = parts.map((part) => index.get(nameKey(part)) ?? lookup(data, part).options[0]);
    if (signs.every(Boolean)) return signs.join("");
  }
  return null;
}

/** A reading's signs: a number, an alias, the sign list's, a sign by its name. */
export function lookup(data: CuneifyData, reading: string): SignLookup {
  const number = mapNumber(data, reading) ?? digitsToCuneiform(data, reading)?.join("");
  if (number && CUNEIFORM.test(number)) return { options: [number], status: "ok" };
  for (const key of keysOf(reading)) {
    if (ALIASES[key]) return { options: [ALIASES[key]], status: "ok" };
    const options = data.readings[key];
    if (options?.length) return { options, status: "ok" };
  }
  // A logogram or a compound written by its sign's name (KA×BAD, KAxBAD).
  if (/[A-ZŠḪĜ×]/.test(reading) || /^\|.*\|$/.test(reading)) {
    const sign = signByName(data, reading);
    if (sign) return { options: [sign], status: "ok" };
  }
  if (keysOf(reading).some((key) => data.unencoded.includes(key)) || UNENCODED_NAMES.has(nameKey(reading).replace(/SH/g, "Š"))) return { options: [], status: "unencoded" };
  return { options: [], status: "unknown" };
}

// --- Transliteration to cuneiform ------------------------------------------------------------------------------

export interface ForwardSign {
  /** The reading as typed (ša₂, {d}, KA×BAD, 3(diš)), or "…" for a gap or a sign that can't be read. */
  reading: string;
  /** The signs it was read as (one, or a few for a compound or a number); "" where none. */
  sign: string;
  options: string[];
  status: SignStatus | "gap";
  /** Restored in a break ([…]). */
  lost: boolean;
  determinative: boolean;
}

export type ForwardLine = ForwardSign[][];

/**
 * A transliteration, line by line, word by word, sign by sign. Signs are joined by - or . (logograms, E₂.GAL),
 * determinatives in braces ({d}en-lil₂), a compound between bars (|A.IGI|) or by its name with × (KA×BAD), a
 * number with its unit (3(diš)) or bare, a reading with an unknown index by its sign (šeₓ(|A.IGI|)). Brackets mark
 * what's restored ([ ]); half brackets (⸢ ⸣), flags (# ? ! *) and < > (a sign the scribe left out) are set aside;
 * x and … are signs that can't be read and gaps.
 */
export function parseTransliteration(text: string): Array<Array<Array<{ reading: string; lost: boolean; determinative: boolean }>>> {
  return text.split(/\r?\n/).map((line) => {
    let lost = false;
    const words: Array<Array<{ reading: string; lost: boolean; determinative: boolean }>> = [];
    for (const raw of line
      .replace(/[⸢⸣˹˺⌈⌉#?!*<>]/g, "")
      .replace(/\.\.\.+/g, "…")
      .split(/\s+/)
      .filter(Boolean)) {
      const word: Array<{ reading: string; lost: boolean; determinative: boolean }> = [];
      let at = 0;
      let piece = "";
      const flush = (determinative = false) => {
        const reading = piece.trim();
        if (reading) word.push({ reading, lost, determinative });
        piece = "";
      };
      while (at < raw.length) {
        const char = raw[at];
        if (char === "[" || char === "]") {
          flush();
          lost = char === "[";
          at++;
        } else if (char === "{") {
          flush();
          const end = raw.indexOf("}", at);
          const inner = raw.slice(at + 1, end < 0 ? raw.length : end);
          for (const part of inner.split(/[.-]/)) if (part) word.push({ reading: part.replace(/^\+/, ""), lost, determinative: true });
          at = end < 0 ? raw.length : end + 1;
        } else if (char === "|") {
          flush();
          const end = raw.indexOf("|", at + 1);
          piece = raw.slice(at, end < 0 ? raw.length : end + 1);
          at = end < 0 ? raw.length : end + 1;
          flush();
        } else if (char === "(") {
          // A number's unit (3(diš)), or the sign of a reading with an unknown index (gilₓ(GIM)): kept with it.
          const end = raw.indexOf(")", at);
          piece += raw.slice(at, end < 0 ? raw.length : end + 1);
          at = end < 0 ? raw.length : end + 1;
        } else if (char === "-" || char === "." || char === "+" || char === ":") {
          flush();
          at++;
        } else if (char === "…") {
          flush();
          word.push({ reading: "…", lost: true, determinative: false });
          at++;
        } else {
          piece += char;
          at++;
        }
      }
      flush();
      if (word.length) words.push(word);
    }
    return words;
  });
}

export function toCuneiform(data: CuneifyData, text: string): ForwardLine[] {
  return parseTransliteration(text).map((words) =>
    words.map((word) =>
      word.map(({ reading, lost, determinative }): ForwardSign => {
        if (reading === "…" || /^x+$/i.test(reading)) return { reading: "…", sign: "", options: [], status: "gap", lost: true, determinative };
        // A reading with an unknown index, by its sign: šeₓ(|A.IGI|), gilₓ(GIM).
        const named = reading.match(/^(.+?ₓ|.+?x)\((.+)\)$/);
        if (named && !/^\d/.test(reading)) {
          const inner = lookup(data, named[2]);
          const sign = signByName(data, named[2]) ?? inner.options[0];
          if (sign) return { reading, sign, options: [sign], status: "ok", lost, determinative };
          // A sign the sign list has but Unicode doesn't (šeₓ(IGIxA)) says so.
          if (inner.status === "unencoded") return { reading, sign: "", options: [], status: "unencoded", lost, determinative };
        }
        const found = lookup(data, reading);
        return { reading, sign: found.options[0] ?? "", options: found.options, status: found.status, lost, determinative };
      })
    )
  );
}

/** The cuneiform of a converted text, words apart, lines apart. */
export const cuneiformText = (lines: ForwardLine[]) => lines.map((words) => words.map((word) => word.map((each) => each.sign || (each.status === "gap" ? "…" : "")).join("")).join(" ")).join("\n");

// --- Cuneiform to transliteration ------------------------------------------------------------------------------

export interface ReverseSign {
  sign: string;
  name: string;
  /**
   * Its readings, likeliest first, with how often texts read it so (0 where only the sign list knows it), and, read
   * by its neighbours, how likely each is in this word.
   */
  options: Array<{ reading: string; count: number; probability?: number; length?: number }>;
  /** The reading chosen: the likeliest, or what its position makes it (a determinative). */
  reading: string;
  /** How many signs the chosen reading covers, from this one, where it's more than one (gilgameš₂, dir = SI.A). */
  length?: number;
  /** Covered by the reading of a sign before it: its reading is that one's. */
  covered?: boolean;
  /** Why that reading: a rule's, or its neighbours'. */
  rule?: "determinative" | "number" | "context";
}

/** Signs that stand before or after a word as determinatives, and how they're written. */
const BEFORE: Record<string, { akk?: string; sux?: string }> = {
  "𒀭": { akk: "d", sux: "d" },
  "𒄑": { akk: "giš", sux: "ĝeš" },
  "𒇽": { akk: "lu₂", sux: "lu₂" },
  "𒌷": { akk: "uru", sux: "uru" },
  "𒆳": { akk: "kur", sux: "kur" },
  "𒊩": { akk: "f", sux: "munus" },
  "𒁹": { akk: "m" },
  "𒋢": { akk: "kuš", sux: "kuš" },
  "𒌆": { akk: "tug₂", sux: "tug₂" },
};
const AFTER: Record<string, { akk?: string; sux?: string }> = {
  "𒆠": { akk: "ki", sux: "ki" },
  "𒄷": { akk: "mušen", sux: "mušen" },
  "𒄩": { akk: "ku₆", sux: "ku₆" },
};

const CATALOGUE = /^(?:lak|mzl|kwu|abz|rsp|zatu|bau|elles|hzl|ogsl)\d/;
const inverted = new WeakMap<CuneifyData, Map<string, string[]>>();
/** Every reading the sign list gives a sign, for signs no text counts. */
function readingsOfSign(data: CuneifyData, sign: string): string[] {
  let index = inverted.get(data);
  if (!index) {
    index = new Map();
    for (const [reading, signs] of Object.entries(data.readings)) {
      // The list also files signs under their numbers in the sign catalogues (LAK 290, MZL 29, KWU) and under forms
      // between slashes (/dimer/), which aren't readings: typed, they still give the sign, but aren't offered as one.
      if (CATALOGUE.test(reading) || reading.includes("/")) continue;
      for (const each of signs) index.set(each, [...(index.get(each) ?? []), toSubscript(reading)]);
    }
    inverted.set(data, index);
  }
  return index.get(sign) ?? [];
}

/** A sign's name, from Unicode's: KA×BAD, AŠ₂, or its code point where Unicode names none. */
export const nameOf = (data: CuneifyData, sign: string) => [...sign].map((char) => data.names[char] ?? `U+${char.codePointAt(0)!.toString(16).toUpperCase()}`).join(".");

/**
 * A reading as it's offered, or null where it isn't one. A reading is in small letters, or all in capitals for a
 * logogram (DUMU.MEŠ), or a determinative in braces ({d}). The sign list and the editions also file signs under
 * their forms (MA@g, gunû; TA@v, a variant; TA~t), compounds by their parts (|A.BI|, |A+B|, ZI&ZI), and names
 * (Nibru): none of these is a reading. A number's unit is spelled small and in Unicode (1(U), 1/2(disz): 1(u), 1/2(diš)). A reading whose
 * index isn't known keeps its sign in brackets, as transliterations write it (sumunₓ(AB₂.TUG₂)).
 */
export function asReading(reading: string): string | null {
  if (/[@~|&%+]/.test(reading)) return null;
  const number = /^(\d+(?:\/\d+)?)\(([^()]+)\)$/.exec(reading);
  if (number) return `${number[1]}(${toSubscript(number[2].toLowerCase().replace(/sz/g, "š").replace(/[₀-₉]+$/, (d) => fromSubscript(d)))})`;
  const bare = reading.replace(/^\{(.*)\}$/, "$1").replace(/ₓ\(.*\)$/, "ₓ");
  if (/\p{Lu}/u.test(bare) && /\p{Ll}/u.test(bare)) return null;
  return reading;
}

/** A sign's readings in a language: its counts there, then the other language's, then the sign list's. */
export function readingsOf(data: CuneifyData, sign: string, lang: Lang): Array<{ reading: string; count: number }> {
  const seen = new Set<string>();
  const out: Array<{ reading: string; count: number }> = [];
  const add = (given: string, count: number) => {
    const reading = asReading(given);
    if (reading === null) return;
    if (seen.has(reading)) {
      out.find((each) => each.reading === reading)!.count += count;
      return;
    }
    seen.add(reading);
    out.push({ reading, count });
  };
  for (const [reading, count] of data[lang][sign] ?? []) add(reading, count);
  for (const [reading] of data[lang === "akk" ? "sux" : "akk"][sign] ?? []) add(reading, 0);
  for (const reading of readingsOfSign(data, sign)) add(reading, 0);
  return out.sort((a, b) => b.count - a.count);
}

const numberReadings = new WeakMap<CuneifyData, Map<string, string>>();
function numberOf(data: CuneifyData, sign: string): string | undefined {
  let index = numberReadings.get(data);
  if (!index) {
    index = new Map();
    for (const [unit, counts] of Object.entries(data.numbers))
      for (const [count, each] of Object.entries(counts)) if (!index.has(each)) index.set(each, `${count}(${unit.replace(/sz/g, "š").replace(/(\d)$/, (d) => SUBSCRIPTS[Number(d)])})`);
    numberReadings.set(data, index);
  }
  return index.get(sign);
}

/**
 * A sign's candidate readings and how often each is read so: the counts in `data` (Oracc's Akkadian, ETCSL's
 * Sumerian) and the model's from the editions, then the other language's and the sign list's at none. With
 * `counts: "model"` only the model's editions count for Sumerian, as when it's measured on lines kept from it
 * (ETCSL's counts in `data` include those lines).
 */
export function candidatesOf(data: CuneifyData, sign: string, lang: Lang, model?: ContextModel | null, counts: "data" | "model" = "data"): Candidate[] {
  const byKey = new Map<string, Candidate>();
  const add = (given: string, count: number) => {
    const reading = asReading(given);
    if (reading === null) return;
    const key = modelKey(reading);
    const found = byKey.get(key);
    if (found) found.count += count;
    else byKey.set(key, { reading, count });
  };
  if (counts === "data" || lang === "akk") for (const [reading, count] of data[lang][sign] ?? []) add(reading, count);
  for (const [reading, count] of Object.entries(model?.[lang].signs[sign] ?? {})) add(reading, count);
  for (const [reading] of data[lang === "akk" ? "sux" : "akk"][sign] ?? []) add(reading, 0);
  for (const reading of readingsOfSign(data, sign)) add(reading, 0);
  const all = [...byKey.values()].sort((a, b) => b.count - a.count);
  // The readings texts use, and a few more the sign list knows: enough to choose from, few enough to weigh quickly.
  return all.filter((each, at) => each.count > 0 || at < 20);
}

/**
 * Cuneiform, line by line and word by word (words apart by spaces), each sign with its readings. Number signs read
 * as numbers. With a context model, each word's signs are read together, by their neighbours (src/lib/cuneiform/
 * context.ts); without one, a determinative's sign at a word's start or end, in a word of more signs, reads as one
 * ({d}, {ki}), and the rest as they're likeliest alone.
 */
export function fromCuneiform(data: CuneifyData, text: string, lang: Lang, model?: ContextModel | null): ReverseSign[][][] {
  if (model) return fromCuneiformInContext(data, text, lang, model);
  return text.split(/\r?\n/).map((line) =>
    line
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => {
        const signs = [...word].filter((char) => /[\u{12000}-\u{1254F}]/u.test(char));
        return signs.map((sign, at): ReverseSign => {
          const options = readingsOf(data, sign, lang);
          const name = nameOf(data, sign);
          const number = /[\u{12400}-\u{1247F}]/u.test(sign) ? numberOf(data, sign) : undefined;
          if (number) return { sign, name, options: [{ reading: number, count: 0 }, ...options.filter((option) => option.reading !== number)], reading: number, rule: "number" };
          const before = at === 0 && signs.length > 1 ? BEFORE[sign]?.[lang] : undefined;
          const after = at === signs.length - 1 && signs.length > 1 ? AFTER[sign]?.[lang] : undefined;
          const determinative = before ?? after;
          if (determinative) {
            const braced = `{${determinative}}`;
            const counted = options.find((option) => option.reading === braced);
            return { sign, name, options: [counted ?? { reading: braced, count: 0 }, ...options.filter((option) => option.reading !== braced)], reading: braced, rule: "determinative" };
          }
          return { sign, name, options, reading: options[0]?.reading ?? name };
        });
      })
  );
}

/** The longest run of signs read as one that's looked for (gilgameš₂ is seven after its {d}). */
const LONGEST = 8;

const units = new WeakMap<CuneifyData, WeakMap<object, Set<string>>>();
/** Every run of two or more signs that something reads as one: the sign list, the counts, the model's editions. */
function multiSign(data: CuneifyData, model: ContextModel | null | undefined): Set<string> {
  const key = model ?? data;
  let byModel = units.get(data);
  if (!byModel) units.set(data, (byModel = new WeakMap()));
  let found = byModel.get(key);
  if (!found) {
    found = new Set<string>();
    const add = (signs: string) => {
      const length = [...signs].length;
      if (length > 1 && length <= LONGEST) found!.add(signs);
    };
    for (const signs of Object.values(data.readings)) for (const each of signs) add(each);
    for (const each of [...Object.keys(data.akk), ...Object.keys(data.sux)]) add(each);
    if (model) for (const lang of ["akk", "sux"] as const) for (const each of Object.keys(model[lang].signs)) add(each);
    byModel.set(key, found);
  }
  return found;
}

const totals = new WeakMap<object, Map<string, number>>();
/** All the readings of anything counted in a language, to weigh a sign's or a run's reading against. */
function totalOf(data: CuneifyData, lang: Lang, model: ContextModel | null | undefined, counts: "data" | "model"): number {
  const key = model ?? data;
  let byLang = totals.get(key);
  if (!byLang) totals.set(key, (byLang = new Map()));
  const name = `${lang}:${counts}`;
  if (!byLang.has(name)) {
    let total = 1;
    if (counts === "data" || lang === "akk") for (const readings of Object.values(data[lang])) for (const [, count] of readings) total += count;
    if (model) for (const readings of Object.values(model[lang].signs)) for (const count of Object.values(readings)) total += count;
    byLang.set(name, total);
  }
  return byLang.get(name)!;
}

const isNumberSign = (sign: string) => /[\u{12400}-\u{1247F}]/u.test(sign);

/**
 * A word's segments: at each sign, its own readings, and the readings of each run of signs from it that's read as
 * one; each weighed by how often texts read those signs so (log P(signs, reading)). A number sign is its number.
 */
export function segmentsOf(data: CuneifyData, signs: string[], lang: Lang, model: ContextModel, counts: "data" | "model" = "data"): Segment[][] {
  const total = totalOf(data, lang, model, counts);
  const runs = multiSign(data, model);
  const weigh = (start: number, length: number, options: Candidate[]): Segment[] => options.map((option) => ({ start, length, reading: option.reading, count: option.count, weight: Math.log((option.count + 0.5) / total) }));
  return signs.map((sign, start) => {
    const number = isNumberSign(sign) ? numberOf(data, sign) : undefined;
    if (number) return [{ start, length: 1, reading: number, count: 1, weight: 0 }];
    const own = candidatesOf(data, sign, lang, model, counts);
    const segments = weigh(start, 1, own.length ? own : [{ reading: nameOf(data, sign), count: 0 }]);
    for (let length = 2; length <= LONGEST && start + length <= signs.length; length++) {
      const run = signs.slice(start, start + length);
      if (run.some(isNumberSign)) break;
      const joined = run.join("");
      if (!runs.has(joined)) continue;
      // A run's readings are the ones something counts or lists for it; the sign list's alone, a few.
      const options = candidatesOf(data, joined, lang, model, counts).filter((option, at) => option.count > 0 || at < 3);
      segments.push(...weigh(start, length, options));
    }
    return segments;
  });
}

function fromCuneiformInContext(data: CuneifyData, text: string, lang: Lang, model: ContextModel): ReverseSign[][][] {
  return text.split(/\r?\n/).map((line) =>
    line
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => {
        const signs = [...word].filter((char) => /[\u{12000}-\u{1254F}]/u.test(char));
        const byStart = segmentsOf(data, signs, lang, model);
        const { best, probability } = readSegments(model, lang, signs.length, byStart);
        const chosen = new Map(best.map((segment) => [segment.start, segment]));
        const covered = new Set(best.flatMap((segment) => Array.from({ length: segment.length - 1 }, (_, k) => segment.start + 1 + k)));
        return signs.map((sign, at): ReverseSign => {
          const name = nameOf(data, sign);
          const options = byStart[at]
            .map((segment) => ({ reading: segment.reading, count: segment.count, probability: probability.get(segment) ?? 0, ...(segment.length > 1 ? { length: segment.length } : {}) }))
            .sort((a, b) => b.probability - a.probability);
          const segment = chosen.get(at);
          const rule = isNumberSign(sign) && byStart[at].length === 1 && /^\d/.test(byStart[at][0].reading) ? "number" : "context";
          if (covered.has(at)) return { sign, name, options, reading: "", covered: true, rule };
          return { sign, name, options, reading: segment?.reading ?? options[0]?.reading ?? name, ...(segment && segment.length > 1 ? { length: segment.length } : {}), rule };
        });
      })
  );
}

/**
 * A word's readings as transliteration: signs joined by hyphens, determinatives in braces against their word, and
 * logograms (in capitals) one after another joined by full stops ({d}EN.LIL₂, DUMU.MEŠ-šu).
 */
export function wordText(readings: string[]): string {
  const logogram = (reading: string) => /\p{Lu}/u.test(reading) && !/\p{Ll}/u.test(reading.replace(/ₓ\(.*\)$/, ""));
  let out = "";
  readings.forEach((reading, at) => {
    const braced = /^\{.*\}$/.test(reading);
    const previousBraced = at > 0 && /^\{.*\}$/.test(readings[at - 1]);
    if (at === 0 || braced || previousBraced) out += reading;
    else out += `${logogram(reading) && logogram(readings[at - 1]) ? "." : "-"}${reading}`;
  });
  return out;
}
