import type { Metadata } from "next";
import { notFound } from "next/navigation";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import EventList from "@/components/krama/EventList";
import SourceCard from "@/components/krama/SourceCard";
import { countLabel, SOURCE_KIND_LABELS } from "@/lib/krama/labels";
import { getKrama, getSource } from "@/lib/krama/load";
import { kramaMetadata } from "@/lib/krama/meta";
import UnderConstruction from "@/components/krama/UnderConstruction";
import { kramaShown } from "@/lib/krama/shown";

interface Props {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getKrama().sources.map((source) => ({ id: source.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return kramaMetadata(getSource((await params).id)?.title.bn);
}

/** A source: what's known of it, how to cite it, and the events that cite it. */
export default async function KramaSourcePage({ params }: Props) {
  if (!(await kramaShown())) return <UnderConstruction />;
  const source = getSource((await params).id);
  if (!source) notFound();
  const list = getKrama().events.filter((event) => event.sources.includes(source.id));
  const count = countLabel(list.length);
  const kind = SOURCE_KIND_LABELS[source.kind];
  return (
    <PageShell bn={source.title.bn} en={source.title.en}>
      <p className="text-sm text-muted">
        <T bn={`উৎস · ${kind.bn}`} en={`Source · ${kind.en}`} />
      </p>
      <div className="mt-6">
        <SourceCard source={source} linkTitle={false} />
      </div>
      {source.citation && (
        <section className="mt-8">
          <h2 className="mb-3 border-b border-stone-300 pb-2 text-2xl font-normal dark:border-stone-700">
            <T bn="উদ্ধৃতি" en="Citation" />
          </h2>
          <p className="text-sm leading-relaxed">
            <T bn={<span className="font-bengali">{source.citation.bn}</span>} en={source.citation.en} />
          </p>
        </section>
      )}
      <section className="mt-8">
        <h2 className="mb-3 border-b border-stone-300 pb-2 text-2xl font-normal dark:border-stone-700">
          <T bn={`যে ঘটনাগুলো এই উৎস উদ্ধৃত করে · ${count.bn}`} en={`Events that cite it · ${count.en}`} />
        </h2>
        <EventList events={list} />
      </section>
    </PageShell>
  );
}
