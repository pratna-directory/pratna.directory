import type { Metadata } from "next";
import RSIndexExplorer from "@/components/unicode/RSIndexExplorer";
import UnicodeFrame from "@/components/unicode/UnicodeFrame";
import { UL } from "@/lib/unicode/labels";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: `${UL.page.han_tab.bn} — প্রত্নলিপি`,
  description:
    "Chinese and Japanese characters by Kangxi radical and by HSK, TOCFL, Jōyō and JLPT level, with readings, parts, words, stroke order and flash cards. চাইনিজ ও জাপানিজ ক্যারেক্টার, র‍্যাডিক্যাল ও লেভেল ধরে।",
  ...canonical("/lipi/han"),
};

export default function RSIndexPage() {
  return (
    <UnicodeFrame section="han">
      <RSIndexExplorer />
    </UnicodeFrame>
  );
}
