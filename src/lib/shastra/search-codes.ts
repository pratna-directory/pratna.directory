/**
 * The slash codes of প্রত্নশাস্ত্র's search, and a query read into words and codes. A code narrows the search: to
 * books (/mbh), groups of books (/veda), a part of a book (/tanakh.gen, /mbh.6, /tipitaka.dn), a text inside a
 * book (/gita) or a khila (/hv), a language (/sa, /en), the original or the translations (/orig, /trans), or to
 * whole words (/word). Words are all looked for in the same passage; "a phrase" is looked for as it stands, and
 * -word leaves out passages that have it. Shared by the search bars, which suggest codes, and the server.
 */

export interface Named {
  code: string;
  bn: string;
  en: string;
}

export const WORK_CODES: Array<Named & { slug: string }> = [
  { code: "bilgames", slug: "bilgames", bn: "বিলগামেশের সুমেরীয় কাব্য", en: "Sumerian poems of Bilgames" },
  { code: "gilob", slug: "gilgamesh-ob", bn: "গিলগামেশ (প্রাচীন ব্যাবিলনীয়)", en: "Gilgameš (Old Babylonian)" },
  { code: "gilmb", slug: "gilgamesh-mb", bn: "গিলগামেশ (মধ্য ব্যাবিলনীয়)", en: "Gilgameš (Middle Babylonian)" },
  { code: "gil", slug: "gilgamesh-sb", bn: "গিলগামেশ মহাকাব্য", en: "Epic of Gilgameš" },
  { code: "ee", slug: "enuma-elish", bn: "এনুমা এলিশ", en: "Enūma eliš" },
  { code: "theod", slug: "babylonian-theodicy", bn: "ব্যাবিলনীয় থিওডিসি", en: "Babylonian Theodicy" },
  { code: "dial", slug: "dialogue-of-pessimism", bn: "হতাশার সংলাপ", en: "Dialogue of Pessimism" },
  { code: "mhg", slug: "man-and-his-god", bn: "এক মানুষ ও তার দেবতা", en: "A Man and His God" },
  { code: "carya", slug: "caryapada", bn: "চর্যাপদ", en: "Caryāpada" },
  { code: "mmk", slug: "mulamadhyamakakarika", bn: "মূলমধ্যমককারিকা", en: "Mūlamadhyamakakārikā" },
  { code: "vv", slug: "vigrahavyavartani", bn: "বিগ্রহব্যাবর্তনী", en: "Vigrahavyāvartanī" },
  { code: "ratna", slug: "ratnavali", bn: "রত্নাবলী", en: "Ratnāvalī" },
  { code: "suhr", slug: "suhrllekha", bn: "সুহৃল্লেখ", en: "Suhṛllekha" },
  { code: "yukti", slug: "yuktisastika", bn: "যুক্তিষষ্টিকা", en: "Yuktiṣaṣṭikā" },
  { code: "sunyata", slug: "sunyatasaptati", bn: "শূন্যতাসপ্ততি", en: "Śūnyatāsaptati" },
  { code: "gilna", slug: "gilgamesh-na", bn: "গিলগামেশ (নব্য-আসিরীয় খণ্ড)", en: "Gilgameš (Neo-Assyrian fragments)" },
  { code: "rv", slug: "rigveda", bn: "ঋগ্বেদ", en: "Ṛgveda" },
  { code: "yasna", slug: "avesta-yasna", bn: "যস্ন", en: "Yasna" },
  { code: "vr", slug: "avesta-visperad", bn: "ভিস্পেরদ", en: "Visperad" },
  { code: "vd", slug: "avesta-videvdad", bn: "ভীদেবদাদ", en: "Vīdēvdād" },
  { code: "yt", slug: "avesta-yashts", bn: "যশ্ত", en: "Yašts" },
  { code: "ka", slug: "avesta-khorda", bn: "খোর্দা আবেস্তা", en: "Khorda Avesta" },
  { code: "avfr", slug: "avesta-fragments", bn: "আবেস্তার ক্ষুদ্র গ্রন্থ ও খণ্ড", en: "Smaller Avestan texts" },
  { code: "sv", slug: "samaveda-kauthuma", bn: "সামবেদ (কৌথুম)", en: "Sāmaveda (Kauthuma)" },
  { code: "ts", slug: "yajurveda-taittiriya", bn: "তৈত্তিরীয় সংহিতা", en: "Taittirīya Saṃhitā" },
  { code: "ms", slug: "yajurveda-maitrayani", bn: "মৈত্রায়ণী সংহিতা", en: "Maitrāyaṇī Saṃhitā" },
  { code: "ks", slug: "yajurveda-kathaka", bn: "কাঠক সংহিতা", en: "Kāṭhaka Saṃhitā" },
  { code: "kaps", slug: "yajurveda-kapishthala", bn: "কপিষ্ঠল-কঠ সংহিতা", en: "Kapiṣṭhala-Kaṭha Saṃhitā" },
  { code: "vsm", slug: "yajurveda-madhyandina", bn: "বাজসনেয়ী সংহিতা, মাধ্যন্দিন", en: "Vājasaneyi Saṃhitā, Mādhyandina" },
  { code: "vsk", slug: "yajurveda-kanva", bn: "বাজসনেয়ী সংহিতা, কাণ্ব", en: "Vājasaneyi Saṃhitā, Kāṇva" },
  { code: "avs", slug: "atharvaveda-shaunaka", bn: "অথর্ববেদ (শৌনক)", en: "Atharvaveda (Śaunaka)" },
  { code: "avp", slug: "atharvaveda-paippalada", bn: "অথর্ববেদ (পৈপ্পলাদ)", en: "Atharvaveda (Paippalāda)" },
  { code: "ram", slug: "ramayana", bn: "রামায়ণ", en: "Rāmāyaṇa" },
  { code: "mbh", slug: "mahabharata", bn: "মহাভারত", en: "Mahābhārata" },
  { code: "tipitaka", slug: "tipitaka", bn: "তিপিটক", en: "Tipiṭaka" },
  { code: "analects", slug: "analects", bn: "লুনইউ (কনফুসিয়াসের কথোপকথন)", en: "Analects" },
  { code: "ddj", slug: "daodejing", bn: "দাও দে জিং", en: "Daodejing" },
  { code: "mengzi", slug: "mengzi", bn: "মেংজি", en: "Mengzi" },
  { code: "zhuangzi", slug: "zhuangzi", bn: "ঝুয়াংজি", en: "Zhuangzi" },
  { code: "liezi", slug: "liezi", bn: "লিয়েজি", en: "Liezi" },
  { code: "daxue", slug: "daxue", bn: "তাশুয়ে", en: "Daxue" },
  { code: "zhongyong", slug: "zhongyong", bn: "চ়োংইয়োং", en: "Zhongyong" },
  { code: "shijing", slug: "shijing", bn: "ষিচিং", en: "Shijing" },
  { code: "shujing", slug: "shujing", bn: "ষুচিং", en: "Shujing" },
  { code: "yijing", slug: "yijing", bn: "ইচিং", en: "Yijing" },
  { code: "liji", slug: "liji", bn: "লিচি", en: "Liji" },
  { code: "chunqiu", slug: "chunqiu", bn: "ছ়ুন্‌ছিউ", en: "Chunqiu" },
  { code: "tanakh", slug: "tanakh", bn: "তানাখ", en: "Tanakh" },
  { code: "lxx", slug: "septuagint", bn: "সেপ্টুয়াজিন্ট", en: "Septuagint" },
  { code: "sp", slug: "samaritan-pentateuch", bn: "শমরীয় তোরাহ", en: "Samaritan Pentateuch" },
  { code: "tg", slug: "targums", bn: "তারগুম", en: "Targums" },
  { code: "pesh", slug: "peshitta", bn: "পেশিত্তা", en: "Peshitta" },
  { code: "vulg", slug: "vulgate", bn: "ভালগেট", en: "Vulgate" },
  { code: "geez", slug: "geez-bible", bn: "গে'এজ বাইবেল", en: "Geʿez Bible" },
  { code: "dss", slug: "dead-sea-scrolls", bn: "মৃত সাগরের পুঁথি", en: "Dead Sea Scrolls" },
  { code: "mishnah", slug: "mishnah", bn: "মিশনাহ", en: "Mishnah" },
  { code: "yerushalmi", slug: "yerushalmi", bn: "জেরুজালেম তালমুদ", en: "Jerusalem Talmud" },
  { code: "bavli", slug: "bavli", bn: "ব্যাবিলনীয় তালমুদ", en: "Babylonian Talmud" },
  { code: "mt", slug: "mishneh-torah", bn: "মিশনেহ তোরাহ", en: "Mishneh Torah" },
  { code: "zohar", slug: "zohar", bn: "জোহার", en: "Zohar" },
  { code: "zch", slug: "zohar-chadash", bn: "জোহার হাদাশ", en: "Zohar Chadash" },
  { code: "tz", slug: "tikkunei-zohar", bn: "তিক্কুনেই জোহার", en: "Tikkunei Zohar" },
  { code: "nt", slug: "new-testament", bn: "নূতন নিয়ম", en: "New Testament" },
  { code: "quran", slug: "quran", bn: "কুরআন", en: "Qurʾān" },
  { code: "muwatta", slug: "muwatta", bn: "মুয়াত্তা মালিক", en: "Muwaṭṭaʾ of Mālik" },
  { code: "bukhari", slug: "bukhari", bn: "সহিহ বুখারি", en: "Ṣaḥīḥ al-Bukhārī" },
  { code: "muslim", slug: "muslim", bn: "সহিহ মুসলিম", en: "Ṣaḥīḥ Muslim" },
  { code: "ibnmajah", slug: "ibn-majah", bn: "সুনানে ইবনে মাজাহ", en: "Sunan Ibn Mājah" },
  { code: "abudawud", slug: "abu-dawud", bn: "সুনানে আবু দাউদ", en: "Sunan Abī Dāwūd" },
  { code: "tirmidhi", slug: "tirmidhi", bn: "জামে তিরমিজি", en: "Jāmiʿ at-Tirmidhī" },
  { code: "nasai", slug: "nasai", bn: "সুনানে নাসাঈ", en: "Sunan an-Nasāʾī" },
  { code: "nawawi", slug: "nawawi-40", bn: "নববির চল্লিশ হাদিস", en: "An-Nawawī's Forty Hadith" },
  { code: "kafi", slug: "al-kafi", bn: "আল-কাফি", en: "Al-Kāfī" },
  { code: "faqih", slug: "man-la-yahduruhu-al-faqih", bn: "মান লা ইয়াহদুরুহুল ফকিহ", en: "Man Lā Yaḥḍuruhu al-Faqīh" },
  { code: "tahdhib", slug: "tahdhib-al-ahkam", bn: "তাহজিবুল আহকাম", en: "Tahdhīb al-Aḥkām" },
  { code: "istibsar", slug: "al-istibsar", bn: "আল-ইস্তিবসার", en: "Al-Istibṣār" },
  { code: "darimi", slug: "darimi", bn: "সুনানে দারিমি", en: "Sunan ad-Dārimī" },
  { code: "adab", slug: "al-adab-al-mufrad", bn: "আল-আদাবুল মুফরাদ", en: "Al-Adab al-Mufrad" },
  { code: "shamail", slug: "shamail-muhammadiyya", bn: "শামায়েলে তিরমিজি", en: "Ash-Shamāʾil al-Muḥammadiyya" },
  { code: "riyad", slug: "riyad-as-salihin", bn: "রিয়াদুস সালিহিন", en: "Riyāḍ aṣ-Ṣāliḥīn" },
  { code: "mishkat", slug: "mishkat-al-masabih", bn: "মিশকাতুল মাসাবিহ", en: "Mishkāt al-Maṣābīḥ" },
  { code: "bulugh", slug: "bulugh-al-maram", bn: "বুলুগুল মারাম", en: "Bulūgh al-Marām" },
  { code: "ahmad", slug: "musnad-ahmad", bn: "মুসনাদে আহমদ", en: "The Musnad of Aḥmad" },
  { code: "nahj", slug: "nahj-al-balagha", bn: "নাহজুল বালাগা", en: "Nahj al-Balāgha" },
  { code: "rudaki", slug: "rudaki", bn: "রুদাকির কবিতা", en: "Poems of Rudaki" },
  { code: "shahnameh", slug: "shahnameh", bn: "শাহনামা", en: "Shahnameh" },
  { code: "naser", slug: "naser-khosrow", bn: "নাসির খসরুর রচনাবলি", en: "Works of Naser Khosrow" },
  { code: "khayyam", slug: "rubaiyat-khayyam", bn: "খৈয়ামের রুবাইয়াত", en: "Rubāʿiyāt of Khayyam" },
  { code: "rumi", slug: "rumi", bn: "রুমির রচনাবলি", en: "Works of Rumi" },
  { code: "saadi", slug: "saadi", bn: "সাদির রচনাবলি", en: "Works of Saadi" },
  { code: "hafez", slug: "divan-hafez", bn: "দিওয়ান-ই হাফিজ", en: "Dīvān of Hafez" },
  { code: "jami", slug: "haft-awrang", bn: "হফত আওরং (জামি)", en: "Haft Awrang (Jami)" },
  { code: "guide", slug: "guide-for-the-perplexed", bn: "দালালাতুল হায়িরীন", en: "Guide for the Perplexed" },
  { code: "ggs", slug: "guru-granth-sahib", bn: "গুরু গ্রন্থ সাহিব", en: "Guru Granth Sahib" },
  { code: "panini", slug: "ashtadhyayi", bn: "অষ্টাধ্যায়ী (পাণিনি)", en: "Aṣṭādhyāyī (Pāṇini)" },
  { code: "tolk", slug: "tolkappiyam", bn: "তোল্কাপ্পিয়ম", en: "Tolkāppiyam" },
  { code: "kural", slug: "tirukkural", bn: "তিরুক্কুরল়", en: "Tirukkuṟaḷ" },
];

const VEDIC = ["rigveda", "samaveda-kauthuma", "yajurveda-taittiriya", "yajurveda-maitrayani", "yajurveda-kathaka", "yajurveda-kapishthala", "yajurveda-madhyandina", "yajurveda-kanva", "atharvaveda-shaunaka", "atharvaveda-paippalada"];

export const GROUP_CODES: Array<Named & { slugs: string[] }> = [
  { code: "avesta", slugs: ["avesta-yasna", "avesta-visperad", "avesta-videvdad", "avesta-yashts", "avesta-khorda", "avesta-fragments"], bn: "আবেস্তা, সব গ্রন্থ", en: "The Avesta, every book" },
  { code: "gilgamesh", slugs:["bilgames", "gilgamesh-ob", "gilgamesh-mb", "gilgamesh-sb", "gilgamesh-na"], bn: "গিলগামেশ, সব পাঠ", en: "Gilgameš, every version" },
  { code: "persian", slugs: ["rudaki", "shahnameh", "naser-khosrow", "rubaiyat-khayyam", "rumi", "saadi", "divan-hafez", "haft-awrang"], bn: "ফারসি ধ্রুপদী সাহিত্য, সব গ্রন্থ", en: "Classical Persian literature, every work" },
  { code: "nagarjuna", slugs: ["mulamadhyamakakarika", "vigrahavyavartani", "ratnavali", "suhrllekha", "yuktisastika", "sunyatasaptati"], bn: "নাগার্জুন, সব গ্রন্থ", en: "Nāgārjuna, every work" },
  { code: "wisdom", slugs: ["babylonian-theodicy", "dialogue-of-pessimism", "man-and-his-god"], bn: "মেসোপটেমীয় প্রজ্ঞাসাহিত্য", en: "Mesopotamian wisdom literature" },
  { code: "veda", slugs: VEDIC, bn: "চার বেদ", en: "The four Vedas" },
  { code: "yv", slugs: VEDIC.filter((slug) => slug.startsWith("yajurveda")), bn: "যজুর্বেদ, সব শাখা", en: "Yajurveda, every recension" },
  { code: "kyv", slugs: VEDIC.filter((slug) => /taittiriya|maitrayani|kathaka|kapishthala/.test(slug)), bn: "কৃষ্ণ যজুর্বেদ", en: "Black Yajurveda" },
  { code: "syv", slugs: ["yajurveda-madhyandina", "yajurveda-kanva"], bn: "শুক্ল যজুর্বেদ", en: "White Yajurveda" },
  { code: "av", slugs: ["atharvaveda-shaunaka", "atharvaveda-paippalada"], bn: "অথর্ববেদ, দুই শাখা", en: "Atharvaveda, both recensions" },
  { code: "itihasa", slugs: ["ramayana", "mahabharata"], bn: "রামায়ণ আর মহাভারত", en: "Rāmāyaṇa and Mahābhārata" },
  { code: "jewish", slugs: ["tanakh", "targums", "mishnah", "yerushalmi", "bavli", "mishneh-torah", "guide-for-the-perplexed", "zohar", "zohar-chadash", "tikkunei-zohar"], bn: "ইহুদি গ্রন্থ", en: "Jewish texts" },
  { code: "talmud", slugs: ["yerushalmi", "bavli"], bn: "দুই তালমুদ", en: "Both Talmuds" },
  { code: "zoharim", slugs: ["zohar", "zohar-chadash", "tikkunei-zohar"], bn: "জোহার, সব গ্রন্থ", en: "The Zohar, every book" },
  { code: "hadith", slugs: ["muwatta", "bukhari", "muslim", "ibn-majah", "abu-dawud", "tirmidhi", "nasai", "nawawi-40", "al-kafi", "man-la-yahduruhu-al-faqih", "tahdhib-al-ahkam", "al-istibsar", "darimi", "al-adab-al-mufrad", "shamail-muhammadiyya", "riyad-as-salihin", "mishkat-al-masabih", "bulugh-al-maram", "musnad-ahmad", "nahj-al-balagha"], bn: "হাদিস, সব গ্রন্থ", en: "Hadith, every collection" },
  { code: "sitta", slugs: ["bukhari", "muslim", "abu-dawud", "tirmidhi", "nasai", "ibn-majah"], bn: "সিহাহ সিত্তাহ (ছয় সুন্নি হাদিসগ্রন্থ)", en: "The six Sunni collections (al-Kutub as-Sitta)" },
  { code: "arbaa", slugs: ["al-kafi", "man-la-yahduruhu-al-faqih", "tahdhib-al-ahkam", "al-istibsar"], bn: "শিয়া হাদিসের চার গ্রন্থ", en: "The Four Books of Shia hadith" },
  { code: "hb", slugs: ["tanakh", "samaritan-pentateuch", "septuagint", "targums", "peshitta", "vulgate", "geez-bible"], bn: "বাইবেলের প্রাচীন পাঠ ও অনুবাদ", en: "Ancient texts and versions of the Bible" },
];

/** Texts inside a book, and khila after it. */
export const PART_CODES: Array<Named & { slug: string; within?: string; khila?: boolean }> = [
  { code: "gita", slug: "mahabharata", within: "gita", bn: "ভগবদ্গীতা (মহাভারতের ভেতরে)", en: "Bhagavad Gītā (within the Mahābhārata)" },
  { code: "hv", slug: "mahabharata", khila: true, bn: "হরিবংশ (মহাভারতের খিল)", en: "Harivaṃśa (the Mahābhārata's khila)" },
  { code: "rvkh", slug: "rigveda", khila: true, bn: "ঋগ্বেদের খিল", en: "The Ṛgveda's khila" },
];

export const LANG_CODES: Array<Named & { lang: string }> = [
  { code: "sux", lang: "sux", bn: "সুমেরীয়", en: "Sumerian" },
  { code: "akk", lang: "akk", bn: "আক্কাদীয়", en: "Akkadian" },
  { code: "sa", lang: "sa", bn: "সংস্কৃত", en: "Sanskrit" },
  { code: "ae", lang: "ae", bn: "আবেস্তীয়", en: "Avestan" },
  { code: "pi", lang: "pi", bn: "পালি", en: "Pali" },
  { code: "obn", lang: "bn-x-old", bn: "প্রাচীন বাংলা", en: "Old Bengali" },
  { code: "bn", lang: "bn", bn: "বাংলা", en: "Bengali" },
  { code: "he", lang: "he", bn: "হিব্রু", en: "Hebrew" },
  { code: "arc", lang: "arc", bn: "আরামীয় (তালমুদ, তারগুম)", en: "Aramaic (the Talmuds, the Targums)" },
  { code: "syc", lang: "syc", bn: "সিরীয়", en: "Syriac" },
  { code: "gez", lang: "gez", bn: "গে'এজ", en: "Geʿez" },
  { code: "smp", lang: "smp", bn: "শমরীয় হিব্রু", en: "Samaritan Hebrew" },
  { code: "ar", lang: "ar", bn: "আরবি", en: "Arabic" },
  { code: "fa", lang: "fa", bn: "ফারসি", en: "Persian" },
  { code: "jrb", lang: "jrb", bn: "জুডিও-আরবি", en: "Judeo-Arabic" },
  { code: "grc", lang: "grc", bn: "গ্রিক", en: "Greek" },
  { code: "la", lang: "la", bn: "লাতিন", en: "Latin" },
  { code: "pa", lang: "pa", bn: "পাঞ্জাবি (গুরমুখী)", en: "Punjabi (Gurmukhi)" },
  { code: "zh", lang: "lzh", bn: "ধ্রুপদী চীনা", en: "Classical Chinese" },
  { code: "ta", lang: "ta", bn: "তামিল", en: "Tamil" },
  { code: "en", lang: "en", bn: "ইংরেজি", en: "English" },
];

export const KIND_CODES: Array<Named & { kind: "original" | "translation" }> = [
  { code: "orig", kind: "original", bn: "কেবল মূল পাঠ (আর তার অন্য রূপ, যেমন পদপাঠ)", en: "The original text only (and its other forms, such as the padapāṭha)" },
  { code: "trans", kind: "translation", bn: "কেবল অনুবাদ", en: "Translations only" },
];

export const MODE_CODES: Named[] = [{ code: "word", bn: "পুরো শব্দ মেলাবে, শব্দের ভেতরের অংশ নয়", en: "Whole words only, not parts of words" }];

/** Every code that stands alone, for suggestions. */
export const ALL_CODES: Named[] = [...WORK_CODES, ...GROUP_CODES, ...PART_CODES, ...LANG_CODES, ...KIND_CODES, ...MODE_CODES];

export interface QueryTerm {
  text: string;
  negate: boolean;
}

export interface ParsedQuery {
  terms: QueryTerm[];
  /** The books searched: null for every book. */
  works: string[] | null;
  /** Parts of books: a section of a book (/tanakh.gen), a text inside it (/gita) or its khila (/hv). */
  parts: Array<{ slug: string; section?: string; within?: string; khila?: boolean }>;
  langs: string[];
  kind: "original" | "translation" | null;
  word: boolean;
  /** Codes not understood, to say so. */
  unknown: string[];
}

/** A query read into its words and phrases, and its codes. */
export function parseQuery(query: string): ParsedQuery {
  const parsed: ParsedQuery = { terms: [], works: null, parts: [], langs: [], kind: null, word: false, unknown: [] };
  const works = new Set<string>();
  for (const match of query.matchAll(/(-?)"([^"]+)"|(\S+)/g)) {
    if (match[2] !== undefined) {
      if (match[2].trim()) parsed.terms.push({ text: match[2].trim(), negate: match[1] === "-" });
      continue;
    }
    const token = match[3];
    if (token.startsWith("/") && token.length > 1) {
      const code = token.slice(1).toLowerCase();
      const [head, section] = code.split(/\.(.*)/s);
      const work = WORK_CODES.find((each) => each.code === head);
      if (work && section) {
        works.add(work.slug);
        parsed.parts.push({ slug: work.slug, section });
        continue;
      }
      if (work) works.add(work.slug);
      else if (GROUP_CODES.some((each) => each.code === code)) GROUP_CODES.find((each) => each.code === code)!.slugs.forEach((slug) => works.add(slug));
      else if (PART_CODES.some((each) => each.code === code)) {
        const part = PART_CODES.find((each) => each.code === code)!;
        works.add(part.slug);
        parsed.parts.push({ slug: part.slug, within: part.within, khila: part.khila });
      } else if (LANG_CODES.some((each) => each.code === code)) parsed.langs.push(LANG_CODES.find((each) => each.code === code)!.lang);
      else if (KIND_CODES.some((each) => each.code === code)) parsed.kind = KIND_CODES.find((each) => each.code === code)!.kind;
      else if (code === "word") parsed.word = true;
      else parsed.unknown.push(token);
      continue;
    }
    if (token.startsWith("-") && token.length > 1) parsed.terms.push({ text: token.slice(1), negate: true });
    else parsed.terms.push({ text: token, negate: false });
  }
  if (works.size) parsed.works = [...works];
  return parsed;
}

/** The code a book is searched by, such as mbh, for the search bar on its page. */
export const codeOfWork = (slug: string) => WORK_CODES.find((each) => each.slug === slug)?.code;
