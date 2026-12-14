import { X } from "lucide-react";
import type { EtymologicalTrajectory, LexicalSense, PratnakoshaEntry, TransmissionNode } from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import { ShowDetailedLink } from "@/components/view/ViewToggle";
import ScriptText from "@/components/typography/ScriptText";
import { richText } from "@/components/typography/RichText";
import { toBnDigits } from "@/lib/format";
import { LABELS } from "@/lib/i18n/labels";
import { LANGUAGES } from "@/lib/reference/languages";
import { hasEvidence } from "@/lib/linguistics/confidence";
import { VIBE_LABELS } from "@/lib/linguistics/vibes";
import { LiteralBadge } from "./Badge";
import { ConfidenceMeter, GenderSplit, LevelBar, SyllableDots } from "./Meters";
import { Bilingual, onlyLanguage } from "./Section";
import { SoundAlikeList, SoundAlikesIntro } from "./SoundAlikesSection";
import PartsFormula from "./PartsFormula";
import NameUsage, { hasNameUsage, isWholeName } from "./NameUsage";
import StageChain from "./StageChain";
import FormText from "./FormText";
import { ConfusedWith } from "./HeadwordHeader";
import { historyStages, readableStages, rootStages } from "@/lib/data/stages";

function Heading({ bn, en }: { bn: string; en: string }) {
  return (
    <h2 className="mb-3 font-bengali text-xl font-normal">
      <T bn={bn} en={en} />
    </h2>
  );
}

/** Each language numbers its own senses, so a sense missing from one never leaves an empty number. */
function Senses({ senses, lang }: { senses: LexicalSense[]; lang: "bn" | "en" }) {
  if (senses.length === 0) return null;
  const bengali = lang === "bn";
  return (
    <ol lang={lang} className={`space-y-2 ${bengali ? "lang-bn" : "lang-en"}`}>
      {senses.map((sense, index) => (
        <li key={index} className="flex gap-2 text-lg">
          {senses.length > 1 && (
            <span className="shrink-0 text-muted">{bengali ? `${toBnDigits(index + 1)}.` : `${index + 1}.`}</span>
          )}
          <p className={`min-w-0 text-lg leading-relaxed ${bengali ? "font-bengali" : ""}`}>
            {sense.literal && <LiteralBadge lang={lang} />}
            {richText(sense.gloss)}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** The descent a false etymology imagines, in a row like an origin, so it can be seen and set aside. */
function ClaimedPath({ path }: { path?: TransmissionNode[] }) {
  const stages = historyStages(path ?? []);
  if (stages.length < 2) return null;
  return (
    <div className="mb-2 ml-6 mt-1 text-stone-600 dark:text-stone-400">
      <p className="mb-1 text-xs text-muted">
        <T {...LABELS.trees.claimed_path} />
      </p>
      <StageChain stages={stages} />
    </div>
  );
}

/** Roots the chain below doesn't show, such as one inside a part, boxed as in the full tree. */
function Roots({ roots }: { roots: TransmissionNode[] }) {
  if (roots.length === 0) return null;
  return (
    <p className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="text-xs text-muted">
        <T {...LABELS.trees.root} />
      </span>
      {roots.map((root, index) => (
        <span key={index} className="inline-flex flex-wrap items-baseline gap-x-1.5">
          <FormText node={root} size="lg" />
          {root.transliteration && root.script_iso !== "Beng" && (
            <span className="text-sm italic text-stone-600 dark:text-stone-400">{root.transliteration}</span>
          )}
          {root.gloss && (
            <span className="text-sm text-stone-600 dark:text-stone-400">
              ‘<T bn={richText(root.gloss_bn || root.gloss)} en={richText(root.gloss)} />’
            </span>
          )}
        </span>
      ))}
    </p>
  );
}

function OriginPath({ trajectory, label }: { trajectory: EtymologicalTrajectory; label: { bn: string; en: string } }) {
  const stages = readableStages(trajectory.transmission_path);
  const parts = trajectory.transmission_path[0]?.parts;
  // Roots the chain or the parts formula already shows aren't listed again.
  const shown = new Set([...stages, ...(parts ?? []).map((part) => part[part.length - 1])]);
  const hiddenRoots = rootStages(trajectory.transmission_path).filter((root) => !shown.has(root));
  return (
    <li className="min-w-0 border-t border-stone-200 pt-4 first:border-t-0 first:pt-0 dark:border-stone-800">
      <p className="mb-2 text-xs text-muted">
        <T bn={label.bn} en={label.en} />
      </p>
      <Roots roots={hiddenRoots} />
      {parts && (
        <p dir="ltr" className="mb-3 flex flex-wrap items-baseline gap-x-2">
          <PartsFormula parts={parts} size="lg" />
        </p>
      )}
      <StageChain stages={stages} />
      {hasEvidence(trajectory.confidence) && (
        <div className="mt-3 max-w-md">
          <p className="mb-1 text-xs text-muted">
            <T bn="এই উৎসের নিশ্চয়তা" en="How sure we are" />
          </p>
          <ConfidenceMeter confidence={trajectory.confidence} showDescription />
        </div>
      )}
    </li>
  );
}

/** The entry for a general reader: what the name means, where it comes from, how it sounds. */
export default function SimpleEntry({ entry, knownSlugs }: { entry: PratnakoshaEntry; knownSlugs: Set<string> }) {
  const { definitions, phonetics, headword } = entry;
  const vibe = VIBE_LABELS[phonetics.vibe_preset];
  const { feminine, masculine } = headword.gender_usage.distribution;
  const hasMeaning = definitions.bn.lexical.length > 0 || definitions.en.lexical.length > 0;
  const hasSplit = typeof feminine === "number" && typeof masculine === "number";
  const origins = [...entry.etymological_trajectories].sort(
    (a, b) =>
      Number(b.id === entry.editorial_verdict.primary_trajectory_id) -
      Number(a.id === entry.editorial_verdict.primary_trajectory_id)
  );
  const isCompound = entry.convergence_type === "compound";
  const originLabel = (trajectory: EtymologicalTrajectory, index: number) => {
    if (isCompound) return { bn: `অংশ ${toBnDigits(index + 1)}`, en: `Part ${index + 1}` };
    if (trajectory.status === "variant_route") return { bn: "অন্য বানানের পথ", en: "Route of other spellings" };
    return index === 0
      ? { bn: "মূল উৎস", en: "Main origin" }
      : { bn: "আরেকটি সম্ভাব্য উৎস", en: "Another possible origin" };
  };
  // Two parts of a compound fit side by side on a wide screen, where neither needs a line above it.
  const originsLayout =
    isCompound && origins.length === 2
      ? "grid gap-4 md:grid-cols-2 md:gap-8 md:[&>li]:border-t-0 md:[&>li]:pt-0"
      : "space-y-4";
  const wholeName = isWholeName(headword.name_usage);
  const hasUsage = hasNameUsage(headword.name_usage);
  const soundAlikes = entry.sound_alikes ?? [];
  const myths = entry.pseudo_etymology?.branches ?? [];

  return (
    <div className="mt-6 space-y-10">
      {/* Before the meaning, so nobody reads on thinking this is the name they meant. */}
      {headword.orthography.confused_with?.some((name) => name.text) && (
        <ConfusedWith names={headword.orthography.confused_with} knownSlugs={knownSlugs} className="-mb-6 -mt-2" />
      )}
      {hasMeaning && (
        <section className={onlyLanguage(definitions.bn.lexical.length, definitions.en.lexical.length)}>
          <Heading {...LABELS.simple_view.meaning} />
          <Senses senses={definitions.bn.lexical} lang="bn" />
          <Senses senses={definitions.en.lexical} lang="en" />
        </section>
      )}

      {(phonetics.target.ipa || hasSplit || hasUsage) && (
        <section>
          <Heading {...LABELS.simple_view.about} />
          {hasUsage && (
            <p className="mb-2">
              <NameUsage usage={headword.name_usage} />
            </p>
          )}
          {wholeName && phonetics.target.ipa && (
            <p className="mb-4">
              <T bn={`শুনতে ${vibe.bn}`} en={`Sounds ${vibe.en.toLowerCase()}`} />
            </p>
          )}
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {wholeName && phonetics.target.ipa && (
              <>
                <LevelBar bn="শ্রুতিমাধুর্য" en="Sweetness" value={phonetics.metrics.sweetness_index} />
                <LevelBar bn="ধ্বনির প্রবাহ" en="Flow of sound" value={phonetics.metrics.sonority_score} />
              </>
            )}
            {hasSplit && <GenderSplit feminine={feminine} masculine={masculine} />}
            {phonetics.target.ipa && <SyllableDots codas={phonetics.target.coda_types} />}
          </div>
        </section>
      )}

      {origins.length > 0 && (
        <section>
          <Heading {...LABELS.simple_view.origin} />
          <ol className={originsLayout}>
            {origins.map((trajectory, index) => (
              <OriginPath key={index} trajectory={trajectory} label={originLabel(trajectory, index)} />
            ))}
          </ol>
        </section>
      )}

      {soundAlikes.length > 0 && (
        <section>
          <Heading {...LABELS.simple_view.sound_alikes} />
          <SoundAlikesIntro />
          <SoundAlikeList items={soundAlikes} />
        </section>
      )}

      {myths.length > 0 && (
        <section>
          <Heading {...LABELS.simple_view.myths} />
          <Bilingual bn={entry.pseudo_etymology.summary.bn} en={entry.pseudo_etymology.summary.en} />
          <ul className="mt-3 space-y-1.5">
            {myths.map((myth, mythIndex) => (
              <li key={mythIndex}>
                <div className="flex flex-wrap items-center gap-x-2">
                  <X aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                  {LANGUAGES[myth.lang] && (
                    <span className="text-sm text-muted">
                      <T bn={LANGUAGES[myth.lang].bn} en={LANGUAGES[myth.lang].en} />
                    </span>
                  )}
                  {myth.forms.map((form, formIndex) => (
                    <ScriptText key={formIndex} text={form.text} lang={myth.lang} script={myth.script} size="base" />
                  ))}
                  {myth.gloss && (
                    <span className="text-sm text-stone-600 dark:text-stone-400">
                      <T bn={myth.gloss.bn} en={myth.gloss.en} />
                    </span>
                  )}
                </div>
                <ClaimedPath path={myth.transmission_path} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {entry.notable_entities?.length > 0 && (
        <section>
          <Heading {...LABELS.simple_view.bearers} />
          <ul className="space-y-1.5">
            {entry.notable_entities.map((entity, index) => (
              <li key={index}>
                <T bn={entity.name_bn || entity.name} en={entity.name} />
                {entity.epithet && (
                  <span className="text-sm text-stone-600 dark:text-stone-400">
                    {" — "}
                    <T bn={entity.epithet_bn || entity.epithet} en={richText(entity.epithet)} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-stone-600 dark:text-stone-400">
        <ShowDetailedLink />
      </p>
    </div>
  );
}
