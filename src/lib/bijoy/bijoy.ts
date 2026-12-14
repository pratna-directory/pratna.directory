/**
 * Bijoy (SutonnyMJ, ChandrabatiMJ and the other ANSI "MJ" fonts) to Unicode Bengali, and back. Bijoy stores the
 * glyphs as they're drawn, in Latin-1 slots: a pre-base kar (ি ে ৈ) before its consonant, a reph (র্) after its
 * cluster, conjuncts as single glyphs. Unicode stores the letters in the order they're said. So each direction maps
 * glyphs to letters and reorders.
 *
 * From the MJcdi engine on syzarn.github.io (js/text-engine.js), itself after bijoy_converter.py, with the fixes its
 * stress tests found: a candrabindu no longer jumps into the next syllable, ো and ৌ are always composed (also across a
 * reph or candrabindu), pre-base kars move only around real consonants, য-ফলা after র takes a ZWJ (Unicode's র\u200D্য),
 * and lone half and subscript glyphs and text that copying from a PDF damaged are handled.
 */

/** Read before the glyph table: glyphs a PDF's ToUnicode map or WinAnsi shifted, and ones NFKC broke apart. */
const PRE: Record<string, string> = {
  "\u2024": "Š", "\u2025": "‹", "\u2027": "‘", "\u2028": "’", "\u2023": "‰", "–": "y",
  " \u0308": "¨", "\u0308": "¨", " \u0304": "¯", "\u0304": "¯", " \u0327": "¸", "\u0327": "¸",
  "μ": "µ",
};

/** Stands for Bijoy's reph glyph until it's moved: a র্ typed as র and হসন্ত isn't a reph. */
const REPH = "\uE000";

/** Bijoy's glyphs, matched longest first in one pass, so nothing is read twice. */
const TO_UNICODE: Record<string, string> = {
  "i¨": "র\u200D্য", "ª¨": "্র্য", "¤cÖ": "ম্প্র", "²": "ক্ষ্ম", "°": "ক্ক", "±": "ক্ট",
  "³": "ক্ত", "K¡": "ক্ব", "¯Œ": "স্ক্র", "µ": "ক্র", "K¬": "ক্ল", "¶": "ক্ষ",
  "ÿ": "ক্ষ", "·": "ক্স", "¸": "গু", "¹": "গ্গ", "»": "গ্ধ", "Mœ": "গ্ন",
  "M¥": "গ্ম", "M\u00AD": "গ্ল", "Mø": "গ্ল", "¼": "ঙ্ক", "•¶": "ঙ্ক্ষ", "•ÿ": "ঙ্ক্ষ",
  "•L": "ঙ্খ", "½": "ঙ্গ", "•N": "ঙ্ঘ", "•": "ৈ", "”Q¡": "চ্ছ্ব", "”Q¦": "চ্ছ্ব",
  "”P": "চ্চ", "”Q": "চ্ছ", "”T": "চ্ঞ", "ñ": "শ্ছ", "¾¡": "জ্জ্ব", "¾": "জ্জ",
  "À": "জ্ঝ", "Á": "জ্ঞ", "R¡": "জ্ব", "Â": "ঞ্চ", "Ã": "ঞ্ছ", "Ä": "ঞ্জ",
  "Å": "ঞ্ঝ", "Æ": "ট্ট", "U¡": "ট্ব", "U¥": "ট্ম", "Ç": "ড্ড", "È": "ণ্ট",
  "É": "ণ্ঠ", "Ý": "ন্স", "Ê": "ণ্ড", "Ð": "ণ্ড", "š‘": "ন্তু", "Y^": "ণ্ব",
  "Yœ": "ণ্ণ", "Ë¡": "ত্ত্ব", "Ë": "ত্ত", "Ì": "ত্থ", "Z¥": "ত্ম", "š—¡": "ন্ত্ব",
  "šÍ¡": "ন্ত্ব", "šÍ¦": "ন্ত্ব", "š§": "ন্ম", "Z¡": "ত্ব", "Î": "ত্র", "_¡": "থ্ব",
  "›Ø": "ন্দ্ব", "˜M": "দ্গ", "˜N": "দ্ঘ", "Ï": "দ্দ", "×": "দ্ধ", "˜¡": "দ্ব",
  "Ø": "দ্ব", "™¢": "দ্ভ", "Ù": "দ্ম", "`ª“": "দ্রু", "aŸ": "ধ্ব", "a¥": "ধ্ম",
  "›U": "ন্ট", "Ú": "ন্ঠ", "Û": "ন্ড", "šÍ": "ন্ত", "š—": "ন্ত", "š¿": "ন্ত্র",
  "š’": "ন্থ", "›`": "ন্দ", "Ü": "ন্ধ", "bœ": "ন্ন", "š^": "ন্ব", "b¥": "ন্ম",
  "Þ": "প্ট", "ß": "প্ত", "cœ": "প্ন", "à": "প্প", "cø": "প্ল", "c\u00AD": "প্ল",
  "á": "প্স", "d¬": "ফ্ল", "â": "ব্জ", "ã": "ব্দ", "ä": "ব্ধ", "eŸ": "ব্ব",
  "e\u00AD": "ব্ল", "eø": "ব্ল", "å“": "ভ্রু", "å": "ভ্র", "gœ": "ম্ন", "¤œ": "ম্ন",
  "¤ú": "ম্প", "ç": "ম্ফ", "¤^": "ম্ব", "¤¢": "ম্ভ", "¤£": "ম্ভ্র", "¤§": "ম্ম",
  "¤\u00AD": "ম্ল", "¤ø": "ম্ল", "ªƒ": "্রূ", "i“": "রু", "iæ": "রু", "iƒ": "রূ",
  "é": "ল্ক", "ê": "ল্গ", "ë": "ল্ট", "ì": "ল্ড", "í": "ল্প", "î": "ল্ফ",
  "j¦": "ল্ব", "j¥": "ল্ম", "j\u00AD": "ল্ল", "jø": "ল্ল", "ï": "শু", "ð": "শ্চ",
  "kœ": "শ্ন", "k¦": "শ্ব", "k¥": "শ্ম", "k\u00AD": "শ্ল", "kø": "শ্ল", "¶è": "ক্ষ্ণ",
  "®…": "ষ্ক্র", "®‹": "ষ্ক", "®Œ": "ষ্ক্র", "ó": "ষ্ট", "ô": "ষ্ঠ", "ò": "ষ্ণ",
  "®ú": "ষ্প", "õ": "ষ্ফ", "®§": "ষ্ম", "¯‹": "স্ক", "÷": "স্ট", "ö": "স্খ",
  "¯—": "স্ত", "¯Í": "স্ত", "¯‘": "স্তু", "¯¿": "স্ত্র", "¯’": "স্থ", "mœ": "স্ন",
  "¯ú": "স্প", "ù": "স্ফ", "¯^": "স্ব", "¯§": "স্ম", "¯\u00AD": "স্ল", "¯ø": "স্ল",
  "û": "হু", "nè": "হ্ণ", "nŸ": "হ্ব", "ý": "হ্ন", "þ": "হ্ম", "n¬": "হ্ল",
  "ü": "হৃ", "©": REPH, "Av": "আ", "A": "অ", "B": "ই", "C": "ঈ",
  "D": "উ", "E": "ঊ", "F": "ঋ", "G": "এ", "H": "ঐ", "I": "ও",
  "J": "ঔ", "K": "ক", "L": "খ", "M": "গ", "N": "ঘ", "O": "ঙ",
  "P": "চ", "Q": "ছ", "R": "জ", "S": "ঝ", "T": "ঞ", "U": "ট",
  "V": "ঠ", "W": "ড", "X": "ঢ", "Y": "ণ", "Z": "ত", "_": "থ",
  "`": "দ", "a": "ধ", "b": "ন", "c": "প", "d": "ফ", "e": "ব",
  "f": "ভ", "g": "ম", "h": "য", "i": "র", "j": "ল", "k": "শ",
  "l": "ষ", "m": "স", "n": "হ", "o": "\u09DC", "p": "\u09DD", "q": "\u09DF",
  "r": "ৎ", "0": "০", "1": "১", "2": "২", "3": "৩", "4": "৪",
  "5": "৫", "6": "৬", "7": "৭", "8": "৮", "9": "৯", "v": "া",
  "w": "ি", "x": "ী", "y": "ু", "z": "ু", "æ": "ু", "~": "ূ",
  "‚": "ূ", "„": "ৃ", "…": "ৃ", "‡": "ে", "†": "ে", "‰": "ৈ",
  "ˆ": "ৈ", "Š": "ৗ", "Ñ": "–", "Ô": "‘", "Õ": "’", "|": "।",
  "\\": "॥", "Ò": "“", "Ó": "”", "s": "ং", "t": "ঃ", "u": "ঁ",
  "ª": "্র", "Ö": "্র", "«": "্র", "¨": "্য", "&": "্", "¡": "্ব",
  "¦": "্ব", "Ÿ": "্ব", "œ": "্ন", "§": "্ম",
  // Subscript (ফলা) glyphs that otherwise come only inside the pairs above.
  "¥": "্ম", "¬": "্ল", "\u00AD": "্ল", "ø": "্ল", "^": "্ব", "¢": "্ভ",
  "£": "্ভ্র", "è": "্ণ",
  // Half forms (a consonant and হসন্ত) before something not listed above.
  "¯": "স্", "®": "ষ্", "¤": "ম্", "š": "ন্", "›": "ন্", "˜": "দ্", "™": "দ্",
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const longestFirst = (table: Record<string, string>) =>
  new RegExp(Object.keys(table).sort((a, b) => b.length - a.length).map(escape).join("|"), "g");

const PRE_RE = longestFirst(PRE);
const TO_UNICODE_RE = longestFirst(TO_UNICODE);

const HASANTA = "্";
const isJoiner = (c: string | undefined) => c === "\u200C" || c === "\u200D";
const isConsonant = (c: string | undefined) => {
  if (!c) return false;
  const code = c.charCodeAt(0);
  return (code >= 0x0995 && code <= 0x09b9) || (code >= 0x09dc && code <= 0x09df);
};
const isKar = (c: string | undefined) => !!c && "ািীুূৃেৈোৌৗ".includes(c);
const isDiacritic = (c: string | undefined) => !!c && "ঁংঃ".includes(c);
const isPreKar = (c: string | undefined) => !!c && "িেৈ".includes(c);
const isPostKar = (c: string | undefined) => !!c && "াীুূৃৗোৌ".includes(c);

/** A word's letters from drawing order into reading order. */
function reorder(word: string): string {
  const chars = Array.from(word);
  let i = 0;
  while (i < chars.length) {
    let n = chars.length;
    // A হসন্ত typed after a kar or a sign belongs before it.
    if (i > 0 && chars[i] === HASANTA && (isKar(chars[i - 1]) || isDiacritic(chars[i - 1])) && i < n - 1) {
      chars.splice(i - 1, 3, chars[i], chars[i + 1], chars[i - 1]);
    }
    // A reph (©) drawn after its cluster and the cluster's kars → before the cluster. A র্ typed with its হসন্ত
    // (i&, as at a word's end) stays where it is.
    if (chars[i] === REPH) {
      let k = i - 1;
      while (k >= 0 && (isKar(chars[k]) || isDiacritic(chars[k]))) k--;
      let start = i;
      if (k >= 0 && isConsonant(chars[k])) {
        start = k;
        while (start >= 2 && chars[start - 1] === HASANTA && isConsonant(chars[start - 2])) start -= 2;
      }
      chars.splice(start, i + 1 - start, "র", HASANTA, ...chars.slice(start, i));
      i += 2;
      continue;
    }
    // A pre-base kar (ি ে ৈ) drawn before its cluster → after it.
    n = chars.length;
    if (i < n - 1 && isPreKar(chars[i]) && isConsonant(chars[i + 1])) {
      let j = 1;
      while (i + j < n && isConsonant(chars[i + j])) {
        if (i + j + 1 < n && chars[i + j + 1] === HASANTA) j += 2;
        else if (i + j + 2 < n && isJoiner(chars[i + j + 1]) && chars[i + j + 2] === HASANTA) j += 3;
        else break;
      }
      if (i + j >= n) j = n - 1 - i;
      const cluster = chars.slice(i + 1, i + j + 1);
      const kar = chars[i];
      let extra = 0;
      let put: string[];
      if (kar === "ে" && i + j + 1 < n && chars[i + j + 1] === "া") {
        put = ["ো"];
        extra = 1;
      } else if (kar === "ে" && i + j + 1 < n && chars[i + j + 1] === "ৗ") {
        put = ["ৌ"];
        extra = 1;
      } else put = [kar];
      chars.splice(i, j + extra + 1, ...cluster, ...put);
      i += j + 1;
      continue;
    }
    // A চন্দ্রবিন্দু typed before a post-base kar → after it. (A pre-base kar after it starts the next syllable.)
    n = chars.length;
    if (i < n - 1 && chars[i] === "ঁ" && isPostKar(chars[i + 1])) {
      [chars[i], chars[i + 1]] = [chars[i + 1], chars[i]];
    }
    i++;
  }
  return chars.join("");
}

/**
 * Bijoy text to Unicode Bengali, word by word: reordering never crosses a space, long texts stay linear, and words
 * already in Unicode Bengali (in mixed text) are left as they are.
 */
export function bijoyToUnicode(text: string): string {
  if (!text) return "";
  return text
    .replace(PRE_RE, (glyph) => PRE[glyph])
    .split(/(\s+)/)
    .map((word) => {
      if (!word || /^\s+$/.test(word) || /[\u0980-\u09FF]/.test(word)) return word;
      let out = word.replace(TO_UNICODE_RE, (glyph) => TO_UNICODE[glyph]).replace(/্{2,}/g, "্");
      out = reorder(out).replaceAll(REPH, "র্").replace(/্{2,}/g, "্");
      // ো and ৌ, also when a চন্দ্রবিন্দু or a reph came between their halves.
      out = out.replace(/ে(ঁ?)া/g, "ো$1").replace(/ে(ঁ?)ৗ/g, "ৌ$1");
      return out.replace(/অা/g, "আ");
    })
    .join("");
}

/** Unicode's letters to Bijoy's glyphs, matched longest first, after the reph and pre-base kars are moved. */
const TO_BIJOY: Record<string, string> = {
  "চ্ছ্ব": "”Q¡", "জ্জ্ব": "¾¡", "ভ্যু": "fz¨", "ন্ত্ব": "š—¡", "ত্ত্ব": "Ë¡",
  "দ্রু": "`ª“", "ম্ভ্র": "¤£", "ক্ষ্ম": "²", "ক্ষ্ন": "¶œ", "ক্ষ্ণ": "¶è",
  "স্ক্র": "¯Œ", "স্ক": "¯‹", "স্তু": "¯‘", "স্থ": "¯’", "স্ব": "¯^",
  "স্ম": "¯§", "স্ল": "¯ø", "স্ত": "¯Í", "স্ট": "÷", "স্ত্র": "¯¿",
  "স্প": "¯ú", "স্ফ": "ù", "স্খ": "ö", "স্ন": "mœ", "শ্ল": "kø",
  "শ্ম": "k¥", "শ্ব": "k¦", "শ্ন": "kœ", "শ্চ": "ð", "শু": "ï",
  "ষ্প": "®ú", "ষ্ক": "®‹", "ষ্ক্র": "®Œ", "ষ্ণ": "ò", "ষ্ফ": "õ",
  "ষ্ম": "®§", "ষ্ঠ": "ô", "ষ্ট": "ó", "হ্ম": "þ", "হ্ন": "ý",
  "হ্ণ": "nè", "হ্ল": "n¬", "হৃ": "ü", "হু": "û", "ল্ক": "é",
  "ল্গ": "ê", "ল্ট": "ë", "ল্ড": "ì", "ল্প": "í", "ল্ফ": "î",
  "ল্ল": "jø", "ল্ব": "j¦", "ল্ম": "j¥", "প্ল": "cø", "প্প": "à",
  "প্ন": "cœ", "প্ট": "Þ", "প্ত": "ß", "প্স": "á", "ফ্ল": "d¬",
  "ব্জ": "â", "ব্দ": "ã", "ব্ধ": "ä", "ব্ব": "eŸ", "ব্ল": "e\u00AD",
  "ভ্র": "å", "ম্ন": "gœ", "ম্প": "¤ú", "ম্ফ": "ç", "ম্ব": "¤^",
  "ম্ভ": "¤¢", "ম্ম": "¤§", "ম্ল": "¤¬", "ন্দ": "›`", "ন্দ্ব": "›Ø",
  "ন্ধ": "Ü", "ন্ন": "bœ", "ন্ব": "š^", "ন্ম": "b¥", "ন্ট": "›U",
  "ন্ঠ": "Ú", "ন্ড": "Û", "ন্ত": "šÍ", "ন্ত্র": "š¿", "ন্থ": "š’",
  "ন্স": "Ý", "দ্গ": "˜M", "দ্ঘ": "˜N", "দ্দ": "Ï", "দ্ধ": "×",
  "দ্ব": "Ø", "দ্ভ": "™¢", "দ্ম": "Ù", "ধ্ব": "aŸ", "ধ্ম": "a¥",
  "ত্ত": "Ë", "ত্থ": "Ì", "ত্ম": "Z¥", "ত্ব": "Z¡", "ত্র": "Î",
  "থ্ব": "_¡", "ট্ট": "Æ", "ট্ব": "U¡", "ট্ম": "U¥", "ড্ড": "Ç",
  "ণ্ট": "È", "ণ্ঠ": "É", "ণ্ড": "Ê", "ণ্ব": "Y^", "চ্চ": "”P",
  "চ্ছ": "”Q", "চ্ঞ": "”T", "জ্জ": "¾", "জ্ঝ": "À", "জ্ঞ": "Á",
  "জ্ব": "R¡", "ঞ্চ": "Â", "ঞ্ছ": "Ã", "ঞ্জ": "Ä", "ঞ্ঝ": "Å",
  "ঙ্ক": "¼", "ঙ্ক্ষ": "•¶", "ঙ্খ": "•L", "ঙ্গ": "½", "ঙ্ঘ": "•N",
  "ক্ক": "°", "ক্ট": "±", "ক্ত": "³", "ক্ব": "K¡", "ক্র": "µ",
  "ক্ল": "K¬", "ক্ষ": "¶", "ক্স": "·", "গু": "¸", "গ্ধ": "»",
  "গ্ন": "Mœ", "গ্ম": "M¥", "গ্ল": "M\u00AD", "গ্র": "MÖ", "প্র": "cÖ",
  "ফ্র": "d«", "ব্র": "eª", "শ্র": "kÖ", "হ্র": "nÖ", "দ্র": "`ª",
  "ধ্র": "aª", "র\u200C্য": "i¨", "র\u200D্য": "i¨", "্র্য": "ª¨", "ক্য": "K¨",
  "দ্য": "`¨", "রু": "i“", "রূ": "iƒ", "্যু": "¨y",

  "অ": "A", "আ": "Av", "ই": "B", "ঈ": "C", "উ": "D", "ঊ": "E",
  "ঋ": "F", "এ": "G", "ঐ": "H", "ও": "I", "ঔ": "J",

  "ক": "K", "খ": "L", "গ": "M", "ঘ": "N", "ঙ": "O", "চ": "P",
  "ছ": "Q", "জ": "R", "ঝ": "S", "ঞ": "T", "ট": "U", "ঠ": "V",
  "ড": "W", "ঢ": "X", "ণ": "Y", "ত": "Z", "থ": "_", "দ": "`",
  "ধ": "a", "ন": "b", "প": "c", "ফ": "d", "ব": "e", "ভ": "f",
  "ম": "g", "য": "h", "র": "i", "ল": "j", "শ": "k", "ষ": "l",
  "স": "m", "হ": "n", "\u09DC": "o", "\u09DD": "p", "\u09DF": "q", "ৎ": "r",
  "ং": "s", "ঃ": "t", "ঁ": "u",

  "া": "v", "ি": "w", "ী": "x", "ু": "y", "ূ": "~", "ৃ": "…",
  "ে": "†", "ৈ": "ˆ", "ৌ": "Š", "্": "&", "্য": "¨", "্র": "ª",
  "্ব": "^", "্ম": "¥", "্ন": "œ", "্ল": "¬",

  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4", "৫": "5",
  "৬": "6", "৭": "7", "৮": "8", "৯": "9",

  "।": "|", "॥": "\\", "—": "Ñ", "–": "Ñ", "‘": "Ô", "’": "Õ", "“": "Ò", "”": "Ó",
};

// Every glyph the table above reads, the other way round (the first listed, for letters with several), so a conjunct
// is written as its glyph, not as letters joined by a visible হসন্ত. The list above comes first where both have one.
const TO_BIJOY_ALL: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(TO_UNICODE)
      .filter(([, letters]) => letters !== REPH)
      .map(([glyph, letters]) => [letters, glyph])
      .reverse()
  ),
  ...TO_BIJOY,
};

const TO_BIJOY_RE = longestFirst(TO_BIJOY_ALL);

/** Unicode Bengali to Bijoy, for the MJ fonts: the reph after its cluster, ি ে ৈ before it, ো ৌ split around it. */
export function unicodeToBijoy(text: string): string {
  if (!text) return "";
  // ড় ঢ় য় as one character each, as Bijoy has them (NFC would part them), and ো ৌ as one.
  let out = text
    .replace(/\u09A1\u09BC/g, "\u09DC")
    .replace(/\u09A2\u09BC/g, "\u09DD")
    .replace(/\u09AF\u09BC/g, "\u09DF")
    .replace(/\u09C7\u09BE/g, "\u09CB")
    .replace(/\u09C7\u09D7/g, "\u09CC");
  const consonant = "[ক-হ\u09DC\u09DD\u09DF]";
  // The reph goes after the cluster it stands on, as ©.
  out = out.replace(new RegExp(`(?<!্)র্(${consonant}(?:্${consonant})*)`, "g"), "$1©");
  const cluster = `(${consonant}(?:\u200D?্${consonant})*©?)`;
  out = out
    .replace(new RegExp(`${cluster}(ঁ?)ো`, "g"), "†$1$2v")
    .replace(new RegExp(`${cluster}(ঁ?)ৌ`, "g"), "†$1$2Š")
    .replace(new RegExp(`${cluster}(ঁ?)ি`, "g"), "w$1$2")
    .replace(new RegExp(`${cluster}(ঁ?)ে`, "g"), "†$1$2")
    .replace(new RegExp(`${cluster}(ঁ?)ৈ`, "g"), "ˆ$1$2");
  return out.replace(TO_BIJOY_RE, (letters) => TO_BIJOY_ALL[letters]);
}

/** Whether text is already Unicode Bengali, rather than Bijoy. */
export const isUnicodeBengali = (text: string) => /[\u0980-\u09FF]/.test(text);
