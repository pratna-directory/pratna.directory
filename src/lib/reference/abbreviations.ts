/**
 * The notation used across entries. A test fails if a register uses an abbreviation missing from
 * ABBREVIATIONS, so the page can't fall behind the data.
 */
export interface Notation {
  mark: string;
  bn: string;
  en: string;
  example?: string;
  /** Set the mark and example in the IPA font. */
  ipa?: boolean;
}

export const SYMBOLS: Notation[] = [
  { mark: "*", bn: "পুনর্গঠিত রূপ, যা কোনো লিখিত প্রমাণে পাওয়া যায় না", en: "A reconstructed form, not found in any written record", example: "*ḱerd-" },
  { mark: "√", bn: "ধাতু", en: "A root", example: "√ś-r-r" },
  { mark: "<", bn: "এর থেকে এসেছে", en: "Comes from", example: "hiyā < hṛ́daya" },
  { mark: ">", bn: "এতে পরিণত হয়েছে", en: "Became", example: "hṛ́daya > hiyā" },
  { mark: "→", bn: "উত্তরাধিকারের পথে পরের ধাপ", en: "The next stage of descent" },
  { mark: "◇?", bn: "অনিশ্চিত ধাপ, যার মাঝে আরও ধাপ থাকতে পারে; গাছে রেখাটি ভাঙা থাকে", en: "An uncertain step, which may hide others in between; the line in the tree is broken" },
  { mark: "›", bn: "ভাষাগোষ্ঠীর ভেতরের উপশাখা", en: "A subgroup within a language family", example: "Semitic › Canaanite" },
  { mark: "+", bn: "একটি যৌগের অংশগুলো", en: "The parts of a compound", example: "√ptḥ + √ḥtp" },
  { mark: "-", bn: "শব্দের অংশ, যা একা বসে না", en: "Part of a word, which doesn't stand alone", example: "*h₂er-" },
  { mark: "h₁ h₂ h₃", bn: "প্রত্ন-ইন্দো-ইউরোপীয় ভাষার তিনটি পুনর্গঠিত ব্যঞ্জন, যাদের উচ্চারণ অনিশ্চিত", en: "Three reconstructed Proto-Indo-European consonants, whose sounds are uncertain", example: "*h₂er-" },
  { mark: "‘ ’", bn: "শব্দের অর্থ", en: "The meaning of a word" },
  { mark: "/", bn: "দুটি বিকল্প রূপের মাঝে", en: "Between two alternative forms", example: "سَائِر / سَارَ" },
];

/** Symbols that only appear inside phonetic transcription. */
export const PHONETIC_MARKS: Notation[] = [
  { mark: "/ /", bn: "আন্তর্জাতিক ধ্বনিমূলক বর্ণমালায় উচ্চারণ", en: "Pronunciation in the International Phonetic Alphabet", example: "/ʃa.ɾa/", ipa: true },
  { mark: ".", bn: "দুটি দলের সীমা", en: "The boundary between two syllables", example: "/ʃa.ɾa/", ipa: true },
  { mark: "ˈ", bn: "এর পরের দলে ঝোঁক পড়ে", en: "The syllable after it is stressed", example: "/saːˈraːh/", ipa: true },
  { mark: "ː", bn: "আগের ধ্বনিটি দীর্ঘ", en: "The sound before it is long", example: "/saːˈraːh/", ipa: true },
  { mark: "C", bn: "কাঠামোয় ব্যঞ্জনধ্বনি", en: "A consonant, in a syllable skeleton", example: "CV.CV" },
  { mark: "V", bn: "কাঠামোয় স্বরধ্বনি", en: "A vowel, in a syllable skeleton", example: "CV.CV" },
];

export const ABBREVIATIONS: Notation[] = [
  { mark: "BCE", bn: "খ্রিস্টপূর্বাব্দ", en: "Before the Common Era" },
  { mark: "CE", bn: "খ্রিস্টাব্দ", en: "Common Era" },
  { mark: "ca.", bn: "আনুমানিক (বাংলায় ‘আনু.’)", en: "Circa, approximately" },
  { mark: "F / M", bn: "স্ত্রীলিঙ্গ / পুংলিঙ্গ", en: "Feminine / masculine" },
  { mark: "IAST", bn: "সংস্কৃত প্রতিবর্ণীকরণের আন্তর্জাতিক বর্ণমালা", en: "International Alphabet of Sanskrit Transliteration" },
  { mark: "IPA", bn: "আন্তর্জাতিক ধ্বনিমূলক বর্ণমালা", en: "International Phonetic Alphabet" },
  { mark: "ISO", bn: "আন্তর্জাতিক মান সংস্থা; ISO 15919 ভারতীয় লিপির প্রতিবর্ণীকরণের মান", en: "International Organization for Standardization; ISO 15919 is its standard for transliterating Indic scripts" },
  { mark: "MdC", bn: "মানুয়েল দ্য কোদাজ, মিশরীয় চিত্রলিপি টাইপ করার পদ্ধতি", en: "Manuel de Codage, a system for typing Egyptian hieroglyphs" },
  { mark: "MIA", bn: "মধ্য ইন্দো-আর্য", en: "Middle Indo-Aryan" },
  { mark: "NIA", bn: "নব্য ইন্দো-আর্য", en: "New Indo-Aryan" },
  { mark: "OIA", bn: "প্রাচীন ইন্দো-আর্য", en: "Old Indo-Aryan" },
  { mark: "PIE", bn: "প্রত্ন-ইন্দো-ইউরোপীয়", en: "Proto-Indo-European" },
  { mark: "syl.", bn: "দল", en: "Syllable" },
  { mark: "TLA", bn: "থিসরাস লিঙ্গুয়ে এজিপ্টিয়ে, প্রাচীন মিশরীয় ভাষার অনলাইন অভিধান", en: "Thesaurus Linguae Aegyptiae, an online dictionary of Ancient Egyptian" },
];
