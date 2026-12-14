import { onDemandStylesheetUrl } from "@/lib/fonts/onDemand";

/**
 * The fonts a reader can pick on the reading pages (the font menus in ShastraReader), besides the site's own: one
 * menu for each script on the page, and Roman in two, since a transliteration needs every mark and a translation
 * doesn't. A choice goes before the site's font in the stack, so whatever it lacks still comes from the site's.
 * Each loads only once picked: the site's own from public/fonts/reader (scripts/build-reader-fonts.py, from
 * assets/fonts), the rest from Google Fonts.
 */
export interface FontChoice {
  id: string;
  name: string;
  /** The CSS family, or the variable of one the site serves. */
  family: string;
  /** The stylesheet that loads it. */
  stylesheet?: string;
  /** How much of the texts' transliteration it shows whole, in per cent, shown beside its name. */
  coverage?: number;
}

/** A part of a menu, under a heading where the menu has more than one. */
export interface FontGroup {
  label?: { bn: string; en: string };
  fonts: FontChoice[];
}

const google = (family: string): FontChoice => ({
  id: family.toLowerCase().replace(/ /g, "-"),
  name: family,
  family: `"${family}"`,
  stylesheet: onDemandStylesheetUrl(family),
});
const own = (id: string, name: string): FontChoice => ({ id, name, family: `"pk-${id}"`, stylesheet: `/fonts/reader/${id}.css` });
const doulos: FontChoice = { id: "doulos-sil", name: "Doulos SIL", family: "var(--font-ipa)" };

/** Roman translations: the fonts made for easier reading first, then by kind. */
const ROMAN_TRANSLATIONS: FontGroup[] = [
  {
    label: { bn: "সহজে পড়ার জন্য", en: "Easier reading" },
    fonts: [own("opendyslexic", "OpenDyslexic"), own("andika", "Andika")],
  },
  {
    label: { bn: "সেরিফ", en: "Serif" },
    fonts: [
      own("charis", "Charis"),
      own("gentium", "Gentium"),
      google("EB Garamond"),
      own("cmu-serif", "CMU Serif"),
      google("Noto Serif"),
      own("dejavu-serif", "DejaVu Serif"),
      own("cmu-concrete", "CMU Concrete"),
      doulos,
      own("cmu-classical", "CMU Classical Serif"),
      own("cmu-upright-italic", "CMU Serif Upright Italic"),
      own("dejavu-serif-condensed", "DejaVu Serif Condensed"),
    ],
  },
  {
    label: { bn: "স্যান্স-সেরিফ", en: "Sans-serif" },
    fonts: [own("dejavu-sans", "DejaVu Sans"), own("cmu-sans", "CMU Sans Serif"), own("cmu-bright", "CMU Bright"), own("dejavu-sans-condensed", "DejaVu Sans Condensed"), own("cmu-sans-demi-condensed", "CMU Sans Serif Demi Condensed")],
  },
  {
    label: { bn: "টাইপরাইটার", en: "Typewriter" },
    fonts: [own("cmu-typewriter", "CMU Typewriter"), own("cmu-typewriter-variable", "CMU Typewriter Variable Width"), own("dejavu-sans-mono", "DejaVu Sans Mono")],
  },
];

/** A font with how much of the texts' transliteration it shows whole. */
const showing = (font: FontChoice, coverage: number): FontChoice => ({ ...font, coverage });

/**
 * Roman originals and transliterations (Avestan, Akkadian, Pali variants): only the fonts that show nearly all of the
 * reading texts' Roman letters whole, every letter there and every mark in place, as `scripts/build-reader-fonts.py
 * --report` measured it (December 2026), most first; each shows its share. Left out, below 95%: DejaVu (about 94.5%),
 * and Google's Noto Serif and EB Garamond,
 * whose cut drops the marks outside its subsets (the caron, the ring, the tilde below), as it did Newsreader's.
 */
const ROMAN_ORIGINALS: FontGroup[] = [
  {
    label: { bn: "সব চিহ্নসহ", en: "Every mark" },
    fonts: [showing(own("charis", "Charis"), 100), showing(own("gentium", "Gentium"), 100), showing(doulos, 100), showing(own("andika", "Andika"), 100)],
  },
  // OpenDyslexic lacks ḫ, ʾ ʿ and ₓ; the CMU fonts the tilde below and a few more.
  {
    label: { bn: "দু-একটি চিহ্ন বাদে", en: "Nearly every mark" },
    fonts: [
      showing(own("opendyslexic", "OpenDyslexic"), 99.1),
      showing(own("cmu-serif", "CMU Serif"), 97.7),
      showing(own("cmu-concrete", "CMU Concrete"), 97.7),
      showing(own("cmu-sans", "CMU Sans Serif"), 97.7),
      showing(own("cmu-bright", "CMU Bright"), 97.7),
      showing(own("cmu-typewriter", "CMU Typewriter"), 97.7),
      showing(own("cmu-typewriter-variable", "CMU Typewriter Variable Width"), 97.2),
      showing(own("cmu-sans-demi-condensed", "CMU Sans Serif Demi Condensed"), 97.2),
      showing(own("cmu-classical", "CMU Classical Serif"), 96.6),
      showing(own("cmu-upright-italic", "CMU Serif Upright Italic"), 96.6),
    ],
  },
];

/** Greek: the fonts that show all of the texts' polytonic Greek (the report again), serif first. */
const GREEK: FontGroup[] = [
  {
    label: { bn: "সেরিফ", en: "Serif" },
    fonts: [own("gentium", "Gentium"), own("cmu-serif", "CMU Serif"), own("cmu-concrete", "CMU Concrete"), own("dejavu-serif", "DejaVu Serif"), google("Noto Serif"), own("cmu-classical", "CMU Classical Serif")],
  },
  { label: { bn: "স্যান্স-সেরিফ", en: "Sans-serif" }, fonts: [google("GFS Neohellenic"), own("dejavu-sans", "DejaVu Sans"), own("cmu-sans", "CMU Sans Serif"), own("cmu-bright", "CMU Bright")] },
  { label: { bn: "সহজে পড়ার জন্য", en: "Easier reading" }, fonts: [own("opendyslexic", "OpenDyslexic")] },
];

/** Each menu's fonts, after the site's own (SITE_FONT). A script with none has no menu. */
export const FONT_MENUS: Partial<Record<string, FontGroup[]>> = {
  Latn: ROMAN_TRANSLATIONS,
  "Latn:original": ROMAN_ORIGINALS,
  Beng: [{ fonts: [google("Noto Serif Bengali"), google("Noto Sans Bengali"), google("Hind Siliguri"), google("Anek Bangla")] }],
  Deva: [{ fonts: [google("Noto Serif Devanagari"), google("Noto Sans Devanagari")] }],
  // For the Bible's Hebrew, with its vowels and cantillation: Ezra SIL, after the Biblia Hebraica
  // Stuttgartensia's type (its SR variant "with modified cantillation", as the font puts it).
  Hebr: [
    { label: { bn: "বাইবেলের হিব্রুর জন্য", en: "For Biblical Hebrew" }, fonts: [own("ezra-sil", "Ezra SIL"), own("ezra-sil-sr", "Ezra SIL SR")] },
    { label: { bn: "অন্যান্য", en: "Others" }, fonts: [google("Frank Ruhl Libre"), google("David Libre"), google("Noto Rashi Hebrew")] },
  ],
  Arab: [{ fonts: [google("Amiri Quran"), google("Scheherazade New"), google("Noto Naskh Arabic")] }],
  // Persian: another Nastaʿlīq, then Naskh for those who read it more easily.
  Aran: [{ fonts: [google("Noto Nastaliq Urdu")] }, { label: { bn: "নাসখ", en: "Naskh" }, fonts: [google("Vazirmatn"), google("Noto Naskh Arabic"), google("Amiri")] }],
  Grek: GREEK,
  Syrc: [{ fonts: [google("Idiqlat"), google("Noto Sans Syriac Eastern"), google("Noto Sans Syriac Western")] }],
  Ethi: [{ fonts: [google("Abyssinica SIL"), google("Noto Sans Ethiopic")] }],
  Hant: [{ fonts: [google("Noto Sans TC"), google("LXGW WenKai TC")] }],
  Guru: [{ fonts: [google("Noto Sans Gurmukhi"), google("Mukta Mahee")] }],
  Taml: [{ fonts: [google("Noto Sans Tamil"), google("Mukta Malar")] }],
  Tibt: [{ fonts: [own("tibetan-machine-uni", "Tibetan Machine Uni"), google("Jomolhari")] }],
  Avst: [{ fonts: [google("Noto Sans Avestan")] }],
  Mong: [{ fonts: [google("Noto Sans Mongolian")] }],
  // Cuneiform: the site's Old Babylonian forms, then Noto's.
  Xsux: [
    {
      label: { bn: "পুরোনো ব্যাবিলনীয়", en: "Old Babylonian" },
      fonts: [{ id: "cuneiform-ob", name: "Cuneiform OB", family: "var(--font-xsux)" }],
    },
    { label: { bn: "অন্যান্য", en: "Others" }, fonts: [google("Noto Sans Cuneiform")] },
  ],
};

/** A menu's key: its script's code, but Roman originals and transliterations have a menu of their own. */
export const menuKey = (code: string, kind: "original" | "translation") => (code === "Latn" && kind === "original" ? "Latn:original" : code);

/** The font of a menu's choice, by its id. */
export const fontChoice = (key: string, id: string | undefined) => (id ? FONT_MENUS[key]?.flatMap((group) => group.fonts).find((font) => font.id === id) : undefined);

/** The site's own font for each menu, its first entry; cuneiform's is each text's own hand. */
export const SITE_FONT: Record<string, { bn: string; en: string }> = {
  Latn: { bn: "Newsreader", en: "Newsreader" },
  "Latn:original": { bn: "Newsreader", en: "Newsreader" },
  Beng: { bn: "Tiro Bangla", en: "Tiro Bangla" },
  Deva: { bn: "Tiro Devanagari Sanskrit", en: "Tiro Devanagari Sanskrit" },
  Hebr: { bn: "Noto Serif Hebrew", en: "Noto Serif Hebrew" },
  Arab: { bn: "Amiri", en: "Amiri" },
  Aran: { bn: "Gulzar", en: "Gulzar" },
  Grek: { bn: "GFS Didot", en: "GFS Didot" },
  Syrc: { bn: "Noto Sans Syriac", en: "Noto Sans Syriac" },
  Ethi: { bn: "Noto Serif Ethiopic", en: "Noto Serif Ethiopic" },
  Hant: { bn: "Noto Serif TC", en: "Noto Serif TC" },
  Guru: { bn: "Noto Serif Gurmukhi", en: "Noto Serif Gurmukhi" },
  Taml: { bn: "Noto Serif Tamil", en: "Noto Serif Tamil" },
  Tibt: { bn: "Noto Serif Tibetan", en: "Noto Serif Tibetan" },
  Avst: { bn: "Mehraban", en: "Mehraban" },
  Mong: { bn: "Mongolian White", en: "Mongolian White" },
  Xpeo: { bn: "Noto Sans Old Persian", en: "Noto Sans Old Persian" },
  Linb: { bn: "Noto Sans Linear B", en: "Noto Sans Linear B" },
  Xsux: { bn: "লেখাটির নিজের ছাঁদ, নয়তো Cuneiform OB", en: "The text's own hand, or Cuneiform OB" },
};

/** How much of the texts' transliteration the site's own font shows whole, where a menu shows the shares. */
export const SITE_COVERAGE: Partial<Record<string, number>> = { "Latn:original": 100 };

/** The menus' names. */
export const MENU_NAMES: Record<string, { bn: string; en: string }> = {
  Latn: { bn: "রোমান, অনুবাদ", en: "Roman, translations" },
  "Latn:original": { bn: "রোমান, মূল ও প্রতিলিপি", en: "Roman, originals and transliterations" },
  Beng: { bn: "বাংলা", en: "Bengali" },
  Deva: { bn: "দেবনাগরী", en: "Devanagari" },
  Hebr: { bn: "হিব্রু", en: "Hebrew" },
  Arab: { bn: "আরবি", en: "Arabic" },
  Aran: { bn: "ফারসি (নাস্তালিক)", en: "Persian (Nastaʿlīq)" },
  Grek: { bn: "গ্রিক", en: "Greek" },
  Syrc: { bn: "সিরীয়", en: "Syriac" },
  Ethi: { bn: "গে'এজ", en: "Geʿez" },
  Hant: { bn: "চীনা", en: "Chinese" },
  Guru: { bn: "গুরমুখী", en: "Gurmukhi" },
  Taml: { bn: "তামিল", en: "Tamil" },
  Tibt: { bn: "তিব্বতি", en: "Tibetan" },
  Avst: { bn: "আবেস্তা", en: "Avestan" },
  Mong: { bn: "মোঙ্গল", en: "Mongolian" },
  Xpeo: { bn: "প্রাচীন ফারসি", en: "Old Persian" },
  Linb: { bn: "লিনিয়ার বি", en: "Linear B" },
  Xsux: { bn: "কীলকলিপি", en: "Cuneiform" },
};
