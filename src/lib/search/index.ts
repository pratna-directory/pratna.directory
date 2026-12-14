/**
 * Search rows, filter labels and matching. Safe to import in the browser: building the index
 * reads the filesystem, so that part lives in src/lib/data/indexer.ts.
 */
import type { VibePreset } from "@/types/pratnakosha";
import { VIBE_LABELS } from "@/lib/linguistics/vibes";

export type GenderGroup = "feminine" | "masculine" | "unisex" | "other";

/** One piece of a name's origin, drawn in its own script; a root is drawn boxed. */
export interface OriginPiece {
  form: string;
  lang_iso?: string;
  script_iso?: string;
  root?: boolean;
}

export interface SearchRow {
  slug: string;
  bn: string;
  latin: string;
  ipa: string;
  skeleton: string;
  syllables: number;
  sonority: number;
  sweetness: number;
  vibe: VibePreset;
  sourceLang: { bn: string; en: string };
  /**
   * What the name comes from, for the result list: a compound's parts, a reconstructed root, the
   * parts a word was built from, or a root, in that order of preference. Joined with +.
   */
  origin: OriginPiece[];
  glossBn: string;
  glossEn: string;
  gender: GenderGroup;
  concepts: string[];
  /** Folded headword, variants and misspellings, used to rank name matches above gloss matches. */
  names: string;
  /** Folded text of everything searchable, including roots and semantic tags. */
  haystack: string;
}

export interface LabeledOption {
  value: string;
  bn: string;
  en: string;
}

export { CONCEPTS } from "./concepts";

export const SOUNDS: Array<LabeledOption & { value: VibePreset }> = (
  Object.keys(VIBE_LABELS) as VibePreset[]
).map((value) => ({ value, ...VIBE_LABELS[value] }));

export const GENDERS: Array<LabeledOption & { value: GenderGroup }> = [
  { value: "feminine", bn: "স্ত্রীলিঙ্গ", en: "Feminine" },
  { value: "masculine", bn: "পুংলিঙ্গ", en: "Masculine" },
  { value: "unisex", bn: "উভলিঙ্গ", en: "Unisex" },
];

/**
 * Folds text for matching: *mrgás finds *mṛgás, h2 finds h₂, /ʃa.ɾa/ finds ʃaɾa.
 * Only Latin combining marks (U+0300-036F) are dropped; \p{M} would also erase
 * Bengali vowel signs and turn হিয়া into হয.
 */
export function foldText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[*√/.\-ˈˌː()'’‘"]/g, "");
}

export interface SearchFilters {
  q: string;
  concept: string;
  /** A vibe preset, or a syllable count such as "2". */
  sound: string;
  gender: string;
}

export function filterRows(rows: SearchRow[], filters: SearchFilters): SearchRow[] {
  const query = foldText(filters.q.trim());
  const matched = rows.filter((row) => {
    if (filters.concept && !row.concepts.includes(filters.concept)) return false;
    if (filters.gender && row.gender !== filters.gender) return false;
    if (filters.sound) {
      const matchesSound = /^\d+$/.test(filters.sound)
        ? row.syllables === Number(filters.sound)
        : row.vibe === filters.sound;
      if (!matchesSound) return false;
    }
    return query ? row.haystack.includes(query) : true;
  });

  if (!query) return matched;
  // Array.prototype.sort is stable, so ties keep their alphabetical order.
  return matched.sort((a, b) => Number(b.names.includes(query)) - Number(a.names.includes(query)));
}
