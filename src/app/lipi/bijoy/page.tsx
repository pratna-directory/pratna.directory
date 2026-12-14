import type { Metadata } from "next";
import BijoyTool from "@/components/unicode/BijoyTool";
import UnicodeFrame from "@/components/unicode/UnicodeFrame";
import { UL } from "@/lib/unicode/labels";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: `${UL.page.bijoy_tab.bn} — প্রত্নলিপি`,
  description:
    "Bijoy (SutonnyMJ) to Unicode Bengali and back, in the browser. বিজয়ে লেখা থেকে ইউনিকোড, আর ইউনিকোড থেকে বিজয়।",
  ...canonical("/lipi/bijoy"),
};

export default function BijoyPage() {
  return (
    <UnicodeFrame section="bijoy">
      <BijoyTool />
    </UnicodeFrame>
  );
}
