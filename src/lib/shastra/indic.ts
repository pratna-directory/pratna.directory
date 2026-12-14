/**
 * Sanskrit in Devanagari, shown in Bengali script or in IAST. The texts are stored in Devanagari, as their
 * sources give them, and turned into the reader's choice on the page.
 *
 * Bengali has no letter for व, so it's written ৱ (the Assamese wa), which keeps व and ब apart. Tiro Bangla draws
 * ৱ inside a conjunct exactly as ব-ফলা, so স্ৱ looks like স্ব; only a free-standing व shows the different letter.
 * Readers can choose how व appears:
 *
 * - "va": ৱ everywhere. This is the stored form: nothing is lost.
 * - "mixed": ৱ, except as the lower part of a conjunct, where it's the usual ব-ফলা, since conjunct va (স্ব, দ্ব, ত্ব)
 *   is far commoner than conjunct ba. A real ba there is kept apart with a ZWNJ, so it shows as a separate letter
 *   after a hasanta and can't be read as va. Va under a reph (সর্ৱ) stays ৱ, since a reph doesn't make a ফলা and
 *   the letter shows in full; ba under a reph needs no ZWNJ for the same reason. Va at the head of a conjunct
 *   (ৱ্য, ৱ্র) stays ৱ, and conjuncts that start with ba (শব্দ, ব্রহ্ম) are left alone.
 * - "ba": ব everywhere, as Bengali usually writes Sanskrit.
 * - "altba": the other way round, as some Sanskrit printing in Bengali script does: ব stands for va, and ba takes
 *   its own letter, U+11DF1 BENGALI LETTER ALTERNATE BARGIYA BA (Unicode 18.0), drawn like ৰ, which joins in
 *   conjuncts just as ব does (L2/22-268R). Few fonts have it yet, so the reader warns before using it.
 */

export type VaMode = "va" | "mixed" | "ba" | "altba";

/** BENGALI LETTER ALTERNATE BARGIYA BA, added in Unicode 18.0. */
export const ALTERNATE_BA = "\u{11DF1}";
export type SanskritScript = "beng" | "deva" | "iast";

const HASANTA = "্";
const ZWNJ = "‌";
const VA = "ৱ"; // ৱ
const BA = "ব";
const RA = "র";

/** Devanagari marks shared with Bengali text as they are: Vedic accents and dandas. */
const SHARED = new Set([0x0951, 0x0952, 0x0964, 0x0965]);
const BENGALI_ASSIGNED = /[\p{Script=Bengali}।॥]/u;
/**
 * After a vowel, or a consonant with its inherent vowel, ya is written য়; at a word's start, after a hasanta and
 * after an anusvara, য, as Bengali spells সংযম and সংযোগ; and so when it begins a conjunct, as শয্যা,
 * and the Pali নিয্যাতি and ময্হং. (Aksharamukha writes য় after an anusvara too.)
 */
const YA_AFTER_VOWEL = /(?<=[অ-হ়-ৌঁঃৰৱ][॒॑\u1CD0-\u1CFF\uA8E0-\uA8FF]*)য(?![়্])/g;

/** Devanagari to Bengali script, with व as ৱ and ya as য় where Bengali writes it so. Other text passes through. */
export function devaToBeng(text: string): string {
  let out = "";
  for (const char of text) {
    const cp = char.codePointAt(0)!;
    if (cp < 0x0900 || cp > 0x097f || SHARED.has(cp)) out += char;
    else if (cp === 0x0935) out += VA;
    else if (cp === 0x0950) out += "ওঁ";
    else if (cp === 0x0933) out += "ল়"; // ḷa, which Bengali lacks: la with a nukta, as Aksharamukha writes it
    else if (cp === 0x0970) out += char; // the abbreviation sign; its Bengali neighbour is a letter
    else {
      const bengali = String.fromCodePoint(cp + 0x80);
      out += BENGALI_ASSIGNED.test(bengali) ? bengali : char;
    }
  }
  return out.replace(YA_AFTER_VOWEL, "য়").replace(KHANDA_TA, "ৎ");
}

/**
 * Ta with a hasanta is written ৎ (khanda ta), as Aksharamukha does, unless the next letter is one ta joins with,
 * ত থ ন ল ম য র ব (ৱ): so অব্রবীৎ, উৎকল, উৎসব, তৎশ্রুত, but পত্নী, আত্মা, তত্র, ত্বম্. A ta that is itself the
 * lower part of a conjunct (সত্ত্ব) stays as it is.
 */
const KHANDA_TA = /(?<!্)ত্(?![তথনলমযরবৱ])/g;

/** Bengali-script Sanskrit, as stored (ৱ everywhere), in the chosen way of writing व. */
export function withVaMode(text: string, mode: VaMode): string {
  if (mode === "va") return text;
  if (mode === "ba") return text.replaceAll(VA, BA);
  if (mode === "altba") return text.replace(/[ৱব]/g, (char) => (char === VA ? BA : ALTERNATE_BA));
  const chars = [...text];
  let out = "";
  chars.forEach((char, index) => {
    const isLowerPart = (char === VA || char === BA) && chars[index - 1] === HASANTA && index >= 2;
    const underReph = chars[index - 2] === RA && chars[index - 3] !== HASANTA;
    // As Aksharamukha does, ba stays joined after ম and ব: ম্ব (mba) and ব্ব (bba) are common, and mva is rare.
    const joinedBa = char === BA && (chars[index - 2] === "ম" || chars[index - 2] === BA);
    if (!isLowerPart || underReph || joinedBa) out += char;
    else if (char === VA) out += BA;
    else out += ZWNJ + BA;
  });
  return out;
}

const IAST_VOWELS: Record<string, string> = {
  "अ": "a", "आ": "ā", "इ": "i", "ई": "ī", "उ": "u", "ऊ": "ū", "ऋ": "ṛ", "ॠ": "ṝ", "ऌ": "ḷ", "ॡ": "ḹ",
  "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au",
};
const IAST_SIGNS: Record<string, string> = {
  "ा": "ā", "ि": "i", "ी": "ī", "ु": "u", "ू": "ū", "ृ": "ṛ", "ॄ": "ṝ", "ॢ": "ḷ", "ॣ": "ḹ",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
};
const IAST_CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ṅ", "च": "c", "छ": "ch", "ज": "j", "झ": "jh", "ञ": "ñ",
  "ट": "ṭ", "ठ": "ṭh", "ड": "ḍ", "ढ": "ḍh", "ण": "ṇ", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "ळ": "ḷ", "व": "v",
  "श": "ś", "ष": "ṣ", "स": "s", "ह": "h",
};
/**
 * The Sāmaveda's accent numerals and letters (Devanagari Extended), which IAST editions set as small figures after
 * the syllable, and the Yajurveda's and Sāmaveda's anusvāra signs (the gomukha ᳪ and ꣳ), which are an anusvāra.
 */
const IAST_VEDIC: Record<string, string> = {
  "\uA8E0": "⁰", "\uA8E1": "¹", "\uA8E2": "²", "\uA8E3": "³", "\uA8E4": "⁴", "\uA8E5": "⁵",
  "\uA8E6": "⁶", "\uA8E7": "⁷", "\uA8E8": "⁸", "\uA8E9": "⁹", "\uA8EA": "ᵃ", "\uA8EB": "ᵘ",
  "\uA8EC": "ᵏ", "\uA8ED": "ⁿ", "\uA8EE": "ᵖ", "\uA8EF": "ʳ", "\uA8F0": "ᵛⁱ", "\uA8F1": "ʼ",
  "\uA8F3": "ṃ", "\u1CE9": "ṃ", "\u1CEA": "ṃ", "\u1CEB": "ṃ", "\u1CEC": "ṃ",
};
const IAST_OTHER: Record<string, string> = {
  ...IAST_VEDIC,
  "ं": "ṃ", "ः": "ḥ", "ँ": "m̐", "ऽ": "'", "ॐ": "oṃ", "।": "|", "॥": "||",
};

const ANUDATTA = "॒";
const ACUTE = "\u0301";
const GRAVE = "\u0300";
const SVARITA = "॑";
/** VEDIC TONE DOUBLE SVARITA, the Taittirīya's svarita before a stroke below. */
const DOUBLE_SVARITA = "\u1CDA";

/** One vowel of the IAST text, with the Vedic accent marks the Devanagari puts after it. */
interface Nucleus {
  piece: number;
  marks: string;
  /** Written with a १ or ३ before its marks, as an independent svarita right before an udātta is. */
  kampa: boolean;
  /** A danda or line break comes before it, since the last vowel: the marking starts afresh there. */
  fresh: boolean;
}

/**
 * Devanagari to IAST: each consonant carries its inherent a unless a vowel sign or virama follows. Vedic accents
 * become the IAST ones: an acute on the udātta, and a grave on an independent svarita (see vedicAccents). In a
 * padapāṭha ऽ parts the members of a compound rather than marking a lost a, so there it's a hyphen.
 */
export function devaToIast(text: string, padapatha = false): string {
  const chars = [...text];
  const pieces: string[] = [];
  const nuclei: Nucleus[] = [];
  let fresh = true;
  const vowel = (latin: string) => {
    nuclei.push({ piece: pieces.length, marks: "", kampa: false, fresh });
    fresh = false;
    pieces.push(latin);
  };
  for (let index = 0; index < chars.length; index++) {
    const char = chars[index];
    const consonant = IAST_CONSONANTS[char];
    if (consonant !== undefined) {
      pieces.push(consonant);
      let next = chars[index + 1];
      if (next === "़") next = chars[++index + 1]; // a nukta changes nothing in Sanskrit
      if (next === "्") index++;
      else if (IAST_SIGNS[next] !== undefined) {
        vowel(IAST_SIGNS[next]);
        index++;
      } else vowel("a");
      continue;
    }
    const last = nuclei.at(-1);
    if (char === ANUDATTA || char === SVARITA || char === DOUBLE_SVARITA) {
      if (last) last.marks += char;
      continue;
    }
    const cp = char.codePointAt(0)!;
    // A १ or ३ straight after a vowel and before an accent mark is the kampa sign, not a number.
    if ((char === "१" || char === "३") && last && /[॒॑]/.test(chars[index + 1] ?? "") && /[^\s।॥\d०-९]/.test(chars[index - 1] ?? "")) {
      last.kampa = true;
      continue;
    }
    if (char === "।" || char === "॥" || (char === "<" && chars.slice(index, index + 4).join("") === "<br>")) fresh = true;
    if (cp >= 0x0966 && cp <= 0x096f) pieces.push(String(cp - 0x0966));
    else if (IAST_VOWELS[char] !== undefined || IAST_SIGNS[char] !== undefined) vowel(IAST_VOWELS[char] ?? IAST_SIGNS[char]);
    else if (char === "ऽ" && padapatha) pieces.push("-");
    else pieces.push(IAST_OTHER[char] ?? char);
  }
  if (nuclei.some((nucleus) => nucleus.marks)) vedicAccents(nuclei, pieces);
  return pieces.join("").normalize("NFC");
}

/**
 * The Ṛgveda's way of marking accent, read back into the accents themselves. The udātta is left unmarked; the
 * anudātta before it gets a stroke below (॒), and the svarita after it a stroke above (॑). After a svarita the
 * unaccented syllables go unmarked too, until the next stroke below, so an unmarked syllable is an udātta only
 * when no svarita has come since the last stroke below, or since the start of the half-verse. A svarita that
 * follows no udātta is an independent one, marked with a grave, as VedaWeb's transliterations write it. The acute
 * goes on a diphthong's second letter (aí, aú), as they write it too. The Taittirīya's ᳚, a svarita before a
 * stroke below, reads as a svarita.
 *
 * A stretch with no mark at all is left unaccented: some saṃhitās (the Kapiṣṭhala-Kaṭha, parts of the Kāṭhaka)
 * have accents only where their manuscripts do, and reading those stretches as all udātta would invent accents.
 */
function vedicAccents(nuclei: Nucleus[], pieces: string[]) {
  let afterSvarita = false;
  let previousUdatta = false;
  let marked = false;
  nuclei.forEach((nucleus, index) => {
    if (nucleus.fresh || index === 0) {
      afterSvarita = false;
      previousUdatta = false;
      const end = nuclei.findIndex((other, at) => at > index && other.fresh);
      marked = nuclei.slice(index, end === -1 ? undefined : end).some((each) => each.marks || each.kampa);
    }
    if (!marked) return;
    let accent = "";
    const low = nucleus.marks.includes(ANUDATTA);
    const high = nucleus.marks.includes(SVARITA) || nucleus.marks.includes(DOUBLE_SVARITA);
    if (nucleus.kampa || (low && high)) {
      accent = GRAVE;
      afterSvarita = false;
    } else if (high) {
      if (!previousUdatta) accent = GRAVE;
      afterSvarita = true;
    } else if (low) afterSvarita = false;
    else if (!afterSvarita) accent = ACUTE;
    previousUdatta = accent === ACUTE;
    if (accent) pieces[nucleus.piece] += accent;
  });
}

/**
 * The Sāmaveda's accent numerals and letters, as Bengali script shows them: Bengali fonts don't have these
 * Devanagari marks, and one taken from a Devanagari font can't sit on a Bengali letter (it shows on a dotted
 * circle), so they're set as small figures after the syllable, in Bengali digits and letters.
 */
const SAMA_MARKS = /[\uA8E0-\uA8F0]+/g;
const SAMA_BENGALI: Record<string, string> = {
  "\uA8EA": "অ", "\uA8EB": "উ", "\uA8EC": "ক", "\uA8ED": "ন", "\uA8EE": "প", "\uA8EF": "র", "\uA8F0": "ৱি",
};
/**
 * Vedic marks as Bengali script can show them. The Sāmaveda's numerals become superscripts; the Taittirīya's double
 * svarita (᳚) becomes the svarita stroke, since Bengali fonts lack it (the browser then draws the whole syllable in
 * some other font) and two strokes only overlap. Devanagari and IAST keep the distinction.
 */
const vedicInBengali = (text: string) =>
  text.replaceAll("\u1CDA", "॑").replace(SAMA_MARKS, (run) => `<sup>${[...run].map((mark) => SAMA_BENGALI[mark] ?? String.fromCodePoint(mark.codePointAt(0)! - 0xa8e0 + 0x09e6)).join("")}</sup>`);

const digitsIn = (text: string, zero: number) => text.replace(/[0-9]/g, (digit) => String.fromCodePoint(zero + Number(digit)));

/**
 * A Devanagari Sanskrit text in the reader's chosen script and way of writing व. Western digits in the text,
 * such as the numbered names of a litany, take the same script.
 */
export function showSanskrit(text: string, script: SanskritScript, mode: VaMode, padapatha = false): string {
  if (script === "deva") return digitsIn(text, 0x0966);
  if (script === "iast") return devaToIast(text, padapatha);
  return vedicInBengali(digitsIn(withVaMode(devaToBeng(text), mode), 0x09e6));
}
