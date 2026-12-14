import { Fragment } from "react";
import type { PseudoEtymology, PseudoEtymologyBranchStatus } from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import { LABELS } from "@/lib/i18n/labels";
import { tierDefinition } from "@/lib/linguistics/confidence";
import { LANGUAGES } from "@/lib/reference/languages";
import { Stages } from "./EtymologicalTrajectoryTree";
import { Bilingual, onlyLanguage, Section } from "./Section";

const STATUS_LABELS: Record<PseudoEtymologyBranchStatus, { bn: string; en: string }> = {
  false_cognate: { bn: "ভ্রান্ত সমজাতীয়তা", en: "false cognate" },
  accidental_homophone: { bn: "আকস্মিক সমোচ্চারণ", en: "accidental homophone" },
  folk_etymology: { bn: "লোক-ব্যুৎপত্তি", en: "folk etymology" },
  hypercorrection: { bn: "অতি-সংশোধন", en: "hypercorrection" },
  spurious_grammatical_borrowing: { bn: "ব্যাকরণিক ভ্রান্তি", en: "spurious grammatical borrowing" },
};

export default function PseudoEtymologySection({
  pseudoEtymology,
}: {
  pseudoEtymology: PseudoEtymology;
}) {
  if (!pseudoEtymology?.branches?.length) return null;

  return (
    <Section id="false-etymologies" {...LABELS.sections.false_etymologies}>
      <div className="space-y-1">
        <Bilingual bn={pseudoEtymology.summary.bn} en={pseudoEtymology.summary.en} />
      </div>

      <ul className="mt-5 space-y-5">
        {pseudoEtymology.branches.map((branch, branchIndex) => {
          const status = STATUS_LABELS[branch.status];
          const language = LANGUAGES[branch.lang];
          return (
            <li key={branchIndex}>
              <div className="flex flex-wrap items-baseline gap-x-2">
                {language && (
                  <span className="text-sm text-muted">
                    <T bn={language.bn} en={language.en} />
                  </span>
                )}
                {branch.forms.map((form, index) => (
                  <Fragment key={index}>
                    {index > 0 && <span className="text-muted">/</span>}
                    <ScriptText text={form.text} lang={branch.lang} script={branch.script} size="lg" />
                    {form.transliteration && <span className="italic">{form.transliteration}</span>}
                  </Fragment>
                ))}
                {branch.gloss && (
                  <span className="text-sm">
                    <T
                      bn={branch.gloss.bn && `— ${branch.gloss.bn}`}
                      en={branch.gloss.en && `— ${branch.gloss.en}`}
                    />
                  </span>
                )}
                {status && (
                  <span className="text-xs text-muted">
                    <T bn={`${tierDefinition("spurious").bn} · ${status.bn}`} en={`${tierDefinition("spurious").en} · ${status.en}`} />
                  </span>
                )}
              </div>
              <div className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                {(branch.claimed_link.bn || branch.claimed_link.en) && (
                  <>
                    <span
                      className={`pt-0.5 text-xs text-muted ${onlyLanguage(branch.claimed_link.bn, branch.claimed_link.en)}`}
                    >
                      <T bn="দাবি" en="Claim" />
                    </span>
                    <div className="space-y-0.5 text-stone-600 dark:text-stone-400">
                      <Bilingual bn={branch.claimed_link.bn} en={branch.claimed_link.en} />
                    </div>
                  </>
                )}
                {branch.transmission_path?.length ? (
                  <>
                    <span className="pt-0.5 text-xs text-muted">
                      <T {...LABELS.trees.claimed_path} />
                    </span>
                    <div className="ml-2.5 mt-0.5">
                      <Stages nodes={branch.transmission_path} />
                    </div>
                  </>
                ) : null}
                {(branch.verdict.bn || branch.verdict.en) && (
                  <>
                    <span className={`pt-0.5 text-xs text-muted ${onlyLanguage(branch.verdict.bn, branch.verdict.en)}`}>
                      <T bn="রায়" en="Verdict" />
                    </span>
                    <div className="space-y-0.5">
                      <Bilingual bn={branch.verdict.bn} en={branch.verdict.en} />
                    </div>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
