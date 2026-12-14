/**
 * প্রত্নশাস্ত্র: old texts in their original and in translation, read side by side. Each work is a folder in
 * content/shastra, built from the sources in assets/books by `npm run shastra`: work.json describes it, and each
 * chapter is a file of segments (paragraphs, or verses), one text per version, aligned by position.
 */

export interface Bilingual {
  bn: string;
  en: string;
}

export interface ShastraVersion {
  /** Short and stable: it keys the text in every segment, such as "jrb", "he" or "en". */
  id: string;
  /** For the HTML lang attribute. */
  lang: string;
  /** ISO 15924, for the font. */
  script: string;
  direction: "ltr" | "rtl";
  label: Bilingual;
  /** Who made it and when, such as "Samuel ibn Tibbon's Hebrew translation". */
  edition: Bilingual;
  source: string;
  license: Bilingual;
  /** The text as its author wrote it, rather than a translation. */
  original?: boolean;
  /**
   * Sanskrit stored in Devanagari, which the reader shows in Bengali script by default, or in Devanagari or IAST,
   * with a choice of how व is written. See src/lib/shastra/indic.ts.
   */
  sanskrit?: boolean;
  /** A padapāṭha: the words apart, with ऽ between a compound's members, which IAST writes as a hyphen. */
  padapatha?: boolean;
  /** Off until the reader turns it on, where a work has more versions than read well side by side. */
  hidden?: boolean;
  /**
   * Comments on the text rather than giving it: not a column, but shown in the text's commentary rows, as a menu of
   * its own above the text chooses. "commentary" is an explanation or commentary; "notes", footnotes, chosen apart.
   */
  comments?: "commentary" | "notes";
  /**
   * For notes: the versions whose marks they explain. They show when one of those is shown (a column, or the
   * commentary chosen), so their marks are on the page; where the page has none of them, they show anyway.
   */
  annotates?: string[];
  /**
   * Where this version lacks a segment, another version's text shown in its place (in that version's font), with a
   * note, unless that version is shown itself: the Neo-Assyrian cuneiform's column showing a line only a Babylonian
   * tablet keeps.
   */
  standIn?: {
    id: string;
    note: Bilingual;
    /** Shown on a page where this version has nothing, all of it the stand-in's (a song the translator left out). */
    always?: boolean;
  };
  /**
   * Stored romanised (IAST) rather than in Devanagari, as the Pali is, a third the size: the reader turns it into
   * Devanagari (src/lib/shastra/iast.ts), and from there into the script chosen, as for Sanskrit.
   */
  romanized?: boolean;
  /**
   * A layer: another version's text transliterated as it's read, never stored (src/lib/shastra/translit.ts). Into
   * Bengali script or roman letters; "other", for Sanskrit, into whichever of IAST and Bengali script isn't chosen.
   */
  layer?: VersionLayer;
  /**
   * A font of the script's own for this version, by the hand it's written in, such as the Neo-Assyrian hand of
   * cuneiform: a key of HANDS (src/lib/fonts/onDemand.ts), put before the script's font, which fills in the rest.
   */
  font?: string;
}

export interface VersionLayer {
  of: string;
  to: "beng" | "latn" | "hebr" | "other";
}

/** A text of its own inside a work, such as the Bhagavad Gītā in the Mahābhārata, and the chapters it spans. */
export interface ShastraInner {
  id: string;
  title: Bilingual;
  about: Bilingual;
  /** The addresses of its first and last chapters in the work. */
  from: string[];
  to: string[];
}

/** That a chapter belongs to a text inside its work: which text, the chapter's number in it, and its name there. */
export interface ShastraWithin {
  id: string;
  title: Bilingual;
  number: number;
  name?: Bilingual;
}

export interface ShastraChapterRef {
  /** When the chapter is part of a text inside the work, such as the Gītā in the Mahābhārata. */
  within?: ShastraWithin;
  /** The chapter's address under the work, such as ["1", "1"] for Part 1, Chapter 1, or ["letter"]. */
  ref: string[];
  label: Bilingual;
  /** The chapter number shown in a table of contents, when it has one. */
  number?: number;
  segments: number;
  /**
   * The chapter's name in the original's script, for a section listed by name (the Qurʾān's الفاتحة), in a hand's font
   * where it has one (a Gilgameš tablet's first line in cuneiform; see ShastraVersion's `font`).
   */
  original?: { text: string; lang: string; script: string; font?: string };
  /** The divisions above the chapter in its book, outermost first, such as Mūlapaṇṇāsa › Opammavagga. */
  levels?: Bilingual[];
}

export interface ShastraSection {
  id: string;
  title: Bilingual;
  /** Listed by name, each chapter with its number and its original name, rather than as a grid of numbers. */
  list?: boolean;
  /** The part of the work the section belongs to, such as the Tanakh's Torah: a heading over its sections. */
  group?: Bilingual;
  /** A part of that part, such as the Sutta Piṭaka's Khuddaka Nikāya: a heading under it, over its sections. */
  subgroup?: Bilingual;
  /** The section's own name in the original's script, such as a Tanakh book's בראשית, shown beside its title. */
  original?: { text: string; lang: string; script: string };
  chapters: ShastraChapterRef[];
  /**
   * Divisions of a section whose chapters are numbered pages, such as a Bavli tractate's perakim over its dafs: each
   * with its name, the number of the page it begins on, and, where it begins partway down that page, the number of
   * its first row there (13a:16). The contents group the page numbers under them.
   */
  parts?: Array<{ title: Bilingual; from: number; row?: string }>;
}

export interface ShastraWork {
  slug: string;
  /**
   * Built and kept, but not on the site: no page, contents entry, search index or packed chapters, until its text is
   * good enough to list (the Buddhist Sanskrit texts, uncorrected e-texts).
   */
  unlisted?: boolean;
  title: Bilingual;
  /** Its titles in the original, each in its script, and in a hand's font where it has one (see ShastraVersion's). */
  originalTitles: Array<{ text: string; lang: string; script: string; label: Bilingual; font?: string }>;
  author: Bilingual;
  date: Bilingual;
  /** Roughly when it was written, as a year (negative for BCE), to list the works in order. */
  period: number;
  about: Bilingual;
  /** What one segment is called, such as paragraph or verse. */
  segmentName: Bilingual;
  versions: ShastraVersion[];
  sections: ShastraSection[];
  /** Texts of their own inside the work, which the contents and the reader mark. */
  inner?: ShastraInner[];
  /**
   * Khila (supplements) the work carries after its own text, such as the Harivaṃśa after the Mahābhārata: their
   * sections, which the contents set apart and the reader marks as khila. They come from their own edition, so
   * they're their own version.
   */
  khila?: Array<{ title: Bilingual; about: Bilingual; sections: string[] }>;
  /**
   * Where the work stands in the library: a path of shelves, such as Vedas › Yajurveda › Black Yajurveda, each
   * with its place among its neighbours. The library groups works by it, and breadcrumbs show it.
   */
  shelf?: ShastraShelf[];
  /** The work's name on its shelf, where the shelf says the rest, such as Taittirīya Saṃhitā. */
  shelfTitle?: Bilingual;
  /**
   * A second way through the contents, by a printed edition's pages (the Zohar's dafs, in the Vilna edition's three
   * volumes), beside the sections (its parashot): what each way is called, and each volume's pages in order, each
   * with the chapter and the row it begins at. The contents switch between the two.
   */
  pages?: {
    sectionsTitle: Bilingual;
    title: Bilingual;
    volumes: Array<{ id: string; title: Bilingual; pages: Array<{ number: number; ref: string[]; row: string }> }>;
  };
}

export interface ShastraShelf {
  id: string;
  title: Bilingual;
  order: number;
  /** The shelf's name in the original's script, shown before its heading, as a work's original title is (Ša nagba īmuru). */
  original?: { text: string; lang: string; script: string; font?: string };
}

/** One segment: each version's text, keyed by version id. A version that lacks the segment has no key. */
export type ShastraSegment = Record<string, string>;

export interface ShastraChapter {
  ref: string[];
  label: Bilingual;
  /** Where the chapter sits, such as Part 1, for headings and citations. */
  section: Bilingual;
  /** When the chapter is part of a text inside the work, such as the Gītā in the Mahābhārata. */
  within?: ShastraWithin;
  /** The divisions above the chapter in its book, outermost first, such as Mūlapaṇṇāsa › Opammavagga. */
  levels?: Bilingual[];
  segments: ShastraSegment[];
  /**
   * What a segment's number is cited after, such as "1" for the Sāmaveda's SV 1.194 or "46" for HV 46.12, where
   * that isn't the chapter's address. Ending in a colon, it's joined to the number with nothing more: "2:" makes
   * the Quran's 2:255 and "Matt 5:" Matt 5:3.
   */
  cite?: string | Bilingual;
  /** The chapter's own name in its original language, shown under its heading, such as a sūra's البقرة; `font` as above. */
  heading?: { text: string; lang: string; script: string; gloss?: Bilingual; font?: string };
  /** Each segment's own number, such as a verse number, where it isn't simply its position; null for none. */
  numbers?: Array<string | null>;
  /** What each segment is, where it isn't a plain paragraph: a verse, a passage of prose, or a speaker's line. */
  kinds?: Array<SegmentKind>;
  /**
   * Segments the edition sets apart as not original: "bracketed", printed in its double brackets (SBLGNT's Mark
   * 16:9–20); "later", left out of it and taken from a later text. Null for the rest.
   */
  variants?: Array<"bracketed" | "later" | null>;
  /**
   * Where segments stand in a reference edition by which the work is cited, such as the Pali Text Society's for the
   * Tipiṭaka (D I 1: volume and page): given where one begins a new page, null where it goes on with the page before.
   */
  pages?: Array<string | null>;
  /**
   * The hand a version is in on this page, where it isn't the same on every page, as the Middle Babylonian Gilgameš
   * tablets' cuneiform: by version id, a key of HANDS, as ShastraVersion's `font`.
   */
  fonts?: Record<string, string>;
  /**
   * Facts about the chapter shown under its heading, each a label and its value: the Ṛgveda's sūkta's ṛṣi, devatā
   * and chandas, from the Anukramaṇī.
   */
  facts?: Array<{ label: Bilingual; value: Bilingual }>;
  /** A heading row's title, shown in the margin where a row's number goes (স্তবক ১), by segment; null for the rest. */
  titles?: Array<Bilingual | null>;
  /** The same passage in another work, linked under the heading: the Septuagint's chapter in the Tanakh, and back. */
  parallels?: ShastraParallel[];
}

/** A chapter's counterparts in another work: what they are (the Hebrew), that work, and its chapters. */
export interface ShastraParallel {
  lead: Bilingual;
  work: string;
  title: Bilingual;
  chapters: Array<{ ref: string[]; label: Bilingual }>;
}

/** "closing": a title that ends what it closes (Mettasuttaṃ, … niṭṭhitā), shown apart and without a number. */
/** "commentary": what comments on the text (an explanation, a commentary, notes), set apart from it. */
export type SegmentKind = "paragraph" | "verse" | "prose" | "speaker" | "closing" | "commentary";
