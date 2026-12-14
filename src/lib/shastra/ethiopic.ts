/**
 * Geʿez in roman letters, after the Encyclopaedia Aethiopica's scheme: each fidel a consonant and its order's vowel
 * (ä u i a e ǝ o), the labiovelars with ʷ (ቈ qʷä). The sixth order is written ǝ or nothing, which the script doesn't
 * tell apart; here it's nothing at a word's end and between a vowel and a vowelled letter (ገብረ gäbrä, እግዚአብሔር
 * ʾǝgziʾäbḥer), and ǝ elsewhere: a guess that's right most of the time, not a reading (ምድር is mǝdr, but comes out
 * mǝdǝr). The word divider ፡ is a space, the other marks their nearest roman ones, and the numerals figures.
 */

// Each row's consonant, by its first code point; the Amharic letters too, for names spelled with them.
const ROWS: Record<number, string> = {
  0x1200: "h", 0x1208: "l", 0x1210: "ḥ", 0x1218: "m", 0x1220: "ś", 0x1228: "r", 0x1230: "s", 0x1238: "š", 0x1240: "q", 0x1250: "q̱",
  0x1260: "b", 0x1268: "v", 0x1270: "t", 0x1278: "č", 0x1280: "ḫ", 0x1290: "n", 0x1298: "ñ", 0x12a0: "ʾ", 0x12a8: "k", 0x12b8: "x",
  0x12c8: "w", 0x12d0: "ʿ", 0x12d8: "z", 0x12e0: "ž", 0x12e8: "y", 0x12f0: "d", 0x12f8: "ḍ", 0x1300: "ǧ", 0x1308: "g", 0x1318: "ŋ",
  0x1320: "ṭ", 0x1328: "č̣", 0x1330: "p̣", 0x1338: "ṣ", 0x1340: "ṣ́", 0x1348: "f", 0x1350: "p",
};
// The labiovelar rows, whose letters stand at the orders 1, 3, 4, 5 and 6 (ቈ ቊ ቋ ቌ ቍ).
const LABIAL_ROWS: Record<number, string> = { 0x1248: "qʷ", 0x1258: "q̱ʷ", 0x1288: "ḫʷ", 0x12b0: "kʷ", 0x12c0: "xʷ", 0x1310: "gʷ" };
const ORDERS = ["ä", "u", "i", "a", "e", "", "o"];
const LABIAL_ORDERS: Record<number, string> = { 0: "ä", 2: "i", 3: "a", 4: "e", 5: "" };
const MARKS: Record<string, string> = { "፡": " ", "።": ".", "፣": ",", "፤": ";", "፥": ":", "፦": ":", "፧": "?", "፨": "¶", "፠": "§" };

/** A fidel as its consonant and vowel; `sixth` when it's the sixth order, whose vowel is left to the word. */
function letterOf(char: string): { consonant: string; vowel: string; sixth: boolean } | null {
  const code = char.codePointAt(0)!;
  if (code < 0x1200 || code > 0x137f) return null;
  const row = code - ((code - 0x1200) % 8);
  const order = code - row;
  if (LABIAL_ROWS[row] !== undefined) {
    const vowel = LABIAL_ORDERS[order];
    return vowel === undefined ? null : { consonant: LABIAL_ROWS[row], vowel, sixth: order === 5 };
  }
  if (ROWS[row] === undefined) return null;
  // The eighth letter of a row is its labialised fourth order (ሏ lʷa).
  if (order === 7) return { consonant: ROWS[row] + "ʷ", vowel: "a", sixth: false };
  return { consonant: ROWS[row], vowel: ORDERS[order], sixth: order === 5 };
}

const NUMERALS: Record<string, number> = { "፩": 1, "፪": 2, "፫": 3, "፬": 4, "፭": 5, "፮": 6, "፯": 7, "፰": 8, "፱": 9, "፲": 10, "፳": 20, "፴": 30, "፵": 40, "፶": 50, "፷": 60, "፸": 70, "፹": 80, "፺": 90 };

/** A run of Ethiopic numerals as a figure: units and tens added, ፻ a hundred times what's before it, ፼ ten thousand. */
function numberOf(run: string): string {
  let total = 0;
  let group = 0;
  for (const char of run) {
    if (char === "፻") group = (group || 1) * 100;
    else if (char === "፼") {
      total = (total + (group || 1)) * 10000;
      group = 0;
    } else group += NUMERALS[char] ?? 0;
  }
  return String(total + group);
}

/** A word: its letters, the sixth order's vowel given as the comment above says. */
function wordOf(word: string): string {
  const letters = [...word].map((char) => letterOf(char) ?? { consonant: char, vowel: "", sixth: false });
  let out = "";
  let vowelBefore = false;
  letters.forEach((letter, index) => {
    const next = letters[index + 1];
    const vowel = !letter.sixth ? letter.vowel : !next || (vowelBefore && !next.sixth) ? "" : "ǝ";
    out += letter.consonant + vowel;
    vowelBefore = vowel !== "";
  });
  return out;
}

export function ethiopicToLatin(text: string): string {
  return text
    .replace(/[፩-፼]+/g, numberOf)
    .split(/([ሀ-፟]+)/)
    .map((part, index) => (index % 2 ? wordOf(part) : [...part].map((char) => MARKS[char] ?? char).join("")))
    .join("")
    .replace(/ +([.,;:?])/g, "$1")
    .replace(/ {2,}/g, " ");
}
