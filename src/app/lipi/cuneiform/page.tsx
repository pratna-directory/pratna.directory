import type { Metadata } from "next";
import CuneifyTool from "@/components/unicode/CuneifyTool";
import UnicodeFrame from "@/components/unicode/UnicodeFrame";
import { UL } from "@/lib/unicode/labels";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: `${UL.page.cuneify_tab.bn} — প্রত্নলিপি`,
  description:
    "Transliteration to cuneiform and cuneiform to transliteration, sign by sign, with each sign's readings and name, in the hands of its ages. প্রতিবর্ণীকরণ থেকে কীলকলিপি, আর কীলকলিপি থেকে প্রতিবর্ণীকরণ।",
  ...canonical("/lipi/cuneiform"),
};

export default function CuneifyPage() {
  return (
    <UnicodeFrame section="cuneify">
      <CuneifyTool />
    </UnicodeFrame>
  );
}
