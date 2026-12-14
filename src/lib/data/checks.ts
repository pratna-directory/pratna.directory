import { ABBREVIATIONS } from "../reference/abbreviations.ts";
import { LANGUAGES } from "../reference/languages.ts";
import { KNOWN_SCRIPTS } from "../scripts/codes.ts";
import { conceptsIn } from "../search/concepts.ts";
import { derivePhonetics } from "../linguistics/phonotactics.ts";
import { parseShastraLink } from "../shastra/link.ts";

/**
 * The rules an entry file has to follow. `npm test` runs them on every entry, and the admin page
 * runs them as you type and again before saving, so neither lets through what the other refuses.
 * Errors block saving. Warnings are allowed, but worth a look.
 */

export type ProblemPath = (string | number)[];

export interface Problem {
  level: "error" | "warning";
  message: string;
  /** The field it's about, such as ["headword", "latin_script"], so the admin page can mark it. */
  path: ProblemPath;
}

export interface CheckContext {
  /** Every entry, published or not. */
  slugs: Set<string>;
  /** Entries readers can see. A link to any other leads nowhere. */
  publishedSlugs: Set<string>;
  /**
   * A প্রত্নশাস্ত্র chapter by its work and ref, or null where there's none, to check an attestation's link leads
   * somewhere. Only where the chapters can be read (on saving, in the tests); as you type, only the link's form.
   */
  shastraChapter?: (work: string, ref: string[]) => { numbers?: Array<string | null>; segments: unknown[] } | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the input is whatever the file holds */
type Data = any;

/**
 * Bengali letters and marks, plus the joiners and hyphen that can sit between them, and the inverted comma
 * Bengali uses to mark an Arabic ʿayn, as in শা‘ইরা. It can't stand alone.
 */
const BENGALI = /^(?=.*[ঀ-৿])[ঀ-৿‌‍‘\s-]+$/;
const SLUG = /^[a-z0-9-]+$/;
const ABBREVIATIONS_DEFINED = new Set(ABBREVIATIONS.flatMap((item) => item.mark.split(" / ")));
/** Fields holding identifiers and codes, which a reader never sees as text. */
const NOT_PROSE = new Set(["id", "primary_trajectory_id", "script", "script_iso", "status", "lang", "lang_iso", "shastra"]);

/** Every plain value under a value, with the key it sits under and its full path. */
function* walk(value: unknown, key = "", path: ProblemPath = []): Generator<[string, unknown, ProblemPath]> {
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) yield* walk(value[index], key, [...path, index]);
  } else if (value && typeof value === "object") {
    for (const [childKey, child] of Object.entries(value)) yield* walk(child, childKey, [...path, childKey]);
  } else yield [key, value, path];
}

const list = (value: unknown): Data[] => (Array.isArray(value) ? value : []);

/**
 * The Unicode scripts each script code's letters belong to, for the codes in use. A code not listed isn't checked.
 * Marks, digits and punctuation belong to no script here, so a form of those alone passes.
 */
const SCRIPT_LETTERS: Record<string, string[]> = {
  Beng: ["Bengali"], Deva: ["Devanagari"], Arab: ["Arabic"], Aran: ["Arabic"], Hebr: ["Hebrew"], Grek: ["Greek"],
  Latn: ["Latin"], Cyrl: ["Cyrillic"], Xsux: ["Cuneiform"], Syrc: ["Syriac"], Avst: ["Avestan"],
  Phli: ["Inscriptional_Pahlavi"], Phlp: ["Psalter_Pahlavi"], Mong: ["Mongolian"], Brah: ["Brahmi"],
  Egyp: ["Egyptian_Hieroglyphs"], Copt: ["Coptic"], Ugar: ["Ugaritic"], Hani: ["Han"], Armn: ["Armenian"], Geor: ["Georgian"],
};
const ALL_SCRIPT_LETTERS = [...new Set(Object.values(SCRIPT_LETTERS).flat())].map((name) => [name, new RegExp(`\\p{Script=${name}}`, "u")] as const);
/** The fields that hold a form in the script its owner names. */
const FORM_FIELDS = ["form", "text", "term", "original_script", "representation"];

/** Forms whose letters are in none of the scripts their script code allows: [path, text, code, scripts found]. */
export function scriptMismatches(value: unknown, path: ProblemPath = []): Array<[ProblemPath, string, string, string[]]> {
  if (Array.isArray(value)) return value.flatMap((item, index) => scriptMismatches(item, [...path, index]));
  if (!value || typeof value !== "object") return [];
  const owner = value as Record<string, unknown>;
  const code = String(owner.script_iso ?? owner.script ?? "");
  const found: Array<[ProblemPath, string, string, string[]]> = [];
  const check = (text: unknown, at: ProblemPath) => {
    if (typeof text !== "string" || !SCRIPT_LETTERS[code]) return;
    const scripts = ALL_SCRIPT_LETTERS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
    if (scripts.length && !scripts.some((name) => SCRIPT_LETTERS[code].includes(name))) found.push([at, text, code, scripts]);
  };
  for (const field of FORM_FIELDS) check(owner[field], [...path, field]);
  if (Array.isArray(owner.forms)) owner.forms.forEach((form, index) => check((form as { text?: unknown })?.text, [...path, "forms", index, "text"]));
  for (const [key, child] of Object.entries(owner)) if (child && typeof child === "object") found.push(...scriptMismatches(child, [...path, key]));
  return found;
}

export function checkEntry(entry: Data, context: CheckContext): Problem[] {
  const problems: Problem[] = [];
  const error = (path: ProblemPath, message: string) => problems.push({ level: "error", message, path });
  const warning = (path: ProblemPath, message: string) => problems.push({ level: "warning", message, path });

  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    error([], "The entry isn't a JSON object.");
    return problems;
  }

  // The basics a page needs.
  if (!SLUG.test(entry.slug ?? "")) error(["slug"], "slug: use lowercase English letters, digits and hyphens only.");
  const headword = entry.headword ?? {};
  if (!headword.target_script?.text?.trim()) error(["headword", "target_script", "text"], "headword: the Bengali name is missing.");
  if (!headword.latin_script?.trim()) error(["headword", "latin_script"], "headword: the Roman spelling is missing.");

  // Sound figures come from the IPA, so both forms need one that splits into syllables.
  for (const side of ["target", "source"] as const) {
    const path = ["phonetics", side, "ipa"];
    const name = side === "target" ? "Bengali" : "source";
    const ipa = entry.phonetics?.[side]?.ipa;
    if (!ipa?.trim()) {
      error(path, `phonetics: the ${name} IPA is missing.`);
      continue;
    }
    try {
      const profile = derivePhonetics(entry.phonetics)[side];
      if (!(profile.syllable_count > 0) || profile.skeleton.split(".").length !== profile.syllable_count) {
        error(path, `phonetics: the ${name} IPA ${ipa} doesn't split into syllables.`);
      }
    } catch {
      error(path, `phonetics: the ${name} IPA ${ipa} can't be read.`);
    }
  }

  // Search themes.
  const semantics = entry.semantics ?? {};
  const themeText = [semantics.primary_domain, ...list(semantics.categories), ...list(semantics.tags?.en)].join(" ");
  if (conceptsIn(themeText).length === 0) {
    error(
      ["semantics", "tags", "en"],
      "semantics: no word in the domain, categories or English tags fits a search theme (see src/lib/search/concepts.ts)."
    );
  }

  // Spellings.
  const orthography = headword.orthography ?? {};
  list(orthography.variants).forEach((variant, index) => {
    if (variant?.text && !BENGALI.test(variant.text)) {
      error(["headword", "orthography", "variants", index, "text"], `spellings: "${variant.text}" isn't in Bengali script. Roman spellings go in latin_spellings.`);
    }
  });
  list(orthography.common_misspellings).forEach((text, index) => {
    if (text && !BENGALI.test(text)) {
      error(["headword", "orthography", "common_misspellings", index], `spellings: "${text}" isn't in Bengali script. Roman spellings go in latin_spellings.`);
    }
  });

  list(orthography.confused_with).forEach((name, index) => {
    const path = ["headword", "orthography", "confused_with", index];
    if (name?.text && !BENGALI.test(name.text)) error([...path, "text"], `confused_with: "${name.text}" isn't in Bengali script.`);
    if (!name?.text?.trim() && (name?.entry_slug || name?.note?.en || name?.note?.bn)) error([...path, "text"], "confused_with: the name is missing.");
    if (name?.entry_slug && !SLUG.test(name.entry_slug)) {
      error([...path, "entry_slug"], `confused_with entry_slug "${name.entry_slug}": use lowercase English letters, digits and hyphens.`);
    } else if (name?.entry_slug && name.entry_slug === entry.slug) {
      error([...path, "entry_slug"], "confused_with: that's this entry's own slug.");
    }
  });

  // Part of a name.
  const usage = headword.name_usage;
  const usagePath = ["headword", "name_usage"];
  if (usage?.kind && !["name", "connector", "bound"].includes(usage.kind)) {
    error([...usagePath, "kind"], `name_usage.kind: "${usage.kind}" isn't name, connector or bound.`);
  }
  for (const position of list(usage?.positions)) {
    if (position && !["first", "middle", "last"].includes(position)) {
      error([...usagePath, "positions"], `name_usage.positions: "${position}" isn't first, middle or last.`);
    }
  }
  if ((usage?.kind === "connector" || usage?.kind === "bound") && list(usage.positions).some(Boolean)) {
    error([...usagePath, "positions"], "name_usage: connectors and bound parts have no first, middle or last position.");
  }

  // Themes.
  if (entry.special_theme && !["inverted"].includes(entry.special_theme)) {
    error(["special_theme"], `special_theme: "${entry.special_theme}" isn't a theme. Use inverted, or leave it blank.`);
  }

  // Compounds.
  const lines = list(entry.etymological_trajectories);
  const isPart = (line: Data) => line?.status === "compound_element";
  if (entry.convergence_type === "compound") {
    if (lines.length < 2) error(["convergence_type"], "A compound needs an etymology line for each of at least two parts.");
    if (!lines.every(isPart)) error(["convergence_type"], "Every etymology line of a compound needs the status compound_element.");
  } else if (lines.some(isPart)) {
    error(["convergence_type"], "Only a compound has lines with the status compound_element. Set convergence_type to compound.");
  }
  const primary = entry.editorial_verdict?.primary_trajectory_id;
  if (primary && !lines.some((line) => line?.id === primary)) {
    error(["editorial_verdict", "primary_trajectory_id"], `primary_trajectory_id: no etymology line has the id ${primary}.`);
  }

  // Language codes, abbreviations and links, wherever they are.
  const abbreviationsAt = new Map<string, ProblemPath>();
  for (const [key, value, path] of walk(entry)) {
    if ((key === "lang" || key === "lang_iso") && value && !(String(value) in LANGUAGES)) {
      error(path, `${key}: "${value}" isn't in the language table (data/languages.json, or the admin page's Languages screen).`);
    }
    if ((key === "script" || key === "script_iso") && value && !KNOWN_SCRIPTS.has(String(value))) {
      warning(
        path,
        `${key}: "${value}" has no font set up, so it shows in whatever font the reader's device has. Check the code, such as Arab or Deva (capitals matter), or add the script to src/lib/fonts/onDemand.ts.`
      );
    }
    if (typeof value !== "string") continue;
    if (!NOT_PROSE.has(key)) {
      for (const match of value.matchAll(/\b[A-Z]{2,6}\b/g)) if (!abbreviationsAt.has(match[0])) abbreviationsAt.set(match[0], path);
    }
    const targets = [
      ...(key === "linked_entry" && value ? [value] : []),
      ...[...value.matchAll(/\[\[([^|\]]+)\|/g)].map((match) => match[1]),
    ];
    for (const target of targets) {
      if (!context.slugs.has(target)) error(path, `Links to "${target}", which has no entry.`);
      else if (!context.publishedSlugs.has(target) && target !== entry.slug) {
        warning(path, `Links to "${target}", which is unpublished, so the link leads nowhere until it's published.`);
      }
    }
  }
  for (const [path, text, code, found] of scriptMismatches(entry)) {
    error(path, `"${text}" is written in ${found.join(" and ")} letters, but its script is set to ${code}. Correct the script code, or the form.`);
  }
  for (const [abbreviation, path] of abbreviationsAt) {
    if (!ABBREVIATIONS_DEFINED.has(abbreviation)) {
      error(path, `"${abbreviation}" isn't on the Abbreviations page. Add it to src/lib/reference/abbreviations.ts, or spell it out.`);
    }
  }
  for (const language of ["bn", "en"]) {
    list(entry.definitions?.[language]?.lexical).forEach((sense, index) => {
      if (sense?.gloss?.includes("[[")) {
        error(["definitions", language, "lexical", index, "gloss"], `definitions.${language}: keep links out of a meaning. They show as plain text in search.`);
      }
    });
  }

  // Cognates.
  const families = new Set(list(entry.cognate_families).map((family) => family?.id));
  list(entry.cognates_and_parallels).forEach((cognate, index) => {
    if (cognate?.family && !families.has(cognate.family)) {
      error(["cognates_and_parallels", index, "family"], `Cognate family "${cognate.family}" isn't in cognate_families.`);
    }
    if (cognate?.entry_slug && !SLUG.test(cognate.entry_slug)) {
      error(["cognates_and_parallels", index, "entry_slug"], `Cognate entry_slug "${cognate.entry_slug}": use lowercase English letters, digits and hyphens.`);
    }
  });

  // Earliest attestation.
  const attestations = list(entry.attestations);
  const marked = attestations.map((attestation, index) => [attestation, index] as const).filter(([attestation]) => attestation?.earliest);
  if (marked.length > 1) error(["attestations", marked[1][1], "earliest"], "Only one attestation can be marked earliest.");
  const years = attestations.map((attestation) => attestation?.source?.century_ce).filter((year) => typeof year === "number");
  const markedYear = marked[0]?.[0]?.source?.century_ce;
  if (typeof markedYear === "number" && markedYear > Math.min(...years)) {
    error(["attestations", marked[0][1], "earliest"], "The attestation marked earliest is later than another one with a year.");
  }

  // Links into প্রত্নশাস্ত্র: written as the reader's address has them, and, where the chapters can be read (on
  // saving, and in the tests), leading to a chapter and verse that's there.
  attestations.forEach((attestation, index) => {
    const link = attestation?.source?.shastra;
    if (link === undefined || link === "") return;
    const path = ["attestations", index, "source", "shastra"];
    const parsed = typeof link === "string" ? parseShastraLink(link) : null;
    if (!parsed) {
      error(path, `shastra: "${link}" isn't a passage. Write the work, its chapter and the verse, as in rigveda/1/123#4.`);
      return;
    }
    if (!context.shastraChapter) return;
    const chapter = context.shastraChapter(parsed.work, parsed.ref);
    if (!chapter) {
      error(path, `shastra: প্রত্নশাস্ত্র has no chapter ${parsed.ref.join("/")} in ${parsed.work}.`);
      return;
    }
    const numbers = chapter.numbers ?? chapter.segments.map((_, at) => String(at + 1));
    if (parsed.segment && !numbers.includes(parsed.segment)) error(path, `shastra: ${parsed.work}/${parsed.ref.join("/")} has no verse ${parsed.segment}.`);
  });

  // English text that has no Bengali yet: Bengali mode shows the English there.
  for (const [path, field] of untranslated(entry)) {
    warning([...path, `${field}_bn`], `${path.join(".")}.${field}: no Bengali yet, so Bengali mode shows the English.`);
  }

  return problems;
}

/**
 * Fields written in English with a Bengali twin beside them, named with _bn, and how to tell the object they
 * belong to: a stage's gloss, not a sense's, which has its own language block.
 */
const BENGALI_TWINS: Array<[string, (owner: Data) => boolean]> = [
  ["gloss", (owner) => "form" in owner && "language" in owner],
  ["tendency", () => true],
  ["note", (owner) => "type" in owner && "text" in owner],
  ["lexicographical_comment", () => true],
  ["notes", (owner) => "gardiner_codes" in owner || "tla_lemma_id" in owner || "mdc_string" in owner || "coptic_reflex" in owner],
  ["meaning", (owner) => "relationship" in owner],
];

/** Where an English field has text and its Bengali twin is blank, as [path to the object, field]. */
export function untranslated(value: unknown, path: ProblemPath = []): Array<[ProblemPath, string]> {
  if (Array.isArray(value)) return value.flatMap((item, index) => untranslated(item, [...path, index]));
  if (!value || typeof value !== "object") return [];
  const owner = value as Data;
  const found: Array<[ProblemPath, string]> = [];
  for (const [field, belongs] of BENGALI_TWINS) {
    const english = owner[field];
    if (typeof english === "string" && english.trim() && belongs(owner) && !String(owner[`${field}_bn`] ?? "").trim()) {
      found.push([path, field]);
    }
  }
  for (const [key, child] of Object.entries(owner)) found.push(...untranslated(child, [...path, key]));
  return found;
}
