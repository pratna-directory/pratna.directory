import Link from "next/link";
import type { HistoricalAttestation } from "@/types/pratnakosha";
import { shastraLinkHref } from "@/lib/shastra/link";
import T from "@/components/i18n/T";
import ScriptText from "@/components/typography/ScriptText";
import { richText } from "@/components/typography/RichText";
import { LABELS } from "@/lib/i18n/labels";
import { bnPeriod } from "@/lib/i18n/terms";
import { formatEra } from "@/lib/format";
import Badge from "./Badge";
import { Bilingual, Dotted, Section } from "./Section";

export default function AttestationsSection({
  attestations,
}: {
  attestations: HistoricalAttestation[];
}) {
  if (!attestations || attestations.length === 0) return null;

  return (
    <Section id="attestations" {...LABELS.sections.attestations}>
      <ul className="space-y-6">
        {attestations.map((attestation, index) => {
          const { source } = attestation;
          const era = source.century_ce ? formatEra(source.century_ce) : "";
          return (
            <li key={`${attestation.id}-${index}`}>
              <p className="text-sm">
                {attestation.earliest && (
                  <Badge>
                    <T {...LABELS.badges.earliest} />
                  </Badge>
                )}
                <Dotted
                  items={[
                    (source.title || source.author) && (
                      <>
                        {source.title && (
                          <cite>
                            <T bn={source.title_bn || source.title} en={source.title} />
                          </cite>
                        )}
                        {source.author && (
                          <span className="text-stone-600 dark:text-stone-400">
                            {source.title && ", "}
                            <T bn={source.author_bn || source.author} en={source.author} />
                          </span>
                        )}
                      </>
                    ),
                    // Where the passage is in প্রত্নশাস্ত্র, the reference leads to it there.
                    source.reference &&
                      (shastraLinkHref(source.shastra ?? "") ? (
                        <Link
                          href={shastraLinkHref(source.shastra!)!}
                          className="text-xs text-accent hover:underline"
                          title="প্রত্নশাস্ত্রে পড়ুন · Read it in Pratnashastra"
                        >
                          <T bn={source.reference_bn || source.reference} en={source.reference} />
                          <span aria-hidden="true"> →</span>
                        </Link>
                      ) : (
                        <span className="text-xs text-muted">
                          <T bn={source.reference_bn || source.reference} en={source.reference} />
                        </span>
                      )),
                    era && (
                      <span className="text-xs text-muted">
                        <T bn={bnPeriod(era)} en={era} />
                      </span>
                    ),
                  ]}
                />
              </p>
              {/* Line breaks in the text are kept, so a verse shows line by line, as it's written. */}
              <blockquote className="mt-1 border-l border-stone-300 pl-3 dark:border-stone-700">
                <ScriptText
                  text={attestation.original_script}
                  lang={attestation.lang}
                  script={attestation.script}
                  size="xl"
                  className="whitespace-pre-line"
                />
                {attestation.transliteration && (
                  <p className="whitespace-pre-line text-sm italic text-stone-600 dark:text-stone-400">
                    {attestation.transliteration}
                  </p>
                )}
                <div className="mt-1 space-y-0.5">
                  <Bilingual bn={attestation.translations.bn} en={attestation.translations.en} className="whitespace-pre-line text-sm" />
                </div>
              </blockquote>
              {attestation.lexicographical_comment && (
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  <T
                    bn={richText(attestation.lexicographical_comment_bn || attestation.lexicographical_comment)}
                    en={richText(attestation.lexicographical_comment)}
                  />
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
