/** প্রত্নক্রম's words: the names of its kinds of source and evidence, and its dates written out. Safe in the browser. */
import { toBnDigits } from "../format.ts";
import type { Bilingual, EvidenceBasis, SourceKind } from "./types.ts";

export const KRAMA_NAME: Bilingual = { bn: "প্রত্নক্রম", en: "Pratnakrama" };

export const KRAMA_TAGLINE: Bilingual = {
  bn: "প্রত্নতাত্ত্বিক স্তর থেকে আজ পর্যন্ত বাংলা আর বাংলাদেশের কালপঞ্জি, গেজেট, আইন, শিলালিপি আর খনন প্রতিবেদন থেকে।",
  en: "A register of Bengal and Bangladesh from archaeological strata to the present, drawn from gazettes, statutes, inscriptions and excavation records.",
};

export const SOURCE_KIND_LABELS: Record<SourceKind, Bilingual> = {
  constitution: { en: "Constitution", bn: "সংবিধান" },
  statute: { en: "Statute", bn: "আইন" },
  gazette: { en: "Gazette", bn: "গেজেট" },
  proceedings: { en: "Proceedings", bn: "কার্যবিবরণী" },
  "executive-order": { en: "Executive order", bn: "নির্বাহী আদেশ" },
  "military-order": { en: "Military order", bn: "সামরিক আদেশ" },
  instrument: { en: "Instrument", bn: "দলিল" },
  judgment: { en: "Judgment", bn: "রায়" },
  report: { en: "Report", bn: "প্রতিবেদন" },
  census: { en: "Census", bn: "আদমশুমারি" },
  speech: { en: "Speech", bn: "ভাষণ" },
  broadcast: { en: "Broadcast", bn: "সম্প্রচার" },
  press: { en: "Press", bn: "সংবাদপত্র" },
  chronicle: { en: "Chronicle", bn: "ইতিবৃত্ত" },
  epigraph: { en: "Epigraph", bn: "শিলালিপি" },
  numismatic: { en: "Coin", bn: "মুদ্রা" },
  excavation: { en: "Excavation", bn: "খনন প্রতিবেদন" },
  "archive-record": { en: "Archive record", bn: "মহাফেজখানার নথি" },
  other: { en: "Other", bn: "অন্যান্য" },
};

export const EVIDENCE_BASIS_LABELS: Record<EvidenceBasis, Bilingual> = {
  archaeological: { en: "Archaeological evidence", bn: "প্রত্নতাত্ত্বিক প্রমাণ" },
  "numismatic-epigraphic": { en: "Coins and inscriptions", bn: "মুদ্রা আর শিলালিপি" },
  archival: { en: "Archival evidence", bn: "মহাফেজখানার নথি" },
};

/** "12 records", "১২টি ঘটনা". */
export const countLabel = (count: number): Bilingual => ({ bn: `${toBnDigits(count)}টি ঘটনা`, en: `${count} ${count === 1 ? "event" : "events"}` });

/** A year as a heading: "450 BCE", "606 CE", "1971"; "খ্রিস্টপূর্ব ৪৫০", "৬০৬ খ্রিস্টাব্দ", "১৯৭১". */
export function yearLabel(year: number): Bilingual {
  const n = Math.abs(year);
  return {
    bn: year < 0 ? `খ্রিস্টপূর্ব ${toBnDigits(n)}` : n < 1000 ? `${toBnDigits(n)} খ্রিস্টাব্দ` : toBnDigits(n),
    en: year < 0 ? `${n} BCE` : n < 1000 ? `${n} CE` : String(n),
  };
}

/** A year on the chart's axis: deep-time years grouped by thousands ("10,000 BCE"), calendar years not ("1950"). */
export function axisYear(year: number): Bilingual {
  const n = Math.abs(year);
  const digits = n >= 10000 ? n.toLocaleString("en-US") : String(n);
  return { bn: year < 0 ? `খ্রি.পূ. ${toBnDigits(digits)}` : toBnDigits(digits), en: year < 0 ? `${digits} BCE` : digits };
}
