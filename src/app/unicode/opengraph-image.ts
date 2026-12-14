import { sectionCard } from "@/lib/og/card";
import { pngResponse } from "@/lib/og/render";
import { getShaper } from "@/lib/og/text";
import { SITE_URL } from "@/lib/site";
import { UL } from "@/lib/unicode/labels";

/**
 * The picture a link to the Unicode section shows when shared: its name, what it holds, and its parts. Not the
 * Unicode logo, which is the Consortium's mark.
 */
export const alt = "ইউনিকোড — প্রত্ন";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const page = UL.page;
  return pngResponse(
    sectionCard(
      {
        title: page.title.bn,
        lines: ["প্রতিটি ইউনিকোড ক্যারেক্টার, ব্লক ধরে ধরে", "নেম, স্ক্রিপ্ট, ভার্শন আর কোডে লেখার ধরন"],
        parts: [page.map_tab.bn, page.han_tab.bn, page.inspect_tab.bn, page.cuneify_tab.bn],
        host: SITE_URL ? new URL(SITE_URL).host : undefined,
      },
      await getShaper()
    )
  );
}
