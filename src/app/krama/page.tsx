import { Suspense } from "react";
import T from "@/components/i18n/T";
import PageShell from "@/components/layout/PageShell";
import NameSearch from "@/components/search/NameSearch";
import { Bilingual } from "@/components/entry/Section";
import EpochTimeline from "@/components/krama/EpochTimeline";
import KramaFilter from "@/components/krama/KramaFilter";
import OnThisDay, { type DatedItem } from "@/components/krama/OnThisDay";
import { countLabel, KRAMA_TAGLINE } from "@/lib/krama/labels";
import { getKrama } from "@/lib/krama/load";
import { kramaMetadata } from "@/lib/krama/meta";
import UnderConstruction from "@/components/krama/UnderConstruction";
import { kramaShown } from "@/lib/krama/shown";

export const metadata = kramaMetadata(undefined, `${KRAMA_TAGLINE.bn} ${KRAMA_TAGLINE.en}`);

/** প্রত্নক্রম's name, the pillars' tabs and its bar, at the top of its page, as on the other pillars' pages. */
function KramaTop() {
  return (
    <Suspense>
      <NameSearch rows={[]} docked="krama" />
    </Suspense>
  );
}

/**
 * প্রত্নক্রম's own page: its name and tabs at the top, then what the register is, the events on this date, and every
 * event in date order. While it's closed, that it's being built.
 */
export default async function KramaPage() {
  if (!(await kramaShown()))
    return (
      <>
        <KramaTop />
        <UnderConstruction panel />
      </>
    );
  const { epochs, domains, events } = getKrama();
  const dated: DatedItem[] = events
    .filter((event) => event.granularity === "exact_date")
    .map((event) => ({ id: event.id, month: event.date.start.month!, day: event.date.start.day!, date: event.date.display, headline: event.headline }));
  const count = countLabel(events.length);
  return (
    <>
      <KramaTop />
    <PageShell bn="ঘটনাপঞ্জি" en="Events">
      <Bilingual bn={KRAMA_TAGLINE.bn} en={KRAMA_TAGLINE.en} className="text-base text-stone-600 dark:text-stone-400" />
      <Bilingual
        bn="প্রতিটি নথি বলে কে কী করেছে, কোথায়, আর দলিলে কোন সংখ্যা আছে; প্রশংসা বা নিন্দার কোনো শব্দ নেই। প্রতিটি নথির সঙ্গে তার উৎস। কোনো সংখ্যা নিয়ে উৎসগুলো একমত না হলে প্রতিটি সংখ্যা তার উৎসসহ দেখানো হয়।"
        en="Each record says who did what, where, and the figures the documents give, with no words of praise or blame. Every record cites its source. Where sources disagree on a figure, each figure is shown with its source."
        className="mt-3 text-sm text-muted"
      />
      <p className="mt-3 text-sm text-muted">
        <T bn={count.bn} en={count.en} />
      </p>
      <OnThisDay items={dated} />
      <KramaFilter
        domains={domains.map((domain) => ({ id: domain.id, bn: domain.label.bn, en: domain.label.en }))}
        epochs={epochs.map((epoch) => ({ id: epoch.id, bn: epoch.title.bn, en: epoch.title.en, count: events.filter((event) => event.epochId === epoch.id).length })).filter((epoch) => epoch.count)}
      />
      <EpochTimeline epochs={epochs} events={events} />
    </PageShell>
    </>
  );
}
