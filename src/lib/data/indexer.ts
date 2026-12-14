/**
 * Builds the search index from the register files alone, so filtering on the client never needs
 * the satellites. Each row carries what the filters and result list use (syllable count, CV
 * skeleton, sweetness, concepts) plus one folded string of variants, misspellings and tags.
 */
import type { EtymologicalTrajectory, PratnakoshaEntry, TransmissionNode } from "@/types/pratnakosha";
import { getAllEntries } from "@/lib/data/loader";
import { allStages, rootStages } from "@/lib/data/stages";
import { foldText, type GenderGroup, type OriginPiece, type SearchRow } from "@/lib/search";
import { conceptsIn } from "@/lib/search/concepts";

const SOURCE_LANGUAGES: Record<string, { bn: string; en: string }> = {
  sa: { bn: "সংস্কৃত", en: "Sanskrit" },
  pi: { bn: "পালি", en: "Pali" },
  pra: { bn: "প্রাকৃত", en: "Prakrit" },
  fa: { bn: "ফারসি", en: "Persian" },
  pal: { bn: "পহলবি", en: "Middle Persian" },
  ar: { bn: "আরবি", en: "Arabic" },
  he: { bn: "হিব্রু", en: "Hebrew" },
  hbo: { bn: "হিব্রু", en: "Hebrew" },
  arc: { bn: "আরামীয়", en: "Aramaic" },
  egy: { bn: "মিশরীয়", en: "Egyptian" },
  grc: { bn: "গ্রিক", en: "Greek" },
  tr: { bn: "তুর্কি", en: "Turkish" },
  bn: { bn: "বাংলা", en: "Bengali" },
};

function stripTrailingPunctuation(text: string): string {
  return text.replace(/[।.\s]+$/u, "");
}

/** "PIE *ḱr̥d-yóm" becomes "*ḱr̥d-yóm". */
function shortRoot(root: string): string {
  const start = root.search(/[*√]/);
  return start > 0 ? root.slice(start) : root;
}

const piece = (node: TransmissionNode): OriginPiece => ({
  form: node.form,
  lang_iso: node.lang_iso,
  script_iso: node.script_iso,
  ...(node.root && { root: true }),
});

/** The last form of a path before it reaches Bengali, such as Turkish tan in তানসু. */
function lastSourceForm(path: TransmissionNode[]): TransmissionNode | undefined {
  return [...path].reverse().find((node) => node.lang_iso !== "bn" && node.form);
}

/**
 * What the result list shows after "<". A compound shows its parts (tan + su). Otherwise the main
 * line's reconstructed root, if it gives one; or the parts its first form was built from
 * (ماه + جَبِين); or its root (س-م-ر).
 */
function originOf(entry: PratnakoshaEntry, primary: EtymologicalTrajectory | undefined): OriginPiece[] {
  if (entry.convergence_type === "compound") {
    const parts = entry.etymological_trajectories.map((line) => lastSourceForm(line.transmission_path)).filter((node) => node !== undefined);
    if (parts.length > 1) return parts.map(piece);
  }
  if (!primary) return [];
  const root = shortRoot(primary.reconstructed_root);
  if (root) return [{ form: root }];
  const parts = primary.transmission_path[0]?.parts;
  if (parts?.length) return parts.map((path) => path[path.length - 1]).filter(Boolean).map(piece);
  const [firstRoot] = rootStages(primary.transmission_path);
  return firstRoot ? [piece(firstRoot)] : [];
}

function genderGroup(entry: PratnakoshaEntry): GenderGroup {
  const { primary, distribution } = entry.headword.gender_usage;
  if (primary === "epicene" || Math.min(distribution.feminine, distribution.masculine) >= 20) {
    return "unisex";
  }
  if (primary === "feminine" || primary === "masculine") return primary;
  return "other";
}

function conceptsOf(entry: PratnakoshaEntry): string[] {
  const { primary_domain, categories, tags } = entry.semantics;
  return conceptsIn([primary_domain, ...categories, ...tags.en].join(" "));
}

function toSearchRow(entry: PratnakoshaEntry): SearchRow {
  const { headword, phonetics, definitions, semantics } = entry;
  const trajectories = entry.etymological_trajectories;
  const primary =
    trajectories.find((t) => t.id === entry.editorial_verdict.primary_trajectory_id) ??
    trajectories[0];
  const sourceLang = headword.source_script.lang;

  const names = [
    headword.target_script.text,
    headword.target_script.transliteration,
    headword.latin_script,
    entry.slug,
    ...headword.orthography.variants.map((v) => v.text),
    ...headword.orthography.common_misspellings,
    ...(headword.orthography.latin_spellings ?? []),
  ];

  const everythingElse = [
    phonetics.target.ipa,
    phonetics.target.skeleton,
    ...definitions.en.lexical.map((s) => s.gloss),
    ...definitions.bn.lexical.map((s) => s.gloss),
    ...semantics.tags.en,
    ...semantics.tags.bn,
    ...trajectories.flatMap((t) => [
      t.reconstructed_root,
      t.reconstructed_root_gloss?.en ?? "",
      t.reconstructed_root_gloss?.bn ?? "",
      t.root_family,
      t.root_family_gloss?.en ?? "",
      t.root_family_gloss?.bn ?? "",
      ...allStages(t.transmission_path).flatMap((node) => [node.form, node.transliteration ?? ""]),
    ]),
  ];

  return {
    slug: entry.slug,
    bn: headword.target_script.text,
    latin: headword.latin_script,
    ipa: phonetics.target.ipa,
    skeleton: phonetics.target.skeleton,
    syllables: phonetics.target.syllable_count,
    sonority: phonetics.metrics.sonority_score,
    sweetness: phonetics.metrics.sweetness_index,
    vibe: phonetics.vibe_preset,
    sourceLang: SOURCE_LANGUAGES[sourceLang] ?? { bn: sourceLang, en: sourceLang },
    origin: originOf(entry, primary),
    glossBn: stripTrailingPunctuation(definitions.bn.lexical[0]?.gloss ?? ""),
    glossEn: stripTrailingPunctuation(definitions.en.lexical[0]?.gloss ?? ""),
    gender: genderGroup(entry),
    concepts: conceptsOf(entry),
    names: foldText(names.join(" ")),
    haystack: foldText([...names, ...everythingElse].join(" ")),
  };
}

let cachedIndex: SearchRow[] | undefined;

function buildIndex(): SearchRow[] {
  // An entry with no headword yet would be a blank line in the results.
  return getAllEntries()
    .filter(({ headword }) => headword.target_script.text || headword.latin_script)
    .map(toSearchRow);
}

/** Kept in memory in production. Rebuilt per request in development, so data edits show at once. */
export function getSearchIndex(): SearchRow[] {
  if (process.env.NODE_ENV !== "production") return buildIndex();
  cachedIndex ??= buildIndex();
  return cachedIndex;
}
