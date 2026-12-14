import type { ReactNode } from "react";
import type {
  CognateFamily,
  CognateOrParallel,
  Headword,
  NotableEntity,
  OrthographicVariant,
  Phonetics,
  PhoneticProfile,
  TranslationSatellite,
  TransliterationSatellite,
} from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import { richText } from "@/components/typography/RichText";
import { toBnDigits } from "@/lib/format";
import { LABELS } from "@/lib/i18n/labels";
import { bnPeriod, bnTerm } from "@/lib/i18n/terms";
import type { NameRef } from "@/lib/data/catalog";
import CharacterBreakdown from "@/components/unicode/CharacterBreakdown";
import type { EntryForm } from "@/lib/unicode/entryForms";
import CognateList from "./CognateList";
import type { JumpTarget } from "./JumpNav";
import { Bilingual, Fold } from "./Section";

const TH = "py-1.5 pr-4 text-left font-normal text-muted";
const TD = "py-1.5 pr-4 align-baseline";
const TABLE_RULES = "divide-y divide-stone-200 dark:divide-stone-800";

const STRESS_LABELS: Record<string, string> = {
  primary_initial: "আদি দল",
  penultimate: "উপান্ত্য দল",
  antepenultimate: "প্রাক্-উপান্ত্য দল",
  ultimate: "অন্ত্য দল",
};

const TERMINAL_LABELS: Record<string, string> = {
  vowel: "স্বর",
  glide: "অর্ধস্বর",
  nasal: "নাসিক্য",
  liquid: "তরল",
  fricative: "উষ্ম",
  stop: "স্পর্শ",
  affricate: "ঘৃষ্ট",
};

const VARIANT_LABELS: Record<OrthographicVariant["type"], { bn: string; en: string }> = {
  historical: { bn: "ঐতিহাসিক", en: "historical" },
  epigraphic: { bn: "শিলালিপিগত", en: "epigraphic" },
  poetic: { bn: "কাব্যিক", en: "poetic" },
  alternative_standard: { bn: "বিকল্প মান্য রূপ", en: "alternative standard" },
  transliteration_variant: { bn: "প্রতিবর্ণীকরণ-ভেদ", en: "transliteration variant" },
  assimilated: { bn: "সমীভূত রূপ", en: "assimilated form" },
};

const PROFILE_ROWS: Array<{
  bn: string;
  en: string;
  has: (profile: PhoneticProfile) => boolean;
  value: (profile: PhoneticProfile) => ReactNode;
}> = [
  { bn: "আইপিএ", en: "IPA", has: (p) => Boolean(p.ipa), value: (p) => <span className="font-ipa">{p.ipa}</span> },
  {
    bn: "কাঠামো",
    en: "Skeleton",
    has: (p) => Boolean(p.skeleton),
    value: (p) => <span className="font-mono text-xs">{p.skeleton}</span>,
  },
  {
    bn: "দল",
    en: "Syllables",
    has: (p) => p.syllable_count > 0,
    value: (p) => (p.syllable_count > 0 ? <T bn={toBnDigits(p.syllable_count)} en={p.syllable_count} /> : null),
  },
  {
    bn: "ঝোঁক",
    en: "Stress",
    has: (p) => Boolean(p.stress),
    value: (p) => (p.stress ? <T bn={STRESS_LABELS[p.stress] ?? p.stress} en={p.stress.replace(/_/g, " ")} /> : null),
  },
  {
    bn: "অন্ত্যধ্বনি",
    en: "Terminal",
    has: (p) => Boolean(p.ipa && p.terminal_sound),
    value: (p) =>
      p.ipa && p.terminal_sound ? (
        <T bn={TERMINAL_LABELS[p.terminal_sound] ?? p.terminal_sound} en={p.terminal_sound} />
      ) : null,
  },
];

/** Each field is computed from the stored IPA, except stress, so a profile with neither shows nothing. */
function isEmptyProfile(profile: PhoneticProfile) {
  return !profile.ipa && !profile.stress;
}

function PhoneticsTable({ phonetics }: { phonetics: Phonetics }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr>
          <th className={TH} />
          <th className={TH}>
            <T bn="বাংলা" en="Bengali" />
          </th>
          <th className={TH}>
            <T bn="উৎস" en="Source" />
          </th>
        </tr>
      </thead>
      <tbody className={TABLE_RULES}>
        {PROFILE_ROWS.filter((row) => row.has(phonetics.target) || row.has(phonetics.source)).map((row) => (
          <tr key={row.en}>
            <th scope="row" className={TH}>
              <T bn={row.bn} en={row.en} />
            </th>
            <td className={TD}>{row.value(phonetics.target)}</td>
            <td className={TD}>{row.value(phonetics.source)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function VariantsAndUsage({ headword }: { headword: Headword }) {
  const variants = headword.orthography.variants || [];
  const { tendency, tendency_bn } = headword.gender_usage;
  const usageNote = headword.name_usage?.note;
  return (
    <div className="space-y-3 text-sm">
      {variants.length > 0 && (
        <ul className="space-y-1.5">
          {variants.map((variant, index) => {
            const label = VARIANT_LABELS[variant.type];
            return (
              <li key={index} className="flex flex-wrap items-baseline gap-x-2">
                <ScriptText text={variant.text} script={variant.script} size="base" />
                {label && (
                  <span className="text-xs text-muted">
                    <T bn={label.bn} en={label.en} />
                  </span>
                )}
                {variant.note && (
                  <span className="basis-full text-stone-600 dark:text-stone-400 sm:basis-auto">
                    <T bn={richText(variant.note_bn || variant.note)} en={richText(variant.note)} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {tendency && (
        <p className="leading-relaxed text-stone-600 dark:text-stone-400">
          <T bn={richText(tendency_bn || tendency)} en={richText(tendency)} />
        </p>
      )}
      {usageNote && (
        <div className="text-stone-600 dark:text-stone-400">
          <Bilingual bn={usageNote.bn} en={usageNote.en} />
        </div>
      )}
    </div>
  );
}

function TransliterationTable({ satellite }: { satellite: TransliterationSatellite }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={TH}>
              <T bn="ভাষা" en="Language" />
            </th>
            <th className={TH}>
              <T bn="রূপ" en="Form" />
            </th>
            <th className={TH}>
              <T bn="রোমান" en="Roman" />
            </th>
            <th className={TH}>
              <T bn="আইপিএ" en="IPA" />
            </th>
            <th className={TH}>
              <T bn="মান" en="Standard" />
            </th>
          </tr>
        </thead>
        <tbody className={TABLE_RULES}>
          {satellite.representations.map((rep, index) => (
            <tr key={index}>
              <td className={`${TD} whitespace-nowrap`}>
                <T bn={bnTerm(rep.language_name)} en={rep.language_name} />
              </td>
              <td className={`${TD} whitespace-nowrap`}>
                <ScriptText text={rep.representation} script={rep.script_iso} size="base" />
              </td>
              <td className={`${TD} italic`}>{rep.romanized}</td>
              <td className={`${TD} whitespace-nowrap font-ipa text-xs`}>{rep.ipa}</td>
              <td className={`${TD} text-xs text-muted`}>
                <T bn={bnTerm(rep.transliteration_standard)} en={rep.transliteration_standard} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TranslationTable({ satellite }: { satellite: TranslationSatellite }) {
  return (
    <div className="space-y-5">
      {satellite.families.map((family, familyIndex) => (
        <div key={familyIndex}>
          <h3 className="mb-1 text-xs text-muted">
            <T bn={bnTerm(family.family_name)} en={family.family_name} />
          </h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {family.languages.map((language, languageIndex) => (
              <div key={languageIndex} className="contents">
                <dt className="text-stone-600 dark:text-stone-400">
                  <T bn={bnTerm(language.lang_name)} en={language.lang_name} />
                </dt>
                <dd className="flex flex-wrap items-baseline gap-x-3">
                  {language.terms.map((term, termIndex) => (
                    <span key={termIndex} className="inline-flex flex-wrap items-baseline gap-x-1.5">
                      <ScriptText
                        text={term.term}
                        lang={language.lang_iso}
                        script={language.script_iso}
                        size="base"
                      />
                      {term.romanization && <span className="italic">{term.romanization}</span>}
                      {term.literal_meaning && (
                        <span className="text-xs text-muted">
                          ‘<T bn={richText(term.literal_meaning_bn || term.literal_meaning)} en={richText(term.literal_meaning)} />’
                        </span>
                      )}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

const hasProfile = (phonetics: Phonetics) => !isEmptyProfile(phonetics.target) || !isEmptyProfile(phonetics.source);

function hasUsage(headword: Headword): boolean {
  const note = headword.name_usage?.note;
  return Boolean(headword.orthography.variants?.length || headword.gender_usage.tendency || note?.bn || note?.en);
}

/** The folded sections an entry will show, for its contents list. */
export function detailTargets({
  headword,
  phonetics,
  transliterations,
  translations,
  cognates,
  linkedFrom,
  notableEntities,
  forms = [],
}: {
  headword: Headword;
  phonetics: Phonetics;
  transliterations: TransliterationSatellite | null;
  translations: TranslationSatellite | null;
  cognates: CognateOrParallel[];
  linkedFrom: NameRef[];
  notableEntities: NotableEntity[];
  forms?: EntryForm[];
}): JumpTarget[] {
  return [
    hasProfile(phonetics) && { id: "phonetic-profile", ...LABELS.sections.phonetic_profile },
    hasUsage(headword) && { id: "variants-usage", ...LABELS.sections.variants_usage },
    transliterations && { id: "transliteration", ...LABELS.sections.transliteration },
    translations && { id: "translation", ...LABELS.sections.translation },
    (cognates?.length > 0 || linkedFrom.length > 0) && { id: "cognates", ...LABELS.sections.cognates },
    notableEntities?.length > 0 && { id: "notable-bearers", ...LABELS.sections.notable_bearers },
    forms.length > 0 && { id: "characters", ...LABELS.sections.characters },
  ]
    .filter((target): target is JumpTarget => Boolean(target))
    .map((target) => ({ ...target, nested: true }));
}

export default function CollapsibleTables({
  headword,
  phonetics,
  transliterations,
  translations,
  cognates,
  cognateFamilies,
  knownSlugs,
  linkedFrom,
  notableEntities,
  forms = [],
}: {
  headword: Headword;
  phonetics: Phonetics;
  transliterations: TransliterationSatellite | null;
  translations: TranslationSatellite | null;
  cognates: CognateOrParallel[];
  cognateFamilies?: CognateFamily[];
  knownSlugs?: Set<string>;
  linkedFrom?: NameRef[];
  notableEntities: NotableEntity[];
  forms?: EntryForm[];
}) {
  const hasPhonetics = hasProfile(phonetics);
  const hasVariantsOrUsage = hasUsage(headword);
  const hasAny =
    hasPhonetics ||
    hasVariantsOrUsage ||
    transliterations ||
    translations ||
    cognates?.length > 0 ||
    linkedFrom?.length ||
    notableEntities?.length > 0 ||
    forms.length > 0;
  if (!hasAny) return null;

  return (
    <div id="details" className="mt-10 scroll-mt-24 min-[1150px]:scroll-mt-16 border-t border-stone-200 dark:border-stone-800">
      {hasPhonetics && (
        <Fold id="phonetic-profile" {...LABELS.sections.phonetic_profile}>
          <PhoneticsTable phonetics={phonetics} />
        </Fold>
      )}

      {hasVariantsOrUsage && (
        <Fold id="variants-usage" {...LABELS.sections.variants_usage}>
          <VariantsAndUsage headword={headword} />
        </Fold>
      )}

      {transliterations && (
        <Fold id="transliteration" {...LABELS.sections.transliteration}>
          <TransliterationTable satellite={transliterations} />
        </Fold>
      )}

      {translations && (
        <Fold id="translation" {...LABELS.sections.translation}>
          <TranslationTable satellite={translations} />
        </Fold>
      )}

      {(cognates?.length > 0 || Boolean(linkedFrom?.length)) && (
        <Fold id="cognates" {...LABELS.sections.cognates}>
          <CognateList cognates={cognates} families={cognateFamilies} knownSlugs={knownSlugs} linkedFrom={linkedFrom} />
        </Fold>
      )}

      {notableEntities?.length > 0 && (
        <Fold id="notable-bearers" {...LABELS.sections.notable_bearers}>
          <ul className="space-y-3">
            {notableEntities.map((entity, index) => (
              <li key={index}>
                <p className="text-sm">
                  <T bn={entity.name_bn || entity.name} en={entity.name} />
                  {entity.epithet && (
                    <span className="italic">
                      , <T bn={entity.epithet_bn || entity.epithet} en={richText(entity.epithet)} />
                    </span>
                  )}
                  {entity.era && (
                    <span className="text-xs text-muted">
                      {" · "}
                      <T bn={bnPeriod(entity.era)} en={entity.era} />
                    </span>
                  )}
                </p>
                <div className="text-stone-600 dark:text-stone-400">
                  <Bilingual bn={entity.description.bn} en={entity.description.en} />
                </div>
              </li>
            ))}
          </ul>
        </Fold>
      )}

      {forms.length > 0 && (
        <Fold id="characters" {...LABELS.sections.characters}>
          <CharacterBreakdown forms={forms} />
        </Fold>
      )}
    </div>
  );
}
