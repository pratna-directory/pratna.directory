import type { Metadata } from "next";
import { notFound } from "next/navigation";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import EventList from "@/components/krama/EventList";
import { countLabel } from "@/lib/krama/labels";
import { getDomain, getKrama } from "@/lib/krama/load";
import { kramaMetadata } from "@/lib/krama/meta";
import UnderConstruction from "@/components/krama/UnderConstruction";
import { kramaShown } from "@/lib/krama/shown";

interface Props {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getKrama().domains.map((domain) => ({ id: domain.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return kramaMetadata(getDomain((await params).id)?.label.bn);
}

/** A domain's events, in date order. */
export default async function KramaDomainPage({ params }: Props) {
  if (!(await kramaShown())) return <UnderConstruction />;
  const domain = getDomain((await params).id);
  if (!domain) notFound();
  const list = getKrama().events.filter((event) => event.domain === domain.id);
  const count = countLabel(list.length);
  return (
    <PageShell bn={domain.label.bn} en={domain.label.en}>
      <p className="text-sm text-muted">
        <T bn={`ক্ষেত্র · ${count.bn}`} en={`Domain · ${count.en}`} />
      </p>
      <div className="mt-8">
        <EventList events={list} />
      </div>
    </PageShell>
  );
}
