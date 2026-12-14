import type { Metadata } from "next";
import { notFound } from "next/navigation";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import EventList from "@/components/krama/EventList";
import { toBnDigits } from "@/lib/format";
import { countLabel, EVIDENCE_BASIS_LABELS } from "@/lib/krama/labels";
import { getEpoch, getKrama } from "@/lib/krama/load";
import { kramaMetadata } from "@/lib/krama/meta";
import UnderConstruction from "@/components/krama/UnderConstruction";
import { kramaShown } from "@/lib/krama/shown";

interface Props {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getKrama().epochs.map((epoch) => ({ id: epoch.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const epoch = getEpoch((await params).id);
  return kramaMetadata(epoch?.title.bn, epoch?.evidence.text.en);
}

/** An epoch: its span, what its evidence is, and its events. */
export default async function KramaEpochPage({ params }: Props) {
  if (!(await kramaShown())) return <UnderConstruction />;
  const epoch = getEpoch((await params).id);
  if (!epoch) notFound();
  const { epochs, events } = getKrama();
  const list = events.filter((event) => event.epochId === epoch.id);
  const number = epochs.findIndex((each) => each.id === epoch.id) + 1;
  const count = countLabel(list.length);
  return (
    <PageShell bn={epoch.title.bn} en={epoch.title.en}>
      <p className="text-sm text-muted">
        <T bn={`যুগ ${toBnDigits(number)} · ${epoch.period.bn} · ${count.bn}`} en={`Epoch ${number} · ${epoch.period.en} · ${count.en}`} />
      </p>
      <div className="mt-4 border-l-2 border-accent pl-4">
        <p className="text-sm text-accent">
          <T bn={EVIDENCE_BASIS_LABELS[epoch.evidence.basis].bn} en={EVIDENCE_BASIS_LABELS[epoch.evidence.basis].en} />
        </p>
        <p className="mt-1 leading-relaxed">
          <T bn={<span className="font-bengali">{epoch.evidence.text.bn}</span>} en={epoch.evidence.text.en} />
        </p>
      </div>
      <div className="mt-8">
        <EventList events={list} />
      </div>
    </PageShell>
  );
}
