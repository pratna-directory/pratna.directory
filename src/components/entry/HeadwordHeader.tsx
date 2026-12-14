import { Fragment } from "react";
import type { ConfusableName, Headword, Phonetics } from "@/types/pratnakosha";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import { EntryLink } from "@/components/typography/RichText";
import { toBnDigits } from "@/lib/format";
import { LABELS } from "@/lib/i18n/labels";
import { VIBE_LABELS } from "@/lib/linguistics/vibes";
import NameUsage, { hasNameUsage, isWholeName } from "./NameUsage";
import { Dotted } from "./Section";

export const POS_LABELS: Record<Headword["part_of_speech"], { bn: string; en: string }> = {
  proper_noun: { bn: "নামবাচক বিশেষ্য", en: "proper noun" },
  noun: { bn: "বিশেষ্য", en: "noun" },
  adjective: { bn: "বিশেষণ", en: "adjective" },
  compound: { bn: "সমাস", en: "compound" },
  particle: { bn: "সংযোজক শব্দ", en: "particle" },
  affix: { bn: "শব্দাংশ", en: "affix" },
};

export const GENDER_LABELS: Record<string, { bn: string; en: string }> = {
  feminine: { bn: "স্ত্রীলিঙ্গ", en: "feminine" },
  masculine: { bn: "পুংলিঙ্গ", en: "masculine" },
  neuter: { bn: "ক্লীবলিঙ্গ", en: "neuter" },
  epicene: { bn: "উভলিঙ্গ", en: "unisex" },
};

function Metric({ bn, en, value }: { bn: string; en: string; value: number | string }) {
  return <T bn={`${bn} ${toBnDigits(value)}`} en={`${en} ${value}`} />;
}

/**
 * Other names this one gets mixed up with, such as শাকিব for সাকিব. A name links to its entry once
 * that entry exists, and its note says how the two differ.
 */
export function ConfusedWith({
  names,
  knownSlugs,
  className = "",
}: {
  names?: ConfusableName[];
  knownSlugs: Set<string>;
  className?: string;
}) {
  const listed = (names ?? []).filter((name) => name.text);
  if (listed.length === 0) return null;
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <span className="text-xs text-muted">
        <T {...LABELS.headword.confused_with} />:
      </span>
      {listed.map((name, index) => {
        const text = <ScriptText text={name.text} lang="bn" script="Beng" size="sm" />;
        const note = name.note?.bn || name.note?.en;
        return (
          <Fragment key={index}>
            {index > 0 && <span className="text-muted">·</span>}
            <span>
              {name.entry_slug && knownSlugs.has(name.entry_slug) ? <EntryLink slug={name.entry_slug}>{text}</EntryLink> : text}
              {note && (
                <span className="text-xs text-muted">
                  {" ("}
                  <T bn={name.note?.bn || name.note?.en} en={name.note?.en || name.note?.bn} />
                  {")"}
                </span>
              )}
            </span>
          </Fragment>
        );
      })}
    </p>
  );
}

export function HeadwordTitle({ headword }: { headword: Headword }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3">
      <h1 className="font-bengali text-4xl font-normal leading-snug tracking-tight text-accent">
        {headword.target_script.text}
      </h1>
      <span className="text-xl italic text-stone-600 dark:text-stone-400">
        {headword.latin_script}
      </span>
    </div>
  );
}

export default function HeadwordHeader({
  headword,
  phonetics,
  knownSlugs = new Set<string>(),
}: {
  headword: Headword;
  phonetics: Phonetics;
  /** Entries that exist, so a name it can be confused with links to its entry. */
  knownSlugs?: Set<string>;
}) {
  const { target, metrics } = phonetics;
  const pos = POS_LABELS[headword.part_of_speech];
  const gender = GENDER_LABELS[headword.gender_usage.primary];
  const { feminine, masculine } = headword.gender_usage.distribution;
  const open = Math.round(metrics.open_syllable_ratio * 100);
  const vibe = VIBE_LABELS[phonetics.vibe_preset];
  const hasSplit = typeof feminine === "number" && typeof masculine === "number";
  const { source_script: source } = headword;
  const variants = headword.orthography.variants || [];

  return (
    <header>
      {/* Every figure on this line is computed from the IPA, so without it there is nothing to show. */}
      {target.ipa && (
        <p className="mt-1 text-xs leading-relaxed text-muted">
          <Dotted
            items={[
              <span key="ipa" className="font-ipa text-sm">
                {target.ipa}
              </span>,
              <span key="skeleton" className="font-mono">
                {target.skeleton}
              </span>,
              <T key="syllables" bn={`${toBnDigits(target.syllable_count)} দল`} en={`${target.syllable_count} syl.`} />,
              ...(isWholeName(headword.name_usage)
                ? [
                    <Metric key="open" bn="মুক্তদল" en="open" value={`${open}%`} />,
                    <Metric key="sonority" bn="নাদগুণ" en="sonority" value={metrics.sonority_score} />,
                    <Metric key="sweetness" bn="মাধুর্য" en="sweetness" value={metrics.sweetness_index} />,
                    <T key="vibe" bn={vibe.bn} en={vibe.en} />,
                  ]
                : []),
            ]}
          />
        </p>
      )}

      <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm text-stone-700 dark:text-stone-300">
        <Dotted
          items={[
            pos && (
              <span key="pos">
                <T bn={pos.bn} en={pos.en} />
              </span>
            ),
            hasNameUsage(headword.name_usage) && (
              <span key="usage">
                <NameUsage usage={headword.name_usage} />
              </span>
            ),
            (gender || hasSplit) && (
              <span key="gender">
                {gender && <T bn={gender.bn} en={gender.en} />}{" "}
                {hasSplit && (
                  <span className="text-xs text-muted">
                    <T
                      bn={`স্ত্রী ${toBnDigits(feminine)}% / পুং ${toBnDigits(masculine)}%`}
                      en={`${feminine}% F / ${masculine}% M`}
                    />
                  </span>
                )}
              </span>
            ),
            source.text && (
              <span key="source" className="inline-flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-muted">&lt;</span>
                <ScriptText text={source.text} lang={source.lang} script={source.script} size="base" />
                {source.transliteration && <span className="italic">{source.transliteration}</span>}
              </span>
            ),
          ]}
        />
      </p>

      {variants.length > 0 && (
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm text-stone-600 dark:text-stone-400">
          <span className="text-xs text-muted">
            <T {...LABELS.headword.variants} />:
          </span>
          {variants.map((variant, index) => (
            <ScriptText key={index} text={variant.text} script={variant.script} size="sm" />
          ))}
        </p>
      )}
      <ConfusedWith
        names={headword.orthography.confused_with}
        knownSlugs={knownSlugs}
        className="mt-1 text-sm text-stone-600 dark:text-stone-400"
      />
    </header>
  );
}
