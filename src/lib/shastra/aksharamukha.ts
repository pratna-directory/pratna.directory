/**
 * Aksharamukha's transliteration between Tamil, Gurmukhi and Bengali scripts, and from them to ISO 15919, ported
 * from its Python package (github.com/virtualvinodh/aksharamukha-python, main: transliterate.py's convert,
 * Convert.py's convertScript, the fixes in ConvertFix.py, PreProcess.py's normalize and PostProcess.py's defaults),
 * step for step and with its own maps (aksharamukha-maps.ts), as its process(src, tgt, txt) does with its defaults
 * (nativize on, no pre- or post-options). Only the steps these scripts reach are here; Vedic accents, which these
 * texts don't have, are left out, and so are the rare letters its FallBack module adds (half u, and the like).
 *
 * The method: the source's letters are replaced by the target's at the same place in the shared lists, longest
 * first; before that, the source's own conventions are undone (Gurmukhi's tippi and addak, Tamil's full stop for a
 * danda), and after it the target's are applied (Bengali's khanda ta, য় after a vowel, ব for va, a nasal for an
 * anusvara before a stop; Gurmukhi's tippi and addak; Tamil's ன). For roman letters, each consonant carries a
 * schwa that a vowel sign or virama after it takes away, and that becomes a where nothing does.
 */
import { MAPS, TAMIL_DENTAL_NA } from "./aksharamukha-maps.ts";

export type AksharamukhaScript = "Tamil" | "Gurmukhi" | "Bengali" | "Tibetan" | "ISO";
type Indic = Exclude<AksharamukhaScript, "ISO">;

// GeneralMap.py's groups of lists.
const VOWELS = ["VowelMap", "SouthVowelMap", "ModernVowelMap", "SinhalaVowelMap"];
const VOWEL_SIGNS_NV = ["VowelSignMap", "SouthVowelSignMap", "ModernVowelSignMap", "SinhalaVowelSignMap"];
const VOWEL_SIGNS = ["ViramaMap", ...VOWEL_SIGNS_NV];
const COMBINING_SIGNS = ["AyogavahaMap", "NuktaMap"];
const CONSONANTS = ["ConsonantMap", "SouthConsonantMap", "NuktaConsonantMap", "SinhalaConsonantMap"];
const CHARACTERS = [...VOWELS, ...VOWEL_SIGNS, ...COMBINING_SIGNS, ...CONSONANTS];
const SCRIPT_ALL: Array<[string, string[]]> = [
  ["Aytham", ["Aytham"]],
  ["Signs", ["SignMap"]],
  ["CombiningSigns", COMBINING_SIGNS],
  ["VowelSigns", VOWEL_SIGNS],
  ["Vowels", VOWELS],
  ["Consonants", CONSONANTS],
  ["Numerals", ["NumeralMap"]],
];
const DIACRITICS = ["ʽ", "·", "¹", "²", "³", "⁴", "₁", "₂", "₃", "₄"];
const DIACRITICS_REMOVABLE = ["ʼ", "ˇ", "ˆ", "˘", "·"];
const DIACRITICS_REMOVABLE_TAMIL = ["ˇ", "ˆ", "˘", "·"];
const VEDIC = "(᳚|॑|॒)?";
const GEMINATION = "ੱ";
const SCHWA = "";
const DEP_V = "ṿ";

const list = (script: AksharamukhaScript, name: string) => MAPS[script][name] ?? [];
const crunch = (names: string[], script: AksharamukhaScript) => names.flatMap((name) => list(script, name));
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const any = (items: string[]) => items.map(escape).join("|");
const replaceAll = (text: string, from: string, to: string) => (from ? text.split(from).join(to) : text);

/** PreProcess.normalize, for these scripts: precomposed nukta letters, Tamil's alternative spellings, vowel signs in one piece, Tibetan's precomposed vowels in pieces. */
function normalize(text: string): string {
  const pairs: Array<[string, string]> = [
    ["ਲ਼", "ਲ਼"], ["ਸ਼", "ਸ਼"], ["ਖ਼", "ਖ਼"], ["ਗ਼", "ਗ਼"], ["ਜ਼", "ਜ਼"], ["ਫ਼", "ਫ਼"],
    ["ড়", "ড়"], ["ঢ়", "ঢ়"], ["য়", "য়"],
    ["ஸ்ரீ", "ஶ்ரீ"], ["க்‌ஷ", "க்ஷ"], ["ர‌ி", "ரி"], ["ர‌ீ", "ரீ"],
    ["¹", ""], ["₁", ""], ["₂", "²"], ["₃", "³"], ["₄", "⁴"],
    ["।।", "॥"],
    ["ো", "ো"], ["াে", "ো"], ["ৌ", "ৌ"], ["ৗে", "ৌ"],
    ["ொ", "ொ"], ["ாெ", "ொ"], ["ோ", "ோ"], ["ாே", "ோ"], ["ௌ", "ௌ"], ["ௗெ", "ௌ"],
    // Tibetan's precomposed vowels and kṣa in pieces, and its chandrabindu with nada as the plain one.
    ["\u{F76}", "\u{FB2}\u{F80}"], ["\u{F77}", "\u{FB2}\u{F71}\u{F80}"], ["\u{F78}", "\u{FB3}\u{F80}"], ["\u{F79}", "\u{FB3}\u{F71}\u{F80}"],
    ["\u{F73}", "\u{F71}\u{F72}"], ["\u{F75}", "\u{F71}\u{F74}"], ["\u{F69}", "\u{F40}\u{FB5}"], ["\u{FB9}", "\u{F90}\u{FB5}"],
    ["\u{F82}", "\u{F83}"],
  ];
  return pairs.reduce((out, [from, to]) => replaceAll(out, from, to), text);
}

/** ConvertFix.ShiftDiacritics: Tamil's superscript numbers go before a vowel sign, or back after it. */
function shiftDiacritics(text: string, script: AksharamukhaScript, reverse: boolean): string {
  const signs = any(crunch(VOWEL_SIGNS, script));
  const diacritics = any(DIACRITICS);
  let out = text;
  if (!reverse) {
    out = out.replace(new RegExp(`(${diacritics})(${signs})`, "g"), "$2$1");
    if (script === "Tamil") out = replaceAll(out, "³்", "்³");
  } else {
    if (script === "Tamil") out = replaceAll(out, "்³", "³்");
    out = out.replace(new RegExp(`(${signs})(${diacritics})`, "g"), "$2$1");
  }
  return out;
}

/** ConvertFix.CorrectRuLu: ru', rū', lu', lū' for the vocalic vowels a script lacks. */
function correctRuLu(text: string, script: Indic, reverse: boolean): string {
  const ra = list(script, "ConsonantMap")[26];
  const la = list(script, "ConsonantMap")[27];
  const uu = crunch(VOWEL_SIGNS, script).slice(4, 6);
  const marked = [...uu.map((u) => `${ra}${u}ʼ`), ...uu.map((u) => `${la}${u}ʼ`)];
  const vowels = crunch(VOWELS, script).slice(6, 10);
  return marked.reduce((out, form, at) => (reverse ? replaceAll(out, vowels[at], form) : replaceAll(out, form, vowels[at])), text);
}

/** PostProcess.RetainDandasIndic: full stops for dandas, or back. */
function retainDandas(text: string, script: Indic, reverse: boolean): string {
  const [single, double] = list(script, "SignMap").slice(1, 3);
  return reverse ? replaceAll(replaceAll(text, single, "."), double, "..") : replaceAll(replaceAll(text, "..", double), ".", single);
}

/** PostProcess.RetainIndicNumerals: the script's numerals for 0–9, or back. */
function retainNumerals(text: string, script: Indic, reverse: boolean): string {
  const native = list(script, "NumeralMap");
  const arabic = list("ISO", "NumeralMap");
  return native.reduce((out, digit, at) => (reverse ? replaceAll(out, digit, arabic[at]) : out.replace(new RegExp(`(?<!h)${arabic[at]}`, "g"), digit)), text);
}

const geminationLists = (script: Indic) => {
  const consonants = list(script, "ConsonantMap");
  const unaspirated = [...[0, 2, 5, 7, 10, 12, 15, 17, 20, 22, 4, 9, 14, 19, 24, 25, 26, 27, 28, 29, 30, 31, 32].map((at) => consonants[at]), ...list(script, "SouthConsonantMap"), ...list(script, "NuktaConsonantMap")];
  const aspirated = [1, 3, 6, 8, 11, 13, 16, 18, 21, 23].map((at) => consonants[at]);
  return { unaspirated, aspirated, virama: crunch(VOWEL_SIGNS, script)[0] };
};

/** PostProcess.InsertGeminationSign: a doubled consonant as Gurmukhi's addak (ਕ੍ਕ ੱਕ, ਤ੍ਥ ੱਥ). */
function insertGemination(text: string, script: Indic): string {
  const { unaspirated, aspirated, virama } = geminationLists(script);
  let out = text.replace(new RegExp(`(${any(unaspirated)})(${escape(virama)})\\1`, "g"), `${GEMINATION}$1`);
  aspirated.forEach((letter, at) => {
    out = out.replace(new RegExp(`(${escape(unaspirated[at])})(${escape(virama)})(${escape(letter)})`, "g"), `${GEMINATION}$3`);
  });
  return out;
}

/** PostProcess.ReverseGeminationSign: Gurmukhi's addak as the consonant doubled (ੱਥ ਤ੍ਥ). */
function reverseGemination(text: string, script: Indic): string {
  const { unaspirated, aspirated, virama } = geminationLists(script);
  let out = script === "Gurmukhi" ? replaceAll(text, "ੱਸ਼਼", "ਸ਼਼੍ਸ਼਼") : text;
  out = out.replace(new RegExp(`(${GEMINATION})(${any(unaspirated)})`, "g"), `$2${virama}$2`);
  aspirated.forEach((letter, at) => {
    out = out.replace(new RegExp(`(${GEMINATION})(${escape(letter)})`, "g"), `${unaspirated[at]}${virama}$2`);
  });
  return out;
}

/**
 * ConvertFix.FixTibetan, reverse (Tibetan as the source; it isn't ported as a target): aspirates in one piece; a
 * subjoined letter as a virama and the letter (ྐ ྄ཀ), the reduced ya, ra, wa as the full ones; the tsheg as a
 * space; and, as swapNative has it, Tibetan's own letters as the Indic ones its map has (ཅ ཆ ཇ as ཙ ཚ ཛ, ཞ as
 * ཛྷ with a nukta, འ as ཨ).
 */
function fixTibetanSource(text: string): string {
  const virama = "\u{F84}";
  const pairs: Array<[string, string]> = [
    ["\u{F42}\u{FB7}", "\u{F43}"], ["\u{F4C}\u{FB7}", "\u{F4D}"], ["\u{F51}\u{FB7}", "\u{F52}"], ["\u{F56}\u{FB7}", "\u{F57}"], ["\u{F5B}\u{FB7}", "\u{F5C}"],
    ["\u{F92}\u{FB7}", "\u{F93}"], ["\u{F9C}\u{FB7}", "\u{F9D}"], ["\u{FA1}\u{FB7}", "\u{FA2}"], ["\u{FA6}\u{FB7}", "\u{FA7}"], ["\u{FAB}\u{FB7}", "\u{FAC}"],
    ["\u{F5D}\u{FBA}", "\u{F5D}\u{FAD}"], ["\u{F61}\u{FBB}", "\u{F61}\u{FB1}"], ["\u{F6A}\u{FBB}", "\u{F62}\u{FB1}"], ["\u{F6A}\u{FBA}", "\u{F62}\u{FAD}"], ["\u{FBA}\u{FBA}", "\u{FBA}\u{FAD}"],
  ];
  let out = pairs.reduce((done, [from, to]) => replaceAll(done, from, to), text);
  for (let code = 0xf40; code < 0xf68; code++) out = replaceAll(out, String.fromCodePoint(code + 0x50), virama + String.fromCodePoint(code));
  const vocalic: Array<[string, string]> = [
    [`${virama}\u{F62}\u{F80}`, "\u{FB2}\u{F80}"], [`${virama}\u{F62}\u{F71}\u{F80}`, "\u{FB2}\u{F71}\u{F80}"],
    [`${virama}\u{F63}\u{F80}`, "\u{FB3}\u{F80}"], [`${virama}\u{F63}\u{F71}\u{F80}`, "\u{FB3}\u{F71}\u{F80}"],
  ];
  out = vocalic.reduce((done, [from, to]) => replaceAll(done, from, to), out);
  for (const [from, to] of [["་", " "], ["༔", "།"], ["༈", "།"], ["༺", "("], ["༻", ")"], ["༼", "{"], ["༽", "}"]]) out = replaceAll(out, from, to);
  out = out.replace(/([ྈྉ])\u{F84}/gu, "$1");
  // Escaped, as the letters look alike: ཇྷ ཛྷ, ཇ ཛ, ཅ ཙ, ཆ ཚ, ཞ ཛྷ༹ (dzha in one piece, with a nukta), འ ཨ.
  const native: Array<[string, string]> = [
    ["\u{F47}\u{FB7}", "\u{F5C}"], ["\u{F47}", "\u{F5B}"], ["\u{F45}", "\u{F59}"], ["\u{F46}", "\u{F5A}"], ["\u{F5E}", "\u{F5C}\u{F39}"], ["\u{F60}", "\u{F68}"],
  ];
  for (const [from, to] of native) out = replaceAll(out, from, to);
  return out;
}

/** ConvertFix.FixTamil, FixGurmukhi, FixBengali, FixTibetan: undoing the source's conventions (reverse), or applying the target's. */
function fixScript(text: string, script: Indic, reverse: boolean): string {
  let out = text;
  if (script === "Tibetan") {
    if (!reverse) throw new Error("Aksharamukha's Tibetan is ported as a source only");
    return fixTibetanSource(out);
  }
  if (script === "Tamil") {
    out = correctRuLu(out, script, reverse);
    const ava = list(script, "SignMap")[0];
    const avaLong = "(ஆ)";
    if (!reverse) {
      out = replaceAll(out, ava + ava, avaLong);
      out = retainDandas(out, script, true);
      out = retainNumerals(out, script, true);
    } else {
      out = retainDandas(out, script, false);
      out = retainNumerals(out, script, false);
      out = replaceAll(out, avaLong, ava + ava);
      out = replaceAll(out, "ஷ²", "ஶ");
      out = replaceAll(out, "\u{11303}", "꞉");
    }
  } else if (script === "Gurmukhi") {
    out = correctRuLu(out, script, reverse);
    const ava = list(script, "SignMap")[0];
    const avaLong = "(ਆ)";
    if (!reverse) {
      out = replaceAll(out, ava + ava, avaLong);
      out = insertGemination(out, script);
      out = retainNumerals(out, script, true);
    } else {
      out = retainNumerals(out, script, false);
      out = replaceAll(out, avaLong, ava + ava);
      out = reverseGemination(out, script);
      out = replaceAll(out, "ੰਨ", "ਨ੍ਨ");
      out = replaceAll(out, "ੰਮ", "ਮ੍ਮ");
      // Tippi as bindi; yakash as virama and ya.
      out = replaceAll(out, "ੰ", "ਂ");
      out = replaceAll(out, "ੵ", "੍ਯ");
    }
  } else {
    if (!reverse) {
      out = out.replace(/(?<![রবম])্ব/g, "্‌ব");
      // A subjoined ba is read va in Bengali: স্ভ়ারা as স্বারা.
      out = out.replace(/(?<![রবমভ়])(্ভ়)/g, "্ব");
    }
    out = khandaTa(out, reverse);
  }
  return out;
}

/** PostProcess.KhandaTa: ta with a virama, before nothing it joins, as ৎ; or back. */
function khandaTa(text: string, reverse: boolean): string {
  if (reverse) return replaceAll(text, "ৎ", "ত্");
  const consonants = list("Bengali", "ConsonantMap");
  const joins = any([...[15, 16, 19, 27, 24, 25, 26, 28].map((at) => consonants[at]), "ব", "ৰ", "য়"]);
  return replaceAll(text.replace(new RegExp(`(?<!্)(ত)(্)(?!${joins})`, "g"), "ৎ"), "ৎˍ", "ৎ");
}

/** The pairs of source and target, Convert.convertScript's charPairs: by group, each sorted down, then longest first. */
function pairs(source: AksharamukhaScript, target: AksharamukhaScript, roman: boolean): Array<[string, string]> {
  const all: Array<[string, string]> = [];
  for (const [group, names] of SCRIPT_ALL) {
    const from = crunch(names, source);
    let to = crunch(names, target);
    if (roman && group === "Consonants") to = to.map((letter) => letter + SCHWA);
    if (roman && group === "Vowels") to = to.map((letter) => DEP_V + letter);
    const zipped = from.slice(0, Math.min(from.length, to.length)).map((letter, at): [string, string] => [letter, to[at]]);
    // Python sorts the tuples in reverse: by the source, then the target, by code point.
    zipped.sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0) : a[0] < b[0] ? 1 : -1));
    all.push(...zipped);
  }
  // Longest first, the order otherwise kept (Python's sort is stable).
  const length = (text: string) => [...text].length;
  return all.map((pair, at) => ({ pair, at })).sort((a, b) => length(b.pair[0]) - length(a.pair[0]) || a.at - b.at).map(({ pair }) => pair);
}

/** ConvertFix.FixRomanOutput for ISO: the schwa away before a vowel sign or virama, a elsewhere; a_i for a vowel apart. */
function fixRomanOutput(text: string): string {
  const signs = any(crunch(VOWEL_SIGNS, "ISO"));
  const vowels = any(crunch(VOWELS, "ISO"));
  const virama = list("ISO", "ViramaMap")[0];
  const nukta = list("ISO", "NuktaMap")[0];
  const a = list("ISO", "VowelMap")[0];
  const iu = any([list("ISO", "VowelMap")[2], list("ISO", "VowelMap")[4]]);
  const consonants = list("ISO", "ConsonantMap");
  const h = consonants[32];
  const unaspirated = any([0, 2, 5, 7, 10, 12, 15, 17, 20, 22].map((at) => consonants[at]));
  let out = replaceAll(text, `u${virama}`, `${virama}ŭ`);
  out = out.replace(new RegExp(`(?<=${SCHWA}${DEP_V})(${iu})`, "g"), "_$1");
  out = out.replace(new RegExp(`(?<=${DEP_V}${a}${DEP_V})(${iu})`, "g"), "_$1");
  out = out.replace(new RegExp(`(${unaspirated})(${SCHWA}${escape(virama)})(${escape(h)})`, "g"), "$1_$3");
  out = out.replace(new RegExp(`(${SCHWA})(${escape(virama)})(?=${vowels})`, "g"), "_$2");
  out = out.replace(new RegExp(`(${SCHWA})(${escape(nukta)})`, "g"), "$2$1");
  out = out.replace(new RegExp(`(${SCHWA})(?=${signs})`, "g"), "");
  out = replaceAll(out, SCHWA, a);
  out = replaceAll(out, DEP_V, "");
  return replaceAll(out, virama, "");
}

/** PostProcess.AnusvaraToNasal: an anusvara before a stop as that stop's nasal and a virama (ংক ঙ্ক). */
function anusvaraToNasal(text: string, script: Indic): string {
  const nukta = list(script, "NuktaMap")[0];
  const consonants = crunch(CONSONANTS, script);
  const plain = list(script, "ConsonantMap");
  const virama = crunch(VOWEL_SIGNS, script)[0];
  const anusvara = crunch(COMBINING_SIGNS, script)[1];
  let out = text;
  [4, 9, 14, 19, 24].forEach((nasal, row) => {
    const stops = any(plain.slice(row * 5, row * 5 + 4));
    out = out.replace(new RegExp(`(${escape(anusvara)})${VEDIC}(${stops})(?!${escape(nukta)})`, "g"), `${consonants[nasal]}${virama}$2$3`);
    if (script === "Tamil") out = out.replace(new RegExp(`(ம்)${VEDIC}(ʼ)(${stops})`, "g"), `${consonants[nasal]}${virama}$2$4`);
  });
  return out;
}

/** PostProcess.YaToYYa: য after a letter as য়, but not after a virama. */
function yaToYya(text: string): string {
  const yya = list("Bengali", "NuktaConsonantMap")[7];
  const ya = list("Bengali", "ConsonantMap")[25];
  const virama = crunch(VOWEL_SIGNS, "Bengali")[0];
  const letters = any([...crunch(CHARACTERS, "Bengali"), list("Bengali", "SignMap")[0], "ৰ"]);
  const out = text.replace(new RegExp(`(${letters})${VEDIC}${escape(ya)}`, "g"), `$1$2${yya}`);
  return replaceAll(out, virama + yya, virama + ya);
}

/** PostProcess.TamilNaToNNa: ந after a letter as ன, but not before த; ஶ்ரீந stays. */
function tamilNaToNna(text: string): string {
  const na = list("Tamil", "ConsonantMap")[19];
  const nna = list("Tamil", "SouthConsonantMap")[3];
  const virama = list("Tamil", "ViramaMap")[0];
  const ta = list("Tamil", "ConsonantMap")[15];
  const letters = any([...crunch([...VOWELS, ...VOWEL_SIGNS, ...CONSONANTS], "Tamil"), list("Tamil", "SignMap")[0]]);
  let out = text;
  for (const before of [letters, letters, "²|³|⁴", "²|³|⁴"]) out = out.replace(new RegExp(`(${before})${VEDIC}(${na})(?!${virama}${ta})`, "g"), `$1$2${nna}`);
  return out.replace(new RegExp(`(?<=ஶ்ரீ)(ன)(?!${virama})`, "g"), "ந");
}

/** PostProcess.TamilpredictDentaNa: the Sanskrit words that begin with a dental na in Tamil (நம, நாராயண…). */
function tamilPredictDentalNa(text: string): string {
  const virama = list("Tamil", "ViramaMap")[0];
  const tamil = "²³⁴ஃஅஆஇஈஉஊஎஏஐஒஓஔகஙசஜஞடணதநனபமயரறலளழவஷஸஹாிீுூெேைொோௌ்ௗ";
  let out = text;
  for (const wordNna of TAMIL_DENTAL_NA) {
    const wordNa = wordNna.replace(/^ன/, "ந");
    const last = wordNna.at(-1)!;
    if ("²³⁴".includes(last)) {
      for (const sign of crunch(VOWEL_SIGNS, "Tamil")) out = replaceAll(out, wordNna.slice(0, -1) + sign + last, wordNa.slice(0, -1) + sign + last);
    }
    out = replaceAll(out, wordNna, wordNa);
    for (const word of ["னாம", "னர"]) {
      const dental = word.replace(/^ன/, "ந");
      out = out.replace(new RegExp(`([${tamil}])(${dental}${virama})`, "g"), `$1${word}${virama}`);
    }
    out = replaceAll(out, "ன்ந", "ந்ந");
    out = replaceAll(out, "னாம்ன", "நாம்ன");
  }
  return out;
}

/** PostOptions.ApplyScriptDefaults, for these targets. */
function scriptDefaults(text: string, target: AksharamukhaScript): string {
  let out = text;
  if (target === "Bengali") {
    out = anusvaraToNasal(out, "Bengali");
    out = replaceAll(out, crunch(CONSONANTS, "Bengali")[28], crunch(CONSONANTS, "Bengali")[22]);
    out = yaToYya(out);
    // BengaliConjunctVB: kva and kba written alike.
    out = replaceAll(replaceAll(replaceAll(out, "্‌ব", "্ব"), "ৎব", "ত্ব"), "ৎ‌ব", "ত্ব");
  } else if (target === "Tamil") {
    out = tamilNaToNna(out);
    out = anusvaraToNasal(out, "Tamil");
    out = tamilPredictDentalNa(out);
  } else if (target === "Gurmukhi") {
    out = replaceAll(out, "ਁ", "ਂ");
    // GurmukhiTippiBindu: the bindi as tippi after a consonant, a short vowel, or ū at a word's end.
    const bindi = list("Gurmukhi", "AyogavahaMap")[1];
    const tippi = "ੰ";
    const vowels = list("Gurmukhi", "VowelMap");
    const signs = list("Gurmukhi", "VowelSignMap");
    const takesTippi = any([...crunch(CONSONANTS, "Gurmukhi"), vowels[0], vowels[2], vowels[4], signs[1], signs[3], signs[4]]);
    const letters = any([...crunch(CONSONANTS, "Gurmukhi"), ...crunch(VOWELS, "Gurmukhi")]);
    out = out.replace(new RegExp(`(${escape(signs[4])})${escape(bindi)}(?!${letters})`, "g"), `$1${tippi}`);
    out = out.replace(new RegExp(`(${takesTippi})(${escape(bindi)})`, "g"), `$1${tippi}`);
    // GurmukhiTippiGemination: addak before m and n as tippi.
    out = replaceAll(replaceAll(out, `ੱ${list("Gurmukhi", "ConsonantMap")[24]}`, `${tippi}${list("Gurmukhi", "ConsonantMap")[24]}`), `ੱ${list("Gurmukhi", "ConsonantMap")[19]}`, `${tippi}${list("Gurmukhi", "ConsonantMap")[19]}`);
  }
  return out;
}

/**
 * Text in one of these scripts in another, as Aksharamukha's process(source, target, text) gives it. Tamil, Gurmukhi
 * and Bengali convert among themselves, and from any of them to ISO 15919; Tibetan converts to them (letter by letter,
 * as Aksharamukha reads Tibetan script: as Indic, every letter written, prefixes and suffixes too).
 */
export function aksharamukha(text: string, source: Indic, target: Exclude<AksharamukhaScript, "Tibetan">): string {
  let out = normalize(text);
  // Convert.convertScript, Indic to Indic or to roman.
  out = replaceAll(replaceAll(out, "‍", ""), "‌", "");
  out = shiftDiacritics(out, source, true);
  out = fixScript(out, source, true);
  // Om: a single sign (ௐ, ੴ) anywhere; one of more letters (Bengali's ওঁ) only standing alone, between spaces or
  // punctuation, as it would otherwise be read inside words.
  const [om, targetOm] = [list(source, "OmMap")[0], list(target, "OmMap")[0]];
  if ([...om].length === 1 || target === "ISO") out = replaceAll(out, om, targetOm);
  else {
    const edge = "[\\s!-/:-@[-`{-~।॥]";
    out = out.replace(new RegExp(`(^|${edge})${escape(om)}(?=${edge}|$)`, "g"), `$1${targetOm}`);
  }
  for (const [from, to] of pairs(source, target, target === "ISO")) out = replaceAll(out, from, to);
  if (target === "ISO") {
    out = fixRomanOutput(out);
    // PostFixRomanOutput for ISO.
    out = replaceAll(out, "ʽ", "");
    for (const [from, to] of [["uʼ", "ü"], ["ūʼ", "ǖ"], ["aʼ", "ö"], ["āʼ", "ȫ"], ["a_i", "a:i"], ["a_u", "a:u"]]) out = replaceAll(out, from, to);
  } else {
    // ConvertFix.FixIndicOutput.
    const virama = list(target, "ViramaMap")[0];
    out = replaceAll(out, `${virama}_`, virama);
    out = fixScript(out, target, false);
    out = replaceAll(out, "ʽ", "");
    out = shiftDiacritics(out, target, false);
  }
  // Nativised: the target's defaults, then the marks that only kept letters apart.
  out = scriptDefaults(out, target);
  for (const mark of target === "Tamil" ? DIACRITICS_REMOVABLE_TAMIL : DIACRITICS_REMOVABLE) out = replaceAll(out, mark, "");
  // PostProcess.defaultPost.
  out = replaceAll(out, "͏", "");
  out = target === "ISO" ? replaceAll(replaceAll(out, "│", "|"), "┃", "||") : replaceAll(replaceAll(out, "│", "।"), "┃", "॥");
  return replaceAll(out, "●", ".");
}
