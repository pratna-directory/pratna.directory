"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import T from "@/components/i18n/T";
import type { Bilingual } from "@/lib/krama/types";

export interface DatedItem {
  id: string;
  month: number;
  day: number;
  date: Bilingual;
  headline: Bilingual;
}

/** Days from today to a month and day's next coming (0: today). */
function until(today: Date, item: DatedItem): number {
  const year = today.getFullYear();
  const start = Date.UTC(year, today.getMonth(), today.getDate());
  let next = Date.UTC(year, item.month - 1, item.day);
  if (next < start) next = Date.UTC(year + 1, item.month - 1, item.day);
  return Math.round((next - start) / 86_400_000);
}

/**
 * The events that fell on today's date, or else on the next date to come round. Chosen in the browser, by the
 * reader's own date, since the page is built ahead; nothing shows until then.
 */
export default function OnThisDay({ items }: { items: DatedItem[] }) {
  const [chosen, setChosen] = useState<{ today: boolean; items: DatedItem[] } | null>(null);
  useEffect(() => {
    if (!items.length) return;
    const today = new Date();
    const soonest = Math.min(...items.map((item) => until(today, item)));
    setChosen({ today: soonest === 0, items: items.filter((item) => until(today, item) === soonest) });
  }, [items]);
  if (!chosen) return null;
  return (
    <section aria-live="polite" className="mt-8 border-l-2 border-accent pl-4">
      <h2 className="text-sm font-normal text-accent">{chosen.today ? <T bn="আজকের তারিখে" en="On this day" /> : <T bn="এর পরের তারিখে" en="Next to come round" />}</h2>
      <ul className="mt-1 space-y-2">
        {chosen.items.map((item) => (
          <li key={item.id}>
            <Link href={`/krama/event/${item.id}`} className="group block">
              <span className="block text-sm text-muted">
                <T bn={<span className="font-bengali">{item.date.bn}</span>} en={item.date.en} />
              </span>
              <span className="block text-lg leading-snug group-hover:text-accent">
                <T bn={<span className="font-bengali">{item.headline.bn}</span>} en={item.headline.en} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
