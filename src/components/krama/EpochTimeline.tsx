import Link from "next/link";
import T from "@/components/i18n/T";
import { toBnDigits } from "@/lib/format";
import { filterKey } from "@/lib/shastra/catalogue";
import { yearLabel } from "@/lib/krama/labels";
import { getDomain, getSource } from "@/lib/krama/load";
import type { Bilingual, CompiledEvent, Epoch } from "@/lib/krama/types";

type YearGroup = { key: string; label: Bilingual; items: Array<{ event: CompiledEvent; date: Bilingual }> };

/** The date less the year its heading gives: "25 March 1971" under 1971 is "25 March". */
function withinYear(event: CompiledEvent, year: number): Bilingual {
  const strip = (text: string, digits: string, era: string) => text.replace(new RegExp(`[\\s,]*${digits}${era}\\s*$`), "").trim();
  return {
    bn: strip(event.date.display.bn, toBnDigits(Math.abs(year)), "(?:\\s*খ্রিস্টাব্দ)?"),
    en: strip(event.date.display.en, String(Math.abs(year)), "(?:\\s*CE)?"),
  };
}

/**
 * Events of one year, month or day go under their year's heading, each with its day and month; a range or an
 * approximate date (c. 450–100 BCE, 1943–1944) is a heading of its own, as written.
 */
function byYear(events: CompiledEvent[]): YearGroup[] {
  const out: YearGroup[] = [];
  for (const event of events) {
    if (event.date.end || event.date.approx) {
      out.push({ key: event.id, label: event.date.display, items: [{ event, date: { bn: "", en: "" } }] });
      continue;
    }
    const year = event.date.start.year;
    const item = { event, date: withinYear(event, year) };
    const last = out.at(-1);
    if (last?.key === `y${year}`) last.items.push(item);
    else out.push({ key: `y${year}`, label: yearLabel(year), items: [item] });
  }
  return out;
}

/** Everything an event may be found by in the page's filter. */
function keyOf(event: CompiledEvent): string {
  const domain = getDomain(event.domain);
  const sources = event.sources.map((id) => getSource(id)?.title);
  const texts = [event.headline, event.record, event.date.display, domain?.label, ...sources].flatMap((text) => (text ? [text.bn, text.en] : []));
  return filterKey([...texts, ...event.tags.map((tag) => tag.replace(/-/g, " "))]);
}

const bn = (text: string) => <span className="font-bengali">{text}</span>;

/**
 * প্রত্নক্রম's own page: every event in date order on one line, under its epoch and year. A headline opens to its short
 * record and a link to the event's page, without script. Each event carries its words folded (data-key) and its
 * domain (data-domain), for KramaFilter; each year and epoch (data-block) hides when nothing in it is left.
 */
export default function EpochTimeline({ epochs, events }: { epochs: Epoch[]; events: CompiledEvent[] }) {
  const groups = epochs.map((epoch) => ({ epoch, years: byYear(events.filter((event) => event.epochId === epoch.id)) })).filter((group) => group.years.length);
  return (
    <div>
      {groups.map(({ epoch, years }) => (
        <section key={epoch.id} id={`epoch-${epoch.id}`} data-block={epoch.id} className="mt-10 scroll-mt-28 sm:scroll-mt-16">
          <h2 className="flex flex-wrap items-baseline gap-x-3 border-b border-stone-300 pb-2 text-2xl font-normal dark:border-stone-700">
            <Link href={`/krama/epoch/${epoch.id}`} className="hover:text-accent">
              <T bn={bn(epoch.title.bn)} en={epoch.title.en} />
            </Link>
            <span className="text-sm text-muted">
              <T bn={bn(epoch.period.bn)} en={epoch.period.en} />
            </span>
          </h2>
          <ol className="ml-1.5 mt-2 border-l border-stone-300 dark:border-stone-700">
            {years.map((group) => (
              <li key={group.key} data-block="" className="relative pl-6 pt-4">
                {/* A short tick on the line where each year starts. */}
                <span aria-hidden="true" className="absolute left-0 top-[1.85rem] w-3 border-t border-stone-400 dark:border-stone-600" />
                <h3 className="mb-2 text-xl font-normal">
                  <T bn={bn(group.label.bn)} en={group.label.en} />
                </h3>
                <ol>
                  {group.items.map(({ event, date }) => (
                    <li key={event.id} data-key={keyOf(event)} data-domain={event.domain} className="relative pb-4">
                      <span aria-hidden="true" className="absolute -left-[1.85rem] top-[0.55rem] h-2 w-2 bg-accent" />
                      <details className="group" data-krama-item="">
                        <summary className="flex cursor-pointer list-none items-start gap-3 [&::-webkit-details-marker]:hidden">
                          <span className="min-w-0 flex-1">
                            {date.en && (
                              <span className="block text-sm text-muted">
                                <T bn={bn(date.bn)} en={date.en} />
                              </span>
                            )}
                            <span className="block text-lg leading-snug group-hover:text-accent">
                              <T bn={bn(event.headline.bn)} en={event.headline.en} />
                            </span>
                          </span>
                          <span aria-hidden="true" className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center text-muted transition-transform group-open:rotate-45">
                            +
                          </span>
                        </summary>
                        <div className="mt-2 pr-8">
                          <p className="leading-relaxed text-stone-700 dark:text-stone-300">
                            <T bn={bn(event.record.bn)} en={event.record.en} />
                          </p>
                          <Link href={`/krama/event/${event.id}`} className="mt-2 inline-block text-sm text-accent hover:underline">
                            <T bn="পুরো বিবরণ →" en="Full record →" />
                          </Link>
                        </div>
                      </details>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
