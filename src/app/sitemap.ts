import type { MetadataRoute } from "next";
import { getAllEntries } from "@/lib/data/loader";
import { SITE_URL } from "@/lib/site";

/** Pages worth finding in a search, apart from the entries. */
const PAGES = ["", "/kosha", "/guide", "/methodology", "/languages", "/pronunciation", "/abbreviations", "/revisions", "/lipi", "/lipi/han", "/lipi/cuneiform", "/lipi/bijoy", "/unicode", "/unicode/inspect", "/unicode/credits"];

/** Every page search engines should know about. Empty until SITE_URL is set, since it needs full addresses. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_URL) return [];
  const entries = getAllEntries();
  const newest = entries.map((entry) => entry.editorial?.updated_at ?? "").sort().at(-1);
  return [
    ...PAGES.map((path) => ({
      url: `${SITE_URL}${path}`,
      // প্রত্নকোষ's page lists every entry, so it changes whenever one does.
      ...(path === "/kosha" && newest && { lastModified: newest }),
    })),
    ...entries.map((entry) => ({
      url: `${SITE_URL}/entry/${entry.slug}`,
      ...(entry.editorial?.updated_at && { lastModified: entry.editorial.updated_at }),
    })),
  ];
}
