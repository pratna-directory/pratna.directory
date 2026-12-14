import { siteCard } from "@/lib/og/card";
import { pngResponse } from "@/lib/og/render";

/** The picture a link to the site shows when shared: the glyph and প্রত্ন. Entries have their own. */
export const alt = "প্রত্ন";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return pngResponse(siteCard());
}
