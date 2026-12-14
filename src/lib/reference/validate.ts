import type { LanguageInfo } from "./languages.ts";

/**
 * The rules for data/languages.json and data/terms.json. The admin page checks them before
 * saving, and a test checks the files, so a broken table never reaches the site.
 */

export type TermGroups = Record<string, Record<string, string>>;

/** Codes like the ones in use: ar, sa, ine-pro, trk-oat. */
export const LANGUAGE_CODE = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/;

export const TERM_GROUPS: Record<string, string> = {
  language_stages: "Language stages",
  language_families: "Language families",
  transliteration_standards: "Transliteration standards",
  periods: "Periods",
};

export function checkLanguages(languages: Record<string, LanguageInfo>): string[] {
  const problems: string[] = [];
  for (const [code, language] of Object.entries(languages)) {
    if (!LANGUAGE_CODE.test(code)) problems.push(`"${code}" isn't a language code like ar, sa or ine-pro.`);
    if (!language?.en?.trim()) problems.push(`${code}: the English name is missing.`);
    if (!language?.bn?.trim()) problems.push(`${code}: the Bengali name is missing.`);
    if (!Array.isArray(language?.family) || language.family.length === 0 || language.family.some((step) => !step?.trim())) {
      problems.push(`${code}: the family needs at least one step, such as Indo-European.`);
    }
  }
  return problems;
}

export function checkTerms(groups: TermGroups): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const [group, terms] of Object.entries(groups)) {
    if (!(group in TERM_GROUPS)) problems.push(`"${group}" isn't a group of terms.`);
    for (const [english, bengali] of Object.entries(terms ?? {})) {
      if (!english.trim()) problems.push(`${TERM_GROUPS[group] ?? group}: a term has no English.`);
      if (!bengali?.trim()) problems.push(`${english}: the Bengali is missing.`);
      if (seen.has(english)) problems.push(`"${english}" is listed twice, under ${seen.get(english)} and ${TERM_GROUPS[group] ?? group}.`);
      seen.set(english, TERM_GROUPS[group] ?? group);
    }
  }
  return problems;
}
