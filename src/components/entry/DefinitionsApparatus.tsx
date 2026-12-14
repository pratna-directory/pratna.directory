import type { Definitions, LexicalSense } from "@/types/pratnakosha";
import { richText } from "@/components/typography/RichText";
import { toBnDigits } from "@/lib/format";
import { LABELS } from "@/lib/i18n/labels";
import { LiteralBadge } from "./Badge";
import { Bilingual, onlyLanguage, Section } from "./Section";

/** Each language numbers its own senses, so a sense missing from one never leaves an empty number. */
function Senses({ senses, lang }: { senses: LexicalSense[]; lang: "bn" | "en" }) {
  if (senses.length === 0) return null;
  const bengali = lang === "bn";
  return (
    <ol lang={lang} className={`space-y-3 ${bengali ? "lang-bn" : "lang-en"}`}>
      {senses.map((sense, index) => (
        <li key={index} className="flex gap-2">
          <span className="shrink-0 pt-0.5 text-muted">{bengali ? `${toBnDigits(index + 1)}.` : `${index + 1}.`}</span>
          <div className="min-w-0">
            <p className={`leading-relaxed ${bengali ? "font-bengali text-lg" : ""}`}>
              {sense.literal && <LiteralBadge lang={lang} />}
              {richText(sense.gloss)}
            </p>
            {sense.context && (
              <p className={`mt-0.5 text-xs leading-relaxed text-muted ${bengali ? "font-bengali" : ""}`}>
                {richText(sense.context)}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function DefinitionsApparatus({ definitions }: { definitions: Definitions }) {
  const { bn, en } = definitions;
  const hasNote = bn.cultural_note || en.cultural_note;
  const hasBn = bn.lexical.length > 0 || bn.cultural_note;
  const hasEn = en.lexical.length > 0 || en.cultural_note;
  if (!hasBn && !hasEn) return null;

  return (
    <Section id="definitions" {...LABELS.sections.definitions} className={onlyLanguage(hasBn, hasEn)}>
      <Senses senses={bn.lexical} lang="bn" />
      <Senses senses={en.lexical} lang="en" />

      {hasNote && (
        <div className="mt-4 space-y-1 text-stone-700 dark:text-stone-300">
          <Bilingual bn={bn.cultural_note} en={en.cultural_note} />
        </div>
      )}
    </Section>
  );
}
