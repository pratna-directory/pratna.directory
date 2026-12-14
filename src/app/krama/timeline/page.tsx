import PageShell from "@/components/layout/PageShell";
import { Bilingual } from "@/components/entry/Section";
import DeepTimeline, { type TimelineEvent } from "@/components/krama/DeepTimeline";
import { positionOf } from "@/lib/krama/dates";
import { getKrama } from "@/lib/krama/load";
import { kramaMetadata } from "@/lib/krama/meta";
import UnderConstruction from "@/components/krama/UnderConstruction";
import { kramaShown } from "@/lib/krama/shown";

export const metadata = kramaMetadata("সময়চিত্র");

const clip = (text: string, max = 240) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")}…` : text);

/** প্রত্নক্রম's chart: the events along a deep-time axis, in their domains' lanes. */
export default async function KramaTimelinePage() {
  if (!(await kramaShown())) return <UnderConstruction />;
  const { epochs, domains, events } = getKrama();
  const chartEvents: TimelineEvent[] = events.map((event) => ({
    id: event.id,
    start: positionOf(event.date.start),
    ...(event.date.end && { end: positionOf(event.date.end) }),
    approx: Boolean(event.date.approx),
    epoch: event.epochId,
    domain: event.domain,
    headline: event.headline,
    date: event.date.display,
    summary: { bn: clip(event.record.bn), en: clip(event.record.en) },
  }));
  return (
    <PageShell bn="সময়চিত্র" en="Chart" wide>
      <Bilingual bn="প্রত্নতাত্ত্বিক স্তর থেকে আজ পর্যন্ত, যুগ আর ক্ষেত্র অনুযায়ী।" en="From archaeological strata to the present, by epoch and domain." className="mb-6 text-base text-stone-600 dark:text-stone-400" />
      <DeepTimeline
        epochs={epochs.map((epoch) => ({ id: epoch.id, start: epoch.startYear, end: epoch.endYear, title: epoch.title, period: epoch.period }))}
        events={chartEvents}
        domains={domains.map((domain) => ({ id: domain.id, label: domain.label }))}
      />
    </PageShell>
  );
}
