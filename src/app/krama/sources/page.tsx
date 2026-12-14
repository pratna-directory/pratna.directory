import Link from "next/link";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import { Bilingual } from "@/components/entry/Section";
import { toBnDigits } from "@/lib/format";
import { SOURCE_KIND_LABELS } from "@/lib/krama/labels";
import { getKrama } from "@/lib/krama/load";
import { kramaMetadata } from "@/lib/krama/meta";
import { SOURCE_KINDS } from "@/lib/krama/types";
import UnderConstruction from "@/components/krama/UnderConstruction";
import { kramaShown } from "@/lib/krama/shown";

export const metadata = kramaMetadata("উৎস");

/** Every source, by kind: gazettes together, inscriptions together, and so on. */
export default async function KramaSourcesPage() {
  if (!(await kramaShown())) return <UnderConstruction />;
  const { sources, events } = getKrama();
  const kinds = SOURCE_KINDS.map((kind) => ({ kind, sources: sources.filter((source) => source.kind === kind) })).filter((group) => group.sources.length);
  const checked = sources.filter((source) => source.verified).length;
  return (
    <PageShell bn="উৎস" en="Sources">
      <Bilingual
        bn={`নথিগুলো যে দলিল, আইন, শিলালিপি আর প্রতিবেদন থেকে নেওয়া। ${toBnDigits(sources.length)}টি উৎসের ${toBnDigits(checked)}টি এ পর্যন্ত সংরক্ষণস্থলে বা প্রকাশিত সংস্করণে মিলিয়ে দেখা হয়েছে।`}
        en={`The documents, statutes, inscriptions and reports the records are drawn from. ${checked} of the ${sources.length} sources have been checked against the holding repository or a published edition so far.`}
        className="text-base text-stone-600 dark:text-stone-400"
      />
      {kinds.map(({ kind, sources: list }) => (
        <section key={kind} className="mt-10">
          <h2 className="border-b border-stone-300 pb-2 text-2xl font-normal dark:border-stone-700">
            <T bn={SOURCE_KIND_LABELS[kind].bn} en={SOURCE_KIND_LABELS[kind].en} />
          </h2>
          <ul>
            {list.map((source) => {
              const cited = events.filter((event) => event.sources.includes(source.id)).length;
              return (
                <li key={source.id} className="border-b border-stone-200 dark:border-stone-800">
                  <Link href={`/krama/source/${source.id}`} className="group flex items-baseline gap-3 py-3">
                    <span className="min-w-0 flex-1 leading-snug group-hover:text-accent">
                      <T bn={<span className="font-bengali">{source.title.bn}</span>} en={source.title.en} />
                    </span>
                    <span className="shrink-0 text-sm text-muted">
                      {source.verified && (
                        <span className="mr-2 text-accent">
                          <span aria-hidden="true">✓</span>
                          <span className="sr-only">
                            <T bn="মিলিয়ে দেখা হয়েছে" en="Checked" />
                          </span>
                        </span>
                      )}
                      <T bn={`${toBnDigits(cited)}টি ঘটনা`} en={`${cited} ${cited === 1 ? "event" : "events"}`} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </PageShell>
  );
}
