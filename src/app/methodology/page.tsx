import type { Metadata } from "next";
import PageShell from "@/components/layout/PageShell";
import T from "@/components/i18n/T";
import { Bilingual, Section } from "@/components/entry/Section";
import { toBnDigits } from "@/lib/format";
import {
  ATTESTATION_WEIGHTS,
  CONFIDENCE_TIERS,
  CONSENSUS_WEIGHTS,
  MORPHOLOGY_WEIGHTS,
  ONOMASTIC_PRECEDENT_POINTS,
  PHONOLOGY_WEIGHTS,
} from "@/lib/linguistics/confidence";

export const metadata: Metadata = { title: "পদ্ধতি — প্রত্নকোষ" };

const SCORE_GROUPS = [
  { bn: "ধ্বনি", en: "Phonology", rows: Object.values(PHONOLOGY_WEIGHTS) },
  { bn: "প্রমাণ", en: "Attestation", rows: Object.values(ATTESTATION_WEIGHTS) },
  { bn: "গঠন", en: "Morphology", rows: Object.values(MORPHOLOGY_WEIGHTS) },
  {
    bn: "পণ্ডিতমত ও নামের পূর্বদৃষ্টান্ত",
    en: "Consensus and precedent as a name",
    rows: [
      ...Object.values(CONSENSUS_WEIGHTS),
      { bn: "নাম হিসেবে পূর্বদৃষ্টান্ত", en: "Precedent as a name", points: ONOMASTIC_PRECEDENT_POINTS },
    ],
  },
];

export default function MethodologyPage() {
  return (
    <PageShell bn="পদ্ধতি" en="Methodology">
      <Section id="confidence" bn="নিশ্চয়তার মাত্রা" en="Confidence scale">
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {CONFIDENCE_TIERS.map((tier) => (
            <li key={tier.tier} className="py-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-lg">
                  <T bn={tier.bn} en={tier.en} />
                </span>
                <span className="text-xs text-muted">
                  <T
                    bn={`${toBnDigits(tier.min)}–${toBnDigits(tier.max)}%`}
                    en={`${tier.min}–${tier.max}%`}
                  />
                </span>
              </div>
              <div className="text-stone-600 dark:text-stone-400">
                <Bilingual bn={tier.description.bn} en={tier.description.en} />
              </div>
            </li>
          ))}
        </ul>
        <h3 className="mb-2 mt-5 font-normal">
          <T bn="স্কোর যেভাবে গণনা হয়" en="How the score is computed" />
        </h3>
        <div className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          {SCORE_GROUPS.map((group) => (
            <div key={group.en}>
              <p className="text-xs text-muted">
                <T bn={group.bn} en={group.en} />
              </p>
              <ul>
                {group.rows.map((row) => (
                  <li key={row.en} className="flex justify-between gap-3">
                    <T bn={row.bn} en={row.en} />
                    <T bn={toBnDigits(row.points)} en={row.points} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-3 text-stone-600 dark:text-stone-400">
          <Bilingual
            bn="সর্বজনপ্রত্যাখ্যাত কোনো ব্যুৎপত্তির স্কোর অন্য প্রমাণ যা-ই হোক ১৪-এর ওপরে উঠবে না।"
            en="A universally rejected etymology can't score above 14, whatever its other evidence."
            className="text-xs"
          />
        </div>
      </Section>
    </PageShell>
  );
}
