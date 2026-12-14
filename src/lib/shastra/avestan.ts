/**
 * Avestan script from the scholarly transcription of Hoffmann and Forssman (Avestische Laut- und Flexionslehre, 1996),
 * which the Corpus Avesticum Berolinense writes. The Unicode Avestan block (U+10B00–U+10B35) was encoded in that
 * alphabet's order, its letters named after their transcriptions (Everson and Pournader, WG2 N3197R, 2007), so each
 * transcribed letter is one Avestan letter:
 *
 *   a ā å ā̊ ą ą̇ ə ə̄ e ē o ō i ī u ū          𐬀 𐬁 𐬂 𐬃 𐬄 𐬅 𐬆 𐬇 𐬈 𐬉 𐬊 𐬋 𐬌 𐬍 𐬎 𐬏
 *   k x x́ xᵛ g ġ γ c j t ϑ d δ t̰ p f b β     𐬐 𐬑 𐬒 𐬓 𐬔 𐬕 𐬖 𐬗 𐬘 𐬙 𐬚 𐬛 𐬜 𐬝 𐬞 𐬟 𐬠 𐬡
 *   ŋ ŋ́ ŋᵛ n ń ṇ m m̨ ẏ y v r l s z š ž š́ ṣ̌ h  𐬢 𐬣 𐬤 𐬥 𐬦 𐬧 𐬨 𐬩 𐬪 𐬫 𐬬 𐬭 𐬮 𐬯 𐬰 𐬱 𐬲 𐬳 𐬴 𐬵
 *
 * The transcription's ii and uu (medial y and v) are two letters each, as the manuscripts write them and as N3197R
 * says they're encoded. CAB writes m̨ (the hm letter) as ɱ, and here and there t̰ as ṯ, ϑ as θ, c as č, ŋ́ with a
 * spacing acute (ŋ´); those are the same letters. Its word-dividing dot is the script's own, written with U+2E31 WORD
 * SEPARATOR MIDDLE DOT, which the Unicode Standard (10.7) names for it. The editors' marks, which aren't the text,
 * are left out: + and ⁺ before an emendation, * † ˣ, brackets, the angle brackets around a supplied word, numbers,
 * commas, colons and quotation marks, and cross-references in braces ({= Y. ,ab}); X, a word that can't be read, is
 * a gap (…), as is … itself. The ligatures (šа, šc, št, ah) are the font's to make.
 */

/** Each letter by its transcription, in the transcription's decomposed form (NFD). */
const LETTERS: Array<[string, number]> = [
  ["a", 0x10b00], ["ā", 0x10b01], ["å", 0x10b02], ["ā̊", 0x10b03], ["ą", 0x10b04], ["ą̇", 0x10b05], ["ą̄", 0x10b05],
  ["ə", 0x10b06], ["ə̄", 0x10b07], ["e", 0x10b08], ["ē", 0x10b09], ["o", 0x10b0a], ["ō", 0x10b0b],
  ["i", 0x10b0c], ["ī", 0x10b0d], ["u", 0x10b0e], ["ū", 0x10b0f],
  ["k", 0x10b10], ["x", 0x10b11], ["x́", 0x10b12], ["xᵛ", 0x10b13], ["g", 0x10b14], ["ġ", 0x10b15], ["γ", 0x10b16],
  ["c", 0x10b17], ["j", 0x10b18], ["t", 0x10b19], ["ϑ", 0x10b1a], ["d", 0x10b1b], ["δ", 0x10b1c], ["t̰", 0x10b1d],
  ["p", 0x10b1e], ["f", 0x10b1f], ["b", 0x10b20], ["β", 0x10b21],
  ["ŋ", 0x10b22], ["ŋ́", 0x10b23], ["ŋᵛ", 0x10b24], ["n", 0x10b25], ["ń", 0x10b26], ["ṇ", 0x10b27],
  ["m", 0x10b28], ["m̨", 0x10b29], ["ẏ", 0x10b2a], ["y", 0x10b2b], ["v", 0x10b2c], ["r", 0x10b2d], ["l", 0x10b2e],
  ["s", 0x10b2f], ["z", 0x10b30], ["š", 0x10b31], ["ž", 0x10b32], ["š́", 0x10b33], ["ṣ̌", 0x10b34], ["h", 0x10b35],
  // CAB's other spellings of the same letters.
  ["ɱ", 0x10b29], ["ṯ", 0x10b1d], ["θ", 0x10b1a], ["č", 0x10b17],
];

const TO_SCRIPT = new Map(LETTERS.map(([latin, code]) => [latin.normalize("NFD"), String.fromCodePoint(code)]));

/** Each Avestan letter's transcription, the first one listed (ą̇ for 𐬅, m̨ for 𐬩), for checking and for tests. */
export const TRANSCRIPTION = new Map<string, string>();
for (const [latin, code] of LETTERS) if (!TRANSCRIPTION.has(String.fromCodePoint(code))) TRANSCRIPTION.set(String.fromCodePoint(code), latin.normalize("NFC"));

/** The word-dividing dot. */
export const SEPARATOR = "⸱";

/**
 * Marks on a letter that aren't part of it: a dot above or below an i or a t (CAB once each: anii̇ā̊, ašiịehe,
 * spəṇṭā), a ring on a dot (sraiianaca.̊). They're dropped, leaving the letter.
 */
const STRAY = /(?<=[it.])[̣̇̊]/g;

/** The transcription with the editors' marks taken out, ready to be read letter by letter. */
export function withoutEditing(transcription: string): string {
  return transcription
    .normalize("NFD")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/ŋ´/g, "ŋ́")
    .replace(STRAY, "")
    .replace(/\bX\b/g, "…")
    // A capital is a slip (CAB's ratuRō once): the letter is the small one.
    .replace(/\p{Lu}/gu, (letter) => letter.toLowerCase())
    .replace(/\d+/g, "")
    .replace(/(?<=\p{L}\p{M}*)-(?=\p{L})/gu, ".")
    .replace(/[+⁺*†ˣ[\]()<>'"”“,:;?-]/g, "")
    .replace(/\.\.\./g, "…")
    // A gap takes the place of a word and its dot (X.); a doubled dot (haōmą..) is one.
    .replace(/…\.?/g, "…")
    .replace(/\.{2,}/g, ".")
    .replace(/[ \t\n]+/g, " ")
    .trim();
}

/** Letters the transcription has that no Avestan letter is (the build reports them). */
export class UnmappedLetters extends Error {}

/**
 * Avestan script from the transcription, letter by letter (see above), right to left. Unknown letters throw, so
 * nothing passes into the script unread.
 */
export function avestanScript(transcription: string): string {
  const text = withoutEditing(transcription);
  let out = "";
  const unknown: string[] = [];
  // A letter: a base and its combining marks, and the raised ᵛ of xᵛ and ŋᵛ; a mark with no letter before it is
  // unknown, rather than dropped.
  for (const [cluster] of text.matchAll(/\P{M}\p{M}*ᵛ?|\p{M}+/gu)) {
    if (cluster === " " || cluster === "…") out += cluster;
    else if (cluster === ".") out += SEPARATOR;
    else {
      const letter = TO_SCRIPT.get(cluster);
      if (letter) out += letter;
      else unknown.push(cluster);
    }
  }
  if (unknown.length) throw new UnmappedLetters(`No Avestan letter for ${[...new Set(unknown)].map((each) => JSON.stringify(each.normalize("NFC"))).join(", ")} in "${transcription}"`);
  return out.replace(/ ?… ?/g, " … ").trim();
}

/** The transcription back from the script, for checking the conversion: each letter's transcription, ⸱ as a dot. */
export function transcriptionOf(script: string): string {
  return [...script].map((char) => (char === SEPARATOR ? "." : (TRANSCRIPTION.get(char) ?? char))).join("");
}
