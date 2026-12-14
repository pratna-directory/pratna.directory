import type { Metadata } from "next";
import TextInspector from "@/components/unicode/TextInspector";
import UnicodeFrame from "@/components/unicode/UnicodeFrame";
import { UL } from "@/lib/unicode/labels";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: `${UL.page.inspect_tab.bn} — ${UL.page.title.bn} — প্রত্নলিপি`,
  description:
    "Take any text apart into its Unicode characters, hidden ones included, with each one's name and details. যেকোনো টেক্সট কোন কোন ইউনিকোড ক্যারেক্টারে তৈরি, তা দেখুন।",
  ...canonical("/unicode/inspect"),
};

export default function InspectPage() {
  return (
    <UnicodeFrame section="inspect">
      <TextInspector />
    </UnicodeFrame>
  );
}
