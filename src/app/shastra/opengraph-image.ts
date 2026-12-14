import { shastraCard } from "@/lib/og/card";
import { pngResponse } from "@/lib/og/render";

/** The picture a link to প্রত্নশাস্ত্র shows when shared: the glyph and its logotype. Its works have their own. */
export const alt = "প্রত্নশাস্ত্র";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return pngResponse(shastraCard());
}
