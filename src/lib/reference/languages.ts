import languages from "../../../data/languages.json" with { type: "json" };

/**
 * The languages entries can cite, keyed by the codes the data uses, in family order. The Languages
 * and Abbreviations pages read this, and the entry checks refuse a code missing from it. The table
 * itself is data/languages.json, which the admin page's Languages screen edits.
 */
export interface LanguageInfo {
  bn: string;
  en: string;
  /** From the top of the family tree down, in the English terms bnTerm() translates. */
  family: string[];
  /** Known only by comparison, with no written record. Its forms carry a star. */
  reconstructed?: boolean;
}

export const LANGUAGES: Record<string, LanguageInfo> = languages;
