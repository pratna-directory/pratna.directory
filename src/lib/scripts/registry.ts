/**
 * প্রত্নকোষ (Pratnakosha) — Paleographic Script & Language Registry
 * Maps ISO-639 languages and ISO-15924 scripts to typographic profiles,
 * text directions, OpenType feature configurations, and vertical rhythm rules.
 */

import { ISO15924ScriptCode, ScriptDirection } from "@/types/pratnakosha";
import { ON_DEMAND_FONTS } from "@/lib/fonts/onDemand";
import type { BuiltInScript } from "@/lib/scripts/codes";
import { resolveArabicScript } from "@/lib/linguistics/paleography";

export interface ScriptProfile {
  code: ISO15924ScriptCode;
  name: string;
  nativeName: string;
  direction: ScriptDirection;
  cssClass: string;
  fontFamily: string;
  lineHeight: string;
  paddingBlock?: string;
  openTypeFeatures?: string;
  verticalRhythmProtected: boolean;
  /** Written top to bottom, like traditional Mongolian. */
  vertical?: boolean;
  notes?: string;
}

/** Profiles for the scripts whose fonts are bundled. Its keys must be exactly BUILT_IN_SCRIPTS. */
const BUILT_IN: Record<BuiltInScript, ScriptProfile> = {
  Beng: {
    code: "Beng",
    name: "Bengali",
    nativeName: "বাংলা",
    direction: "ltr",
    cssClass: "script-beng",
    fontFamily: "var(--font-bengali)",
    lineHeight: "1.6",
    openTypeFeatures: '"liga" 1, "kern" 1',
    verticalRhythmProtected: false,
    notes: "Supports Eastern Indic conjuncts and matra alignment.",
  },
  Latn: {
    code: "Latn",
    name: "Latin Editorial",
    nativeName: "Latin",
    direction: "ltr",
    cssClass: "script-latn",
    fontFamily: "var(--font-newsreader)",
    lineHeight: "1.6",
    openTypeFeatures: '"kern" 1, "liga" 1, "onum" 1',
    verticalRhythmProtected: false,
    notes: "Supports complete IAST, ISO-15919, Semitic & Egyptological transliteration diacritics.",
  },
  Aran: {
    code: "Aran",
    name: "Perso-Arabic (Nastaʿlīq)",
    nativeName: "نستعلیق",
    direction: "rtl",
    cssClass: "script-aran",
    fontFamily: "var(--font-gulzar)",
    lineHeight: "2.4",
    paddingBlock: "0.35em",
    openTypeFeatures: '"calt" 1, "liga" 1',
    verticalRhythmProtected: true,
    notes: "CRITICAL: Enforces line-height: 2.4 and padding-block: 0.35em so diagonal cascades never clip.",
  },
  Arab: {
    code: "Arab",
    name: "Arabic (Naskh)",
    nativeName: "النسخ",
    direction: "rtl",
    cssClass: "script-arab",
    fontFamily: "var(--font-amiri)",
    lineHeight: "1.9",
    paddingBlock: "0.15em",
    openTypeFeatures: '"mark" 1, "mkmk" 1, "liga" 1, "calt" 1',
    verticalRhythmProtected: true,
    notes: "Enforces line-height: 1.9 and OpenType mark/mkmk positioning for Qur'anic citations.",
  },
  Deva: {
    code: "Deva",
    name: "Devanagari",
    nativeName: "देवनागरी",
    direction: "ltr",
    cssClass: "script-deva",
    fontFamily: "var(--font-deva)",
    lineHeight: "1.7",
    openTypeFeatures: '"blwf" 1, "abvf" 1, "pstf" 1, "liga" 1, "kern" 1',
    verticalRhythmProtected: false,
    notes: "Tiro Devanagari Sanskrit with high-fidelity Vedic svara diacritics.",
  },
  Hebr: {
    code: "Hebr",
    name: "Hebrew & Biblical Aramaic",
    nativeName: "עִבְרִית",
    direction: "rtl",
    cssClass: "script-hebr",
    fontFamily: "var(--font-hebr)",
    lineHeight: "1.8",
    openTypeFeatures: '"mark" 1, "liga" 1',
    verticalRhythmProtected: true,
    notes: "Noto Serif Hebrew with Tiberian vocalization & cantillation mark support.",
  },
  Copt: {
    code: "Copt",
    name: "Coptic",
    nativeName: "ⲙⲉⲧⲣⲉⲙⲛ̀ⲭⲏⲙⲓ",
    direction: "ltr",
    cssClass: "script-copt",
    fontFamily: "var(--font-copt)",
    lineHeight: "1.6",
    verticalRhythmProtected: false,
    notes: "Noto Sans Coptic for Sahidic, Bohairic, and Fayyumic texts.",
  },
  Phli: {
    code: "Phli",
    name: "Inscriptional Pahlavi",
    nativeName: "Pahlavīk",
    direction: "rtl",
    cssClass: "script-phli",
    fontFamily: "var(--font-phli)",
    lineHeight: "1.8",
    verticalRhythmProtected: true,
    notes: "Middle Persian epigraphic monuments and seals.",
  },
  Egyp: {
    code: "Egyp",
    name: "Egyptian Hieroglyphs",
    nativeName: "𓂋𓏤𓈖𓆎𓅓𓏏𓊖",
    direction: "ltr",
    cssClass: "script-egyp",
    fontFamily: "var(--font-egyp)",
    lineHeight: "1.6",
    openTypeFeatures: '"liga" 1, "calt" 1',
    verticalRhythmProtected: true,
    notes: "Noto Sans Egyptian Hieroglyphs with OpenType quadrat ligatures and SVG fallback.",
  },
  Grek: {
    code: "Grek",
    name: "Greek (Polytonic)",
    nativeName: "Ἑλληνική",
    direction: "ltr",
    cssClass: "script-grek",
    fontFamily: "var(--font-grek)",
    lineHeight: "1.6",
    openTypeFeatures: '"kern" 1, "liga" 1',
    verticalRhythmProtected: false,
    notes: "GFS Didot with polytonic breathings, iota subscripts, and circumflex accents.",
  },
  Cyrl: {
    code: "Cyrl",
    name: "Cyrillic",
    nativeName: "Кириллица",
    direction: "ltr",
    cssClass: "script-cyrl",
    fontFamily: "var(--font-noto-serif)",
    lineHeight: "1.6",
    verticalRhythmProtected: false,
  },
};

export const SCRIPT_REGISTRY: Record<string, ScriptProfile> = { ...BUILT_IN };

for (const [code, font] of Object.entries(ON_DEMAND_FONTS)) {
  SCRIPT_REGISTRY[code] = {
    code,
    name: font.name,
    nativeName: font.nativeName ?? font.name,
    direction: font.direction ?? "ltr",
    cssClass: "script-ondemand",
    fontFamily: font.family,
    lineHeight: font.vertical ? "1.5" : "1.7",
    verticalRhythmProtected: false,
    vertical: font.vertical,
  };
}

/**
 * Maps ISO-639 language codes to their canonical historical script code.
 */
export const LANGUAGE_TO_DEFAULT_SCRIPT: Record<string, ISO15924ScriptCode> = {
  bn: "Beng",
  en: "Latn",
  sa: "Deva",
  pi: "Deva",
  pra: "Deva",
  hi: "Deva",
  fa: "Aran", // Classical Persian prefers Nastaʿlīq
  ur: "Aran", // Urdu strictly prefers Nastaʿlīq
  ar: "Arab", // Classical Arabic prefers vocalized Naskh
  he: "Hebr",
  hbo: "Hebr",
  arc: "Hebr",
  cop: "Copt",
  pal: "Phli",
  peo: "Latn", // Old Persian often cited in IAST/epigraphic transliteration
  egy: "Egyp",
  grc: "Grek",
  lzh: "Hant",
  el: "Grek",
  la: "Latn",
  ru: "Cyrl",
  zh: "Hans",
  ja: "Jpan",
  ko: "Kore",
  ta: "Taml",
  te: "Telu",
  kn: "Knda",
  ml: "Mlym",
  gu: "Gujr",
  pa: "Guru",
  or: "Orya",
  si: "Sinh",
  bo: "Tibt",
  th: "Thai",
  hy: "Armn",
  ka: "Geor",
  am: "Ethi",
  my: "Mymr",
  km: "Khmr",
  lo: "Laoo",
  xng: "Mong", // Middle Mongol, as cited in the traditional script
  cmg: "Mong", // Classical Mongolian
  sux: "Xsux", // Sumerian
  hit: "Xsux", // Hittite
  uga: "Ugar", // Ugaritic
  got: "Goth",
  ccp: "Cakm",
  sat: "Olck",
};

/**
 * Resolve effective script profile based on explicit script ISO or language ISO code.
 */
export function getScriptProfile(scriptIso?: string, langIso?: string): ScriptProfile {
  let resolvedScript = resolveArabicScript(langIso, scriptIso) ?? scriptIso;

  if (!resolvedScript && langIso) {
    resolvedScript = LANGUAGE_TO_DEFAULT_SCRIPT[langIso.toLowerCase()] || "Latn";
  }

  if (!resolvedScript) {
    resolvedScript = "Latn";
  }

  return SCRIPT_REGISTRY[resolvedScript] || SCRIPT_REGISTRY.Latn;
}

/**
 * Determine if a language or script is Right-to-Left (RTL).
 */
export function isRTL(scriptIso?: string, langIso?: string): boolean {
  const profile = getScriptProfile(scriptIso, langIso);
  return profile.direction === "rtl";
}
