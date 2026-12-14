/**
 * What প্রত্নলিপি takes from Rosetta Type's Hyperglot (Apache 2.0; see data/lipi/README.md): how a language's
 * letters are written down, the scripts' ISO 15924 codes by name, OpenType's language tags, and the notes for type
 * designers. The orthographies are seed data, to be checked before a page shows them.
 */
import orthographies from "../../../data/lipi/hyperglot/orthographies.json" with { type: "json" };
import scriptNames from "../../../data/lipi/hyperglot/script-names.json" with { type: "json" };
import openTypeTags from "../../../data/lipi/hyperglot/opentype-language-tags.json" with { type: "json" };
import designRequirements from "../../../data/lipi/hyperglot/design-requirements.json" with { type: "json" };

/**
 * One way of writing a language. Each list is characters separated by spaces (marks on ◌); `<iso>` stands for that
 * language's list, or `<default>` for Hyperglot's defaults, which aren't copied.
 */
export interface Orthography {
  script: string;
  status: string;
  autonym?: string;
  /** The letters a reader can't do without. */
  base?: string;
  /** Letters used more rarely: in loanwords, names, older spellings. */
  auxiliary?: string;
  marks?: string;
  punctuation?: string;
  numerals?: string;
  currency?: string;
  combinations?: string;
  design_requirements?: DesignRequirement[] | string;
  note?: string;
}

/** A note for type designers: what a font needs to set the language well, with the characters it's about. */
export interface DesignRequirement {
  note: string;
  alternates?: string;
}

export interface HyperglotLanguage {
  name: string;
  note?: string;
  status: string;
  validity: string | null;
  orthographies: Orthography[];
  contributors: string[];
  sources: string[];
}

interface TagRow {
  tag: string;
  name: string;
  codes: string[];
  "639-1"?: string[];
}

/** The languages copied so far, by ISO 639-3 code. */
export const ORTHOGRAPHIES = orthographies.languages as Record<string, HyperglotLanguage>;

const SCRIPT_CODES: Record<string, string> = scriptNames.scripts;

/** The ISO 15924 code of a script, by Hyperglot's name for it (Bengali → Beng, Geʽez → Ethi). */
export const scriptCode = (name: string): string | undefined => SCRIPT_CODES[name];

// A code listed under several tags (Greek under ELL and PGR, Syriac under SYR and its three styles) takes the first.
const TAGS = new Map<string, string>();
for (const { tag, codes, "639-1": two = [] } of openTypeTags.tags as TagRow[]) {
  for (const code of [...codes, ...two]) if (!TAGS.has(code)) TAGS.set(code, tag);
}

/** OpenType's language-system tag for a language (ISO 639-1 or 639-3, any region after it ignored): sa → "SAN ". */
export const openTypeLanguageTag = (lang: string): string | undefined => TAGS.get(lang.toLowerCase().split("-")[0]);

/**
 * For `font-language-override`: the language system of text in `lang` given the lang attribute `shown`. An
 * on-demand font puts its own language in the attribute, to pick its forms (Ethiopic's is Amharic's, Sinhala's
 * Sinhala's), which would set Ge'ez or Pali in those languages' forms; this keeps the text's own. Undefined when the
 * two are one language, or when OpenType has no tag for the text's language or gives both the same.
 */
export function fontLanguageOverride(lang: string | undefined, shown: string | undefined): string | undefined {
  if (!lang || !shown || lang.toLowerCase().split("-")[0] === shown.toLowerCase().split("-")[0]) return undefined;
  const tag = openTypeLanguageTag(lang);
  return tag && tag !== openTypeLanguageTag(shown) ? `"${tag}"` : undefined;
}

const REQUIREMENTS = designRequirements.scripts as Record<string, (DesignRequirement & { languages: string[] })[]>;

/** Hyperglot's notes for type designers on a script (by ISO 15924 code), each with the languages it's noted for. */
export const designNotes = (script: string): (DesignRequirement & { languages: string[] })[] => REQUIREMENTS[script] ?? [];
