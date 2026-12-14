/**
 * প্রত্নকোষ (Pratnakosha) — Core Philological & Onomastic Data Architecture
 * Strict TypeScript types for Decoupled Core Registers and Satellites.
 */

export type ISO639LanguageCode =
  | "bn" // Bengali
  | "en" // English
  | "sa" // Sanskrit
  | "pi" // Pali
  | "pra" // Prakrit
  | "hi" // Hindi
  | "fa" // Persian (New/Classical)
  | "pal" // Middle Persian (Pahlavi)
  | "peo" // Old Persian
  | "ur" // Urdu
  | "ar" // Classical / MSA Arabic
  | "he" // Hebrew
  | "hbo" // Ancient Hebrew
  | "arc" // Aramaic
  | "cop" // Coptic
  | "egy" // Ancient Egyptian
  | "grc" // Ancient Greek
  | "el" // Modern Greek
  | "la" // Latin
  | "sux" // Sumerian
  | "akk" // Akkadian
  | "ine-pro" // Proto-Indo-European (PIE)
  | "iir-pro" // Proto-Indo-Iranian
  | "sem-pro" // Proto-Semitic
  | "zh" // Chinese
  | "ja" // Japanese
  | "ru" // Russian
  | string;

export type ISO15924ScriptCode =
  | "Beng" // Bengali
  | "Latn" // Latin
  | "Deva" // Devanagari
  | "Aran" // Arabic (Nastaʿlīq variant)
  | "Arab" // Arabic (Naskh standard)
  | "Hebr" // Hebrew
  | "Copt" // Coptic
  | "Phli" // Inscriptional Pahlavi
  | "Egyp" // Egyptian Hieroglyphs
  | "Grek" // Greek
  | "Cyrl" // Cyrillic
  | "Jpan" // Japanese (Kana/Kanji)
  | "Hans" // Han (Simplified)
  | "Hant" // Han (Traditional)
  | string;

export type ScriptDirection = "ltr" | "rtl";

export type BilingualString = {
  en: string;
  bn: string;
};

export type BilingualStringArray = {
  en: string[];
  bn: string[];
};

export type EntryStatus = "draft" | "peer_reviewed" | "canonical" | "archived";

export interface EditorialMetadata {
  created_at: string; // ISO 8601 UTC
  updated_at: string; // ISO 8601 UTC
  version: string; // Semantic versioning e.g. "1.2.0"
  editorial_notes?: string;
}

export type GrammaticalNumber = "singular" | "dual" | "plural" | "collective";

export type PrimaryGender = "masculine" | "feminine" | "neuter" | "epicene";

export interface GenderUsage {
  primary: PrimaryGender;
  tendency: string; // Descriptive note e.g. "predominantly feminine in modern Bengali; historically epicene in classical Sanskrit"
  tendency_bn?: string; // The same in Bengali. Without it, Bengali mode shows the English.
  distribution: {
    masculine: number; // Percentage 0 - 100
    feminine: number;  // Percentage 0 - 100
    neuter?: number;
  };
}

export interface OrthographicVariant {
  text: string;
  type: "historical" | "epigraphic" | "poetic" | "alternative_standard" | "transliteration_variant" | "assimilated";
  script: ISO15924ScriptCode;
  note?: string;
  note_bn?: string; // The same in Bengali. Without it, Bengali mode shows the English.
}

/** A different name that looks or sounds close enough to be mixed up with this one. */
export interface ConfusableName {
  text: string; // In Bengali script, e.g. "শাকিব"
  entry_slug?: string; // Its entry, which may not exist yet. It links as soon as it does.
  note?: Partial<BilingualString>; // How they differ, e.g. "a different Arabic root"
}

export type NamePosition = "first" | "middle" | "last";

/**
 * How the word sits in a full name. Most entries are a "name", with the positions it's mostly used
 * in, most common first. A "connector" stands as its own word between names, like bin or binte. A
 * "bound" part attaches inside a name and can't stand alone, like -al and its forms -ul, -ar, -ur.
 */
export interface NameUsage {
  kind?: "name" | "connector" | "bound";
  positions?: NamePosition[];
  note?: BilingualString;
}

export interface Headword {
  target_script: {
    text: string; // Bengali canonical e.g. "সারা"
    transliteration: string; // ISO 15919 / IAST e.g. "Sārā"
  };
  latin_script: string; // Pure ASCII / Standard English romanization e.g. "Sara"
  source_script: {
    text: string; // e.g. שָׂרָה or सार or سارا
    lang: ISO639LanguageCode;
    script: ISO15924ScriptCode;
    transliteration: string;
  };
  part_of_speech: "proper_noun" | "noun" | "adjective" | "compound" | "particle" | "affix";
  name_usage?: NameUsage;
  grammatical_number: GrammaticalNumber;
  gender_usage: GenderUsage;
  orthography: {
    canonical_bn: string;
    variants: OrthographicVariant[];
    confused_with?: ConfusableName[]; // Other names people mix this one up with, such as শাকিব for সাকিব
    common_misspellings: string[]; // For fuzzy indexing & search routing e.g. ["ছারা", "শারা", "সাড়াহ"]
    latin_spellings?: string[]; // Search only, never shown e.g. ["Mehjabeen"]. Variants and misspellings stay in Bengali.
  };
}

export type CodaType = "open" | "closed";

export type TerminalSoundClass =
  | "vowel"
  | "glide"
  | "nasal"
  | "liquid"
  | "fricative"
  | "stop"
  | "affricate";

export interface PhoneticProfile {
  ipa: string; // Standard IPA string e.g. "/ʃa.ɾa/"
  syllable_count: number;
  skeleton: string; // e.g. "CV.CV"
  stress: string; // e.g. "primary_initial" or "penultimate"
  coda_types: CodaType[];
  terminal_sound: TerminalSoundClass;
}

export interface PhoneticMetrics {
  open_syllable_ratio: number; // 0.0 - 1.0
  sonority_score: number; // 0 - 100
  sweetness_index: number; // 0 - 100 (Madhurya index modeled on Sanskrit Alankara / phonotactics)
}

export type VibePreset =
  | "soft_flowing"
  | "melodic_crisp_finish"
  | "crisp_modern"
  | "grand_resonant";

/** What the data files store. Everything else about a name's sound is computed from the IPA. */
export type StoredPhoneticProfile = Pick<PhoneticProfile, "ipa" | "stress">;

export interface StoredPhonetics {
  target: StoredPhoneticProfile;
  source: StoredPhoneticProfile;
}

export interface Phonetics {
  target: PhoneticProfile;
  source: PhoneticProfile;
  metrics: PhoneticMetrics;
  vibe_preset: VibePreset;
}

export interface Semantics {
  primary_domain: string; // e.g. "Nobility & Governance", "Nature & Flora", "Cosmology & Solar"
  categories: string[];
  tags: BilingualStringArray;
  mood: BilingualStringArray;
}

export interface LexicalSense {
  sense_id: number;
  gloss: string;
  context: string;
  literal?: boolean; // The gloss is what the words literally say
}

export interface LanguageDefinitionBlock {
  lexical: LexicalSense[];
  cultural_note: string;
}

export interface Definitions {
  bn: LanguageDefinitionBlock;
  en: LanguageDefinitionBlock;
}

export type AttestationType =
  | "epigraphic"
  | "literary"
  | "quranic"
  | "vedic"
  | "biblical"
  | "administrative"
  | "lexicographic";

export interface AttestationSource {
  title: string;
  title_bn?: string;
  author?: string;
  author_bn?: string;
  reference: string; // e.g. "Rigveda 1.139.7" or "Genesis 17:15" or "Charyapada 10"
  reference_bn?: string;
  century_ce: number | string; // Numeric CE year or textual century e.g. -1500 or "ca. 8th c. CE"
  /**
   * The passage in প্রত্নশাস্ত্র, where the site has the work: "rigveda/1/123#4" (work, chapter, verse number), as
   * src/lib/shastra/link.ts reads it. The reference then links to it.
   */
  shastra?: string;
}

export interface HistoricalAttestation {
  id: string;
  type: AttestationType;
  source: AttestationSource;
  original_script: string;
  lang: ISO639LanguageCode;
  script: ISO15924ScriptCode;
  transliteration: string;
  translations: BilingualString;
  lexicographical_comment?: string;
  lexicographical_comment_bn?: string; // The same in Bengali. Without it, Bengali mode shows the English.
  earliest?: boolean; // The oldest known attestation. An editorial claim, since most dates can't be compared
}

export type ConvergenceType =
  | "monogenetic"
  | "polygenetic_homophone"
  | "accidental_convergence"
  | "compound" // Its trajectories are the parts of the word, in order, not rival origins
  | "competing_explanations"; // One word, with rival accounts of how it was formed

export interface EditorialVerdict {
  primary_trajectory_id: string;
  summary: BilingualString;
}

export type TrajectoryStatus =
  | "primary_valid"
  | "valid_independent"
  | "valid_independent_remote"
  | "folk_conflation"
  | "spurious_grammatical_borrowing"
  | "compound_element"
  | "traditional_analysis"
  | "variant_route"; // How some spellings of the name arrived, not a separate origin

export interface PaleographicDetail {
  tla_lemma_id?: string; // Thesaurus Linguae Aegyptiae lemma ID e.g. "W12345"
  gardiner_codes?: string[]; // e.g. ["Q3", "X1", "O49"]
  mdc_string?: string; // Manuel de Codage string e.g. "p:t*H"
  coptic_reflex?: string; // Corresponding Sahidic or Bohairic Coptic form
  notes?: string;
  notes_bn?: string; // The same in Bengali. Without it, Bengali mode shows the English.
}

export interface TransmissionNode {
  stage_order?: number;
  language: string;
  lang_iso: ISO639LanguageCode;
  script_iso: ISO15924ScriptCode;
  form: string;
  transliteration?: string;
  ipa?: string;
  period?: string; // e.g. "ca. 1200 BCE", "Classical Sanskrit", "Middle Persian"
  gloss?: string;
  /** The same meaning in Bengali. Without it, Bengali mode shows the English. */
  gloss_bn?: string;
  paleographic_detail?: PaleographicDetail;
  parent_stage_order?: number; // Supports DAG/tree branching
  linked_entry?: string; // Slug of the entry for this form, which then links to it
  uncertain_link?: boolean; // The step from the stage before this one is a guess, and may hide others
  /** What this form was built from: one path per part, each ending in the form that joined. Parts can have parts. */
  parts?: TransmissionNode[][];
  lost?: boolean; // This part didn't survive into the final word
  /** The form is a root: a Semitic consonantal root such as س-م-ر, or a Sanskrit root such as √gam. Drawn boxed. */
  root?: boolean;
}

export type ConfidenceTier = "established" | "probable" | "conjectural" | "disputed" | "spurious";

export type ConsensusLevel =
  | "unanimous"
  | "majority_accepted"
  | "competing_hypotheses"
  | "universally_rejected";

export interface ConfidenceCriteria {
  phonological_regularity: "regular" | "conditioned_shift" | "irregular" | "ad_hoc";
  attestation_status:
    | "contemporary_epigraphic"
    | "classical_textual"
    | "reconstructed_only"
    | "unattested";
  morphological_integrity: "standard_derivation" | "analogical_extension" | "corrupted_stem";
  onomastic_precedent: boolean;
}

/** What the data files store: the evidence. A trajectory's caveat serves as its notes. */
export interface StoredConfidence {
  criteria: ConfidenceCriteria;
  consensus_level: ConsensusLevel;
}

export interface PhilologicalConfidence extends StoredConfidence {
  score: number; // 0 to 100, computed from the evidence
  tier: ConfidenceTier;
}

export interface EtymologicalTrajectory {
  id: string;
  status: TrajectoryStatus;
  classification_label: BilingualString;
  confidence: PhilologicalConfidence;
  linguistic_phylum: string; // e.g. "Afroasiatic -> Semitic -> Northwest Semitic" or "Indo-European -> Indo-Iranian -> Indo-Aryan"
  root_family: string; // e.g. "Semitic √ś-r-r" or "PIE *seh₁- / OIA √sṛ"
  root_family_gloss?: Partial<BilingualString>;
  reconstructed_root: string; // The form only; its meaning goes in the gloss field
  reconstructed_root_gloss?: Partial<BilingualString>;
  immediate_source: string;
  transmission_path: TransmissionNode[];
  cultural_prominence: string;
  caveat: BilingualString;
}

export type PseudoEtymologyBranchStatus =
  | "false_cognate"
  | "accidental_homophone"
  | "folk_etymology"
  | "hypercorrection"
  | "spurious_grammatical_borrowing";

export interface PseudoEtymologyForm {
  text: string;
  transliteration?: string;
}

export interface PseudoEtymologyBranch {
  status: PseudoEtymologyBranchStatus;
  forms: PseudoEtymologyForm[]; // The false or misattributed word(s), in their own script only
  gloss?: Partial<BilingualString>;
  lang: ISO639LanguageCode;
  script: ISO15924ScriptCode;
  claimed_link: BilingualString;
  verdict: BilingualString;
  /** The descent the claim imagines, oldest first, drawn like an etymology line. */
  transmission_path?: TransmissionNode[];
}

export interface PseudoEtymology {
  summary: BilingualString;
  branches: PseudoEtymologyBranch[];
}

/** A real word that sounds like the name but isn't related to it by origin. */
export interface SoundAlike {
  language: string; // Display name e.g. "Arabic"
  lang: ISO639LanguageCode;
  script: ISO15924ScriptCode;
  forms: PseudoEtymologyForm[];
  gloss: BilingualString;
  match: "exact" | "near";
  note?: BilingualString;
  /** How the word itself came about, oldest first, drawn like an etymology line. */
  transmission_path?: TransmissionNode[];
}

export interface CognateOrParallel {
  lang: ISO639LanguageCode;
  script: ISO15924ScriptCode;
  term: string;
  transliteration?: string;
  meaning: string;
  meaning_bn?: string; // The same in Bengali. Without it, Bengali mode shows the English.
  relationship: "direct_cognate" | "areal_parallel" | "semantic_calque" | "historical_loan";
  family?: string; // The `id` of the cognate family it belongs to
  name_bn?: string; // Set when this cognate is itself a name, in Bengali
  entry_slug?: string; // The name's entry, which may not exist yet. It links as soon as it does.
}

/** The word a group of cognates shares, such as *mḗh₁n̥s. */
export interface CognateFamily {
  id: string;
  label: BilingualString;
}

export interface NotableEntity {
  name: string;
  name_bn?: string;
  epithet?: string;
  epithet_bn?: string;
  era?: string;
  description: BilingualString;
}

export interface SatelliteFlags {
  transliterations: boolean;
  translations: boolean;
}

/**
 * Core Philological Register Entry
 * Stored in /data/registers/[slug].json
 */
export interface PratnakoshaEntry {
  slug: string; // Strictly ASCII, URL-safe e.g. "sara", "hiya", "aryaman"
  status: EntryStatus;
  /** Replaces the theme for the whole screen; see typography.css. */
  special_theme?: "inverted";
  /** False hides the entry from readers until it's ready. Blank or true shows it. */
  published?: boolean;
  editorial: EditorialMetadata;
  headword: Headword;
  phonetics: Phonetics;
  semantics: Semantics;
  definitions: Definitions;
  attestations: HistoricalAttestation[];
  convergence_type: ConvergenceType;
  editorial_verdict: EditorialVerdict;
  etymological_trajectories: EtymologicalTrajectory[];
  sound_alikes?: SoundAlike[];
  pseudo_etymology: PseudoEtymology;
  cognate_families?: CognateFamily[];
  cognates_and_parallels: CognateOrParallel[];
  notable_entities: NotableEntity[];
  has_satellites: SatelliteFlags;
}

/** A register file on disk: a full entry before its phonetics are computed. */
export type StoredEntry = Omit<PratnakoshaEntry, "phonetics" | "etymological_trajectories"> & {
  phonetics: StoredPhonetics;
  etymological_trajectories: Array<Omit<EtymologicalTrajectory, "confidence"> & { confidence: StoredConfidence }>;
};

// ==========================================
// SATELLITE SCHEMAS
// ==========================================

export interface TransliterationItem {
  script_iso: ISO15924ScriptCode;
  language_name: string;
  representation: string;
  transliteration_standard: string;
  romanized: string;
  ipa: string;
  script_direction: ScriptDirection;
}

/**
 * Transliteration Satellite
 * Stored in /data/satellites/transliterations/[slug].translit.json
 */
export interface TransliterationSatellite {
  slug: string;
  title: string;
  last_updated: string;
  representations: TransliterationItem[];
}

export type TranslationTermType =
  | "semantic_equivalent"
  | "etymological_cognate"
  | "calque"
  | "partial_cognate";

export interface TranslationTerm {
  term: string;
  romanization?: string;
  literal_meaning?: string;
  literal_meaning_bn?: string; // The same in Bengali. Without it, Bengali mode shows the English.
  type: TranslationTermType;
  notes?: string;
}

export interface TranslationLanguageEntry {
  lang_iso: ISO639LanguageCode;
  lang_name: string;
  script_iso: ISO15924ScriptCode;
  script_direction: ScriptDirection;
  terms: TranslationTerm[];
}

export interface TranslationFamilyGroup {
  family_name: string;
  family_code: string;
  languages: TranslationLanguageEntry[];
}

/**
 * Translation Satellite (modeled after Wiktionary {{trans-top}})
 * Stored in /data/satellites/translations/[slug].trans.json
 */
export interface TranslationSatellite {
  slug: string;
  headword: string;
  gloss: BilingualString;
  last_updated: string;
  families: TranslationFamilyGroup[];
}

