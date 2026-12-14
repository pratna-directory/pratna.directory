import { toBnDigits } from "@/lib/format";
import termGroups from "../../../data/terms.json" with { type: "json" };

/**
 * Bengali names for the short labels the data stores in English only: languages, language
 * families, transliteration standards and historical periods. Unlisted terms fall back to English.
 * The list itself is data/terms.json, grouped for easier editing, which the admin page edits too.
 */
const TERMS: Record<string, string> = Object.assign({}, ...Object.values(termGroups));

export function bnTerm(term: string): string {
  return TERMS[term] ?? term;
}

const ORDINAL_CENTURIES: Record<string, string> = {
  "1": "প্রথম", "2": "দ্বিতীয়", "3": "তৃতীয়", "4": "চতুর্থ", "5": "পঞ্চম",
  "6": "ষষ্ঠ", "7": "সপ্তম", "8": "অষ্টম", "9": "নবম", "10": "দশম",
  "11": "একাদশ", "12": "দ্বাদশ", "13": "ত্রয়োদশ", "14": "চতুর্দশ", "15": "পঞ্চদশ",
  "16": "ষোড়শ", "17": "সপ্তদশ", "18": "অষ্টাদশ", "19": "ঊনবিংশ", "20": "বিংশ",
  "21": "একবিংশ",
};

/** "ca. 1500 BCE – 400 CE" becomes "আনু. ১৫০০ খ্রিস্টপূর্বাব্দ – ৪০০ খ্রিস্টাব্দ". */
export function bnPeriod(period: string): string {
  if (TERMS[period]) return TERMS[period];
  const translated = period
    .replace(/\b(\d+)(?:st|nd|rd|th)\s+centur(?:y|ies)\b/gi, (_, n) => `${ORDINAL_CENTURIES[n] ?? toBnDigits(n) + "ম"} শতক`)
    .replace(/\bca\.\s*/g, "আনু. ")
    .replace(/\bBCE\b/g, "খ্রিস্টপূর্বাব্দ")
    .replace(/\bCE\b/g, "খ্রিস্টাব্দ")
    .replace(/\bpresent\b/g, "বর্তমান");
  return toBnDigits(translated);
}
