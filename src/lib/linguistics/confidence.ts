/**
 * Philological confidence. The data records the evidence for an etymology (its criteria and the
 * scholarly consensus); the score and tier are computed from that, so each score can be explained
 * and the two can never disagree. The written-out scale is on the Methodology page.
 */
import type {
  ConfidenceCriteria,
  ConfidenceTier,
  ConsensusLevel,
  PhilologicalConfidence,
  StoredConfidence,
} from "@/types/pratnakosha";

interface Label {
  bn: string;
  en: string;
}

export interface TierDefinition extends Label {
  tier: ConfidenceTier;
  /** The lowest score in this tier. */
  min: number;
  max: number;
  description: Label;
}

/** Highest first. */
export const CONFIDENCE_TIERS: TierDefinition[] = [
  {
    tier: "established",
    min: 90,
    max: 100,
    bn: "নিশ্চিত",
    en: "Established",
    description: {
      bn: "ধ্বনিসূত্র সুদৃঢ়, পাণ্ডুলিপি বা শিলালিপিতে স্পষ্ট প্রমাণ আছে এবং পণ্ডিতেরা একমত।",
      en: "Solid sound laws, explicit manuscript or epigraphic attestation, and unanimous consensus.",
    },
  },
  {
    tier: "probable",
    min: 70,
    max: 89,
    bn: "সম্ভাব্য",
    en: "Probable",
    description: {
      bn: "ধ্বনিগতভাবে পরিচ্ছন্ন ও ঐতিহাসিকভাবে সম্ভব, তবে মাঝের কিছু লিখিত যোগসূত্র নেই।",
      en: "Phonetically clean and historically plausible, but missing intermediate textual links.",
    },
  },
  {
    tier: "conjectural",
    min: 40,
    max: 69,
    bn: "অনুমিত",
    en: "Conjectural",
    description: {
      bn: "একাধিক গ্রহণযোগ্য মত আছে; অনুমিত পুনর্গঠিত ধাতুর (*) ওপর নির্ভরশীল।",
      en: "Competing plausible theories exist; relies on hypothetical reconstructed roots (*).",
    },
  },
  {
    tier: "disputed",
    min: 15,
    max: 39,
    bn: "বিতর্কিত",
    en: "Disputed",
    description: {
      bn: "প্রত্যাশিত ঐতিহাসিক ধ্বনিপরিবর্তনের সঙ্গে মেলে না; বিশেষ যুক্তি বা পরবর্তীকালের লোকছড়ার ওপর নির্ভরশীল।",
      en: "Violates expected historical sound shifts; relies on special pleading or late folk-rhymes.",
    },
  },
  {
    tier: "spurious",
    min: 0,
    max: 14,
    bn: "ভ্রান্ত",
    en: "Spurious",
    description: {
      bn: "প্রমাণিতভাবে ভুল: কাকতালীয় সমোচ্চারণ, ব্যাকরণিক শব্দের পুনর্ব্যাখ্যা বা ইন্টারনেট-গুজব।",
      en: "Demonstrably false: an accidental homophone, a re-etymologized grammatical particle, or an internet myth.",
    },
  },
];

type Weights<K extends string> = Record<K, Label & { points: number }>;

export const PHONOLOGY_WEIGHTS: Weights<ConfidenceCriteria["phonological_regularity"]> = {
  regular: { points: 35, bn: "নিয়মিত ধ্বনিপরিবর্তন", en: "Regular sound change" },
  conditioned_shift: { points: 28, bn: "শর্তসাপেক্ষ ধ্বনিপরিবর্তন", en: "Conditioned shift" },
  irregular: { points: 10, bn: "অনিয়মিত ধ্বনিপরিবর্তন", en: "Irregular sound change" },
  ad_hoc: { points: 0, bn: "জোড়াতালি দেওয়া ব্যাখ্যা", en: "Ad hoc explanation" },
};

export const ATTESTATION_WEIGHTS: Weights<ConfidenceCriteria["attestation_status"]> = {
  contemporary_epigraphic: { points: 30, bn: "সমকালীন শিলালিপি", en: "Contemporary inscription" },
  classical_textual: { points: 26, bn: "ধ্রুপদী গ্রন্থ", en: "Classical text" },
  reconstructed_only: { points: 12, bn: "কেবল পুনর্গঠিত", en: "Reconstructed only" },
  unattested: { points: 0, bn: "অপ্রমাণিত", en: "Unattested" },
};

export const MORPHOLOGY_WEIGHTS: Weights<ConfidenceCriteria["morphological_integrity"]> = {
  standard_derivation: { points: 15, bn: "প্রমিত গঠন", en: "Standard derivation" },
  analogical_extension: { points: 9, bn: "সাদৃশ্যমূলক সম্প্রসারণ", en: "Analogical extension" },
  corrupted_stem: { points: 3, bn: "বিকৃত মূল", en: "Corrupted stem" },
};

export const CONSENSUS_WEIGHTS: Weights<ConsensusLevel> = {
  unanimous: { points: 15, bn: "সর্বসম্মত", en: "Unanimous" },
  majority_accepted: { points: 10, bn: "অধিকাংশের স্বীকৃত", en: "Majority accepted" },
  competing_hypotheses: { points: 3, bn: "প্রতিদ্বন্দ্বী মত আছে", en: "Competing hypotheses" },
  universally_rejected: { points: 0, bn: "সর্বজনপ্রত্যাখ্যাত", en: "Universally rejected" },
};

export const ONOMASTIC_PRECEDENT_POINTS = 5;

const SPURIOUS_MAX = 14;

/** Evidence points out of 100. Whatever else is true, a rejected etymology can't rise above Spurious. */
export function computeConfidenceScore(
  criteria: ConfidenceCriteria,
  consensus: ConsensusLevel
): number {
  const score =
    (PHONOLOGY_WEIGHTS[criteria.phonological_regularity]?.points ?? 0) +
    (ATTESTATION_WEIGHTS[criteria.attestation_status]?.points ?? 0) +
    (MORPHOLOGY_WEIGHTS[criteria.morphological_integrity]?.points ?? 0) +
    (criteria.onomastic_precedent ? ONOMASTIC_PRECEDENT_POINTS : 0) +
    (CONSENSUS_WEIGHTS[consensus]?.points ?? 0);
  return consensus === "universally_rejected" ? Math.min(score, SPURIOUS_MAX) : score;
}

/**
 * Whether any evidence was filled in. Without it a score of 0 would read as "spurious", a verdict
 * nobody made, so the score isn't shown. The precedent flag doesn't count, since false is its default.
 */
export function hasEvidence({ criteria, consensus_level: consensus }: StoredConfidence): boolean {
  return Boolean(
    PHONOLOGY_WEIGHTS[criteria.phonological_regularity] ||
      ATTESTATION_WEIGHTS[criteria.attestation_status] ||
      MORPHOLOGY_WEIGHTS[criteria.morphological_integrity] ||
      CONSENSUS_WEIGHTS[consensus]
  );
}

export function tierForScore(score: number): TierDefinition {
  return (
    CONFIDENCE_TIERS.find((tier) => score >= tier.min) ?? CONFIDENCE_TIERS[CONFIDENCE_TIERS.length - 1]
  );
}

export function tierDefinition(tier: ConfidenceTier): TierDefinition {
  return CONFIDENCE_TIERS.find((definition) => definition.tier === tier) ?? CONFIDENCE_TIERS[0];
}

export function deriveConfidence(stored: StoredConfidence): PhilologicalConfidence {
  const score = computeConfidenceScore(stored.criteria, stored.consensus_level);
  return { ...stored, score, tier: tierForScore(score).tier };
}
