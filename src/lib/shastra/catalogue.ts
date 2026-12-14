/**
 * How the library's contents page groups its works: by tradition (the default), by age, or by the original's
 * language. A presentation choice, kept here by slug rather than in work.json, so changing it needs no rebuild.
 */
import { bengaliToDeva, foldIndic, foldPlain, foldRoman } from "./fold.ts";
import type { Bilingual, ShastraWork } from "./types";

export type View = "tradition" | "age" | "language";

export const VIEWS: Array<{ id: View } & Bilingual> = [
  { id: "tradition", bn: "ঐতিহ্য", en: "Tradition" },
  { id: "age", bn: "কাল", en: "Age" },
  { id: "language", bn: "ভাষা", en: "Language" },
];

export const viewOf = (value: string | string[] | undefined): View => (value === "age" || value === "language" ? value : "tradition");

/** A heading of the contents: its id (for the address's #), and its name. */
export interface Group {
  id: string;
  title: Bilingual;
}

/** The traditions, in the order the page lists them. */
export const TRADITIONS: Group[] = [
  { id: "hindu", title: { bn: "বৈদিক ও হিন্দু", en: "Vedic and Hindu" } },
  { id: "buddhist", title: { bn: "বৌদ্ধ", en: "Buddhist" } },
  // The Hebrew Bible, its ancient versions (Jewish, Samaritan and Christian) and the New Testament: the Bible both share.
  { id: "judeo-christian", title: { bn: "ইহুদি-খ্রিস্টান", en: "Judeo-Christian" } },
  // Judaism's own works beyond the Bible: the Dead Sea Scrolls, then the rabbinic works.
  { id: "jewish", title: { bn: "ইহুদি", en: "Jewish" } },
  { id: "islam", title: { bn: "ইসলাম", en: "Islam" } },
  { id: "zoroastrian", title: { bn: "জরথুস্ত্রীয়", en: "Zoroastrian" } },
  { id: "persian", title: { bn: "ফারসি সাহিত্য", en: "Persian literature" } },
  { id: "mesopotamian", title: { bn: "মেসোপটেমীয়", en: "Mesopotamian" } },
  { id: "chinese", title: { bn: "চীনা", en: "Chinese" } },
  { id: "sikh", title: { bn: "শিখ", en: "Sikh" } },
  { id: "tamil", title: { bn: "তামিল", en: "Tamil" } },
  { id: "learned", title: { bn: "শাস্ত্র ও বিদ্যা", en: "Learned works" } },
];

/** Each work's tradition, by slug; a work on a shelf goes with the rest of its shelf. */
const TRADITION_OF: Record<string, string> = {
  rigveda: "hindu",
  "samaveda-kauthuma": "hindu",
  "atharvaveda-paippalada": "hindu",
  "atharvaveda-shaunaka": "hindu",
  "yajurveda-kapishthala": "hindu",
  "yajurveda-kathaka": "hindu",
  "yajurveda-maitrayani": "hindu",
  "yajurveda-taittiriya": "hindu",
  "yajurveda-kanva": "hindu",
  "yajurveda-madhyandina": "hindu",
  ramayana: "hindu",
  mahabharata: "hindu",
  tipitaka: "buddhist",
  mulamadhyamakakarika: "buddhist",
  ratnavali: "buddhist",
  suhrllekha: "buddhist",
  sunyatasaptati: "buddhist",
  vigrahavyavartani: "buddhist",
  yuktisastika: "buddhist",
  caryapada: "buddhist",
  "buddhist-sanskrit": "buddhist",
  tanakh: "judeo-christian",
  septuagint: "judeo-christian",
  "samaritan-pentateuch": "judeo-christian",
  targums: "judeo-christian",
  peshitta: "judeo-christian",
  vulgate: "judeo-christian",
  "geez-bible": "judeo-christian",
  "new-testament": "judeo-christian",
  "dead-sea-scrolls": "jewish",
  mishnah: "jewish",
  yerushalmi: "jewish",
  bavli: "jewish",
  "mishneh-torah": "jewish",
  "guide-for-the-perplexed": "jewish",
  zohar: "jewish",
  "zohar-chadash": "jewish",
  "tikkunei-zohar": "jewish",
  quran: "islam",
  muwatta: "islam",
  bukhari: "islam",
  muslim: "islam",
  "ibn-majah": "islam",
  "abu-dawud": "islam",
  tirmidhi: "islam",
  nasai: "islam",
  "nawawi-40": "islam",
  "al-kafi": "islam",
  "man-la-yahduruhu-al-faqih": "islam",
  "tahdhib-al-ahkam": "islam",
  "al-istibsar": "islam",
  darimi: "islam",
  "al-adab-al-mufrad": "islam",
  "shamail-muhammadiyya": "islam",
  "riyad-as-salihin": "islam",
  "mishkat-al-masabih": "islam",
  "bulugh-al-maram": "islam",
  "musnad-ahmad": "islam",
  "nahj-al-balagha": "islam",
  "avesta-yasna": "zoroastrian",
  "avesta-visperad": "zoroastrian",
  "avesta-yashts": "zoroastrian",
  "avesta-videvdad": "zoroastrian",
  "avesta-khorda": "zoroastrian",
  "avesta-fragments": "zoroastrian",
  rudaki: "persian",
  shahnameh: "persian",
  "naser-khosrow": "persian",
  "rubaiyat-khayyam": "persian",
  rumi: "persian",
  saadi: "persian",
  "divan-hafez": "persian",
  "haft-awrang": "persian",
  bilgames: "mesopotamian",
  "gilgamesh-ob": "mesopotamian",
  "gilgamesh-mb": "mesopotamian",
  "gilgamesh-sb": "mesopotamian",
  "gilgamesh-na": "mesopotamian",
  "man-and-his-god": "mesopotamian",
  "dialogue-of-pessimism": "mesopotamian",
  "enuma-elish": "mesopotamian",
  "babylonian-theodicy": "mesopotamian",
  analects: "chinese",
  mengzi: "chinese",
  daodejing: "chinese",
  zhuangzi: "chinese",
  liezi: "chinese",
  daxue: "chinese",
  zhongyong: "chinese",
  shijing: "chinese",
  shujing: "chinese",
  yijing: "chinese",
  liji: "chinese",
  chunqiu: "chinese",
  "guru-granth-sahib": "sikh",
  tolkappiyam: "tamil",
  tirukkural: "tamil",
  ashtadhyayi: "learned",
};

/** A work's tradition's id; undefined for one not yet given one (the catalogue's test catches it). */
export const traditionOf = (work: Pick<ShastraWork, "slug">): string | undefined => TRADITION_OF[work.slug];

/** The ages, by the year (negative BCE) each begins: a work goes in the last that begins at or before it. */
export const AGES: Array<Group & { from: number }> = [
  { id: "before-1000-bce", from: -Infinity, title: { bn: "খ্রিস্টপূর্ব ১০০০-এর আগে", en: "Before 1000 BCE" } },
  { id: "1000-500-bce", from: -1000, title: { bn: "খ্রিস্টপূর্ব ১০০০–৫০০", en: "1000–500 BCE" } },
  { id: "500-0-bce", from: -500, title: { bn: "খ্রিস্টপূর্ব ৫০০ থেকে খ্রিস্টাব্দের শুরু", en: "500 BCE to the Common Era" } },
  { id: "0-500-ce", from: 0, title: { bn: "খ্রিস্টাব্দ ০–৫০০", en: "0–500 CE" } },
  { id: "after-500-ce", from: 500, title: { bn: "খ্রিস্টাব্দ ৫০০-এর পরে", en: "After 500 CE" } },
];

export const ageOf = (work: Pick<ShastraWork, "period">): string => [...AGES].reverse().find((age) => work.period >= age.from)!.id;

/** The originals' languages, by heading. A language a heading holds with another's goes under that one. */
const LANGUAGES: Record<string, Bilingual> = {
  sux: { bn: "সুমেরীয়", en: "Sumerian" },
  akk: { bn: "আক্কাদীয়", en: "Akkadian" },
  sa: { bn: "সংস্কৃত", en: "Sanskrit" },
  ae: { bn: "আবেস্তান", en: "Avestan" },
  he: { bn: "হিব্রু", en: "Hebrew" },
  lzh: { bn: "ধ্রুপদী চীনা", en: "Classical Chinese" },
  pi: { bn: "পালি", en: "Pali" },
  grc: { bn: "গ্রিক", en: "Greek" },
  ta: { bn: "তামিল", en: "Tamil" },
  arc: { bn: "আরামীয়", en: "Aramaic" },
  syc: { bn: "সিরীয়", en: "Syriac" },
  la: { bn: "লাতিন", en: "Latin" },
  gez: { bn: "গে'এজ", en: "Geʿez" },
  ar: { bn: "আরবি", en: "Arabic" },
  fa: { bn: "ফারসি", en: "Persian" },
  "bn-x-old": { bn: "প্রাচীন বাংলা", en: "Old Bengali" },
  pa: { bn: "পাঞ্জাবি", en: "Punjabi" },
};
// Samaritan Hebrew with Hebrew; Judeo-Arabic (Maimonides' Guide) with Arabic.
const UNDER: Record<string, string> = { smp: "he", jrb: "ar" };

/** The heading for a work's original: its first version's language. */
export const languageOf = (work: Pick<ShastraWork, "versions">): string => {
  const lang = work.versions[0]?.lang ?? "";
  return UNDER[lang] ?? lang;
};

export const languageTitle = (id: string): Bilingual => LANGUAGES[id] ?? { bn: id, en: id };

/**
 * A name, or what's typed in the contents' filter, folded every way it might be matched: without marks or case, and
 * as Sanskrit is (Bengali script by way of IAST, v and b as one), so "rigveda", "ṛgveda" and "ঋগ্বেদ" meet. Both
 * sides also lose ʾ and ʿ, and read sh as s and ri as r (Qurʾān, Gilgameš, Ṛgveda as typed in English).
 */
export function filterForms(text: string): string[] {
  const loose = (form: string) => form.replace(/[ʾʿ’']/g, "").replace(/sh/g, "s").replace(/ri/g, "r").replace(/\s+/g, " ").trim();
  const forms = [foldPlain(text), /[ঀ-৿]/.test(text) ? foldIndic(bengaliToDeva(text)) : foldRoman(text)];
  return [...new Set(forms.map(loose).filter(Boolean))];
}

/** A card's names folded into one key, to filter by. */
export const filterKey = (names: string[]): string => names.flatMap(filterForms).join(" | ");

/** Whether a query's words all stand in a key, in any of the query's forms. */
export const matchesFilter = (key: string, query: string): boolean => filterForms(query).some((form) => form.split(" ").every((word) => key.includes(word)));
