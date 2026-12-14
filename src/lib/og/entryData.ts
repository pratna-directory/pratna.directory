import { GENDER_LABELS, POS_LABELS } from "@/components/entry/HeadwordHeader";
import { bnTerm } from "@/lib/i18n/terms";
import { tierForScore } from "@/lib/linguistics/confidence";
import { bnDigits, type EntryCardData } from "@/lib/og/card";
import { SITE_URL } from "@/lib/site";
import languages from "../../../data/languages.json";
import type { PratnakoshaEntry } from "@/types/pratnakosha";

const LANGUAGES = languages as Record<string, { bn?: string; en?: string }>;

/** What an entry's link-preview card says: the word itself, never its meaning. */
export function cardData(entry: PratnakoshaEntry): EntryCardData {
  const { headword } = entry;
  const trajectories = entry.etymological_trajectories ?? [];
  const primary = trajectories.find((each) => each.id === entry.editorial_verdict?.primary_trajectory_id) ?? trajectories[0];
  const source = headword.source_script?.lang ? LANGUAGES[headword.source_script.lang] : undefined;
  const count = (n: number, word: string) => `${bnDigits(n)}টি ${word}`;
  const syllables = entry.phonetics?.target?.syllable_count ?? 0;
  const stats = [
    syllables > 0 && `${bnDigits(syllables)} দল`,
    trajectories.length > 1 && count(trajectories.length, "উৎস-রেখা"),
    primary?.transmission_path?.length && count(primary.transmission_path.length, "ধাপ"),
    entry.attestations?.length && count(entry.attestations.length, "উদ্ধৃতি"),
    entry.cognates_and_parallels?.length && count(entry.cognates_and_parallels.length, "সমজাতীয় শব্দ"),
  ].filter((item): item is string => Boolean(item));
  const score = primary?.confidence?.score;
  return {
    headword: headword.target_script.text,
    latin: headword.latin_script,
    ipa: entry.phonetics?.target?.ipa || undefined,
    facts: [POS_LABELS[headword.part_of_speech]?.bn, GENDER_LABELS[headword.gender_usage?.primary]?.bn].filter((fact): fact is string => Boolean(fact)),
    source: source?.bn ? { language: source.bn, form: headword.source_script.transliteration || undefined } : undefined,
    path: (primary?.transmission_path ?? []).map((stage) => bnTerm(stage.language)),
    stats,
    confidence: typeof score === "number" ? { tier: tierForScore(score).tier, label: tierForScore(score).bn, score } : undefined,
    host: SITE_URL ? new URL(SITE_URL).host : undefined,
  };
}
