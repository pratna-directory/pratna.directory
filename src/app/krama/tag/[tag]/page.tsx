import type { Metadata } from "next";
import { notFound } from "next/navigation";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import EventList from "@/components/krama/EventList";
import { countLabel } from "@/lib/krama/labels";
import { allTags, getKrama } from "@/lib/krama/load";
import { kramaMetadata } from "@/lib/krama/meta";
import UnderConstruction from "@/components/krama/UnderConstruction";
import { kramaShown } from "@/lib/krama/shown";

interface Props {
  params: Promise<{ tag: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return allTags().map((tag) => ({ tag }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return kramaMetadata((await params).tag);
}

/** The events with a tag. Tags are the files' own ids, in English: they're kept as written in both languages. */
export default async function KramaTagPage({ params }: Props) {
  if (!(await kramaShown())) return <UnderConstruction />;
  const { tag } = await params;
  const list = getKrama().events.filter((event) => event.tags.includes(tag));
  if (!list.length) notFound();
  const count = countLabel(list.length);
  return (
    <PageShell bn={tag} en={tag}>
      <p className="text-sm text-muted">
        <T bn={`ট্যাগ · ${count.bn}`} en={`Tag · ${count.en}`} />
      </p>
      <div className="mt-8">
        <EventList events={list} />
      </div>
    </PageShell>
  );
}
