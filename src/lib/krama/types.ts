/**
 * প্রত্নক্রম (Pratnakrama): a register of dated events in Bengal and Bangladesh, from archaeological strata to the
 * present. Stored in data/krama (see its README.md): one file per event and per source, with the epochs, domains
 * and the vocabulary the checks reject.
 */

/** Text in both languages. */
export interface Bilingual {
  en: string;
  bn: string;
}

/** A point in time. Years use historical numbering: -450 is 450 BCE, and there is no year 0. */
export interface DatePoint {
  year: number;
  month?: number;
  day?: number;
}

export interface EventDate {
  start: DatePoint;
  end?: DatePoint;
  /** An estimate: "c.", a radiocarbon range, a regnal attribution. */
  approx?: boolean;
  /** As readers see it, such as "c. 450–100 BCE". */
  display: Bilingual;
}

export const EVIDENCE_BASES = ["archaeological", "numismatic-epigraphic", "archival"] as const;
export type EvidenceBasis = (typeof EVIDENCE_BASES)[number];

export interface Epoch {
  id: string;
  /** The band [startYear, endYear): the bands tile the axis without gaps. */
  startYear: number;
  endYear: number;
  title: Bilingual;
  /** The span as readers see it; it may overlap its neighbours'. */
  period: Bilingual;
  evidence: { basis: EvidenceBasis; text: Bilingual };
}

export interface Domain {
  id: string;
  label: Bilingual;
  short: Bilingual;
}

export const SOURCE_KINDS = [
  "constitution",
  "statute",
  "gazette",
  "proceedings",
  "executive-order",
  "military-order",
  "instrument",
  "judgment",
  "report",
  "census",
  "speech",
  "broadcast",
  "press",
  "chronicle",
  "epigraph",
  "numismatic",
  "excavation",
  "archive-record",
  "other",
] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export interface Source {
  id: string;
  kind: SourceKind;
  title: Bilingual;
  /** Signatory, issuing body or author. */
  authority?: Bilingual;
  /** Where the original is held. */
  repository?: Bilingual;
  catalogNumber?: string;
  /** True only once someone has checked it against the holding institution or a published edition. */
  verified: boolean;
  verificationNote?: string;
  url?: string;
  citation?: Bilingual;
}

export interface KramaEvent {
  id: string;
  date: EventDate;
  domain: string;
  tags: string[];
  /** At most 8 words: who did what. */
  headline: Bilingual;
  /** At most 3 sentences: actors, actions, places, figures, outcomes. */
  record: Bilingual;
  /** Ids in data/krama/sources; the first is the primary source. */
  sources: string[];
  /** A short reference; the primary source's title when there's none. */
  sourceLine?: Bilingual;
  /** The source's own words, which the vocabulary check leaves alone. */
  excerpt?: { text: Bilingual; language?: Bilingual };
  outcomes?: { en: string[]; bn: string[] };
  /** Figures the sources disagree on, each with its source. */
  disputed?: { metric: Bilingual; claims: Array<{ source: Bilingual; figure: Bilingual }> };
}

export type Granularity = "approximate" | "year" | "month" | "exact_date";

/** An event as the pages see it, with what its date gives. */
export interface CompiledEvent extends KramaEvent {
  /** The start in decimal years, comparable with the epochs' bounds: 1971-03-25 → 1971.0325. */
  sortKey: number;
  granularity: Granularity;
  /** "1971-03-25", "0606"; none for BCE. */
  iso?: string;
  epochId: string;
}

export interface BannedTerms {
  en: string[];
  bn: string[];
  /** Proper names that contain a banned word, allowed as a whole. */
  allow?: { en?: string[]; bn?: string[] };
}

export interface KramaContent {
  domains: Domain[];
  epochs: Epoch[];
  sources: Source[];
  events: CompiledEvent[];
}
