import Link from "next/link";
import T from "@/components/i18n/T";
import { getDomain } from "@/lib/krama/load";
import type { CompiledEvent } from "@/lib/krama/types";

/** Events as a list: the date beside the headline and its domain. For the epoch, domain, tag and source pages. */
export default function EventList({ events }: { events: CompiledEvent[] }) {
  return (
    <ol className="border-t border-stone-200 dark:border-stone-800">
      {events.map((event) => {
        const domain = getDomain(event.domain);
        return (
          <li key={event.id} className="border-b border-stone-200 dark:border-stone-800">
            <Link href={`/krama/event/${event.id}`} className="group grid grid-cols-1 gap-x-4 gap-y-1 py-3 sm:grid-cols-[10rem_1fr]">
              <span className="pt-0.5 text-sm text-muted">
                <T bn={<span className="font-bengali">{event.date.display.bn}</span>} en={event.date.display.en} />
              </span>
              <span>
                <span className="block text-lg leading-snug group-hover:text-accent">
                  <T bn={<span className="font-bengali">{event.headline.bn}</span>} en={event.headline.en} />
                </span>
                {domain && (
                  <span className="mt-0.5 block text-sm text-muted">
                    <T bn={<span className="font-bengali">{domain.label.bn}</span>} en={domain.label.en} />
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
