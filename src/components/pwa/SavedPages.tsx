"use client";

import { useEffect, useState } from "react";
import T from "@/components/i18n/T";

interface SavedPage {
  path: string;
  title: string;
}

/** Entry pages the service worker has kept on this device, by their titles, such as "সারা · Sara". */
async function savedEntries(): Promise<SavedPage[]> {
  if (!("caches" in window)) return [];
  const pages: SavedPage[] = [];
  for (const name of await caches.keys()) {
    if (!name.startsWith("pratnakosha-pages-")) continue;
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      const path = new URL(request.url).pathname;
      if (!path.startsWith("/entry/")) continue;
      const html = await (await cache.match(request))?.text();
      const title = html?.match(/<title>([^<]*)<\/title>/)?.[1]?.split(" — ")[0] ?? decodeURIComponent(path.slice(7));
      pages.push({ path, title });
    }
  }
  return pages.sort((a, b) => a.title.localeCompare(b.title, "bn"));
}

/** The list on the offline page. Links are plain, so each loads from the device's copy. */
export default function SavedPages() {
  const [pages, setPages] = useState<SavedPage[] | null>(null);
  useEffect(() => {
    savedEntries()
      .then(setPages)
      .catch(() => setPages([]));
  }, []);

  if (pages === null) return null;
  if (pages.length === 0) {
    return (
      <p className="mt-6 text-sm text-muted">
        <T bn="এই ডিভাইসে এখনো কোনো ভুক্তি রাখা নেই।" en="No entries are saved on this device yet." />
      </p>
    );
  }
  return (
    <section className="mt-6">
      <h2 className="mb-2 font-bengali text-xl font-normal">
        <T bn="এই ডিভাইসে রাখা ভুক্তি" en="Entries saved on this device" />
      </h2>
      <ul className="space-y-1">
        {pages.map((page) => (
          <li key={page.path}>
            <a href={page.path} className="font-bengali text-lg text-accent underline decoration-1 underline-offset-2 hover:opacity-80">
              {page.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
