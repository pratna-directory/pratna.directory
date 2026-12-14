import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { ConfidenceTier } from "@/types/pratnakosha";
import AncientGlyph, { type GlyphState } from "@/components/brand/AncientGlyph";
import Logotype from "@/components/brand/Logotype";
import LogotypeSerif from "@/components/brand/LogotypeSerif";
import PillarLogotype from "@/components/brand/PillarLogotype";
import T from "@/components/i18n/T";
import { Section } from "@/components/entry/Section";
import PageShell from "@/components/layout/PageShell";
import { CONFIDENCE_TIERS } from "@/lib/linguistics/confidence";

/** A review sheet for the mark, not linked from the site. Delete this route once it's settled. */
export const metadata: Metadata = {
  title: "古 — প্রত্ন",
  robots: { index: false, follow: false },
};

const STATES: Array<{ state: GlyphState; bn: string; en: string; where: { bn: string; en: string } }> = [
  { state: "whole", bn: "স্বাভাবিক", en: "Whole", where: { bn: "প্রতীক", en: "The mark" } },
  { state: "writing", bn: "লেখা হচ্ছে", en: "Writing", where: { bn: "পাতা লোড হওয়ার সময়", en: "While a page loads" } },
  { state: "searching", bn: "খোঁজা হচ্ছে", en: "Searching", where: { bn: "এখনো ব্যবহৃত নয়", en: "Not wired in yet" } },
  { state: "empty", bn: "শূন্য", en: "Empty", where: { bn: "ফল না মিললে", en: "When a search finds nothing" } },
  { state: "tilted", bn: "হেলানো", en: "Tilted", where: { bn: "৪০৪ পাতা", en: "The 404 page" } },
];

function Caption({ bn, en, sub }: { bn: string; en: string; sub?: ReactNode }) {
  return (
    <figcaption className="mt-3 text-center">
      <div className="text-sm">
        <T bn={bn} en={en} />
      </div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </figcaption>
  );
}

export default function GlyphPage() {
  return (
    <PageShell bn="প্রতীক" en="The mark">
      <Section bn="লোগোটাইপ" en="Logotype">
        <Logotype height={112} className="max-w-full text-accent" />
        <div className="mt-8 flex flex-wrap items-end gap-8">
          {[20, 28, 40, 64].map((height) => (
            <figure key={height} className="flex flex-col items-start">
              <Logotype height={height} className="text-accent" />
              <figcaption className="mt-2 text-xs text-muted">{height} px</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section bn="প্রত্ন, প্রত্নক্রম, প্রত্নলিপি" en="Pratna, Pratnakrama, Pratnalipi">
        <div className="space-y-8">
          {(["pratna", "krama", "lipi"] as const).map((mark) => (
            <div key={mark}>
              <PillarLogotype mark={mark} className="h-20 w-auto max-w-full text-accent" />
              <div className="mt-4 flex flex-wrap items-end gap-8">
                {[
                  { height: 20, size: "h-5" },
                  { height: 28, size: "h-7" },
                  { height: 40, size: "h-10" },
                ].map(({ height, size }) => (
                  <figure key={height} className="flex flex-col items-start">
                    <PillarLogotype mark={mark} className={`${size} w-auto text-accent`} />
                    <figcaption className="mt-2 text-xs text-muted">{height} px</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section bn="সেরিফ লোগোটাইপ" en="Serif logotype">
        <LogotypeSerif className="h-28 w-auto max-w-full text-accent" />
        <div className="mt-8 flex flex-wrap items-end gap-8">
          {[
            { height: 20, size: "h-5" },
            { height: 24, size: "h-6" },
            { height: 32, size: "h-8" },
            { height: 48, size: "h-12" },
          ].map(({ height, size }) => (
            <figure key={height} className="flex flex-col items-start">
              <LogotypeSerif className={`${size} w-auto text-accent`} />
              <figcaption className="mt-2 text-xs text-muted">{height} px</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section bn="অবস্থা" en="States">
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-5">
          {STATES.map(({ state, bn, en, where }) => (
            <figure key={state} className="flex flex-col items-center">
              {/* The margin leaves room for the search state's enlarged glass as it moves. */}
              <AncientGlyph state={state} size={88} className="mb-11" />
              <Caption bn={bn} en={en} sub={<T bn={where.bn} en={where.en} />} />
            </figure>
          ))}
        </div>
      </Section>

      <Section bn="ফ্যাভিকন" en="Favicon">
        <div className="flex flex-wrap items-end gap-6">
          {[16, 32, 64, 128].map((size) => (
            <figure key={size} className="flex flex-col items-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- this shows the real favicon file */}
              <img src="/icon.svg" width={size} height={size} alt="" />
              <figcaption className="mt-2 text-xs text-muted">{size} px</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section bn="ছোট ও বড় আকার" en="Small and large drawings">
        <div className="flex flex-wrap items-end gap-8">
          {[16, 24, 32].map((size) => (
            <figure key={size} className="flex flex-col items-center">
              <AncientGlyph weight="small" size={size} />
              <figcaption className="mt-2 text-xs text-muted">{size} px</figcaption>
            </figure>
          ))}
          {[64, 120].map((size) => (
            <figure key={size} className="flex flex-col items-center">
              <AncientGlyph size={size} />
              <figcaption className="mt-2 text-xs text-muted">{size} px</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section bn="নিশ্চয়তা অনুযায়ী অসমাপ্ত লিখন" en="Unfinished writing by confidence">
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-5">
          {CONFIDENCE_TIERS.map((definition) => (
            <figure key={definition.tier} className="flex flex-col items-center">
              <AncientGlyph tier={definition.tier as ConfidenceTier} size={88} />
              <Caption bn={definition.bn} en={definition.en} />
            </figure>
          ))}
        </div>
      </Section>
    </PageShell>
  );
}
