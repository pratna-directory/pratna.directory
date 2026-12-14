/**
 * Each work's lifeline (আয়ুরেখা), as the library draws it under the work's card: on a line from 3500 BCE to now,
 * when tradition says it began (dotted, and fading out at the left for a tradition that makes it timeless or older
 * than the line), when scholars think it was composed (a solid bar, or a point for a single year), and, where it was
 * first known in writing well after that, a marker for when (joined to the bar by a thin line). Years are negative
 * for BCE. Rough, by design: each window is the scholarly consensus as the work's own date line gives it (`date` in
 * its work.json), and the line is drawn too small for decades to matter.
 */

/** A tradition that puts the work before the line, or outside time (the Vedas as apauruṣeya). */
export const IMMEMORIAL = "immemorial";

export interface Lifeline {
  /** Where tradition puts it, if earlier than its composition. */
  tradition?: number | typeof IMMEMORIAL;
  /** When it was composed, compiled or redacted (orally or in writing); `to` left out for a single year. */
  from: number;
  to?: number;
  /** The earliest it's known in writing (the writing down, or its oldest copy), where that's after `to`. */
  written?: number;
}

/** The line's ends: 3500 BCE, about when writing begins, and now. */
export const LINE_START = -3500;
export const LINE_END = 2025;

/** Gilgameš's tradition: the king of Uruk the poems are about, of about 2700 BCE. */
const GILGAMESH = -2700;
/** The Torah, and the Oral Torah the Mishnah writes down, given to Moses at Sinai, by tradition about 1300 BCE. */
const SINAI = -1300;

export const LIFELINES: Record<string, Lifeline> = {
  // The Vedas are apauruṣeya, authored by no one, by tradition. Their oldest copies are late: the Ṛgveda's oldest
  // known manuscript is of 1464, the Vājasaneyi Saṃhitā's a Nepalese one of 1040.
  rigveda: { tradition: IMMEMORIAL, from: -1500, to: -1000, written: 1464 },
  "samaveda-kauthuma": { tradition: IMMEMORIAL, from: -1200, to: -1000 },
  "yajurveda-kanva": { tradition: IMMEMORIAL, from: -1100, to: -800 },
  "yajurveda-madhyandina": { tradition: IMMEMORIAL, from: -1100, to: -800, written: 1040 },
  "yajurveda-taittiriya": { tradition: IMMEMORIAL, from: -1100, to: -900 },
  "yajurveda-kathaka": { tradition: IMMEMORIAL, from: -1200, to: -1000 },
  "yajurveda-kapishthala": { tradition: IMMEMORIAL, from: -1200, to: -1000 },
  "yajurveda-maitrayani": { tradition: IMMEMORIAL, from: -1200, to: -1000 },
  "atharvaveda-shaunaka": { tradition: IMMEMORIAL, from: -1200, to: -1000 },
  "atharvaveda-paippalada": { tradition: IMMEMORIAL, from: -1200, to: -1000 },

  // The Avesta was oral until the Sasanians made its alphabet, about the 5th–6th century CE; the fragments are kept
  // in the Pahlavi books of the 9th.
  "avesta-yasna": { from: -1200, to: -500, written: 500 },
  "avesta-yashts": { from: -800, to: -500, written: 500 },
  "avesta-visperad": { from: -800, to: -500, written: 500 },
  "avesta-videvdad": { from: -500, to: -200, written: 500 },
  "avesta-khorda": { from: -800, to: -500, written: 500 },
  "avesta-fragments": { from: -800, to: -500, written: 900 },

  // Written on clay as they were composed; where the copies that survive are much later, the marker is theirs.
  bilgames: { tradition: GILGAMESH, from: -2100, to: -2000, written: -1800 },
  "gilgamesh-ob": { tradition: GILGAMESH, from: -1800, to: -1700 },
  "gilgamesh-mb": { tradition: GILGAMESH, from: -1400, to: -1100 },
  "gilgamesh-sb": { tradition: GILGAMESH, from: -1200, to: -1000, written: -700 },
  "gilgamesh-na": { tradition: GILGAMESH, from: -900, to: -600 },
  "enuma-elish": { from: -1200, to: -1100, written: -900 },
  "babylonian-theodicy": { from: -1100, to: -1000, written: -700 },
  "dialogue-of-pessimism": { from: -1500, to: -1000, written: -700 },
  "man-and-his-god": { from: -1800 },

  tanakh: { tradition: SINAI, from: -1000, to: -200 },
  "samaritan-pentateuch": { tradition: SINAI, from: -200, to: -100 },
  // The scrolls copied from the third century BCE to the Bar Kokhba revolt (135 CE).
  "dead-sea-scrolls": { from: -250, to: 135 },
  septuagint: { from: -250, to: 100 },
  targums: { from: 100, to: 800 },
  peshitta: { from: 150, to: 450 },
  vulgate: { from: 382, to: 405 },
  "geez-bible": { from: 400, to: 700 },
  "new-testament": { from: 50, to: 120 },
  mishnah: { tradition: SINAI, from: 10, to: 220 },
  yerushalmi: { from: 220, to: 400 },
  bavli: { from: 220, to: 600 },
  "mishneh-torah": { from: 1170, to: 1180 },
  "guide-for-the-perplexed": { from: 1186, to: 1190 },
  // Put by tradition in the mouth of Shimon bar Yochai, of the second century; written in Castile, mostly by Moses de
  // León, and first printed in 1558–60. The Zohar Chadash gathers what that printing left out, in Safed in 1597.
  zohar: { tradition: 150, from: 1270, to: 1300 },
  "zohar-chadash": { tradition: 150, from: 1270, to: 1340, written: 1597 },
  "tikkunei-zohar": { tradition: 150, from: 1300, to: 1325 },

  // Revealed 610–632; gathered into one codex under ʿUthmān, about 650.
  quran: { from: 610, to: 632, written: 650 },
  // The hadith go back by tradition to the Prophet's lifetime (610–632, the Shia books' to the imams' after it too);
  // each line is when its compiler gathered it.
  muwatta: { tradition: 610, from: 760, to: 795 },
  bukhari: { tradition: 610, from: 830, to: 846 },
  muslim: { tradition: 610, from: 850, to: 875 },
  "ibn-majah": { tradition: 610, from: 860, to: 887 },
  "abu-dawud": { tradition: 610, from: 860, to: 889 },
  tirmidhi: { tradition: 610, from: 870, to: 884 },
  nasai: { tradition: 610, from: 880, to: 915 },
  "nawawi-40": { tradition: 610, from: 1270 },
  "al-kafi": { tradition: 610, from: 900, to: 941 },
  "man-la-yahduruhu-al-faqih": { tradition: 610, from: 960, to: 991 },
  "tahdhib-al-ahkam": { tradition: 610, from: 1020, to: 1050 },
  "al-istibsar": { tradition: 610, from: 1030, to: 1060 },
  darimi: { tradition: 610, from: 840, to: 869 },
  "al-adab-al-mufrad": { tradition: 610, from: 840, to: 870 },
  "shamail-muhammadiyya": { tradition: 610, from: 860, to: 892 },
  "riyad-as-salihin": { tradition: 610, from: 1270 },
  "mishkat-al-masabih": { tradition: 610, from: 1337 },
  "bulugh-al-maram": { tradition: 610, from: 1420, to: 1449 },
  "musnad-ahmad": { tradition: 610, from: 820, to: 855 },
  "nahj-al-balagha": { tradition: 610, from: 1000, to: 1009 },
  // Rudaki's verses survive as later writers quote them, the earliest in Asadi's dictionary (about 1060); Khayyam's
  // rubāʿīs first quoted as his about a century after him.
  rudaki: { from: 910, to: 941, written: 1060 },
  shahnameh: { from: 977, to: 1010 },
  "naser-khosrow": { from: 1045, to: 1088 },
  "rubaiyat-khayyam": { from: 1070, to: 1131, written: 1223 },
  rumi: { from: 1244, to: 1273 },
  saadi: { from: 1250, to: 1291 },
  "divan-hafez": { from: 1340, to: 1390 },
  "haft-awrang": { from: 1468, to: 1485 },
  // Its hymns from Bābā Farīd's in the 13th century to the Gurus'; the Ādi Granth 1604, its final form 1706.
  "guru-granth-sahib": { from: 1200, to: 1706 },

  // Oral from the Buddha's time; written down at Aluvihāra in Sri Lanka in the 1st century BCE.
  tipitaka: { from: -450, to: -250, written: -29 },
  "buddhist-sanskrit": { from: -100, to: 1200 },
  mulamadhyamakakarika: { from: 150, to: 250 },
  ratnavali: { from: 150, to: 250 },
  suhrllekha: { from: 150, to: 250 },
  sunyatasaptati: { from: 150, to: 250 },
  vigrahavyavartani: { from: 150, to: 250 },
  yuktisastika: { from: 150, to: 250 },
  caryapada: { from: 750, to: 1200 },

  // The war at Kurukṣetra, by tradition at the start of the Kali Yuga, 3102 BCE.
  mahabharata: { tradition: -3102, from: -400, to: 400 },
  // Rāma's story is of the Tretā Yuga, ages before; its oldest dated manuscript is a Nepalese one of 1020.
  ramayana: { tradition: IMMEMORIAL, from: -500, to: 200, written: 1020 },
  ashtadhyayi: { from: -400, to: -350 },
  // Of the second Saṅgam, by tradition, which ended thousands of years before.
  tolkappiyam: { tradition: IMMEMORIAL, from: -200, to: 500 },
  // Tamil tradition dates Tiruvaḷḷuvar to 31 BCE.
  tirukkural: { tradition: -31, from: 450, to: 500 },

  analects: { from: -480, to: -300 },
  // Laozi, by tradition an older contemporary of Confucius.
  daodejing: { tradition: -550, from: -400, to: -300 },
  mengzi: { from: -320, to: -290 },
  zhuangzi: { from: -350, to: -200 },
  // Liezi, by tradition of the 5th century BCE.
  liezi: { tradition: -450, from: 300, to: 400 },
  // The Great Learning by tradition Confucius's and Zengzi's, the Mean Zisi's: both chapters of the Liji.
  daxue: { tradition: -480, from: -300, to: -200 },
  zhongyong: { tradition: -450, from: -300, to: -200 },
  shijing: { from: -1000, to: -600 },
  // The received text's 25 'old script' chapters appeared in the 4th century CE.
  shujing: { from: -1000, to: -300 },
  // By tradition from Fu Xi; the line texts of the Western Zhou, the Ten Wings later.
  yijing: { tradition: -1050, from: -850, to: -200 },
  liji: { from: -300, to: -50 },
  chunqiu: { from: -722, to: -481 },
};
