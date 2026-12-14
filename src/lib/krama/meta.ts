import type { Metadata } from "next";
import { KRAMA_OPEN } from "@/lib/site";

/**
 * A প্রত্নক্রম page's title and robots. Unlisted while it's being tested, as প্রত্নশাস্ত্র was: not indexed or in the
 * sitemap. While it's closed (`KRAMA_OPEN`), every page has the bare name, so no record shows in a tab or a preview.
 */
export const kramaMetadata = (title?: string, description?: string): Metadata => ({
  title: KRAMA_OPEN && title ? `${title} — প্রত্নক্রম` : "প্রত্নক্রম",
  ...(KRAMA_OPEN && description ? { description } : {}),
  robots: { index: false, follow: false },
});
