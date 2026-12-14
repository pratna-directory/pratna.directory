import Link from "next/link";
import type {
  PratnakoshaEntry,
  TranslationSatellite,
  TransliterationSatellite,
} from "@/types/pratnakosha";
import type { NameRef } from "@/lib/data/catalog";
import T from "@/components/i18n/T";
import ViewToggle from "@/components/view/ViewToggle";
import { LABELS } from "@/lib/i18n/labels";
import HeadwordHeader, { HeadwordTitle } from "./HeadwordHeader";
import SimpleEntry from "./SimpleEntry";
import DefinitionsApparatus from "./DefinitionsApparatus";
import EtymologicalTrajectoryTree from "./EtymologicalTrajectoryTree";
import SoundAlikesSection from "./SoundAlikesSection";
import PseudoEtymologySection from "./PseudoEtymologySection";
import AttestationsSection from "./AttestationsSection";
import CollapsibleTables, { detailTargets } from "./CollapsibleTables";
import { JumpBar, type JumpTarget } from "./JumpNav";
import { onlyLanguage } from "./Section";
import { entryForms } from "@/lib/unicode/entryForms";

/** What an entry page shows besides the entry itself. */
export interface EntryExtras {
  transliterations: TransliterationSatellite | null;
  translations: TranslationSatellite | null;
  /** Entries that list this one among their related names. */
  related: NameRef[];
  /** Entries that exist, so a cognate that names one becomes a link. */
  knownSlugs: Set<string>;
}

/** The sections of the entry, in order, for its contents list. */
export function entryJumpTargets(entry: PratnakoshaEntry, extras: EntryExtras): JumpTarget[] {
  const { bn: definitionsBn, en: definitionsEn } = entry.definitions;
  const hasBn = definitionsBn.lexical.length > 0 || definitionsBn.cultural_note;
  const hasEn = definitionsEn.lexical.length > 0 || definitionsEn.cultural_note;
  const { summary } = entry.editorial_verdict;
  const hasEtymology = entry.etymological_trajectories.length > 0 || summary.bn || summary.en;
  return [
    ...(hasBn || hasEn
      ? [{ id: "definitions", ...LABELS.sections.definitions, className: onlyLanguage(hasBn, hasEn) }]
      : []),
    ...(hasEtymology ? [{ id: "etymology", ...LABELS.sections.etymology }] : []),
    ...(entry.sound_alikes?.length ? [{ id: "sound-alikes", ...LABELS.sections.sound_alikes }] : []),
    ...(entry.pseudo_etymology?.branches?.length
      ? [{ id: "false-etymologies", ...LABELS.sections.false_etymologies }]
      : []),
    ...(entry.attestations?.length ? [{ id: "attestations", ...LABELS.sections.attestations }] : []),
    { id: "details", ...LABELS.sections.details },
    ...detailTargets({
      headword: entry.headword,
      phonetics: entry.phonetics,
      transliterations: extras.transliterations,
      translations: extras.translations,
      cognates: entry.cognates_and_parallels,
      linkedFrom: extras.related,
      notableEntities: entry.notable_entities,
      forms: entryForms(entry),
    }),
  ];
}

/**
 * The entry as readers see it, in both views. The entry page shows it, and so does the admin
 * page's preview, so the preview can't drift from the real thing.
 */
export default function EntryArticle({
  entry,
  extras,
  jumpTargets = entryJumpTargets(entry, extras),
}: {
  entry: PratnakoshaEntry;
  extras: EntryExtras;
  jumpTargets?: JumpTarget[];
}) {
  return (
    <article>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <HeadwordTitle headword={entry.headword} />
        <ViewToggle />
      </div>

      <div className="view-simple">
        <SimpleEntry entry={entry} knownSlugs={extras.knownSlugs} />
      </div>

      <div className="view-detailed">
        <HeadwordHeader headword={entry.headword} phonetics={entry.phonetics} knownSlugs={extras.knownSlugs} />
        <JumpBar targets={jumpTargets} />
        <DefinitionsApparatus definitions={entry.definitions} />
        <EtymologicalTrajectoryTree
          trajectories={entry.etymological_trajectories}
          convergenceType={entry.convergence_type}
          verdict={entry.editorial_verdict}
        />
        <SoundAlikesSection items={entry.sound_alikes} />
        <PseudoEtymologySection pseudoEtymology={entry.pseudo_etymology} />
        <AttestationsSection attestations={entry.attestations} />
        <CollapsibleTables
          headword={entry.headword}
          phonetics={entry.phonetics}
          transliterations={extras.transliterations}
          translations={extras.translations}
          cognates={entry.cognates_and_parallels}
          cognateFamilies={entry.cognate_families}
          knownSlugs={extras.knownSlugs}
          linkedFrom={extras.related}
          notableEntities={entry.notable_entities}
          forms={entryForms(entry)}
        />
        <p className="mt-6 text-xs text-muted">
          <Link href="/guide" className="underline decoration-1 underline-offset-2 hover:text-accent">
            <T bn="ভুক্তি পড়ার নির্দেশিকা" en="Guide to entries" />
          </Link>
          {" · "}
          <Link href="/abbreviations" className="underline decoration-1 underline-offset-2 hover:text-accent">
            <T bn="সংকেত ও প্রতীক" en="Abbreviations and symbols" />
          </Link>
        </p>
      </div>
    </article>
  );
}
