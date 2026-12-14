import { Fragment } from "react";
import type { BilingualString, CognateFamily, CognateOrParallel } from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import { EntryLink, richText } from "@/components/typography/RichText";
import { LANGUAGES } from "@/lib/reference/languages";
import type { NameRef } from "@/lib/data/catalog";

const RELATIONSHIP_LABELS: Record<CognateOrParallel["relationship"], { bn: string; en: string }> = {
  direct_cognate: { bn: "সরাসরি সমজাতীয়", en: "direct cognate" },
  areal_parallel: { bn: "আঞ্চলিক সমান্তরাল", en: "areal parallel" },
  semantic_calque: { bn: "অর্থগত অনুবাদ-ঋণ", en: "semantic calque" },
  historical_loan: { bn: "ঐতিহাসিক ঋণশব্দ", en: "historical loan" },
};

function Cognate({ cognate, knownSlugs }: { cognate: CognateOrParallel; knownSlugs: Set<string> }) {
  const relationship = RELATIONSHIP_LABELS[cognate.relationship];
  const language = LANGUAGES[cognate.lang];
  const isRegistered = cognate.entry_slug && knownSlugs.has(cognate.entry_slug);
  return (
    <li className="flex flex-wrap items-baseline gap-x-2">
      {/* A name links to its entry as soon as one exists, with no change needed here or in the data. */}
      {cognate.name_bn && (
        <span className="font-bengali text-base">
          {isRegistered ? <EntryLink slug={cognate.entry_slug!}>{cognate.name_bn}</EntryLink> : cognate.name_bn}
        </span>
      )}
      {language && (
        <span className="text-muted">
          <T bn={language.bn} en={language.en} />
        </span>
      )}
      <ScriptText text={cognate.term} lang={cognate.lang} script={cognate.script} size="base" />
      {cognate.transliteration && <span className="italic">{cognate.transliteration}</span>}
      {cognate.meaning && (
        <span className="text-stone-600 dark:text-stone-400">
          <T bn={richText(cognate.meaning_bn || cognate.meaning)} en={richText(cognate.meaning)} />
        </span>
      )}
      {relationship && (
        <span className="text-xs text-muted">
          <T bn={relationship.bn} en={relationship.en} />
        </span>
      )}
    </li>
  );
}

function Group({ label, children }: { label?: BilingualString; children: React.ReactNode }) {
  return (
    <div>
      {label && (
        <h3 className="mb-1 text-xs text-muted">
          <T bn={richText(label.bn)} en={richText(label.en)} />
        </h3>
      )}
      <ul className="space-y-1 text-sm">{children}</ul>
    </div>
  );
}

/** Names come first within a family, since they're the ones a reader can follow to another entry. */
const namesFirst = (a: CognateOrParallel, b: CognateOrParallel) => Number(Boolean(b.name_bn)) - Number(Boolean(a.name_bn));

/**
 * Cognates grouped by the word they share, followed by entries that name this one as a cognate
 * without being listed here, so a link only has to be written on one side.
 */
export default function CognateList({
  cognates = [],
  families = [],
  knownSlugs = new Set<string>(),
  linkedFrom = [],
}: {
  cognates?: CognateOrParallel[];
  families?: CognateFamily[];
  knownSlugs?: Set<string>;
  linkedFrom?: NameRef[];
}) {
  const familyIds = new Set(families.map((family) => family.id));
  const ungrouped = cognates.filter((cognate) => !cognate.family || !familyIds.has(cognate.family));
  return (
    <div className="space-y-4">
      {families.map((family) => {
        const members = cognates.filter((cognate) => cognate.family === family.id);
        if (members.length === 0) return null;
        return (
          <Group key={family.id} label={family.label}>
            {[...members].sort(namesFirst).map((cognate, index) => (
              <Cognate key={index} cognate={cognate} knownSlugs={knownSlugs} />
            ))}
          </Group>
        );
      })}
      {ungrouped.length > 0 && (
        <Group>
          {ungrouped.map((cognate, index) => (
            <Cognate key={index} cognate={cognate} knownSlugs={knownSlugs} />
          ))}
        </Group>
      )}
      {linkedFrom.length > 0 && (
        <Group label={{ bn: "সম্পর্কিত অন্য নাম", en: "Other related names" }}>
          <li className="flex flex-wrap gap-x-3">
            {linkedFrom.map((name) => (
              <Fragment key={name.slug}>
                <EntryLink slug={name.slug}>
                  <T bn={name.bn} en={name.latin} />
                </EntryLink>
              </Fragment>
            ))}
          </li>
        </Group>
      )}
    </div>
  );
}
